// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/mensajes/scripts/revisar-mensaje.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { revisar, sumarHabiles } from "../skills/mensajes/scripts/revisar-mensaje.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, "..", "skills", "mensajes", "scripts", "revisar-mensaje.mjs");
const tmp = mkdtempSync(join(tmpdir(), "mensajes-"));
const correr = (args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", input });
const conLargo = (n) => {
  const base = "Hola Patricia, leí tu post sobre el desabasto. Llevo la contabilidad de dos cadenas en Jalisco. ";
  return (base.repeat(5)).slice(0, n - 1).trimEnd().padEnd(n - 1, "x") + ".";
};

test("nota de 180 caracteres pasa", () => {
  const r = correr(["-", "--tipo", "nota"], conLargo(180));
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /180 \/ 200/);
});

test("nota de 210 no pasa, y con --tope 300 sí", () => {
  assert.equal(correr(["-", "--tipo", "nota"], conLargo(210)).status, 1);
  assert.equal(correr(["-", "--tipo", "nota", "--tope", "300"], conLargo(210)).status, 0);
});

test("nota que pide llamada bloquea", () => {
  const r = revisar("Hola Toño, vi tu charla en la cámara. ¿Agendemos una llamada esta semana?", { tipo: "nota" });
  assert.equal(r.pasa, false);
  assert.match(r.bloqueos.join(" "), /pide algo/);
});

test("primero con enlace bloquea", () => {
  const r = revisar("Gracias por aceptar. Te dejo mi guía: https://ejemplo.mx/guia", { tipo: "primero" });
  assert.equal(r.pasa, false);
});

test("dos preguntas bloquean", () => {
  const r = revisar("¿Cómo llevan las compras urgentes? ¿Y quién las autoriza?", { tipo: "primero" });
  assert.match(r.bloqueos.join(" "), /2 preguntas/);
});

test("seguimiento con «¿viste mi mensaje?» avisa y sale 0", () => {
  const r = correr(["-", "--tipo", "seguimiento"], "Hola Patricia, ¿viste mi mensaje? Te mando una lista de 6 preguntas para proveedores.");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /aviso: .*reclamo/);
});

test("10 fichas de hoy con nota dan aviso", () => {
  const trabajo = join(tmp, "trabajo");
  for (let i = 0; i < 10; i++) {
    const d = join(trabajo, `2026-12-14-mensajes-c${i}`);
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, "ficha.json"), JSON.stringify({ version: 1, tipo: "mensajes", fecha: "2026-12-14", estado: "aprobado", piezas: ["nota"] }));
  }
  const r = revisar("Hola Lucía, leí tu post de vacantes.", { tipo: "nota", trabajo, hoy: "2026-12-14" });
  assert.equal(r.invitaciones_hoy, 10);
  assert.match(r.avisos.join(" "), /ya van 10/);
  assert.equal(r.pasa, true);
});

test("el seguimiento cae 6 días hábiles después", () => {
  // Lunes 14 de diciembre de 2026 + 6 hábiles = martes 22.
  assert.equal(sumarHabiles("2026-12-14", 6), "2026-12-22");
});

test("tipo desconocido sale con 2, --help con 0", () => {
  assert.equal(correr(["-", "--tipo", "carta"], "hola").status, 2);
  assert.equal(correr(["--help"]).status, 0);
});

test("--desde con fecha que no existe sale con 2 y mensaje en español, sin traza", () => {
  const r = correr(["-", "--tipo", "seguimiento", "--desde", "2026-13-45"], "Patricia, vi tu nota nueva.");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /fecha que exista/);
  assert.doesNotMatch(r.stderr, /RangeError|at /);
});

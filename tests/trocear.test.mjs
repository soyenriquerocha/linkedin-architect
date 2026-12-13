// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/reciclar/scripts/trocear.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { partir, verificar } from "../skills/reciclar/scripts/trocear.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, "..", "skills", "reciclar", "scripts", "trocear.mjs");
const F = (n) => join(AQUI, "fixtures", "reciclar", n);
const FUENTE = readFileSync(F("fuente.md"), "utf8");
const SRT = readFileSync(F("fuente.srt"), "utf8");
const tmp = mkdtempSync(join(tmpdir(), "trocear-"));
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
const frag = (cita, donde, extra = {}) => ({ cita, donde, sirve_para: "creer", pilar: "cobranza", fuerza: "alta", idea: "x", ...extra });

test("texto de 3 párrafos da 3 trozos §1..§3", () => {
  assert.deepEqual(partir(FUENTE).map((t) => t.id), ["§1", "§2", "§3"]);
});

test("un párrafo largo se parte", () => {
  const largo = Array.from({ length: 30 }, (_, i) => `La frase número ${i + 1} trae siete palabras más.`).join(" ");
  const trozos = partir(largo, { max: 50 });
  assert.ok(trozos.length > 1);
  assert.ok(trozos.every((t) => t.palabras <= 50));
});

test(".srt da ids con tiempo", () => {
  const trozos = partir(SRT, { ruta: "fuente.srt", max: 10 });
  assert.equal(trozos[0].id, "00:14:30");
  assert.ok(trozos.every((t) => /^\d{2}:\d{2}:\d{2}$/.test(t.id)));
});

test("cita literal pasa y cita con una palabra cambiada no", () => {
  assert.equal(verificar([frag("dos pagaron recargo", "§2")], FUENTE).fallas.length, 0);
  assert.equal(verificar([frag("tres pagaron recargo", "§2")], FUENTE).fallas.length, 1);
});

test("mayúsculas, acentos y puntuación no importan", () => {
  assert.equal(verificar([frag("YO NO LE PIDO A NADIE que entienda un balance, le pido", "[§3]")], FUENTE).fallas.length, 0);
});

test("cita que cruza dos renglones de subtítulo pasa", () => {
  const r = verificar([frag("de mis treinta y un clientes declararon el último día", "00:14:30")], SRT, { ruta: "fuente.srt" });
  assert.equal(r.fallas.length, 0, JSON.stringify(r.fallas));
});

test("cita de 50 palabras no pasa", () => {
  const larga = Array.from({ length: 50 }, () => "palabra").join(" ");
  const r = verificar([frag(larga, "§1")], larga);
  assert.match(r.fallas[0].problemas.join(" "), /50 palabras/);
});

test("donde inexistente y sirve_para inválido no pasan", () => {
  assert.equal(verificar([frag("dos pagaron recargo", "§9")], FUENTE).fallas.length, 1);
  assert.equal(verificar([frag("dos pagaron recargo", "§2", { sirve_para: "vender" })], FUENTE).fallas.length, 1);
});

test("CLI: partir escribe trozos y verificar sale 0 o 1", () => {
  const salida = join(tmp, "trozos.json");
  assert.equal(correr(["partir", F("fuente.md"), "--salida", salida]).status, 0);
  assert.equal(JSON.parse(readFileSync(salida, "utf8")).length, 3);
  const bueno = join(tmp, "bueno.json");
  const malo = join(tmp, "malo.json");
  writeFileSync(bueno, JSON.stringify([frag("dos pagaron recargo", "§2")]));
  writeFileSync(malo, JSON.stringify({ fragmentos: [frag("cuatro pagaron recargo", "§2")] }));
  assert.equal(correr(["verificar", bueno, F("fuente.md")]).status, 0);
  const r = correr(["verificar", malo, F("fuente.md")]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /no aparece tal cual/);
});

test("subcomando desconocido 2, --help 0", () => {
  assert.equal(correr(["mezclar", F("fuente.md")]).status, 2);
  assert.equal(correr(["--help"]).status, 0);
});

test("partir con una fuente vacía sale con 1 y lo dice", () => {
  const dir = mkdtempSync(join(tmpdir(), "trocear-vacio-"));
  const vacio = join(dir, "vacio.md");
  writeFileSync(vacio, "\n  \n");
  const r = spawnSync(process.execPath, [SCRIPT, "partir", vacio], { encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no trae texto/);
});

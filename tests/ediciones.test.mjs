// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// ediciones.mjs (skill evolucionar): junta los cambios que la persona repite entre el último borrador y la versión
// final de cada pieza. Textos de prueba escritos para este repo. Sin red.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { analizar, tramos, tokens } from "../skills/evolucionar/scripts/ediciones.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "evolucionar", "scripts", "ediciones.mjs");
const temporal = () => fs.mkdtempSync(path.join(os.tmpdir(), "edic-"));
const escribir = (base, rel, texto) => {
  const r = path.join(base, rel);
  fs.mkdirSync(path.dirname(r), { recursive: true });
  fs.writeFileSync(r, texto);
};
const correr = (args) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr };
};

test("tramos: una palabra cambiada sale como un tramo quitado → puesto", () => {
  const t = tramos(tokens("Esto va a potenciar tu flujo de caja."), tokens("Esto va a mejorar tu flujo de caja."));
  assert.equal(t.length, 1);
  assert.deepEqual(t[0].quitado.map((x) => x.o), ["potenciar"]);
  assert.deepEqual(t[0].puesto.map((x) => x.o), ["mejorar"]);
});

test("dos piezas donde «potenciar» pasa a «mejorar» → 1 sustitución con veces 2", () => {
  const d = temporal();
  escribir(d, "2026-12-01-post-caja/borrador-v1.md", "Separar cuentas puede potenciar tu negocio desde el primer mes.");
  escribir(d, "2026-12-01-post-caja/final.md", "Separar cuentas puede mejorar tu negocio desde el primer mes.");
  escribir(d, "2026-12-03-post-precios/borrador-v2.md", "Cobrar por proyecto ayuda a Potenciar la relación con el cliente.");
  escribir(d, "2026-12-03-post-precios/final.md", "Cobrar por proyecto ayuda a mejorar la relación con el cliente.");
  const r = analizar({ trabajo: d });
  assert.equal(r.piezas_comparadas, 2);
  assert.equal(r.sustituciones.length, 1);
  assert.equal(r.sustituciones[0].veces, 2);
  assert.equal(r.sustituciones[0].de.toLowerCase(), "potenciar");
  assert.equal(r.sustituciones[0].a, "mejorar");
});

test("un cambio que aparece en una sola pieza no es candidato", () => {
  const d = temporal();
  escribir(d, "2026-12-01-post-a/borrador-v1.md", "Hoy quiero hablar del cierre de mes.");
  escribir(d, "2026-12-01-post-a/final.md", "Hoy voy a hablar del cierre de mes.");
  escribir(d, "2026-12-02-post-b/borrador-v1.md", "El SAT no avisa dos veces.");
  escribir(d, "2026-12-02-post-b/final.md", "El SAT no avisa dos veces.");
  const r = analizar({ trabajo: d });
  assert.equal(r.sustituciones.length, 0);
});

test("un borrado repetido aparece en borrados", () => {
  const d = temporal();
  escribir(d, "2026-12-01-post-a/borrador-v1.md", "Cabe destacar que el flujo manda.");
  escribir(d, "2026-12-01-post-a/final.md", "El flujo manda.");
  escribir(d, "2026-12-05-post-b/borrador-v1.md", "Tu contador no lee mentes. Cabe destacar que tampoco adivina.");
  escribir(d, "2026-12-05-post-b/final.md", "Tu contador no lee mentes. Tampoco adivina.");
  const r = analizar({ trabajo: d });
  assert.equal(r.borrados.length, 1);
  assert.equal(r.borrados[0].de.toLowerCase(), "cabe destacar que");
  assert.equal(r.borrados[0].veces, 2);
});

test("prefiere publicado.md sobre final.md y usa el borrador de número más alto", () => {
  const d = temporal();
  for (const p of ["2026-12-01-post-a", "2026-12-02-post-b"]) {
    escribir(d, `${p}/borrador-v1.md`, "Texto viejo con sinergia.");
    escribir(d, `${p}/borrador-v3.md`, "Este cierre de mes fue duro.");
    escribir(d, `${p}/final.md`, "Este cierre de mes fue duro.");
    escribir(d, `${p}/publicado.md`, "Este cierre de mes fue pesado.");
  }
  const r = analizar({ trabajo: d });
  assert.equal(r.sustituciones.length, 1);
  assert.deepEqual([r.sustituciones[0].de, r.sustituciones[0].a], ["duro", "pesado"]);
});

test("una carpeta sin versión final se salta y lo dice; piezas_comparadas 0 no es error", () => {
  const d = temporal();
  escribir(d, "2026-12-01-post-a/borrador-v1.md", "Solo borrador.");
  escribir(d, "2026-12-02-plan-semana/plan.md", "Plan.");
  const r = analizar({ trabajo: d });
  assert.equal(r.piezas_comparadas, 0);
  assert.equal(r.saltadas.length, 2);
  const c = correr(["--trabajo", d]);
  assert.equal(c.codigo, 0, c.stderr);
  assert.match(c.stdout, /Todavía no hay dos piezas con versión final/);
});

test("--lexico: palabra marcada que la persona puso en la final → permitidas_candidatas", () => {
  const d = temporal();
  const lex = path.join(d, "lexico.json");
  fs.writeFileSync(lex, JSON.stringify({ version: 1, entradas: [{ t: "sinergia", raiz: true }, { t: "cabe destacar que" }] }));
  const t = path.join(d, "trabajo");
  escribir(t, "2026-12-01-post-a/borrador-v1.md", "Trabajamos juntos y sale mejor.");
  escribir(t, "2026-12-01-post-a/final.md", "Trabajamos en sinergia y sale mejor.");
  escribir(t, "2026-12-02-post-b/borrador-v1.md", "Ventas y finanzas por fin hablan.");
  escribir(t, "2026-12-02-post-b/final.md", "Ventas y finanzas por fin hablan: eso es sinergias reales.");
  const c = correr(["--trabajo", t, "--lexico", lex, "--json"]);
  assert.equal(c.codigo, 0, c.stderr);
  const r = JSON.parse(c.stdout);
  assert.equal(r.permitidas_candidatas.length, 1);
  assert.equal(r.permitidas_candidatas[0].t, "sinergia");
});

test("--desde salta carpetas anteriores; --salida escribe el JSON", () => {
  const d = temporal();
  const t = path.join(d, "trabajo");
  for (const p of ["2026-11-01-post-a", "2026-12-01-post-b", "2026-12-02-post-c"]) {
    escribir(t, `${p}/borrador-v1.md`, "Vamos a apalancar el cierre.");
    escribir(t, `${p}/final.md`, "Vamos a usar el cierre.");
  }
  const salida = path.join(d, "evolucion", "ediciones.json");
  const c = correr(["--trabajo", t, "--desde", "2026-12-01", "--salida", salida]);
  assert.equal(c.codigo, 0, c.stderr);
  const r = JSON.parse(fs.readFileSync(salida, "utf8"));
  assert.equal(r.piezas_comparadas, 2);
  assert.equal(r.sustituciones[0].veces, 2);
});

test("--help sale con 0; sin --trabajo o con opción rara sale con 2", () => {
  assert.equal(correr(["--help"]).codigo, 0);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["--trabajo", temporal(), "--nada"]).codigo, 2);
  assert.equal(correr(["--trabajo", temporal(), "--min-veces", "0"]).codigo, 2);
});

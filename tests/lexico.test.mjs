// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas del léxico base de humanizar (skills/humanizar/assets/lexico.json).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const crudo = readFileSync(join(AQUI, "..", "skills", "humanizar", "assets", "lexico.json"), "utf8");
const lexico = JSON.parse(crudo);
// Conteos por familia: si agregas una entrada, cambia aquí y en references/lexico.md.
const CONTEOS = { aperturas: 12, cierres: 10, relleno: 14, infladas: 16, oficina: 16, solemnes: 10, enlaces: 12 };

test("90 entradas con los conteos por familia", () => {
  assert.equal(lexico.entradas.length, 90);
  const cuenta = {};
  for (const e of lexico.entradas) cuenta[e.familia] = (cuenta[e.familia] ?? 0) + 1;
  assert.deepEqual(cuenta, CONTEOS);
});

test("ninguna entrada duplicada y todas con campos válidos", () => {
  const vistos = new Set();
  for (const e of lexico.entradas) {
    assert.ok(!vistos.has(e.t), `duplicada: ${e.t}`);
    vistos.add(e.t);
    assert.ok([1, 2, 3].includes(e.peso), e.t);
    assert.ok(["quitar", "cambiar", "marcar"].includes(e.accion), e.t);
    assert.equal(typeof e.seguro, "boolean", e.t);
    if (e.accion === "cambiar") assert.ok(e.por, `${e.t} es cambiar y no trae por`);
    assert.equal(e.t, e.t.toLowerCase(), e.t);
  }
});

test("13 moldes que compilan con iu y traen que_es y como_arreglar", () => {
  assert.equal(lexico.moldes.length, 13);
  const ids = new Set();
  for (const m of lexico.moldes) {
    assert.doesNotThrow(() => new RegExp(m.expresion, "iu"), m.id);
    assert.ok(m.que_es && m.como_arreglar, m.id);
    assert.ok(!ids.has(m.id), m.id);
    ids.add(m.id);
  }
});

test("ninguna entrada con emoji literal", () => {
  assert.equal(/\p{Extended_Pictographic}/u.test(crudo), false);
});

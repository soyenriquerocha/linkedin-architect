// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// El bloque <texto-comun> es idéntico, byte a byte, en todos los scripts que lo traen (cada skill viaja sola).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { frases, parrafos, sinAcentos, grafemas, unidades, mediana } from "../skills/humanizar/scripts/medir.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SKILLS = join(AQUI, "..", "skills");
const RE_BLOQUE = /\/\/ <texto-comun v1>[\s\S]*?\/\/ <\/texto-comun>/;

test("el bloque es igual en todos los scripts que lo contienen", () => {
  const bloques = [];
  for (const s of readdirSync(SKILLS)) {
    const dir = join(SKILLS, s, "scripts");
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".mjs"))) {
      const t = readFileSync(join(dir, f), "utf8");
      if (t.includes("<texto-comun")) bloques.push({ f: `${s}/${f}`, b: t.match(RE_BLOQUE)?.[0] });
    }
  }
  assert.ok(bloques.length >= 6, `solo ${bloques.length} scripts traen el bloque`);
  for (const x of bloques) assert.equal(x.b, bloques[0].b, `${x.f} tiene un bloque distinto`);
});

test("frases no parte en abreviaturas ni decimales", () => {
  assert.deepEqual(frases("La Dra. Pérez cobró 3.5 millones. Luego, p. ej. en EE. UU., fue distinto. ¿Y aquí?"), ["La Dra. Pérez cobró 3.5 millones.", "Luego, p. ej. en EE. UU., fue distinto.", "¿Y aquí?"]);
});

test("párrafos, acentos, grafemas y mediana", () => {
  assert.equal(parrafos("uno\n\ndos\n \ntres").length, 3);
  assert.equal(sinAcentos("Ñandú Árbol"), "nandu arbol");
  assert.equal(grafemas("\u{1F468}‍\u{1F469}‍\u{1F467}"), 1);
  assert.equal(unidades("\u{1F468}‍\u{1F469}‍\u{1F467}"), 8);
  assert.equal(mediana([5, 1, 3]), 3);
});

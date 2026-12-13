// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/post/assets/arranques.json: forma, conteos y que plan-semanal use el mismo mapa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARRANQUES, FAMILIAS_POR_TRABAJO } from '../skills/plan-semanal/scripts/armar-semana.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const datos = JSON.parse(readFileSync(join(AQUI, '..', 'skills', 'post', 'assets', 'arranques.json'), 'utf8'));
const TRABAJOS = ['encontrar', 'recordar', 'creer', 'escribir'];

test('14 arranques en 5 familias', () => {
  assert.equal(datos.arranques.length, 14);
  const familias = new Set(datos.arranques.map((a) => a.familia));
  assert.equal(familias.size, 5);
  assert.deepEqual([...familias].sort(), Object.keys(datos.familias).sort());
});

test('ids únicos en kebab-case y todos los campos', () => {
  const ids = datos.arranques.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const a of datos.arranques) {
    assert.match(a.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    for (const c of ['id', 'familia', 'como_se_arma', 'pide', 'sirve_para', 'cuidado']) assert.ok(a[c], `${a.id} sin ${c}`);
    assert.ok(['cifra', 'cita', 'fecha', 'nombre', 'nada'].includes(a.pide), `${a.id}: pide raro`);
  }
});

test('sirve_para solo usa los 4 trabajos y cada trabajo tiene arranques', () => {
  for (const a of datos.arranques) for (const t of a.sirve_para) assert.ok(TRABAJOS.includes(t), `${a.id}: ${t}`);
  for (const t of TRABAJOS) assert.ok(datos.arranques.some((a) => a.sirve_para.includes(t)), t);
});

test('4 pruebas', () => {
  assert.equal(datos.pruebas.length, 4);
  assert.deepEqual(datos.pruebas.map((p) => p.id), ['corte', 'deuda', 'recibo', 'sin-disfraz']);
});

test('ningún como_se_arma trae llaves ni corchetes de plantilla', () => {
  for (const a of datos.arranques) assert.doesNotMatch(a.como_se_arma, /[{}[\]]/, a.id);
});

test('el mapa id → familia de armar-semana coincide con arranques.json', () => {
  const delJson = Object.fromEntries(datos.arranques.map((a) => [a.id, a.familia]));
  assert.deepEqual(ARRANQUES, delJson);
  assert.deepEqual(FAMILIAS_POR_TRABAJO, datos.mapa_trabajos);
});

test('la nota cumple: cada trabajo tiene al menos 5 arranques', () => {
  for (const t of TRABAJOS) {
    const n = datos.arranques.filter((a) => a.sirve_para.includes(t)).length;
    assert.ok(n >= 5, `${t}: ${n}`);
  }
});

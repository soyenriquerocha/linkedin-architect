// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/perfil/scripts/puntuar-perfil.mjs y de assets/rubrica.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarRubrica, puntuar, comparar, medirTextos } from '../skills/perfil/scripts/puntuar-perfil.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const FIX = join(AQUI, 'fixtures', 'perfil');
const SCRIPT = join(AQUI, '..', 'skills', 'perfil', 'scripts', 'puntuar-perfil.mjs');
const rubrica = cargarRubrica();
const tmp = mkdtempSync(join(tmpdir(), 'perfil-'));
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const leer = (n) => JSON.parse(readFileSync(join(FIX, n), 'utf8'));
const todos = (nivel) => ({ criterios: Object.fromEntries(rubrica.criterios.map((c) => [c.id, { nivel, evidencia: 'x' }])) });
function archivo(nombre, texto) { const p = join(tmp, nombre); writeFileSync(p, texto); return p; }

test('la rúbrica suma 50 y tiene 10 criterios en 3 tramos', () => {
  assert.equal(rubrica.criterios.length, 10);
  assert.equal(rubrica.criterios.reduce((s, c) => s + c.puntos, 0), 50);
  assert.equal(rubrica.total, 50);
  assert.deepEqual([...new Set(rubrica.criterios.map((c) => c.tramo))].sort(), [1, 2, 3]);
  assert.deepEqual(rubrica.criterios.filter((c) => c.solo_persona).map((c) => c.id).sort(), ['actividad', 'foto', 'prueba-social']);
});

test('todo bien da 50 y todo no da 0', () => {
  assert.equal(puntuar(todos('bien'), rubrica).total, 50);
  const r = puntuar(todos('no'), rubrica);
  assert.equal(r.total, 0);
  assert.equal(r.maximo, 50);
});

test('sin-dato reduce el máximo y no cuenta', () => {
  const r = puntuar(leer('evaluacion-antes.json'), rubrica);
  assert.equal(r.maximo, 44);
  assert.deepEqual(r.sin_dato, ['destacados']);
  assert.equal(r.total, 13.5);
});

test('orden de arreglo: más puntos perdidos primero y empate por tramo', () => {
  const r = puntuar(leer('evaluacion-antes.json'), rubrica);
  const ids = r.orden.map((o) => o.id);
  assert.equal(ids[0], 'titular');
  // portada (tramo 2) y prueba-social (tramo 3) pierden 4: gana el tramo más temprano.
  assert.ok(ids.indexOf('portada') < ids.indexOf('prueba-social'));
  assert.ok(r.orden.find((o) => o.id === 'prueba-social').solo_persona);
  assert.ok(!ids.includes('foto'), 'lo que no pierde puntos no entra');
});

test('antes → después calcula diferencias por criterio', () => {
  const c = comparar(puntuar(leer('evaluacion-antes.json'), rubrica), puntuar(leer('evaluacion-despues.json'), rubrica));
  assert.equal(c.diferencia, 21.5);
  assert.equal(c.criterios.find((f) => f.id === 'titular').diferencia, 9);
  assert.equal(c.criterios.find((f) => f.id === 'destacados').diferencia, null);
  const r = correr(['--antes', join(FIX, 'evaluacion-antes.json'), '--despues', join(FIX, 'evaluacion-despues.json')]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /13\.5\/44 → 35\/44/);
});

test('nivel o criterio desconocido sale con 1', () => {
  const p1 = archivo('nivel.json', JSON.stringify({ criterios: { titular: { nivel: 'excelente', evidencia: 'x' } } }));
  assert.equal(correr([p1]).status, 1);
  const p2 = archivo('criterio.json', JSON.stringify({ criterios: { carisma: { nivel: 'bien', evidencia: 'x' } } }));
  assert.equal(correr([p2]).status, 1);
});

test('la propuesta de ejemplo pasa los largos y muestra el corte en 70', () => {
  const r = medirTextos(readFileSync(join(FIX, 'propuesta.md'), 'utf8'));
  assert.equal(r.hallazgos.filter((h) => h.nivel === 'bloquea').length, 0);
  assert.equal(r.titulares.length, 2);
  assert.equal([...r.titulares[0].se_ve].length, 70);
  assert.equal(correr(['--textos', join(FIX, 'propuesta.md')]).status, 0);
});

test('titular de 230 caracteres sale con 1', () => {
  const md = `## Titular (sobria)\n${'a'.repeat(230)}\n\n## Titular (con prueba)\nCorto\n\n## Acerca de\nArranque.\n\n${'b'.repeat(1000)}`;
  assert.equal(correr(['--textos', archivo('largo.md', md)]).status, 1);
});

test('arranque del Acerca de de más de 200 bloquea', () => {
  const md = `## Titular (sobria)\nUno\n\n## Titular (con prueba)\nDos\n\n## Acerca de\n${'c'.repeat(210)}\n\n${'d'.repeat(1000)}`;
  const r = medirTextos(md);
  assert.ok(r.hallazgos.some((h) => h.regla === 'acerca-arranque' && h.nivel === 'bloquea'));
});

test('--help sale con 0 y sin argumentos sale con 2', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--antes', join(FIX, 'evaluacion-antes.json')]).status, 2);
});

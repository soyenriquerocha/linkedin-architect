// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/comentar/scripts/comentario.mjs con un post y comentarios escritos para este repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { revisarComentario, eco, APERTURAS_VACIAS, JUGADAS } from '../skills/comentar/scripts/comentario.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const FIX = join(AQUI, 'fixtures', 'comentar');
const SCRIPT = join(AQUI, '..', 'skills', 'comentar', 'scripts', 'comentario.mjs');
const POST = readFileSync(join(FIX, 'post-compras.md'), 'utf8');
const tmp = mkdtempSync(join(tmpdir(), 'comentario-'));
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const reglas = (r, nivel = 'bloquea') => r.hallazgos.filter((h) => h.nivel === nivel).map((h) => h.regla);
function archivo(nombre, texto) { const p = join(tmp, nombre); writeFileSync(p, texto); return p; }

test('las constantes tienen lo que dice la skill', () => {
  assert.equal(APERTURAS_VACIAS.length, 8);
  assert.equal(JUGADAS.length, 6);
});

test('un comentario bueno sale con 0', () => {
  const r = correr(['--post', join(FIX, 'post-compras.md'), '--comentario', join(FIX, 'comentario-bueno.md'), '--jugada', 'sumar-caso']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('«Gran post, totalmente de acuerdo» bloquea por apertura y por mínimo', () => {
  const r = revisarComentario(POST, 'Gran post, totalmente de acuerdo');
  assert.ok(reglas(r).includes('apertura'));
  assert.ok(reglas(r).includes('minimo'));
});

test('un comentario que copia frases del post bloquea por eco', () => {
  const r = revisarComentario(POST, readFileSync(join(FIX, 'comentario-eco.md'), 'utf8'));
  assert.ok(reglas(r).includes('eco'));
  assert.ok(r.eco >= 0.6);
});

test('un comentario genérico avisa por eco bajo', () => {
  const r = revisarComentario(POST, 'Siempre conviene revisar cada decisión importante con calma, escuchar opiniones distintas y mejorar constantemente cosas nuevas.');
  assert.ok(reglas(r, 'aviso').includes('eco'));
});

test('con pocas palabras de contenido el eco no se calcula', () => {
  assert.equal(eco(POST, 'Muy bien dicho, sí.'), null);
});

test('400 caracteres bloquean por largo', () => {
  const largo = 'Nos pasó algo parecido con el proveedor de empaque y aprendimos a cotizar con tiempo. '.repeat(5);
  const r = revisarComentario(POST, largo);
  assert.ok(r.caracteres > 350);
  assert.ok(reglas(r).includes('largo'));
});

test('reconocimiento-concreto de 6 palabras pasa el mínimo', () => {
  const r = revisarComentario('Hoy abrí mi propio despacho contable después de diez años.', 'Diez años de constancia, bien merecido, Laura.', { jugada: 'reconocimiento-concreto' });
  assert.ok(!reglas(r).includes('minimo'));
  const sinJugada = revisarComentario('Hoy abrí mi propio despacho contable.', 'Diez años de constancia, bien merecido.');
  assert.ok(reglas(sinJugada).includes('minimo'));
});

test('dos preguntas bloquean', () => {
  const r = revisarComentario(POST, '¿Cuánto tardaron en homologar al proveedor nuevo? ¿Y quién revisó las muestras del empaque en planta?');
  assert.ok(reglas(r).includes('preguntas'));
});

test('emoji al inicio y enlace bloquean', () => {
  assert.ok(reglas(revisarComentario(POST, '\u{1F44F} Nos pasó con el empaque en una planta de lácteos hace dos años.')).includes('emoji'));
  assert.ok(reglas(revisarComentario(POST, 'Nos pasó con el empaque; lo conté en https://ejemplo.com/caso con detalle.')).includes('enlace'));
});

test('--json devuelve los campos', () => {
  const p = archivo('c.md', readFileSync(join(FIX, 'comentario-bueno.md'), 'utf8'));
  const r = correr(['--post', join(FIX, 'post-compras.md'), '--comentario', p, '--json']);
  const j = JSON.parse(r.stdout);
  for (const k of ['caracteres', 'palabras', 'jugada', 'preguntas', 'eco', 'hallazgos']) assert.ok(k in j, k);
});

test('--help sale con 0; falta --post o jugada rara salen con 2', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr(['--comentario', join(FIX, 'comentario-bueno.md')]).status, 2);
  assert.equal(correr(['--post', join(FIX, 'post-compras.md'), '--comentario', join(FIX, 'comentario-bueno.md'), '--jugada', 'halago']).status, 2);
});

test('el eco compara por raíz: «proveedores» y «proveedor» cuentan igual', () => {
  const post = 'Depender de proveedores únicos es el riesgo más subestimado en compras.';
  const comentario = 'Lo vimos con un cliente de alimentos: un solo proveedor de empaque y una huelga de diez días. Desde entonces le pedimos dos cotizaciones aunque compre siempre al mismo.';
  const r = revisarComentario(post, comentario, { jugada: 'sumar-caso' });
  assert.ok(r.eco > 0);
  assert.ok(!reglas(r, 'aviso').includes('eco'));
});

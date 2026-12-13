// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/post/scripts/revisar-post.mjs con textos escritos para este repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { revisar, grafemas, caracteres, tipoDeCierre, preguntasDelCierre, emojisDeHuella } from '../skills/post/scripts/revisar-post.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, '..', 'skills', 'post', 'scripts', 'revisar-post.mjs');
const BUENO = readFileSync(join(AQUI, 'fixtures', 'post', 'post-medio.md'), 'utf8');
const tmp = mkdtempSync(join(tmpdir(), 'revisar-post-'));

function correr(args, entrada) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', input: entrada });
}
function archivo(nombre, texto) { const p = join(tmp, nombre); writeFileSync(p, texto); return p; }
const reglasBloquea = (r) => r.hallazgos.filter((h) => h.nivel === 'bloquea').map((h) => h.regla);

test('post válido de talla media sale con 0', () => {
  const r = correr([join(AQUI, 'fixtures', 'post', 'post-medio.md'), '--talla', 'media']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^Post: pasa/);
});

test('2 900 caracteres bloquean por largo', () => {
  const parrafo = 'Cada semana reviso los números de mis clientes con calma y anoto lo que cambia de un mes al otro. ';
  let texto = 'Arranque corto y claro.\n\n';
  while (caracteres(texto) < 2900) texto += parrafo + '\n\n';
  const r = revisar(texto.slice(0, 2900));
  assert.ok(reglasBloquea(r).includes('largo'));
});

test('arranque de 150 caracteres bloquea', () => {
  const arranque = 'a'.repeat(150);
  const r = revisar(`${arranque}\n\nCuerpo del post con algo de texto.\n\n¿Qué opinas?`);
  assert.ok(reglasBloquea(r).includes('arranque'));
  assert.equal(r.arranque.caracteres, 150);
});

test('arranque de 3 renglones bloquea', () => {
  const r = revisar('Uno.\nDos.\nTres.\n\nCuerpo.');
  assert.ok(reglasBloquea(r).includes('arranque'));
});

test('enlace en el cuerpo bloquea y con --permitir-enlace pasa', () => {
  const texto = BUENO.replace('Cerrar no era la salida.', 'Lo conté en https://ejemplo.com/nota. Cerrar no era la salida.');
  const p = archivo('enlace.md', texto);
  assert.equal(correr([p]).status, 1);
  assert.equal(correr([p, '--permitir-enlace']).status, 0);
});

test('3 hashtags bloquean', () => {
  const r = revisar(BUENO.replace('#finanzas #pymes', '#finanzas #pymes #contabilidad'));
  assert.ok(reglasBloquea(r).includes('hashtags'));
  assert.equal(r.hashtags, 3);
});

test('hashtag en medio del texto avisa', () => {
  const r = revisar(BUENO.replace('Separamos todo', 'Separamos #todo'));
  assert.ok(r.hallazgos.some((h) => h.nivel === 'aviso' && h.regla === 'hashtags'));
});

test('**negrita** de markdown bloquea', () => {
  const r = revisar(BUENO.replace('Ordenar sí.', '**Ordenar sí.**'));
  assert.ok(reglasBloquea(r).includes('formato'));
});

test('negrita falsa (letras matemáticas) bloquea', () => {
  const r = revisar(BUENO.replace('Ordenar sí.', '\u{1D40E}rdenar sí.'));
  assert.ok(reglasBloquea(r).includes('formato'));
});

test('«comenta "yo"» bloquea como anzuelo', () => {
  const r = revisar(BUENO.replace('Si tienes un negocio pequeño, ¿cuánto te pagas cada mes y cómo lo decidiste?', 'Comenta "yo" y te mando la plantilla.'));
  assert.ok(reglasBloquea(r).includes('anzuelo'));
});

test('proponer y preguntar cómo le fue es una sola invitación: no avisa', () => {
  assert.equal(tipoDeCierre('Hola.\n\nPruébalo esta semana. ¿Cómo te fue?'), 'ambas');
  const r = revisar(BUENO.replace('Si tienes un negocio pequeño,', 'Anota tu sueldo hoy. Si tienes un negocio pequeño,'));
  assert.equal(r.cierre, 'ambas');
  assert.ok(!r.hallazgos.some((h) => h.regla === 'cierre'));
});

test('dos preguntas en el cierre dan aviso', () => {
  assert.equal(preguntasDelCierre('Hola.\n\n¿Te pasó? ¿Qué hiciste?'), 2);
  const r = revisar(BUENO.replace('Si tienes un negocio pequeño,', '¿Te pasó alguna vez? Si tienes un negocio pequeño,'));
  assert.ok(r.hallazgos.some((h) => h.regla === 'cierre' && h.nivel === 'aviso'));
});

test('el cierre se detecta como pregunta o instrucción', () => {
  assert.equal(tipoDeCierre(BUENO), 'pregunta');
  assert.equal(tipoDeCierre('Algo.\n\nGuarda esta lista para tu cierre de mes.'), 'instruccion');
  assert.equal(tipoDeCierre('Algo.\n\nEso fue todo.'), 'ninguno');
});

test('un emoji de familia cuenta 1 en grafemas', () => {
  const familia = '\u{1F468}‍\u{1F469}‍\u{1F467}';
  assert.equal(grafemas(familia), 1);
  assert.ok(caracteres(familia) > 1, 'en unidades UTF-16 cuenta más');
  assert.equal(revisar(`Mi equipo ${familia}\n\nTexto.`).emojis, 1);
});

test('[FALTA: …] aparece en faltas sin bloquear', () => {
  const r = revisar(BUENO.replace('Tres meses después', '[FALTA: cuántos] meses después'));
  assert.deepEqual(r.faltas, ['[FALTA: cuántos]']);
  assert.equal(reglasBloquea(r).length, 0);
});

test('menciones con @ avisan que se hacen a mano', () => {
  const r = revisar(BUENO.replace('una clienta', 'una clienta (@marianarios)'));
  assert.ok(r.hallazgos.some((h) => h.regla === 'menciones'));
});

test('lee de la entrada estándar con «-» y responde en JSON', () => {
  const r = correr(['-', '--json'], BUENO);
  assert.equal(r.status, 0);
  const j = JSON.parse(r.stdout);
  for (const k of ['caracteres', 'talla', 'arranque', 'hashtags', 'emojis', 'enlaces', 'cierre', 'faltas', 'hallazgos']) assert.ok(k in j, k);
});

test('--help sale con 0, sin archivo sale con 2 y una talla rara también', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr([archivo('x.md', BUENO), '--talla', 'enorme']).status, 2);
  assert.equal(correr([archivo('y.md', BUENO), '--tope', '5000']).status, 2);
});

test('el tope de emojis de la huella es un conteo por post, no una tasa', () => {
  assert.equal(emojisDeHuella({ emojis_max: 7.5, emojis_max_por_texto: 3 }, 'x'), 3);
  // Huella vieja: 2 por 100 palabras en un borrador de 300 palabras = 6 emojis.
  const largo = Array.from({ length: 300 }, () => 'palabra').join(' ');
  assert.equal(emojisDeHuella({ emojis_max: 2 }, largo), 6);
  assert.equal(emojisDeHuella({}, largo), 0);
});

test('«#1» o «#2026» no cuentan como hashtag; «#finanzas2026» sí', () => {
  const r = revisar('Quedé #1 en ventas en 2026.\n\nEl año pasado fui #3 y este es el #2026 de la serie.\n\n#finanzas2026');
  assert.equal(r.hashtags, 1);
});

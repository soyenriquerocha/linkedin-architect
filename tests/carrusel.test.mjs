// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/carrusel-pdf/scripts/carrusel.mjs: validación, PDF escrito a mano y vista HTML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { validar, generarPdf, generarHtml, noDibujables, cadenaInfo } from '../skills/carrusel-pdf/scripts/carrusel.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, '..', 'skills', 'carrusel-pdf', 'scripts', 'carrusel.mjs');
const FIXTURE = join(AQUI, 'fixtures', 'carrusel-pdf', 'laminas-ocho.json');
const base = () => JSON.parse(readFileSync(FIXTURE, 'utf8'));
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
function guardar(datos) { const d = mkdtempSync(join(tmpdir(), 'carrusel-')); const p = join(d, 'laminas.json'); writeFileSync(p, JSON.stringify(datos)); return { d, p }; }
const errores = (datos, op) => validar(datos, op).errores.map((e) => `${e.lamina ?? '-'}: ${e.mensaje}`).join('\n');

test('8 láminas válidas generan un PDF bien formado', () => {
  const { d, p } = guardar(base());
  const r = correr([p, '--salida', d, '--con-faltas']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /\[aviso\] queda \[FALTA/);
  const pdf = readFileSync(join(d, 'carrusel.pdf'));
  const texto = pdf.toString('latin1');
  assert.ok(texto.startsWith('%PDF-1.4'));
  assert.ok(texto.trimEnd().endsWith('%%EOF'));
  assert.equal((texto.match(/\/Type \/Page(?!s)/g) || []).length, 8);
  assert.equal((texto.match(/\/MediaBox \[0 0 1080 1350\]/g) || []).length, 8);
  // Cada desplazamiento del xref cae justo en «N 0 obj».
  const inicioXref = Number(texto.match(/startxref\n(\d+)/)[1]);
  assert.ok(texto.slice(inicioXref).startsWith('xref'));
  const filas = texto.slice(inicioXref).split('\n').slice(3).filter((l) => /^\d{10} 00000 n/.test(l));
  assert.ok(filas.length > 8);
  filas.forEach((fila, k) => {
    const pos = Number(fila.slice(0, 10));
    assert.ok(texto.startsWith(`${k + 1} 0 obj`, pos), `objeto ${k + 1} en ${pos}`);
  });
  assert.ok(existsSync(join(d, 'vista.html')));
});

test('el contenido comprimido trae el texto con acentos codificados en WinAnsi', () => {
  const datos = base();
  datos.laminas[1].cuerpo = 'Año, niño, ¿cómo? ¡Sí! (paréntesis) y barra \\ invertida';
  const pdf = generarPdf(datos).toString('latin1');
  const flujos = [...pdf.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1'));
  const todo = flujos.join('\n');
  assert.ok(todo.includes('A\\361o'), 'ñ como \\361');
  assert.ok(todo.includes('\\277c\\363mo?'), '¿ y ó en octal');
  assert.ok(todo.includes('\\(par'), 'paréntesis escapados');
  assert.ok(todo.includes('2 / 8'), 'numeración n / total');
  assert.ok(todo.includes('Mariana R\\355os'), 'autor en el pie');
});

test('--formato cuadrado cambia el MediaBox', () => {
  const pdf = generarPdf(base(), { formato: 'cuadrado' }).toString('latin1');
  assert.equal((pdf.match(/\/MediaBox \[0 0 1080 1080\]/g) || []).length, 8);
});

test('5 láminas no pasan', () => {
  const datos = base();
  datos.laminas = [datos.laminas[0], datos.laminas[2], datos.laminas[3], datos.laminas[4], datos.laminas[7]];
  assert.match(errores(datos), /5 láminas/);
  assert.equal(correr([guardar(datos).p, '--solo-validar']).status, 1);
});

test('dos cierres no pasan', () => {
  const datos = base();
  datos.laminas[6] = { tipo: 'cierre', titulo: 'Otro cierre', cuerpo: 'Uno más.' };
  assert.match(errores(datos), /exactamente 1 cierre/);
});

test('sin lámina dato no pasa', () => {
  const datos = base();
  datos.laminas[4] = { tipo: 'idea', titulo: 'Una idea más', cuerpo: 'Sin número.' };
  assert.match(errores(datos), /dato/);
});

test('cuerpo de 40 palabras no pasa', () => {
  const datos = base();
  datos.laminas[2].cuerpo = Array.from({ length: 40 }, (_, i) => `palabra${i}`).join(' ');
  assert.match(errores(datos), /3: cuerpo de 40 palabras/);
});

test('un emoji en un título no pasa y dice la lámina', () => {
  const datos = base();
  datos.laminas[3].titulo = '2. Pagar solo comisión \u{1F4B8}';
  const r = correr([guardar(datos).p, '--solo-validar', '--json']);
  assert.equal(r.status, 1);
  const j = JSON.parse(r.stdout);
  assert.ok(j.errores.some((e) => e.lamina === 4 && /no puede dibujar/.test(e.mensaje)));
  assert.deepEqual(noDibujables('Flecha → aquí'), ['→']);
  assert.deepEqual(noDibujables('Año ¿qué? «sí» — 10 €'), []);
});

test('texto con á, ñ y ¿ se valida sin errores', () => {
  assert.equal(validar(base()).errores.length, 0);
});

test('resumen con menos de 8 láminas no pasa', () => {
  const datos = base();
  datos.laminas.splice(1, 2);
  assert.match(errores(datos), /resumen solo va con 8/);
});

test('la portada va primero y el cierre al final', () => {
  const datos = base();
  [datos.laminas[0], datos.laminas[1]] = [datos.laminas[1], datos.laminas[0]];
  assert.match(errores(datos), /portada va primero/);
});

test('--solo-validar no escribe archivos', () => {
  const { d, p } = guardar(base());
  const r = correr([p, '--solo-validar']);
  assert.equal(r.status, 0);
  assert.deepEqual(readdirSync(d), ['laminas.json']);
});

test('la vista HTML tiene una sección por lámina y escapa el texto', () => {
  const datos = base();
  datos.laminas[2].titulo = '1. Menos <script> y más proceso';
  const html = generarHtml(datos);
  assert.equal((html.match(/<section /g) || []).length, 8);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('{' + '{'), 'sin llaves dobles');
});

test('--help sale con 0; sin archivo o formato raro salen con 2', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr([FIXTURE, '--formato', 'horizontal']).status, 2);
});

test('una lámina null, texto o lista no revienta con traza: sale con 1 y lo explica', () => {
  for (const mala of [null, 'portada', 7, ['x']]) {
    const datos = base();
    datos.laminas[2] = mala;
    const r = correr([guardar(datos).p, '--solo-validar']);
    assert.equal(r.status, 1, `${JSON.stringify(mala)}: ${r.stderr}`);
    assert.match(r.stdout + r.stderr, /debe ser un objeto/);
    assert.doesNotMatch(r.stderr, /TypeError|at /);
  }
});

test('con [FALTA: …] no genera el PDF salvo con --con-faltas', () => {
  const { d, p } = guardar(base());
  const r = correr([p, '--salida', d]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /FALTA/);
  assert.ok(!existsSync(join(d, 'carrusel.pdf')));
  assert.equal(correr([p, '--solo-validar']).status, 0);
});

test('Title y Author van en UTF-16BE con BOM', () => {
  const datos = base();
  datos.titulo_documento = 'Guía — «costos»';
  const pdf = generarPdf(datos).toString('latin1');
  const hex = Buffer.from('\ufeffGuía — «costos»', 'utf16le').swap16().toString('hex').toUpperCase();
  assert.ok(pdf.includes(`/Title <${hex}>`), 'título en UTF-16BE');
  assert.equal(cadenaInfo('A'), '<FEFF0041>');
});

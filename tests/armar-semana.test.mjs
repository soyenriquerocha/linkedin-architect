// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/plan-semanal/scripts/armar-semana.mjs con historial y círculo creados para la prueba.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { armarSemana, leerCirculo, semanaIso, aFecha } from '../skills/plan-semanal/scripts/armar-semana.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, '..', 'skills', 'plan-semanal', 'scripts', 'armar-semana.mjs');
const CIRCULO = join(AQUI, 'fixtures', 'plan-semanal', 'circulo.md');
const LUNES = '2026-12-14';
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const base = (extra = {}) => ({ posts: 3, meta: 'clientes', pilares: ['flujo de caja', 'impuestos', 'nómina'], inicio: LUNES, minutos: 15, zona: 'America/Mexico_City', historial: [], circulo: [], ...extra });
const ficha = (fecha, trabajo, extra = {}) => ({ version: 1, tipo: 'post', estado: 'aprobado', fecha, trabajo, pilar: 'impuestos', ...extra });
const sinSeguidos = (plan) => plan.huecos.every((h, i) => i === 0 || h.trabajo !== plan.huecos[i - 1].trabajo);

test('3 posts, meta clientes, sin historial: lunes, miércoles y viernes con 3 trabajos distintos', () => {
  const p = armarSemana(base());
  assert.deepEqual(p.huecos.map((h) => h.dia), ['lunes', 'miércoles', 'viernes']);
  assert.deepEqual(p.huecos.map((h) => h.fecha), ['2026-12-14', '2026-12-16', '2026-12-18']);
  const trabajos = p.huecos.map((h) => h.trabajo);
  assert.equal(new Set(trabajos).size, 3);
  assert.equal(trabajos.filter((t) => t === 'creer').length, 1);
  assert.ok(trabajos.filter((t) => t === 'escribir').length <= 1);
});

test('un historial cargado de un trabajo se compensa', () => {
  const historial = ['2026-11-20', '2026-11-24', '2026-11-27', '2026-12-01', '2026-12-04', '2026-12-08'].map((f) => ficha(f, 'encontrar'));
  const p = armarSemana(base({ historial }));
  assert.ok(!p.huecos.some((h) => h.trabajo === 'encontrar'), 'ya hubo de sobra');
  assert.ok(p.huecos.some((h) => h.trabajo === 'creer'));
});

test('con mucho «creer» en el historial igual queda 1 creer (mínimo de la regla) y no más', () => {
  const historial = ['2026-11-20', '2026-11-24', '2026-11-27', '2026-12-01', '2026-12-04', '2026-12-08'].map((f) => ficha(f, 'creer'));
  const p = armarSemana(base({ historial }));
  assert.equal(p.huecos.filter((h) => h.trabajo === 'creer').length, 1);
});

test('nunca dos huecos seguidos con el mismo trabajo, en todas las metas y cantidades', () => {
  for (const meta of ['clientes', 'empleo', 'reclutar', 'conocer']) {
    for (let posts = 1; posts <= 5; posts++) {
      const p = armarSemana(base({ meta, posts }));
      assert.ok(sinSeguidos(p), `${meta} ${posts}: ${p.huecos.map((h) => h.trabajo)}`);
      assert.ok(p.huecos.filter((h) => h.trabajo === 'escribir').length <= 1);
      if (posts >= 2) assert.ok(p.huecos.some((h) => h.trabajo === 'creer'), `${meta} ${posts}`);
      if (meta === 'empleo' || meta === 'conocer') assert.ok(!p.huecos.some((h) => h.trabajo === 'escribir'));
    }
  }
});

test('los pilares rotan empezando por el menos usado', () => {
  const historial = [ficha('2026-12-08', 'creer', { pilar: 'flujo de caja' }), ficha('2026-12-10', 'recordar', { pilar: 'impuestos' })];
  const p = armarSemana(base({ historial }));
  assert.equal(p.huecos[0].pilar, 'nómina');
  assert.equal(new Set(p.huecos.map((h) => h.pilar)).size, 3);
});

test('las franjas alternan por hueco y cambian con la paridad de la semana', () => {
  const a = armarSemana(base());
  const b = armarSemana(base({ inicio: '2026-12-21' }));
  assert.notEqual(semanaIso(aFecha('2026-12-14')).semana % 2, semanaIso(aFecha('2026-12-21')).semana % 2);
  assert.notEqual(a.huecos[0].hora, a.huecos[1].hora);
  a.huecos.forEach((h, i) => assert.notEqual(h.hora, b.huecos[i].hora, `hueco ${i}`));
});

test('--franja-fija iguala todas las horas', () => {
  const p = armarSemana(base({ franjaFija: '08:30' }));
  assert.ok(p.huecos.every((h) => h.hora === '08:30'));
  assert.deepEqual(p.experimento.franjas, ['08:30']);
});

test('con 3 posts o más, un solo «encontrar» va como carrusel', () => {
  const p = armarSemana(base({ meta: 'conocer', posts: 5 }));
  assert.equal(p.huecos.filter((h) => h.formato === 'carrusel-pdf').length, 1);
  assert.equal(p.huecos.find((h) => h.formato === 'carrusel-pdf').trabajo, 'encontrar');
  assert.ok(armarSemana(base({ posts: 2 })).huecos.every((h) => h.formato === 'texto'));
});

test('arranques: 2 por hueco, sin repetir en la semana ni usar los de los últimos 14 días', () => {
  const historial = [ficha('2026-12-07', 'creer', { arranque: 'lado-a-lado' })];
  const p = armarSemana(base({ historial, posts: 5 }));
  const todos = p.huecos.flatMap((h) => h.arranques);
  assert.ok(p.huecos.every((h) => h.arranques.length === 2));
  assert.equal(new Set(todos).size, todos.length);
  assert.ok(!todos.includes('lado-a-lado'));
});

test('la ronda salta a quien tuvo interacción hace menos de 7 días y no repite en la semana', () => {
  const circulo = leerCirculo(readFileSync(CIRCULO, 'utf8'));
  assert.equal(circulo.length, 9);
  const p = armarSemana(base({ circulo, minutos: 10 }));
  assert.equal(p.comentarios_por_dia, 2);
  // Ana tuvo interacción el 2026-12-11: no puede salir antes del viernes 18.
  for (const d of ['lunes', 'martes', 'miércoles', 'jueves']) assert.ok(!p.ronda[d].some((x) => x.nombre === 'Ana Beltrán'), d);
  const nombres = Object.values(p.ronda).flat().map((x) => x.nombre);
  assert.equal(new Set(nombres).size, nombres.length);
  assert.equal(p.ronda.lunes[0].anillo, 'clientes posibles');
});

test('círculo mínimo (9) y 15 minutos: la ronda cubre los 5 días y no pide más gente', () => {
  const circulo = Array.from({ length: 9 }, (_, i) => ({ nombre: `Persona ${i}`, anillo: ['clientes posibles', 'colegas', 'voces'][i % 3], ultima: null }));
  const p = armarSemana(base({ circulo, minutos: 15 }));
  assert.equal(p.comentarios_por_dia, 2);
  for (const d of ['lunes', 'martes', 'miércoles', 'jueves', 'viernes']) assert.ok(p.ronda[d].length >= 1, d);
  assert.ok(!p.avisos.some((a) => /círculo|Agrega/.test(a)), p.avisos.join(' | '));
  const chico = armarSemana(base({ circulo: circulo.slice(0, 4), minutos: 15 }));
  assert.ok(chico.avisos.some((a) => /4 personas/.test(a)));
});

test('círculo vacío deja aviso [FALTA…]', () => {
  const p = armarSemana(base());
  assert.ok(p.avisos.some((a) => a.includes('[FALTA: tu círculo')));
  assert.deepEqual(p.ronda.lunes, []);
});

test('la ronda nunca pasa de 8 al día', () => {
  const circulo = Array.from({ length: 60 }, (_, i) => ({ nombre: `Persona ${String(i).padStart(2, '0')}`, anillo: ['clientes posibles', 'colegas', 'voces'][i % 3], ultima: null }));
  const p = armarSemana(base({ circulo, minutos: 120 }));
  assert.equal(p.comentarios_por_dia, 8);
  assert.ok(Object.values(p.ronda).every((d) => d.length === 8));
});

test('misma entrada, misma salida; y lee fichas de una carpeta de historial', () => {
  const dir = mkdtempSync(join(tmpdir(), 'historial-'));
  mkdirSync(join(dir, '2026-12-08-post-cuentas'));
  writeFileSync(join(dir, '2026-12-08-post-cuentas', 'ficha.json'), JSON.stringify(ficha('2026-12-08', 'creer', { pilar: 'flujo de caja' })));
  mkdirSync(join(dir, '2026-12-09-rota'));
  writeFileSync(join(dir, '2026-12-09-rota', 'ficha.json'), '{ esto no es json');
  const args = ['--posts', '3', '--meta', 'clientes', '--pilares', 'flujo de caja|impuestos|nómina', '--inicio', LUNES, '--historial', dir, '--circulo', CIRCULO, '--zona', 'America/Mexico_City', '--json'];
  const r1 = correr(args); const r2 = correr(args);
  assert.equal(r1.status, 0, r1.stderr);
  assert.equal(r1.stdout, r2.stdout);
  assert.notEqual(JSON.parse(r1.stdout).huecos[0].pilar, 'flujo de caja');
});

test('--salida escribe plan.json sin nombres y la ronda aparte en ronda.json', () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'plan-')), 'trabajo', `${LUNES}-plan-semana`);
  const r = correr(['--posts', '2', '--meta', 'empleo', '--pilares', 'logística|liderazgo', '--inicio', LUNES, '--circulo', CIRCULO, '--salida', dir]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(dir, 'plan.json')));
  const crudo = readFileSync(join(dir, 'plan.json'), 'utf8');
  const plan = JSON.parse(crudo);
  for (const k of ['semana', 'zona', 'experimento', 'huecos', 'avisos']) assert.ok(k in plan, k);
  assert.ok(!('ronda' in plan), 'plan.json se sube a git: no lleva la ronda');
  assert.equal(plan.ronda_en, 'ronda.json');
  const nombres = leerCirculo(readFileSync(CIRCULO, 'utf8')).map((p) => p.nombre);
  for (const n of nombres) assert.ok(!crudo.includes(n), `plan.json trae a ${n}`);
  const ronda = JSON.parse(readFileSync(join(dir, 'ronda.json'), 'utf8'));
  assert.equal(ronda.semana, plan.semana);
  assert.ok(Object.values(ronda.ronda).flat().length > 0);
  assert.ok(Object.values(ronda.ronda).flat().every((x) => nombres.includes(x.nombre)));
});

test('errores de uso: 6 posts, inicio que no es lunes, meta rara, --help', () => {
  assert.equal(correr(['--posts', '6', '--meta', 'clientes', '--inicio', LUNES]).status, 2);
  assert.equal(correr(['--posts', '3', '--meta', 'clientes', '--inicio', '2026-12-15']).status, 2);
  assert.equal(correr(['--posts', '3', '--meta', 'fama', '--inicio', LUNES]).status, 2);
  assert.equal(correr(['--help']).status, 0);
});

test('--hoy sin --inicio usa el lunes siguiente', () => {
  const r = correr(['--posts', '1', '--meta', 'clientes', '--hoy', '2026-12-12', '--json']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).inicio, LUNES);
});

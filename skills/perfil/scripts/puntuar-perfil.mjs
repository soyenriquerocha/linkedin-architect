#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// puntuar-perfil.mjs: suma la calificación de un perfil de LinkedIn con la rúbrica de assets/rubrica.json, ordena
// qué arreglar primero, compara antes y después, y mide los largos de los textos propuestos (titular y Acerca de).
// La calificación de cada criterio la pone Claude con evidencia; este script solo hace las cuentas. Sin red.
//
// Salida: 0 = ok · 1 = no pasa (criterio o nivel desconocido, o un texto supera un tope) · 2 = error de uso.

import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RUBRICA_POR_DEFECTO = join(AQUI, '..', 'assets', 'rubrica.json');

const AYUDA = `puntuar-perfil.mjs: cuentas de la rúbrica de perfil (10 criterios, 50 puntos).

Uso:
  node puntuar-perfil.mjs <evaluacion.json> [--json]
  node puntuar-perfil.mjs --antes <a.json> --despues <b.json> [--json]
  node puntuar-perfil.mjs --textos <propuesta.md> [--tope-titular 220] [--tope-acerca 2600] [--json]

evaluacion.json:
  { "criterios": { "titular": { "nivel": "a-medias", "evidencia": "…" }, … } }
  Niveles: no · a-medias · bien · sin-dato (no cuenta y baja el máximo).

propuesta.md: bloques «## Titular (sobria)», «## Titular (con prueba)» y «## Acerca de».

Opciones:
  --rubrica archivo   Otra rúbrica (por defecto assets/rubrica.json).
  --json              Salida en JSON.
  --help              Esta ayuda.

Salida: 0 = ok · 1 = no pasa · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Topes de la plataforma, a diciembre de 2026: titular 220 caracteres y Acerca de 2 600. Son hechos de LinkedIn:
// verifícalos en su ayuda oficial antes de cambiarlos (se pueden ajustar con --tope-titular y --tope-acerca).
export const TOPE_TITULAR = 220;
export const TOPE_ACERCA = 2600;
// Lo que se alcanza a leer del titular junto a un comentario o en una búsqueda. Es un margen conservador, no un
// dato oficial: por eso el script solo muestra el corte y la decisión la toman Claude y la persona.
export const VISTA_TITULAR = 70;
// Lo que cabe del Acerca de antes de «ver más», con margen.
export const ARRANQUE_ACERCA = 200;
// Cuerpo del Acerca de: entre uno y dos minutos de lectura. Alcanza para 2 o 3 pruebas sin volverse currículum.
export const CUERPO_ACERCA = [900, 1600];

const SEGMENTADOR = new Intl.Segmenter('es', { granularity: 'grapheme' });
function caracteres(s) { let n = 0; for (const _ of SEGMENTADOR.segment(s)) n++; return Math.max(n, s.length); }
function cortarEn(s, n) { const g = [...SEGMENTADOR.segment(s)].map((x) => x.segment); return [g.slice(0, n).join(''), g.slice(n).join('')]; }
const redondear = (x) => Math.round(x * 100) / 100;

// ---------------------------------------------------------------------------------------------------------------
// Cuentas
// ---------------------------------------------------------------------------------------------------------------

export function cargarRubrica(ruta = RUBRICA_POR_DEFECTO) { return JSON.parse(readFileSync(ruta, 'utf8')); }

export function puntuar(evaluacion, rubrica) {
  const errores = [];
  const criterios = (evaluacion && evaluacion.criterios) || {};
  const ids = new Set(rubrica.criterios.map((c) => c.id));
  for (const id of Object.keys(criterios)) if (!ids.has(id)) errores.push(`criterio desconocido «${id}»`);
  const filas = rubrica.criterios.map((c) => {
    const entrada = criterios[c.id];
    const nivel = entrada?.nivel ?? 'sin-dato';
    let obtenidos = null;
    if (nivel !== 'sin-dato') {
      if (!(nivel in rubrica.niveles)) errores.push(`nivel desconocido «${nivel}» en ${c.id}`);
      else obtenidos = redondear(c.puntos * rubrica.niveles[nivel]);
    }
    return {
      id: c.id, tramo: c.tramo, puntos: c.puntos, nivel, obtenidos,
      perdidos: obtenidos == null ? 0 : redondear(c.puntos - obtenidos),
      solo_persona: Boolean(c.solo_persona), evidencia: entrada?.evidencia ?? null,
      falta_evidencia: nivel !== 'sin-dato' && !entrada?.evidencia,
    };
  });
  const contados = filas.filter((f) => f.obtenidos != null);
  const total = redondear(contados.reduce((s, f) => s + f.obtenidos, 0));
  const maximo = contados.reduce((s, f) => s + f.puntos, 0);
  const orden = filas
    .map((f, i) => ({ ...f, i }))
    .filter((f) => f.perdidos > 0)
    .sort((a, b) => b.perdidos - a.perdidos || a.tramo - b.tramo || a.i - b.i)
    .map(({ id, perdidos, tramo, solo_persona }) => ({ id, perdidos, tramo, solo_persona }));
  return { total, maximo, sobre: rubrica.total, criterios: filas, orden, sin_dato: filas.filter((f) => f.nivel === 'sin-dato').map((f) => f.id), errores };
}

export function comparar(antes, despues) {
  const porId = Object.fromEntries(antes.criterios.map((c) => [c.id, c]));
  const filas = despues.criterios.map((d) => {
    const a = porId[d.id];
    const diff = a.obtenidos == null || d.obtenidos == null ? null : redondear(d.obtenidos - a.obtenidos);
    return { id: d.id, antes: a.obtenidos, despues: d.obtenidos, diferencia: diff, nivel_antes: a.nivel, nivel_despues: d.nivel };
  });
  return { antes: { total: antes.total, maximo: antes.maximo }, despues: { total: despues.total, maximo: despues.maximo }, diferencia: redondear(despues.total - antes.total), criterios: filas };
}

export function secciones(md) {
  const out = {};
  let actual = null;
  for (const linea of md.replace(/\r\n?/g, '\n').split('\n')) {
    const m = linea.match(/^##\s+(.+?)\s*$/);
    if (m) { actual = m[1].toLowerCase(); out[actual] = []; continue; }
    if (actual) out[actual].push(linea);
  }
  for (const k of Object.keys(out)) out[k] = out[k].join('\n').trim();
  return out;
}

export function medirTextos(md, op = {}) {
  const topeTitular = op.topeTitular ?? TOPE_TITULAR;
  const topeAcerca = op.topeAcerca ?? TOPE_ACERCA;
  const s = secciones(md);
  const hallazgos = [];
  const bloquea = (regla, detalle) => hallazgos.push({ nivel: 'bloquea', regla, detalle });
  const aviso = (regla, detalle) => hallazgos.push({ nivel: 'aviso', regla, detalle });
  const titulares = [];
  for (const nombre of ['titular (sobria)', 'titular (con prueba)']) {
    const t = s[nombre];
    if (t == null || !t) { aviso('falta', `no encontré «## ${nombre[0].toUpperCase() + nombre.slice(1)}»`); continue; }
    const texto = t.replace(/\s*\n\s*/g, ' ');
    const n = caracteres(texto);
    const [se_ve, se_corta] = cortarEn(texto, VISTA_TITULAR);
    titulares.push({ version: nombre.replace('titular ', '').replace(/[()]/g, ''), caracteres: n, se_ve, se_corta });
    if (n > topeTitular) bloquea('titular', `${nombre}: ${n} caracteres; el tope de LinkedIn es ${topeTitular}.`);
  }
  let acerca = null;
  const a = s['acerca de'];
  if (a == null || !a) aviso('falta', 'no encontré «## Acerca de»');
  else {
    const ps = a.split(/\n[ \t]*\n+/).map((p) => p.trim()).filter(Boolean);
    const total = caracteres(a);
    const arranque = caracteres(ps[0] || '');
    const cuerpo = caracteres(ps.slice(1).join('\n\n'));
    acerca = { caracteres: total, arranque, cuerpo };
    if (total > topeAcerca) bloquea('acerca', `Acerca de: ${total} caracteres; el tope de LinkedIn es ${topeAcerca}.`);
    if (arranque > ARRANQUE_ACERCA) bloquea('acerca-arranque', `el primer párrafo mide ${arranque}; antes de «ver más» caben ${ARRANQUE_ACERCA}.`);
    if (cuerpo < CUERPO_ACERCA[0] || cuerpo > CUERPO_ACERCA[1]) aviso('acerca-cuerpo', `el cuerpo mide ${cuerpo}; lo de casa es ${CUERPO_ACERCA[0]}-${CUERPO_ACERCA[1]}.`);
  }
  return { titulares, acerca, hallazgos };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------

function errorDeUso(msg) { process.stderr.write(`Error: ${msg}\nUsa --help para ver las opciones.\n`); process.exit(2); }
function leerJson(ruta) {
  if (!existsSync(ruta)) errorDeUso(`no existe «${ruta}».`);
  try { return JSON.parse(readFileSync(ruta, 'utf8')); } catch { errorDeUso(`«${ruta}» no es JSON válido.`); }
}

export function main(argv) {
  let json = false; let rubricaRuta = RUBRICA_POR_DEFECTO; let antes = null; let despues = null; let textos = null; let evaluacion = null;
  const op = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const sig = () => { if (i + 1 >= argv.length) errorDeUso(`${a} necesita un valor.`); return argv[++i]; };
    const entero = (v) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) errorDeUso(`${a} debe ser un entero positivo.`); return n; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--json') json = true;
    else if (a === '--rubrica') rubricaRuta = sig();
    else if (a === '--antes') antes = sig();
    else if (a === '--despues') despues = sig();
    else if (a === '--textos') textos = sig();
    else if (a === '--tope-titular') op.topeTitular = entero(sig());
    else if (a === '--tope-acerca') op.topeAcerca = entero(sig());
    else if (a.startsWith('--')) errorDeUso(`opción desconocida ${a}.`);
    else if (evaluacion == null) evaluacion = a;
    else errorDeUso(`sobra el argumento «${a}».`);
  }
  const salir = (obj, texto, codigo) => { process.stdout.write((json ? JSON.stringify(obj, null, 2) : texto) + '\n'); process.exit(codigo); };

  if (textos) {
    if (!existsSync(textos)) errorDeUso(`no existe «${textos}».`);
    const r = medirTextos(readFileSync(textos, 'utf8'), op);
    const nb = r.hallazgos.filter((h) => h.nivel === 'bloquea').length;
    const l = [`Textos del perfil: ${nb ? 'no pasa' : 'pasa'} · ${nb} bloquea · ${r.hallazgos.length - nb} avisos`];
    for (const t of r.titulares) l.push(`Titular (${t.version}): ${t.caracteres} car.\n  esto se ve: «${t.se_ve}»\n  esto se corta: «${t.se_corta}»`);
    if (r.acerca) l.push(`Acerca de: ${r.acerca.caracteres} car. · arranque ${r.acerca.arranque} · cuerpo ${r.acerca.cuerpo}`);
    for (const h of r.hallazgos) l.push(`  [${h.nivel}] ${h.regla}: ${h.detalle}`);
    salir(r, l.join('\n'), nb ? 1 : 0);
  }

  if (!existsSync(rubricaRuta)) errorDeUso(`no existe la rúbrica «${rubricaRuta}».`);
  const rubrica = leerJson(rubricaRuta);

  if (antes || despues) {
    if (!antes || !despues) errorDeUso('--antes y --despues van juntos.');
    const ra = puntuar(leerJson(antes), rubrica);
    const rd = puntuar(leerJson(despues), rubrica);
    const errores = [...ra.errores.map((e) => `antes: ${e}`), ...rd.errores.map((e) => `después: ${e}`)];
    const c = comparar(ra, rd);
    c.errores = errores;
    const l = [`Perfil: ${ra.total}/${ra.maximo} → ${rd.total}/${rd.maximo} (${c.diferencia >= 0 ? '+' : ''}${c.diferencia})`];
    for (const f of c.criterios) l.push(`  ${f.id}: ${f.antes ?? 'sin-dato'} → ${f.despues ?? 'sin-dato'}${f.diferencia ? ` (${f.diferencia > 0 ? '+' : ''}${f.diferencia})` : ''}`);
    for (const e of errores) l.push(`  [error] ${e}`);
    salir(c, l.join('\n'), errores.length ? 1 : 0);
  }

  if (!evaluacion) errorDeUso('falta evaluacion.json (o usa --antes/--despues, o --textos).');
  const r = puntuar(leerJson(evaluacion), rubrica);
  const l = [`Perfil: ${r.total} de ${r.maximo}${r.maximo !== r.sobre ? ` (sobre ${r.maximo}; ${r.sin_dato.length} sin dato)` : ''}`];
  l.push('Orden de arreglo:');
  r.orden.forEach((o, i) => l.push(`  ${i + 1}. ${o.id} · pierde ${o.perdidos} · tramo ${o.tramo}${o.solo_persona ? ' · tarea tuya' : ''}`));
  if (r.sin_dato.length) l.push(`Sin dato: ${r.sin_dato.join(', ')}`);
  for (const f of r.criterios.filter((x) => x.falta_evidencia)) l.push(`  [aviso] ${f.id}: calificado sin evidencia`);
  for (const e of r.errores) l.push(`  [error] ${e}`);
  salir(r, l.join('\n'), r.errores.length ? 1 : 0);
}

// Se compara la ruta real de los dos lados: si el script se corre por un enlace simbólico (~/.claude enlazado, un
// proyecto en Dropbox), argv trae la ruta del enlace y el módulo la real; sin realpath no correría nada y saldría con 0.
const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) main(process.argv.slice(2));

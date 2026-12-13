#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// comentario.mjs: revisa un comentario para un post ajeno de LinkedIn antes de entregarlo: largo, mínimo de
// palabras, apertura vacía, emoji al inicio, enlaces, cuántas preguntas trae y cuánto repite el post (eco).
// Solo librería estándar de Node >= 20, sin red.
//
// Salida: 0 = sin bloqueos · 1 = algo bloquea · 2 = error de uso.

import { readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AYUDA = `comentario.mjs: revisa un comentario para un post ajeno de LinkedIn.

Uso:
  node comentario.mjs --post <archivo> --comentario <archivo> [--jugada id] [--tope 350] [--json]

Opciones:
  --post archivo         Texto del post ajeno (pegado por la persona).
  --comentario archivo   Tu comentario («-» lo lee de la entrada).
  --jugada id            sumar-caso | pregunta-de-oficio | matiz | recurso | traduccion | reconocimiento-concreto
  --tope N               Caracteres máximos (por defecto 350).
  --json                 Salida en JSON.
  --help                 Esta ayuda.

Salida: 0 = sin bloqueos · 1 = algo bloquea · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Las 6 jugadas de la skill comentar (references/jugadas.md).
export const JUGADAS = ['sumar-caso', 'pregunta-de-oficio', 'matiz', 'recurso', 'traduccion', 'reconocimiento-concreto'];
// Tope de casa: con más de 350 caracteres el comentario ya es un post; mejor publícalo tú y cita la idea.
export const TOPE = 350;
// Con menos de 8 palabras casi nunca cabe algo propio; la excepción es reconocer un logro con un detalle exacto.
export const MIN_PALABRAS = 8;
// Eco alto: si 6 de cada 10 palabras con sentido ya estaban en el post, el comentario no agrega nada.
export const ECO_ALTO = 0.6;
// Eco bajo: si ni una de cada doce palabras con sentido toca el post, parece un comentario genérico que sirve
// para cualquier publicación.
export const ECO_BAJO = 0.08;
// Con menos de 6 palabras de contenido la fracción salta demasiado (una palabra mueve 17 puntos): no se calcula.
export const MIN_CONTENIDO_ECO = 6;
// Una palabra de contenido tiene 4 letras o más: así se van artículos, preposiciones y pronombres cortos sin
// necesitar una lista larga.
const MIN_LETRAS_CONTENIDO = 4;

// Aperturas vacías (8): frases que sirven para cualquier post y no dicen que lo leíste. Se comparan sin acentos.
export const APERTURAS_VACIAS = [
  'gran post', 'totalmente de acuerdo', 'muy interesante', 'excelente aporte', 'gracias por compartir',
  'me encanta', '100 %', 'asi es',
];

// Palabras vacías de 4 letras o más (las de menos ya las saca MIN_LETRAS_CONTENIDO). Lista propia de 40.
const VACIAS = new Set([
  'para', 'pero', 'como', 'esto', 'esta', 'este', 'estos', 'estas', 'porque', 'cuando', 'donde', 'desde', 'hasta',
  'sobre', 'entre', 'tambien', 'ellos', 'todo', 'toda', 'todos', 'todas', 'algo', 'cada', 'otra', 'otro', 'otros',
  'mismo', 'misma', 'solo', 'sino', 'aunque', 'luego', 'tiene', 'tienen', 'hace', 'hacer', 'puede', 'pueden',
  'creo', 'gracias',
]);

// ---------------------------------------------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------------------------------------------

const SEGMENTADOR = new Intl.Segmenter('es', { granularity: 'grapheme' });
function caracteres(s) { let n = 0; for (const _ of SEGMENTADOR.segment(s)) n++; return Math.max(n, s.length); }
const sinAcentos = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function palabras(s) { return s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []; }
function contenido(s) {
  return palabras(s).map(sinAcentos).filter((p) => p.length >= MIN_LETRAS_CONTENIDO && !VACIAS.has(p) && !/^\d+$/.test(p));
}
const EMOJI_INICIO = /^\s*\p{RGI_Emoji}/v;
const ENLACE = /\bhttps?:\/\/\S+|\bwww\.\S+|\b[\p{L}\p{N}-]+\.(?:com|mx|co|io|net|org|ai|lat)(?:\/\S*)?\b/iu;

// Raíz simple para el eco: sin plural (-es, -s) y con las 5 primeras letras, para que «proveedores» y «proveedor»
// o «facturas» y «facturación» cuenten como la misma palabra. 5 letras distinguen casi todas las palabras de
// contenido del español sin necesitar un lematizador; con 4, «cliente» y «clima» chocarían.
const LETRAS_RAIZ = 5;
export function raiz(p) {
  let r = p;
  if (r.length > 5 && r.endsWith('es')) r = r.slice(0, -2);
  else if (r.length > 4 && r.endsWith('s')) r = r.slice(0, -1);
  return r.slice(0, LETRAS_RAIZ);
}

export function eco(post, comentario) {
  const delPost = new Set(contenido(post).map(raiz));
  const delComentario = contenido(comentario).map(raiz);
  if (delComentario.length < MIN_CONTENIDO_ECO) return null;
  const repetidas = delComentario.filter((p) => delPost.has(p)).length;
  return Math.round((repetidas / delComentario.length) * 100) / 100;
}

export function revisarComentario(post, comentario, op = {}) {
  const tope = op.tope ?? TOPE;
  const jugada = op.jugada ?? null;
  const hallazgos = [];
  const bloquea = (regla, detalle) => hallazgos.push({ nivel: 'bloquea', regla, detalle });
  const aviso = (regla, detalle) => hallazgos.push({ nivel: 'aviso', regla, detalle });
  const texto = comentario.trim();
  const n = caracteres(texto);
  const nPalabras = palabras(texto).length;

  if (n > tope) bloquea('largo', `${n} caracteres; el tope es ${tope}. Si necesitas más, es un post tuyo.`);
  if (nPalabras < MIN_PALABRAS && jugada !== 'reconocimiento-concreto') {
    bloquea('minimo', `${nPalabras} palabras; con menos de ${MIN_PALABRAS} no cabe nada propio.`);
  }
  const inicio = sinAcentos(texto).replace(/^[\s¡¿"«“'(-]+/u, '').replace(/100\s*%/u, '100 %');
  const vacia = APERTURAS_VACIAS.find((a) => inicio.startsWith(a));
  if (vacia) bloquea('apertura', `empieza con «${vacia}»: sirve para cualquier post. Arranca con lo tuyo.`);
  if (EMOJI_INICIO.test(texto)) bloquea('emoji', 'empieza con un emoji: arranca con palabras.');
  const enlace = texto.match(ENLACE);
  if (enlace) bloquea('enlace', `trae un enlace (${enlace[0]}): en un post ajeno se lee como autopromoción.`);
  const preguntas = (texto.match(/\?/g) || []).length;
  if (preguntas > 1) bloquea('preguntas', `${preguntas} preguntas; deja una sola.`);

  const e = eco(post, texto);
  if (e != null && e >= ECO_ALTO) bloquea('eco', `${Math.round(e * 100)} % de tus palabras con sentido ya estaban en el post: repite en vez de sumar.`);
  else if (e != null && e < ECO_BAJO) aviso('eco', `solo ${Math.round(e * 100)} % toca el post: podría ir en cualquier publicación.`);

  return { caracteres: n, palabras: nPalabras, jugada, preguntas, eco: e, hallazgos };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------

function errorDeUso(msg) { process.stderr.write(`Error: ${msg}\nUsa --help para ver las opciones.\n`); process.exit(2); }

export function main(argv) {
  let post = null; let com = null; let json = false; const op = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const sig = () => { if (i + 1 >= argv.length) errorDeUso(`${a} necesita un valor.`); return argv[++i]; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--json') json = true;
    else if (a === '--post') post = sig();
    else if (a === '--comentario') com = sig();
    else if (a === '--jugada') { op.jugada = sig(); if (!JUGADAS.includes(op.jugada)) errorDeUso(`jugada desconocida «${op.jugada}». Usa: ${JUGADAS.join(', ')}.`); }
    else if (a === '--tope') { op.tope = Number(sig()); if (!Number.isInteger(op.tope) || op.tope <= 0) errorDeUso('--tope debe ser un entero positivo.'); }
    else errorDeUso(`argumento desconocido «${a}».`);
  }
  if (!post) errorDeUso('falta --post (el texto del post ajeno).');
  if (!com) errorDeUso('falta --comentario.');
  const leer = (f) => { try { return f === '-' ? readFileSync(0, 'utf8') : readFileSync(f, 'utf8'); } catch { errorDeUso(`no pude leer «${f}».`); } };
  const textoPost = leer(post);
  const textoCom = leer(com);
  if (!textoCom.trim()) errorDeUso('el comentario está vacío.');

  const r = revisarComentario(textoPost, textoCom, op);
  const nBloquea = r.hallazgos.filter((h) => h.nivel === 'bloquea').length;
  if (json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    const l = [`Comentario: ${nBloquea ? 'no pasa' : 'pasa'} · ${r.caracteres} caracteres · ${r.palabras} palabras · eco ${r.eco == null ? 'sin calcular' : Math.round(r.eco * 100) + ' %'}${r.jugada ? ' · jugada ' + r.jugada : ''}`];
    for (const h of r.hallazgos) l.push(`  [${h.nivel}] ${h.regla}: ${h.detalle}`);
    process.stdout.write(l.join('\n') + '\n');
  }
  process.exit(nBloquea ? 1 : 0);
}

// Se compara la ruta real de los dos lados: si el script se corre por un enlace simbólico (~/.claude enlazado, un
// proyecto en Dropbox), argv trae la ruta del enlace y el módulo la real; sin realpath no correría nada y saldría con 0.
const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) main(process.argv.slice(2));

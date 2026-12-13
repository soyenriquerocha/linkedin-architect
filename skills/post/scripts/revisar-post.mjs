#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// revisar-post.mjs: mide un borrador de post de LinkedIn antes de entregarlo (largo, corte del «…ver más»,
// hashtags, enlaces, emojis, restos de formato, cierre y anzuelos). No juzga si el post es bueno: revisa lo que se
// puede contar. Solo librería estándar de Node >= 20, sin red.
//
// Salida: 0 = sin bloqueos · 1 = algo bloquea · 2 = error de uso.

import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AYUDA = `revisar-post.mjs: revisa un borrador de post de LinkedIn.

Uso:
  node revisar-post.mjs <archivo|-> [opciones]

Opciones:
  --talla corta|media|larga   Talla pedida (si no la das, se deduce del largo).
  --corte N                   Caracteres máximos del arranque (por defecto 120).
  --max-hashtags N            Hashtags permitidos, solo al final (por defecto 2).
  --max-emojis N              Emojis antes de avisar (por defecto 2, o el máximo de tu huella si es mayor).
  --huella archivo            memoria/huella.json, para respetar tu costumbre de emojis.
  --permitir-enlace           No bloquea por un enlace en el cuerpo.
  --tope N                    Tope de casa en caracteres (por defecto 2800; nunca más de 3000).
  --json                      Salida en JSON.
  --help                      Esta ayuda.

Salida: 0 = sin bloqueos · 1 = algo bloquea · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Tope de LinkedIn para el texto de un post, a diciembre de 2026. Es un hecho de plataforma: verifícalo en la
// ayuda oficial antes de cambiarlo.
export const LIMITE_PLATAFORMA = 3000;
// Tope de casa: 200 caracteres de margen para lo que se agrega al pegar (una mención, un renglón más).
export const TOPE_CASA = 2800;
// Tallas en caracteres. A unas 200 palabras por minuto son más o menos 35 s, 70 s y 110 s de lectura. Salirse del
// rango de la talla pedida es aviso, no bloqueo: el largo lo decide la idea.
export const TALLAS = { corta: [350, 700], media: [700, 1400], larga: [1400, 2200] };
// Corte de casa: el arranque cabe en 2 renglones y 120 caracteres. LinkedIn corta el texto en el feed a los pocos
// renglones y el punto exacto cambia según la pantalla; 120 es un margen conservador para la pantalla más angosta,
// no una medida oficial.
export const CORTE = 120;
export const CORTE_RENGLONES = 2;
// Más de dos hashtags se leen como relleno; en medio del texto cortan la lectura.
export const MAX_HASHTAGS = 2;
// Dos emojis por post es la costumbre de casa; si la huella de la persona dice que usa más, manda la huella.
export const MAX_EMOJIS = 2;
// Un párrafo de más de 280 caracteres son unos 6 renglones en teléfono: ya cuesta leerlo.
export const PARED = 280;

// Verbos en imperativo (tú y usted) con los que suele arrancar una instrucción de cierre. Lista corta y propia:
// basta para distinguir «pruébalo mañana» de una afirmación.
const IMPERATIVOS = [
  'prueba', 'pruebe', 'pruébalo', 'pruébala', 'revisa', 'revise', 'guarda', 'guarde', 'guárdalo', 'cuéntame',
  'cuénteme', 'escríbeme', 'escríbame', 'mira', 'mire', 'haz', 'haga', 'empieza', 'empiece', 'anota', 'anote',
  'copia', 'copie', 'usa', 'use', 'pregúntate', 'pregúntese', 'calcula', 'calcule', 'busca', 'busque', 'deja',
  'deje', 'agenda', 'agende', 'manda', 'mande', 'elige', 'elija', 'piensa', 'piense',
];

// Anzuelos de interacción: pedir la reacción en vez de ganarla. Escritos para este repo.
const ANZUELOS = [
  /\bcomenta(?:d|r)?\s+["«“'][^"»”']{1,25}["»”']/iu,
  /\bescribe\s+["«“'][^"»”']{1,25}["»”']\s+(?:en|abajo|aqu[ií])/iu,
  /\bdale\s+(?:like|me\s+gusta|un\s+like|corazón)/iu,
  /\b(?:repostea|comp[aá]rtelo|comparte\s+(?:esto|este\s+post))\s+si\b/iu,
  /\bs[ií]gueme\s+para\s+(?:m[aá]s|no\s+perderte)/iu,
  /\betiqueta\s+a\s+(?:alguien|un[ao]?\s|quien)/iu,
  /\breacciona\s+con\b/iu,
];

// ---------------------------------------------------------------------------------------------------------------
// Utilidades de texto
// ---------------------------------------------------------------------------------------------------------------

const SEGMENTADOR = new Intl.Segmenter('es', { granularity: 'grapheme' });
// Caracteres que ve una persona (un emoji compuesto cuenta 1).
export function grafemas(s) { let n = 0; for (const _ of SEGMENTADOR.segment(s)) n++; return n; }
// Para el tope de plataforma se usa el mayor entre grafemas y unidades UTF-16: es el conteo más estricto.
export function caracteres(s) { return Math.max(grafemas(s), s.length); }
export function parrafos(s) {
  return s.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/).map((p) => p.trim()).filter(Boolean);
}
const EMOJI_RE = /\p{RGI_Emoji}/gv;
export function contarEmojis(s) { return (s.match(EMOJI_RE) || []).length; }
// Un hashtag lleva al menos una letra: «#1» o «#2026» es un número (un ranking, un año), no una etiqueta.
const HASHTAG_RE = /(?<![\p{L}\p{N}_&/])#[\p{N}_]*\p{L}[\p{L}\p{N}_]*/gu;
const ENLACE_RE = /\bhttps?:\/\/\S+|\bwww\.[^\s]+/giu;
const MENCION_RE = /(?<![\p{L}\p{N}_.])@[\p{L}\p{N}_][\p{L}\p{N}_.-]*/gu;
const FALTA_RE = /\[FALTA:[^\]]*\]/gu;
const sinAcentos = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function frasesDe(parrafo) {
  return parrafo.split(/(?<=[.!?…])\s+|\n+/u).map((f) => f.trim()).filter(Boolean);
}

export function tipoDeCierre(texto) {
  const ps = parrafos(texto).filter((p) => p.replace(HASHTAG_RE, '').trim());
  if (!ps.length) return 'ninguno';
  const ultimo = ps[ps.length - 1].replace(HASHTAG_RE, '').trim();
  const frases = frasesDe(ultimo);
  const pregunta = frases.some((f) => f.includes('?'));
  const instruccion = frases.some((f) => {
    const limpia = f.replace(/^[¿¡"«“'(\s-]+/u, '');
    const primera = sinAcentos(limpia.split(/[\s,.:;!?]+/u)[0] || '');
    return IMPERATIVOS.some((v) => sinAcentos(v) === primera);
  });
  if (pregunta && instruccion) return 'ambas';
  if (pregunta) return 'pregunta';
  if (instruccion) return 'instruccion';
  return 'ninguno';
}

// Preguntas en el último párrafo con texto. Tope de casa: 1 (ver arriba, en revisar).
export const PREGUNTAS_CIERRE_MAX = 1;
export function preguntasDelCierre(texto) {
  const ps = parrafos(texto).filter((p) => p.replace(HASHTAG_RE, '').trim());
  if (!ps.length) return 0;
  return (ps[ps.length - 1].match(/\?/gu) || []).length;
}

export function emojisDeHuella(h, texto) {
  if (Number.isFinite(Number(h?.emojis_max_por_texto))) return Number(h.emojis_max_por_texto);
  const tasa = Number(h?.emojis_max);
  if (!Number.isFinite(tasa)) return 0;
  const palabras = String(texto).split(/\s+/u).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return Math.floor((tasa * palabras) / 100);
}

export function tallaDe(n) {
  for (const [t, [min, max]] of Object.entries(TALLAS)) if (n >= min && n <= max) return t;
  if (n < TALLAS.corta[0]) return 'menor-que-corta';
  return 'mayor-que-larga';
}

// ---------------------------------------------------------------------------------------------------------------
// Revisión
// ---------------------------------------------------------------------------------------------------------------

export function revisar(texto, op = {}) {
  const corte = op.corte ?? CORTE;
  const maxHashtags = op.maxHashtags ?? MAX_HASHTAGS;
  const maxEmojis = Math.max(op.maxEmojis ?? MAX_EMOJIS, op.emojisHuella ?? 0);
  const tope = op.tope ?? TOPE_CASA;
  const hallazgos = [];
  const bloquea = (regla, detalle) => hallazgos.push({ nivel: 'bloquea', regla, detalle });
  const aviso = (regla, detalle) => hallazgos.push({ nivel: 'aviso', regla, detalle });

  const limpio = texto.replace(/\r\n?/g, '\n').trim();
  const n = caracteres(limpio);
  const ps = parrafos(limpio);

  if (n > tope) bloquea('largo', `${n} caracteres; el tope es ${tope}. Corta ${n - tope}.`);
  const talla = tallaDe(n);
  if (op.talla) {
    const [min, max] = TALLAS[op.talla];
    if (n < min || n > max) aviso('talla', `pediste talla ${op.talla} (${min}-${max}) y mide ${n}.`);
  } else if (talla === 'menor-que-corta') {
    aviso('talla', `mide ${n}: queda por debajo de la talla corta (${TALLAS.corta[0]}).`);
  }

  const arranque = ps[0] || '';
  const arranqueCar = caracteres(arranque);
  const arranqueRen = arranque ? arranque.split('\n').length : 0;
  if (arranqueCar > corte) bloquea('arranque', `el arranque mide ${arranqueCar} caracteres; cabe hasta ${corte} antes del corte.`);
  if (arranqueRen > CORTE_RENGLONES) bloquea('arranque', `el arranque ocupa ${arranqueRen} renglones; caben ${CORTE_RENGLONES}.`);

  const hashtags = limpio.match(HASHTAG_RE) || [];
  if (hashtags.length > maxHashtags) bloquea('hashtags', `${hashtags.length} hashtags; máximo ${maxHashtags}, al final.`);
  if (hashtags.length && ps.length) {
    const fuera = ps.slice(0, -1).some((p) => (p.match(HASHTAG_RE) || []).length > 0);
    if (fuera) aviso('hashtags', 'hay hashtags fuera del último párrafo; muévelos al final.');
  }

  const enlaces = limpio.match(ENLACE_RE) || [];
  if (enlaces.length && !op.permitirEnlace) {
    bloquea('enlace', `enlace en el cuerpo (${enlaces[0]}). Ponlo en el primer comentario.`);
  }

  const emojis = contarEmojis(limpio);
  if (emojis > maxEmojis) aviso('emojis', `${emojis} emojis; tu tope es ${maxEmojis}.`);

  if (/[\u{1D400}-\u{1D7FF}]/u.test(limpio)) bloquea('formato', 'letras de «negrita falsa» (símbolos matemáticos): escríbelas normales.');
  if (/\*\*[^*\n]+\*\*|__[^_\n]+__/u.test(limpio)) bloquea('formato', 'restos de markdown (**…** o __…__): LinkedIn no los convierte.');
  if (/^#{1,6}\s/mu.test(limpio)) bloquea('formato', 'un renglón empieza con «# »: es un título de markdown.');
  if (/`[^`\n]+`/u.test(limpio)) bloquea('formato', 'acentos graves de código (`…`): quítalos.');

  ps.forEach((p, i) => {
    const c = caracteres(p);
    if (c > PARED) aviso('pared', `el párrafo ${i + 1} mide ${c} caracteres; pártelo (más de ${PARED} cansa en teléfono).`);
  });

  const cierre = tipoDeCierre(limpio);
  // Regla de casa: proponer algo y preguntar cómo le fue al lector («Pruébalo. ¿Qué encontraste?») es una sola
  // invitación, así que «ambas» no avisa. Lo que avisa es más de una pregunta en el último párrafo: con dos o más,
  // el lector no sabe cuál contestar.
  const preguntasCierre = preguntasDelCierre(limpio);
  if (preguntasCierre > PREGUNTAS_CIERRE_MAX) aviso('cierre', `el cierre hace ${preguntasCierre} preguntas: deja una (con más, nadie sabe cuál contestar).`);
  if (cierre === 'ninguno') aviso('cierre', 'el cierre no invita a nada: considera una propuesta o una pregunta.');

  for (const re of ANZUELOS) {
    const m = limpio.match(re);
    if (m) { bloquea('anzuelo', `pide la reacción («${m[0]}»): gánala con el contenido.`); break; }
  }

  const menciones = limpio.match(MENCION_RE) || [];
  if (menciones.length) aviso('menciones', `${menciones.join(', ')}: las menciones se hacen a mano al pegar en LinkedIn.`);

  const faltas = limpio.match(FALTA_RE) || [];
  if (faltas.length) aviso('faltas', `quedan ${faltas.length} datos por llenar: ${faltas.join(' · ')}`);

  return {
    caracteres: n,
    talla,
    talla_pedida: op.talla ?? null,
    arranque: { caracteres: arranqueCar, renglones: arranqueRen },
    hashtags: hashtags.length,
    emojis,
    enlaces: enlaces.length,
    cierre,
    faltas,
    hallazgos,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------

function errorDeUso(msg) { process.stderr.write(`Error: ${msg}\nUsa --help para ver las opciones.\n`); process.exit(2); }

function entero(v, nombre) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) errorDeUso(`${nombre} debe ser un entero positivo (recibí «${v}»).`);
  return n;
}

export function main(argv) {
  const op = {};
  let archivo = null;
  let json = false;
  let huella = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const sig = () => { if (i + 1 >= argv.length) errorDeUso(`${a} necesita un valor.`); return argv[++i]; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--json') json = true;
    else if (a === '--talla') { op.talla = sig(); if (!TALLAS[op.talla]) errorDeUso(`talla desconocida «${op.talla}» (usa corta, media o larga).`); }
    else if (a === '--corte') op.corte = entero(sig(), '--corte');
    else if (a === '--max-hashtags') op.maxHashtags = entero(sig(), '--max-hashtags');
    else if (a === '--max-emojis') op.maxEmojis = entero(sig(), '--max-emojis');
    else if (a === '--huella') huella = sig();
    else if (a === '--permitir-enlace') op.permitirEnlace = true;
    else if (a === '--tope') { op.tope = entero(sig(), '--tope'); if (op.tope > LIMITE_PLATAFORMA) errorDeUso(`--tope no puede pasar el límite de la plataforma (${LIMITE_PLATAFORMA}).`); }
    else if (a.startsWith('--')) errorDeUso(`opción desconocida ${a}.`);
    else if (archivo == null) archivo = a;
    else errorDeUso(`sobra el argumento «${a}».`);
  }
  if (archivo == null) errorDeUso('falta el archivo del borrador (o «-» para leer de la entrada).');
  let texto;
  try { texto = archivo === '-' ? readFileSync(0, 'utf8') : readFileSync(archivo, 'utf8'); }
  catch { errorDeUso(`no pude leer «${archivo}».`); }
  if (huella) {
    if (!existsSync(huella)) errorDeUso(`no existe la huella «${huella}».`);
    let h;
    try { h = JSON.parse(readFileSync(huella, 'utf8')); }
    catch { errorDeUso(`la huella «${huella}» no es JSON válido.`); }
    op.huella = h;
  }
  if (!texto.trim()) errorDeUso('el borrador está vacío.');
  if (op.huella) {
    // El tope de emojis es un conteo por post. Huellas nuevas traen emojis_max_por_texto; en las viejas solo está
    // emojis_max (tasa por 100 palabras) y se convierte al largo de este borrador.
    op.emojisHuella = emojisDeHuella(op.huella, texto);
    delete op.huella;
  }

  const r = revisar(texto, op);
  const nBloquea = r.hallazgos.filter((h) => h.nivel === 'bloquea').length;
  const nAvisos = r.hallazgos.length - nBloquea;
  if (json) {
    process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  } else {
    const l = [];
    l.push(`Post: ${nBloquea ? 'no pasa' : 'pasa'} · ${nBloquea} bloquea · ${nAvisos} avisos`);
    l.push(`Caracteres: ${r.caracteres} (talla ${r.talla}${r.talla_pedida ? `, pedida ${r.talla_pedida}` : ''}) · arranque ${r.arranque.caracteres} car. en ${r.arranque.renglones} renglón(es)`);
    l.push(`Hashtags: ${r.hashtags} · emojis: ${r.emojis} · enlaces: ${r.enlaces} · cierre: ${r.cierre}`);
    for (const h of r.hallazgos) l.push(`  [${h.nivel}] ${h.regla}: ${h.detalle}`);
    process.stdout.write(l.join('\n') + '\n');
  }
  process.exit(nBloquea ? 1 : 0);
}

// Se compara la ruta real de los dos lados: si el script se corre por un enlace simbólico (~/.claude enlazado, un
// proyecto en Dropbox), argv trae la ruta del enlace y el módulo la real; sin realpath no correría nada y saldría con 0.
const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) main(process.argv.slice(2));

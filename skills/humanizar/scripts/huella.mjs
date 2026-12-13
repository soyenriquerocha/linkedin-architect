#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// huella.mjs: mide la voz de una persona a partir de textos suyos (largo de frase, trato, emojis, signos, giros
// que repite, cómo arranca) y la guarda en memoria/huella.json. medir.mjs compara cada borrador contra esa huella.
// Node 20 o más, sin red.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// <texto-comun v1>
// Funciones de texto compartidas. Este bloque se copia byte a byte en cada script que lo necesita (cada skill
// viaja sola, sin imports entre skills) y un test comprueba que todas las copias sean iguales.
const SEGMENTADOR_GRAFEMAS = new Intl.Segmenter("es", { granularity: "grapheme" });
// Cuántos caracteres ve una persona: un emoji compuesto (familia, bandera, tono de piel) cuenta 1.
export function grafemas(s) {
  let n = 0;
  for (const _ of SEGMENTADOR_GRAFEMAS.segment(String(s))) n++;
  return n;
}
// Unidades UTF-16 (lo que cuenta mucho software). Para topes de plataforma se usa el mayor de los dos conteos.
export function unidades(s) {
  return String(s).length;
}
const RE_PALABRA = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
export function palabras(s) {
  return String(s).match(RE_PALABRA) ?? [];
}
// Abreviaturas que terminan en punto sin cerrar la frase (en minúsculas y sin acentos).
const ABREVIATURAS = new Set(["sr", "sra", "srta", "dr", "dra", "lic", "ing", "arq", "mtro", "mtra", "etc", "p", "ej", "ee", "uu", "av", "pag", "num", "aprox", "cia"]);
export function frases(s) {
  const salida = [];
  for (const renglon of String(s).split(/\n/)) {
    let acumulado = "";
    for (const pieza of renglon.split(/(?<=[.!?…])\s+/u)) {
      acumulado = acumulado ? acumulado + " " + pieza : pieza;
      const final = acumulado.match(/([\p{L}]+)\.$/u);
      if (final && ABREVIATURAS.has(sinAcentos(final[1]))) continue;
      if (/[\p{L}\p{N}]/u.test(acumulado)) salida.push(acumulado.trim());
      acumulado = "";
    }
    if (acumulado && /[\p{L}\p{N}]/u.test(acumulado)) salida.push(acumulado.trim());
  }
  return salida;
}
export function parrafos(s) {
  return String(s).split(/\n[\t ]*\n/).map((p) => p.trim()).filter(Boolean);
}
export function sinAcentos(s) {
  return String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
export function percentil(nums, p) {
  const v = [...nums].filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const pos = (v.length - 1) * (p / 100);
  const bajo = Math.floor(pos);
  const alto = Math.ceil(pos);
  return v[bajo] + (v[alto] - v[bajo]) * (pos - bajo);
}
export function mediana(nums) {
  return percentil(nums, 50);
}
// </texto-comun>

// Con menos de 2 textos o 150 palabras en total, los percentiles no significan nada: se avisa y no se escribe.
const MIN_TEXTOS = 2;
const MIN_PALABRAS_TOTAL = 150;
// Giros: secuencias de 2 a 4 palabras que aparecen en 2 textos o más. Se guardan las 12 más repetidas: más que eso
// ya mezcla muletillas de la persona con frases comunes del idioma.
const GIRO_MIN = 2;
const GIRO_MAX = 4;
const GIRO_TEXTOS = 2;
const GIROS_GUARDADOS = 12;
// Palabras vacías: un giro hecho solo de estas («de la», «que en el») no dice nada de la voz de nadie.
const VACIAS = new Set(("a al algo ante con contra de del desde donde e el ella ellas ellos en entre era es esa ese eso esta este esto " +
  "fue ha hay la las le les lo los mas me mi muy no nos o para pero por porque que se si sin sobre su sus te tu un una uno unos unas " +
  "y ya yo como cuando tambien todo todos solo asi hace hasta ni").split(" "));
const RE_EMOJI = /\p{RGI_Emoji}/gv;
const TU = new Set(["tu", "tus", "te", "ti", "contigo", "tienes", "puedes", "quieres", "sabes", "haces", "eres"]);
const USTED = new Set(["usted", "escriba", "llame", "revise", "considere", "digame", "cuenteme"]);
const VOS = new Set(["vos", "tenes", "podes", "queres", "sos", "decime", "contame"]);
const PRIMERA = new Set(["yo", "me", "mi", "mis", "conmigo", "nosotros", "nosotras", "nuestro", "nuestra", "nuestros", "nuestras", "nos"]);

const redondear = (x, d = 2) => (x == null ? null : Number(x.toFixed(d)));

export function giros(textos) {
  const porGiro = new Map();
  textos.forEach((texto, idx) => {
    const originales = palabras(texto);
    const ps = originales.map(sinAcentos);
    for (let n = GIRO_MIN; n <= GIRO_MAX; n++) {
      for (let i = 0; i + n <= ps.length; i++) {
        const trozo = ps.slice(i, i + n);
        if (trozo.every((w) => VACIAS.has(w) || /^\d+$/.test(w))) continue;
        const clave = trozo.join(" ");
        // Se compara sin tildes («manana» = «mañana»), pero se muestra como lo escribió la persona la primera vez.
        const g = porGiro.get(clave) ?? { texto: clave, forma: originales.slice(i, i + n).join(" ").toLowerCase(), veces: 0, textos: new Set() };
        g.veces++;
        g.textos.add(idx);
        porGiro.set(clave, g);
      }
    }
  });
  const candidatos = [...porGiro.values()].filter((g) => g.textos.size >= GIRO_TEXTOS);
  // Si un giro corto solo aparece dentro de uno largo con las mismas veces, se queda el largo.
  const utiles = candidatos.filter((g) => !candidatos.some((o) => o !== g && o.veces === g.veces && o.texto.length > g.texto.length && ` ${o.texto} `.includes(` ${g.texto} `)));
  return utiles
    .sort((a, b) => b.veces - a.veces || b.texto.split(" ").length - a.texto.split(" ").length || a.texto.localeCompare(b.texto))
    .slice(0, GIROS_GUARDADOS)
    .map((g) => ({ texto: g.forma, veces: g.veces }));
}

// Fecha AAAA-MM-DD que existe en el calendario (2026-13-45 o 2026-02-30 no pasan).
function fechaReal(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// Dos textos iguales (el mismo archivo dos veces, o el mismo post pegado de nuevo) cuentan como uno: si no, cada frase
// sale como «giro que repites» y el mínimo de textos se cumple con trampa. Se comparan sin tildes ni espacios extra.
export function textosDistintos(textos) {
  const vistos = new Set();
  return textos.filter((t) => {
    const clave = sinAcentos(t).replace(/\s+/g, " ").trim();
    if (!clave || vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

export function calcularHuella(todos, hoy) {
  const textos = textosDistintos(todos);
  const repetidos = todos.length - textos.length;
  const total = textos.reduce((a, t) => a + palabras(t).length, 0);
  if (textos.length < MIN_TEXTOS) return { error: `Hacen falta ${MIN_TEXTOS} textos distintos o más; llegaron ${textos.length}${repetidos ? ` (descarté ${repetidos} repetido${repetidos === 1 ? "" : "s"} o vacío${repetidos === 1 ? "" : "s"})` : ""}.` };
  if (total < MIN_PALABRAS_TOTAL) return { error: `Hacen falta ${MIN_PALABRAS_TOTAL} palabras en total; hay ${total}. Pega uno o dos textos más.` };
  const largos = [];
  const frasesPorParrafo = [];
  const trato = { tu: 0, usted: 0, vos: 0 };
  let primera = 0, emojis = 0, exclam = 0, pregunta = 0, hashtags = 0;
  const emojisPorTexto = [];
  const emojisConteo = [];
  const arranca = { pregunta: 0, cifra: 0, otra: 0 };
  for (const t of textos) {
    for (const f of frases(t)) largos.push(palabras(f).length);
    for (const p of parrafos(t)) frasesPorParrafo.push(frases(p).length);
    const ps = palabras(t);
    for (const w0 of ps) {
      const w = sinAcentos(w0);
      if (USTED.has(w)) trato.usted++;
      else if (VOS.has(w)) trato.vos++;
      else if (TU.has(w)) trato.tu++;
      if (PRIMERA.has(w)) primera++;
    }
    const e = (t.match(RE_EMOJI) ?? []).length;
    emojis += e;
    emojisPorTexto.push(ps.length ? (e * 100) / ps.length : 0);
    emojisConteo.push(e);
    // Se cuentan los signos de cierre: «¡Listo!» es una exclamación, no dos.
    exclam += (t.match(/!/g) ?? []).length;
    pregunta += (t.match(/\?/g) ?? []).length;
    // Igual que revisar-post: un hashtag lleva al menos una letra («#1» es un número).
    hashtags += (t.match(/(?<![\p{L}\p{N}&])#[\p{N}_]*\p{L}[\p{L}\p{N}_]*/gu) ?? []).length;
    const primeraLinea = t.trim().split("\n")[0] ?? "";
    if (/^[¿]|\?\s*$/.test(primeraLinea)) arranca.pregunta++;
    else if (/^[$€]?\d/.test(primeraLinea)) arranca.cifra++;
    else arranca.otra++;
  }
  return {
    version: 1,
    fecha: hoy,
    textos: textos.length,
    descartados_iguales: repetidos,
    palabras: total,
    frase: { mediana: redondear(mediana(largos), 1), p10: redondear(percentil(largos, 10), 1), p90: redondear(percentil(largos, 90), 1) },
    parrafo: { frases_mediana: redondear(mediana(frasesPorParrafo), 1) },
    trato,
    primera_persona_por_100: redondear((primera * 100) / total),
    emojis_por_100: redondear((emojis * 100) / total),
    // emojis_max es una tasa (emojis por 100 palabras, la más alta entre sus textos); emojis_max_por_texto es el
    // conteo más alto en un solo texto, que es lo que compara revisar-post con un post entero.
    emojis_max: redondear(Math.max(...emojisPorTexto)),
    emojis_max_por_texto: Math.max(...emojisConteo),
    signos: { exclamacion_por_100: redondear((exclam * 100) / total), pregunta_por_100: redondear((pregunta * 100) / total) },
    hashtags_por_texto: redondear(hashtags / textos.length),
    giros: giros(textos),
    arranca_con: arranca,
  };
}

function resumen(h) {
  const tratoDominante = Object.entries(h.trato).sort((a, b) => b[1] - a[1])[0];
  return [
    `Huella: ${h.textos} textos · ${h.palabras} palabras${h.descartados_iguales ? ` (descarté ${h.descartados_iguales} repetido${h.descartados_iguales === 1 ? "" : "s"})` : ""}`,
    `Frase: mediana ${h.frase.mediana} palabras (rango p10–p90: ${h.frase.p10}–${h.frase.p90})`,
    `Trato: ${tratoDominante[1] ? { tu: "tú", usted: "usted", vos: "vos" }[tratoDominante[0]] : "sin marcas"} (tú ${h.trato.tu} · usted ${h.trato.usted} · vos ${h.trato.vos})`,
    `Emojis por 100 palabras: ${h.emojis_por_100} (máximo en un texto: ${h.emojis_max} por 100 palabras, ${h.emojis_max_por_texto} en total)`,
    `Giros que repites: ${h.giros.slice(0, 5).map((g) => `«${g.texto}»`).join(", ") || "ninguno todavía"}`,
  ].join("\n");
}

const AYUDA = `huella.mjs: mide tu voz con textos tuyos y la guarda.

Uso:
  node huella.mjs <texto1> <texto2> [más…] [--salida memoria/huella.json] [--hoy AAAA-MM-DD] [--json] [--help]

Pide ${MIN_TEXTOS} textos o más y ${MIN_PALABRAS_TOTAL} palabras en total.
Salida: 0 = ok · 1 = textos insuficientes (no escribe nada) · 2 = error de uso.`;

export function main(argv) {
  const op = { salida: null, hoy: null, json: false };
  const archivos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") return { codigo: 0, salida: AYUDA };
    if (a === "--json") op.json = true;
    else if (a === "--salida" || a === "--hoy") {
      if (argv[i + 1] === undefined) return { codigo: 2, error: `Falta el valor de ${a}.` };
      op[a.slice(2)] = argv[++i];
    } else if (a.startsWith("--")) return { codigo: 2, error: `Opción desconocida: ${a}. Usa --help.` };
    else archivos.push(a);
  }
  if (!archivos.length) return { codigo: 2, error: "Dame al menos dos archivos de texto. Usa --help." };
  if (op.hoy && !fechaReal(op.hoy)) return { codigo: 2, error: `--hoy va como AAAA-MM-DD y tiene que ser una fecha que exista (llegó «${op.hoy}»).` };
  let textos;
  try {
    textos = archivos.map((f) => fs.readFileSync(f, "utf8"));
  } catch (e) {
    return { codigo: 2, error: `No pude leer un archivo: ${e.message}` };
  }
  // Fecha local, no UTC (en México, después de las 18:00 la fecha UTC ya es la de mañana).
  const ahora = new Date();
  const hoy = op.hoy ?? `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
  const h = calcularHuella(textos, hoy);
  if (h.error) return { codigo: 1, salida: op.json ? JSON.stringify({ error: h.error }) : h.error };
  if (op.salida) {
    try {
      fs.mkdirSync(path.dirname(path.resolve(op.salida)), { recursive: true });
      fs.writeFileSync(op.salida, JSON.stringify(h, null, 2) + "\n");
    } catch (e) {
      return { codigo: 2, error: `No pude guardar la huella en «${op.salida}» (${e.code ?? e.message}). Revisa que la carpeta exista o se pueda crear y que tengas permiso de escribir ahí.` };
    }
  }
  if (op.json) return { codigo: 0, salida: JSON.stringify(h, null, 2) };
  return { codigo: 0, salida: resumen(h) + (op.salida ? `\nGuardé ${op.salida}.` : "") };
}

function real(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  const r = main(process.argv.slice(2));
  if (r.error) console.error(r.error);
  if (r.salida) console.log(r.salida);
  process.exit(r.codigo);
}

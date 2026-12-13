#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// trocear.mjs: parte un material largo (transcripción .srt/.vtt, texto, artículo) en trozos numerados y comprueba
// que cada cita del mapa de material exista tal cual en la fuente. Node 20 o más, sin red.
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

// 220 palabras por trozo: más o menos un minuto y medio de habla. Un trozo más largo mezcla dos ideas; uno más corto
// pierde el contexto que hace falta para entender la cita.
export const MAX_PALABRAS = 220;
// Una cita de más de 40 palabras se come el post: ya no es una cita, es un pegado.
export const CITA_MAX = 40;
export const TRABAJOS = ["encontrar", "recordar", "creer", "escribir"];
export const FUERZAS = ["alta", "media"];

const RE_TIEMPO = /(\d{1,2}:)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*/;

function aTiempo(h, m, s) {
  return [h, m, s].map((x) => String(x).padStart(2, "0")).join(":");
}

export function esSubtitulo(ruta, texto) {
  return /\.(srt|vtt)$/i.test(ruta ?? "") || /^\s*(WEBVTT|\d+\s*\n\s*\d{1,2}:\d{2})/.test(texto) || /\d{2}:\d{2}[.,]\d{1,3}\s*-->/.test(texto);
}

// Subtítulos → [{ inicio: "00:14:32", texto }]
export function leerSubtitulos(texto) {
  const cues = [];
  for (const bloque of String(texto).replace(/\r/g, "").split(/\n\s*\n/)) {
    const lineas = bloque.split("\n").map((l) => l.trim()).filter(Boolean);
    const i = lineas.findIndex((l) => RE_TIEMPO.test(l));
    if (i < 0) continue;
    const m = lineas[i].match(RE_TIEMPO);
    const h = m[1] ? Number(m[1].slice(0, -1)) : 0;
    const contenido = lineas.slice(i + 1).join(" ").replace(/<[^>]+>/g, "").trim();
    if (contenido) cues.push({ inicio: aTiempo(h, Number(m[2]), Number(m[3])), texto: contenido });
  }
  return cues;
}

function partirLargo(texto, max) {
  const salida = [];
  let actual = [];
  let n = 0;
  for (const f of frases(texto)) {
    const k = palabras(f).length;
    if (n + k > max && actual.length) {
      salida.push(actual.join(" "));
      actual = [];
      n = 0;
    }
    actual.push(f);
    n += k;
  }
  if (actual.length) salida.push(actual.join(" "));
  return salida;
}

export function partir(texto, { ruta = "", max = MAX_PALABRAS } = {}) {
  if (esSubtitulo(ruta, texto)) {
    const trozos = [];
    let actual = null;
    for (const c of leerSubtitulos(texto)) {
      const k = palabras(c.texto).length;
      if (actual && actual.palabras + k > max) {
        trozos.push(actual);
        actual = null;
      }
      if (!actual) actual = { id: c.inicio, texto: c.texto, palabras: k };
      else {
        actual.texto += " " + c.texto;
        actual.palabras += k;
      }
    }
    if (actual) trozos.push(actual);
    return trozos;
  }
  const trozos = [];
  for (const p of parrafos(texto)) {
    const piezas = palabras(p).length > max ? partirLargo(p, max) : [p];
    for (const pieza of piezas) trozos.push({ id: `§${trozos.length + 1}`, texto: pieza, palabras: palabras(pieza).length });
  }
  return trozos;
}

// Normaliza para comparar: minúsculas, sin acentos, sin puntuación, espacios colapsados.
export function normalizar(s) {
  return " " + sinAcentos(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
}

function textoPlano(fuente, ruta) {
  return esSubtitulo(ruta, fuente) ? leerSubtitulos(fuente).map((c) => c.texto).join(" ") : fuente;
}

export function verificar(mapa, fuente, { ruta = "", max = MAX_PALABRAS } = {}) {
  const fragmentos = Array.isArray(mapa) ? mapa : mapa?.fragmentos;
  if (!Array.isArray(fragmentos)) throw new Error("El mapa debe ser una lista de fragmentos o { \"fragmentos\": [...] }.");
  const plano = normalizar(textoPlano(fuente, ruta));
  const trozos = partir(fuente, { ruta, max });
  const ids = new Set(trozos.map((t) => t.id));
  if (esSubtitulo(ruta, fuente)) for (const c of leerSubtitulos(fuente)) ids.add(c.inicio);
  const fallas = [];
  const avisos = [];
  const conteo = { por_trabajo: Object.fromEntries(TRABAJOS.map((t) => [t, 0])), por_fuerza: { alta: 0, media: 0 } };
  fragmentos.forEach((f, i) => {
    const problemas = [];
    const cita = String(f?.cita ?? "").trim();
    if (!cita) problemas.push("no trae cita");
    else {
      const n = palabras(cita).length;
      if (n > CITA_MAX) problemas.push(`la cita tiene ${n} palabras (máximo ${CITA_MAX})`);
      if (!plano.includes(normalizar(cita))) problemas.push("la cita no aparece tal cual en la fuente");
    }
    const donde = String(f?.donde ?? "").replace(/^\[|\]$/g, "").trim();
    if (!donde) problemas.push("no trae donde");
    else if (!ids.has(donde)) problemas.push(`«${donde}» no es un trozo de la fuente`);
    else if (cita && !problemas.length) {
      const trozo = trozos.find((t) => t.id === donde);
      if (trozo && !normalizar(trozo.texto).includes(normalizar(cita))) avisos.push(`fragmento ${i + 1}: la cita está en la fuente pero no en ${donde}`);
    }
    if (!TRABAJOS.includes(f?.sirve_para)) problemas.push(`sirve_para debe ser uno de: ${TRABAJOS.join(", ")}`);
    else conteo.por_trabajo[f.sirve_para]++;
    if (f?.fuerza === undefined) avisos.push(`fragmento ${i + 1}: sin fuerza`);
    else if (!FUERZAS.includes(f.fuerza)) problemas.push("fuerza debe ser alta o media");
    else conteo.por_fuerza[f.fuerza]++;
    if (problemas.length) fallas.push({ fragmento: i + 1, cita: cita.slice(0, 80), problemas });
  });
  return { fragmentos: fragmentos.length, pasan: fragmentos.length - fallas.length, fallas, avisos, conteo };
}

const AYUDA = `trocear.mjs: parte un material largo y verifica las citas del mapa.

Uso:
  node trocear.mjs partir <fuente> [--max-palabras ${MAX_PALABRAS}] [--salida trozos.json] [--json]
  node trocear.mjs verificar <mapa.json> <fuente> [--max-palabras ${MAX_PALABRAS}] [--json]

partir     .srt/.vtt: junta subtítulos hasta el máximo y conserva el tiempo de inicio (00:14:32).
           Texto: párrafos numerados §1, §2…; los que pasan del máximo se parten por frases.
verificar  cada cita debe aparecer completa en la fuente (sin importar mayúsculas, acentos ni puntuación),
           medir ${CITA_MAX} palabras o menos, tener un donde que exista y un sirve_para válido
           (${TRABAJOS.join(", ")}).

Salida: 0 = ok · 1 = alguna cita no pasa, o la fuente no trae texto · 2 = error de uso.`;

export function main(argv) {
  const op = { max: MAX_PALABRAS, salida: null, json: false };
  const sueltos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") return { codigo: 0, salida: AYUDA };
    if (a === "--json") op.json = true;
    else if (a === "--max-palabras" || a === "--salida") {
      if (argv[i + 1] === undefined) return { codigo: 2, error: `Falta el valor de ${a}.` };
      const v = argv[++i];
      if (a === "--salida") op.salida = v;
      else {
        op.max = Number(v);
        if (!Number.isInteger(op.max) || op.max < 20) return { codigo: 2, error: "--max-palabras va como número entero de 20 o más." };
      }
    } else if (a.startsWith("--")) return { codigo: 2, error: `Opción desconocida: ${a}. Usa --help.` };
    else sueltos.push(a);
  }
  const [sub, ...resto] = sueltos;
  try {
    if (sub === "partir" && resto.length === 1) {
      const fuente = fs.readFileSync(resto[0], "utf8");
      const trozos = partir(fuente, { ruta: resto[0], max: op.max });
      if (!trozos.length) return { codigo: 1, error: `«${resto[0]}» no trae texto que partir (está vacío o solo tiene marcas de tiempo). Revisa que sea la fuente correcta.` };
      if (op.salida) fs.writeFileSync(op.salida, JSON.stringify(trozos, null, 2) + "\n");
      if (op.json) return { codigo: 0, salida: JSON.stringify(trozos, null, 2) };
      const lineas = [`${trozos.length} trozos (máximo ${op.max} palabras cada uno).`];
      for (const t of trozos) lineas.push(`[${t.id}] ${t.palabras} palabras · ${t.texto.slice(0, 70)}${t.texto.length > 70 ? "…" : ""}`);
      if (op.salida) lineas.push(`Guardé ${op.salida}.`);
      return { codigo: 0, salida: lineas.join("\n") };
    }
    if (sub === "verificar" && resto.length === 2) {
      let mapa;
      try {
        mapa = JSON.parse(fs.readFileSync(resto[0], "utf8"));
      } catch (e) {
        return { codigo: 2, error: `El mapa no es JSON válido: ${e.message}` };
      }
      const fuente = fs.readFileSync(resto[1], "utf8");
      const r = verificar(mapa, fuente, { ruta: resto[1], max: op.max });
      const codigo = r.fallas.length ? 1 : 0;
      if (op.json) return { codigo, salida: JSON.stringify(r, null, 2) };
      const l = [`Citas: ${r.pasan} de ${r.fragmentos} pasan.`];
      for (const f of r.fallas) l.push(`- fragmento ${f.fragmento} «${f.cita}»: ${f.problemas.join("; ")}`);
      for (const a of r.avisos) l.push(`  aviso: ${a}`);
      l.push(`Por trabajo: ${Object.entries(r.conteo.por_trabajo).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
      l.push(`Por fuerza: alta ${r.conteo.por_fuerza.alta} · media ${r.conteo.por_fuerza.media}`);
      return { codigo, salida: l.join("\n") };
    }
  } catch (e) {
    return { codigo: 2, error: e.message };
  }
  return { codigo: 2, error: "Usa «partir <fuente>» o «verificar <mapa.json> <fuente>». Usa --help." };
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

#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// analizar.mjs: analiza los números de las publicaciones de LinkedIn que la persona exportó o pegó (.csv, .xlsx o
// tabla en .md/.txt). Reconoce columnas en español e inglés, calcula métricas propias, cruza con las fichas de cada
// pieza y busca patrones con un mínimo de datos. No abre LinkedIn ni nada en la red. Node 20 o más.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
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

const AQUI = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------
// Un grupo necesita 3 posts o más para que su mediana diga algo; con 2, un solo post raro mueve todo.
export const MIN_GRUPO = 3;
// 20 % contra la mediana del resto: regla de casa para no reaccionar a cambios pequeños entre semanas.
export const DIFERENCIA = 0.2;
// Niveles de confianza por cuántos posts con números hay (los mismos que usa evolucionar): menos de 3 no alcanza
// para nada; de 3 a 5 es una pista; de 6 a 11 ya se repite; 12 o más es casi un trimestre publicando.
export const NIVELES = { baja: 3, media: 6, alta: 12 };
// Para cruzar un post con su ficha por texto: el arranque completo casi siempre cabe en 40 caracteres y rara vez
// dos posts del mismo día lo comparten.
export const PREFIJO_CRUCE = 40;
// Con la misma primera línea, un post puede salir hasta 14 días después de que se hizo su ficha: un lote de la semana
// se redacta a lo sumo con una semana de anticipación y se le da otra de margen por si se movió. Más allá, la misma
// primera línea suele ser un reciclaje, no la misma pieza.
export const VENTANA_LOTE = 14;
// Franjas por la jornada laboral, no por un dato de la plataforma: mañana antes de las 11, mediodía de 11 a 15,
// tarde después.
export const FRANJAS = [
  { id: "mañana", hasta: 11 },
  { id: "mediodía", hasta: 15 },
  { id: "tarde", hasta: 24 },
];
// Para recomendar una franja fija hacen falta 6 posts en ella y 6 en el resto: con menos, es suerte del calendario.
export const MIN_FRANJA = 6;
// Mejores y más flojos que se muestran: 3 de cada lado caben en un informe de menos de 40 líneas.
const MOSTRAR = 3;
// Posts «sin ficha» que se listan en resumen.md para preguntar a qué pieza corresponden: 10 caben en una pantalla;
// el resto queda en resumen.json.
const MOSTRAR_SIN_FICHA = 10;
// Número de serie de hoja de cálculo: entre 30 000 (año 1982) y 80 000 (año 2119) en una columna de fecha.
const SERIE_MIN = 30000;
const SERIE_MAX = 80000;
// Cuántas filas del principio se revisan para encontrar el encabezado (los exports traen renglones de título).
const FILAS_BUSCAR_ENCABEZADO = 15;
// Para sospechar que una tabla trae totales por día y no un renglón por post: 7 fechas o más, todas distintas y sin
// huecos (una semana completa seguida). Una persona rara vez publica 7 días seguidos, y si lo hace la tabla trae el
// texto o la URL de cada post, que es lo que se pide para no confundirlas.
const DIAS_SEGUIDOS_SOSPECHA = 7;
// Hojas del libro de estadísticas de un perfil personal: solo «TOP POSTS» trae un renglón por post; las demás traen
// totales del periodo, por día o por público, y no sirven para comparar posts.
const HOJA_POSTS_PERSONAL = "top posts";
const HOJAS_SIN_POSTS = ["discovery", "engagement", "followers", "demographics"];

// Un error de los datos (no del archivo): se explica tal cual, sin pedir que lo guarden como CSV.
export class ErrorDatos extends Error {}

export const SINONIMOS = {
  fecha: ["fecha", "fecha de publicacion", "publicado", "fecha publicacion", "date", "created", "created date", "post publish date", "publish date"],
  hora: ["hora", "hora de publicacion", "time", "publish time"],
  url: ["url", "enlace", "post url", "link", "enlace de la publicacion", "post link"],
  texto: ["titulo", "texto", "post title", "contenido", "publicacion", "post", "title", "content"],
  impresiones: ["impresiones", "impressions", "impresiones totales"],
  reacciones: ["reacciones", "reactions", "me gusta", "likes"],
  comentarios: ["comentarios", "comments"],
  compartidos: ["compartidos", "veces compartido", "veces compartida", "reposts", "shares", "republicaciones"],
  clics: ["clics", "clicks"],
  guardados: ["guardados", "saves"],
  envios: ["envios", "sends"],
  interacciones: ["interacciones", "engagements"],
};
const CAMPOS = Object.keys(SINONIMOS);
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// ---------------------------------------------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------------------------------------------
export function leerCSV(texto) {
  const t = String(texto).replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const primera = t.split("\n").find((l) => l.trim()) ?? "";
  const fuera = primera.replace(/"[^"]*"/g, "");
  const candidatos = [",", ";", "\t"].map((d) => [d, fuera.split(d).length - 1]).sort((a, b) => b[1] - a[1]);
  const sep = candidatos[0][1] > 0 ? candidatos[0][0] : ",";
  const filas = [];
  let fila = [];
  let celda = "";
  let comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') {
        celda += '"';
        i++;
      } else if (c === '"') comillas = false;
      else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) {
      fila.push(celda);
      celda = "";
    } else if (c === "\n") {
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = "";
    } else celda += c;
  }
  if (celda || fila.length) {
    fila.push(celda);
    filas.push(fila);
  }
  return filas.filter((f) => f.some((x) => x.trim()));
}

export function leerTabla(texto) {
  const lineas = String(texto).replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim());
  const conBarras = lineas.filter((l) => l.includes("|"));
  if (conBarras.length >= 2) {
    return conBarras
      .filter((l) => !/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l))
      .map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim()));
  }
  return lineas.map((l) => l.split("\t").map((x) => x.trim()));
}

// Lector mínimo de .xlsx: zip con directorio central, sin zip64 ni cifrado.
export function leerZip(buf) {
  const firmaFin = 0x06054b50;
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === firmaFin) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new Error("no parece un .xlsx (no encontré el índice del zip)");
  const total = buf.readUInt16LE(fin + 10);
  let p = buf.readUInt32LE(fin + 16);
  if (p === 0xffffffff) throw new Error("el .xlsx usa un formato de zip que este lector no entiende");
  const archivos = new Map();
  for (let k = 0; k < total; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("el índice del zip está dañado");
    const banderas = buf.readUInt16LE(p + 8);
    const metodo = buf.readUInt16LE(p + 10);
    const tamComp = buf.readUInt32LE(p + 20);
    const largoNombre = buf.readUInt16LE(p + 28);
    const largoExtra = buf.readUInt16LE(p + 30);
    const largoComent = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nombre = buf.toString("utf8", p + 46, p + 46 + largoNombre);
    if (banderas & 1) throw new Error("el .xlsx está protegido con contraseña");
    const ln = buf.readUInt16LE(local + 26);
    const le = buf.readUInt16LE(local + 28);
    const inicio = local + 30 + ln + le;
    const datos = buf.subarray(inicio, inicio + tamComp);
    archivos.set(nombre, { metodo, datos });
    p += 46 + largoNombre + largoExtra + largoComent;
  }
  return {
    leer(nombre) {
      const a = archivos.get(nombre);
      if (!a) return null;
      if (a.metodo === 0) return a.datos.toString("utf8");
      if (a.metodo === 8) return zlib.inflateRawSync(a.datos).toString("utf8");
      throw new Error(`el .xlsx usa una compresión que este lector no entiende (${a.metodo})`);
    },
    nombres: [...archivos.keys()],
  };
}

function desescapar(s) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");
}
function textoDe(xml) {
  return desescapar([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));
}
function columnaAIndice(ref) {
  const letras = ref.match(/^[A-Z]+/)?.[0] ?? "A";
  let n = 0;
  for (const c of letras) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

export function leerXLSX(buf, hoja = null) {
  return leerLibroXLSX(buf, hoja).filas;
}

// Lee el .xlsx y dice qué hoja usó y si es el libro de estadísticas de un perfil personal.
export function leerLibroXLSX(buf, hoja = null) {
  const zip = leerZip(buf);
  const libro = zip.leer("xl/workbook.xml");
  if (!libro) throw new Error("el .xlsx no trae xl/workbook.xml");
  const rels = zip.leer("xl/_rels/workbook.xml.rels") ?? "";
  const destinos = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [m[0].match(/Id="([^"]+)"/)?.[1], m[0].match(/Target="([^"]+)"/)?.[1]]));
  const hojas = [...libro.matchAll(/<sheet\b[^>]*>/g)].map((m, i) => {
    const nombre = desescapar(m[0].match(/name="([^"]*)"/)?.[1] ?? `Hoja${i + 1}`);
    const rid = m[0].match(/r:id="([^"]+)"/)?.[1];
    let destino = destinos.get(rid) ?? `worksheets/sheet${i + 1}.xml`;
    destino = destino.startsWith("/") ? destino.slice(1) : `xl/${destino}`;
    return { nombre, destino };
  });
  const compartidos = [...(zip.leer("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1]));
  const leerHoja = (h) => {
    const xml = zip.leer(h.destino);
    if (xml == null) throw new Error(`no encontré la hoja «${h.nombre}» dentro del .xlsx`);
    const filas = [];
    for (const fm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const fila = [];
      for (const cm of fm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const atr = cm[1];
        const dentro = cm[2] ?? "";
        const ref = atr.match(/r="([A-Z]+\d+)"/)?.[1];
        const tipo = atr.match(/t="([^"]+)"/)?.[1];
        const v = dentro.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        let valor = "";
        if (tipo === "s") valor = compartidos[Number(v)] ?? "";
        else if (tipo === "inlineStr") valor = textoDe(dentro);
        else if (v != null) valor = desescapar(v);
        fila[ref ? columnaAIndice(ref) : fila.length] = valor;
      }
      filas.push(Array.from(fila, (x) => x ?? ""));
    }
    return filas;
  };
  const norm = (n) => normalizarEncabezado(n);
  const hojaPosts = hojas.find((x) => norm(x.nombre) === HOJA_POSTS_PERSONAL);
  const personal = Boolean(hojaPosts) && hojas.some((x) => HOJAS_SIN_POSTS.includes(norm(x.nombre)));
  const salida = (h, filas) => ({ filas, hoja: h?.nombre ?? null, personal });
  if (hoja) {
    const h = hojas.find((x) => x.nombre === hoja) ?? hojas.find((x) => norm(x.nombre) === norm(hoja));
    if (!h) throw new ErrorDatos(`No hay una hoja llamada «${hoja}» en el .xlsx. Hay: ${hojas.map((x) => x.nombre).join(", ")}.`);
    if (personal && HOJAS_SIN_POSTS.includes(norm(h.nombre)))
      throw new ErrorDatos(`La hoja «${h.nombre}» trae totales del periodo, por día o por público, no un renglón por post: no sirve para comparar posts y no la voy a contar como si lo fuera. Usa la hoja «${hojaPosts.nombre}» (o corre sin --hoja).`);
    return salida(h, leerHoja(h));
  }
  if (personal) return salida(hojaPosts, leerHoja(hojaPosts));
  // Sin pista por el nombre: la primera hoja con un encabezado que traiga fecha e impresiones en el mismo renglón.
  // Solo «impresiones» no basta: una hoja de resumen la trae como etiqueta de fila («Impressions | 16400»).
  for (const h of hojas) {
    const filas = leerHoja(h);
    if (filas.slice(0, FILAS_BUSCAR_ENCABEZADO).some((f) => {
      const { columnas } = reconocerColumnas(f);
      return columnas.impresiones !== undefined && columnas.fecha !== undefined;
    })) return salida(h, filas);
  }
  return hojas.length ? salida(hojas[0], leerHoja(hojas[0])) : salida(null, []);
}

// ---------------------------------------------------------------------------------------------------------------
// Columnas, números y fechas
// ---------------------------------------------------------------------------------------------------------------
export function normalizarEncabezado(s) {
  return sinAcentos(String(s ?? "")).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function parsearMapa(mapa) {
  const salida = {};
  if (!mapa) return salida;
  for (const par of mapa.split(",")) {
    const [col, campo] = par.split("=").map((x) => x?.trim());
    if (!col || !campo) throw new Error(`--mapa: «${par}» debe ir como Columna=campo`);
    if (!CAMPOS.includes(campo)) throw new Error(`--mapa: «${campo}» no es un campo; usa: ${CAMPOS.join(", ")}`);
    salida[normalizarEncabezado(col)] = campo;
  }
  return salida;
}

export function reconocerColumnas(encabezado, mapa = {}) {
  const columnas = {};
  const sinUsar = [];
  const repetidas = [];
  encabezado.forEach((h, i) => {
    const n = normalizarEncabezado(h);
    if (!n) return;
    let campo = mapa[n];
    if (!campo) campo = CAMPOS.find((c) => SINONIMOS[c].includes(n));
    if (campo && columnas[campo] === undefined) columnas[campo] = i;
    else if (campo) repetidas.push({ campo, columna: i, encabezado: String(h).trim() });
    else sinUsar.push(String(h).trim());
  });
  return { columnas, sinUsar, repetidas };
}

// Parte el encabezado en bloques separados por columnas vacías (dos tablas lado a lado en la misma hoja).
export function bloquesDeEncabezado(encabezado, mapa = {}) {
  const bloques = [];
  let actual = null;
  encabezado.forEach((h, i) => {
    if (!normalizarEncabezado(h)) {
      actual = null;
      return;
    }
    if (!actual) bloques.push((actual = { inicio: i, celdas: [] }));
    actual.celdas[i] = h;
  });
  return bloques.map((b) => {
    const fila = Array.from(b.celdas, (x) => x ?? "");
    return { inicio: b.inicio, ...reconocerColumnas(fila, mapa) };
  }).filter((b) => Object.keys(b.columnas).length);
}

// Une dos o más tablas lado a lado por su URL: cada post toma la fecha de la primera tabla donde sale y los números
// de todas. Devuelve una tabla nueva (encabezado con los nombres de campo + un renglón por post).
function unirPorURL(filas, iEnc, bloques) {
  const campos = [...new Set(bloques.flatMap((b) => Object.keys(b.columnas)))];
  const porURL = new Map();
  for (const f of filas.slice(iEnc + 1)) {
    for (const b of bloques) {
      const url = String(f[b.columnas.url] ?? "").trim();
      if (!url) continue;
      if (!porURL.has(url)) porURL.set(url, {});
      const r = porURL.get(url);
      for (const [campo, col] of Object.entries(b.columnas)) {
        const v = f[col];
        if (r[campo] === undefined && String(v ?? "").trim()) r[campo] = v;
      }
    }
  }
  return [campos, ...[...porURL.values()].map((r) => campos.map((c) => r[c] ?? ""))];
}

// ¿Qué formato de fecha traen los datos? Mira solo las fechas con barras o guiones día-mes-año sin año al frente.
// «solo_dma»: el primer número pasa de 12 (es día). «solo_mda»: el segundo pasa de 12. «ambiguas»: los dos ≤ 12.
export function contarFormatos(valores) {
  const c = { solo_dma: 0, solo_mda: 0, ambiguas: 0 };
  for (const v of valores) {
    const m = String(v ?? "").trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
    if (!m) continue;
    const [x, y] = [Number(m[1]), Number(m[2])];
    if (x > 12 && y <= 12) c.solo_dma++;
    else if (y > 12 && x <= 12) c.solo_mda++;
    else if (x <= 12 && y <= 12) c.ambiguas++;
  }
  return c;
}

export function parsearNumero(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/[%$€\s  ]/g, "");
  if (!s || s === "-" || s === "—") return null;
  if (/^-?\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(s)) s = s.replace(/[.,]/g, "");
  else if (/^-?[\d.]+,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?[\d,]+\.\d+$/.test(s)) s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function fechaValida(a, m, d) {
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}
function iso(a, m, d) {
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// Devuelve { fecha: "AAAA-MM-DD", hora: 0-23 | null } o null si no es una fecha posible.
export function parsearFecha(v, formato = "dma") {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const hora = (() => {
    const m = s.match(/(?:^|[ T])(\d{1,2}):(\d{2})(?::\d{2})?\s*(a\.?\s?m\.?|p\.?\s?m\.?|am|pm)?/i);
    if (!m) return null;
    let h = Number(m[1]);
    if (m[3] && /p/i.test(m[3]) && h < 12) h += 12;
    if (m[3] && /a/i.test(m[3]) && h === 12) h = 0;
    return h <= 23 ? h : null;
  })();
  const num = Number(s);
  if (/^\d+(\.\d+)?$/.test(s) && num >= SERIE_MIN && num <= SERIE_MAX) {
    const f = new Date(Date.UTC(1899, 11, 30) + Math.floor(num) * 86400000);
    const fraccion = num - Math.floor(num);
    return { fecha: f.toISOString().slice(0, 10), hora: fraccion > 0 ? Math.floor(fraccion * 24 + 1e-9) : hora };
  }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
    const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return fechaValida(a, mes, d) ? { fecha: iso(a, mes, d), hora } : null;
  }
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    let [x, y, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (a < 100) a += 2000;
    const [d, mes] = formato === "mda" ? [y, x] : [x, y];
    return fechaValida(a, mes, d) ? { fecha: iso(a, mes, d), hora } : null;
  }
  return null;
}

// publicado_en y programado_para se guardan en hora local, sin zona. Si llegan con zona («…Z» o «…-06:00», lo normal
// cuando los copia un conector), se pasan a la hora local de la persona (--zona, o la de la computadora) antes de
// sacar el día y la franja: «2026-11-21T02:30:00Z» es la noche del 20 en México, no la madrugada del 21.
const CON_ZONA = /^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(Z|[+-]\d{2}:?\d{2})$/i;
export function horaLocal(v, zona = undefined) {
  const s = String(v ?? "").trim();
  if (!CON_ZONA.test(s)) return v;
  const ms = Date.parse(s.replace(" ", "T").replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
  if (Number.isNaN(ms)) return v;
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(ms))
      .map((x) => [x.type, x.value]),
  );
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}:${partes.second}`;
}
export function zonaValida(zona) {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

function franjaDe(hora) {
  if (hora == null) return null;
  return FRANJAS.find((f) => hora < f.hasta).id;
}
function diaDe(fecha) {
  return DIAS[new Date(`${fecha}T12:00:00Z`).getUTCDay()];
}
function normalTexto(s) {
  return sinAcentos(String(s ?? "")).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// ---------------------------------------------------------------------------------------------------------------
// Fichas
// ---------------------------------------------------------------------------------------------------------------
export function leerFichas(dir) {
  const fichas = [];
  if (!dir || !fs.existsSync(dir)) return fichas;
  for (const carpeta of fs.readdirSync(dir).sort()) {
    const ruta = path.join(dir, carpeta, "ficha.json");
    if (!fs.existsSync(ruta)) continue;
    try {
      const f = JSON.parse(fs.readFileSync(ruta, "utf8"));
      if (f.tipo === "post" || f.tipo === "carrusel") fichas.push({ ...f, _ruta: ruta });
    } catch {
      // Una ficha rota no detiene el análisis; queda fuera del cruce.
    }
  }
  return fichas;
}

function familiasDeArranque() {
  const ruta = path.join(AQUI, "..", "..", "post", "assets", "arranques.json");
  const mapa = new Map();
  try {
    const j = JSON.parse(fs.readFileSync(ruta, "utf8"));
    const lista = Array.isArray(j) ? j : j.arranques ?? [];
    for (const a of lista) if (a?.id && a?.familia) mapa.set(a.id, a.familia);
  } catch {
    // Sin el archivo de arranques (skill exportada sola) se agrupa por el id del arranque.
  }
  return mapa;
}

// Clave para comparar URLs de un post: el número de la publicación si la URL lo trae (urn:li:activity:…, share,
// ugcPost, o «-activity-…» en los enlaces para compartir), o la URL sin parámetros, sin «#» y sin barra final. Así
// el enlace que copia la persona («…?utm_source=share…») cruza con el del export. Si la URL trae varias coincidencias
// («…/posts/ana_share-5-tips-activity-7000…»: el texto del enlace también puede decir «share-5»), gana la de número
// más largo y, a igual largo, la última: el número de la publicación va al final y es más largo que cualquier palabra.
export function claveURL(u) {
  const s = String(u ?? "").trim();
  if (!s) return null;
  let m = null;
  for (const x of s.matchAll(/(activity|share|ugcpost)[:-](\d+)/gi)) if (!m || x[2].length >= m[2].length) m = x;
  if (m) return `${m[1].toLowerCase()}:${m[2]}`;
  return s.toLowerCase().replace(/[?#].*$/, "").replace(/\/+$/, "").replace(/^https?:\/\/(www\.)?/, "");
}

const unDia = 86400000;
const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / unDia);
// El día en que la pieza salió o iba a salir: publicado_en, si no programado_para, si no el día en que se hizo.
function diaPrevisto(f) {
  for (const c of [f.publicado_en, f.programado_para, f.fecha]) {
    const d = c ? parsearFecha(c)?.fecha : null;
    if (d) return d;
  }
  return null;
}
// ¿Es la misma primera línea? Compara los primeros PREFIJO_CRUCE caracteres normalizados.
function mismoArranque(post, ficha) {
  if (!post.texto || !ficha.primera_linea) return false;
  const texto = normalTexto(post.texto);
  const prefijo = normalTexto(ficha.primera_linea).slice(0, PREFIJO_CRUCE);
  return Boolean(prefijo) && texto.startsWith(prefijo.slice(0, Math.min(prefijo.length, texto.length)));
}
// ¿El post pudo salir de esa ficha por fecha? Con el texto igual se tolera: hasta VENTANA_LOTE días después de
// hacerla (lotes redactados por adelantado) o un día de diferencia contra publicado_en / programado_para.
function fechaCompatible(post, ficha) {
  const previsto = ficha.publicado_en || ficha.programado_para ? diaPrevisto(ficha) : null;
  if (previsto && Math.abs(diasEntre(previsto, post.fecha)) <= 1) return true;
  if (!ficha.fecha) return false;
  const d = diasEntre(ficha.fecha, post.fecha);
  return d >= 0 && d <= VENTANA_LOTE;
}
// Algo de la ficha contradice al post: otra URL guardada, u otra primera línea cuando el post trae texto.
function contradice(post, ficha) {
  if (ficha.url && post.url && claveURL(ficha.url) !== claveURL(post.url)) return true;
  if (post.texto && ficha.primera_linea && !mismoArranque(post, ficha)) return true;
  return false;
}

// Cruza cada post con su ficha, en cuatro pasadas de más a menos segura:
// 1) lo que la persona confirmó con --asignar URL=id (o URL=ninguna), 2) URL guardada en la ficha, 3) primera línea
// más fecha compatible (si hay varias, la de día previsto más cercano), 4) solo la fecha: un único post sin ficha ese
// día y una única ficha sin post con ese día previsto. La 4 queda marcada como «fecha» para que la persona la
// confirme: el libro TOP POSTS no trae texto ni hora, solo URL y fecha. Las pasadas 3 y 4 saltan las fichas
// descartadas: una pieza que la persona tiró no se publicó, y cruzarla por fecha le anotaría métricas ajenas.
export function cruzarTodos(posts, fichas, asignar = new Map()) {
  const usadas = new Set();
  const poner = (p, f, como) => {
    p.ficha = f;
    p.cruce = como;
    usadas.add(f);
  };
  for (const p of posts) {
    p.ficha = null;
    p.cruce = null;
  }
  const descartados = new Set();
  // Lo que pidió --asignar y no se pudo hacer: se devuelve para decirlo en vez de ignorarlo en silencio.
  const sinEfecto = [];
  const idDe = (v) => (typeof v === "string" ? v : v?.id);
  const urlDe = (k, v) => (typeof v === "string" ? k : v?.url ?? k);
  const conPost = new Set(posts.map((p) => claveURL(p.url)).filter(Boolean));
  for (const [k, v] of asignar) if (!conPost.has(k)) sinEfecto.push({ url: urlDe(k, v), ficha: idDe(v), motivo: "esa URL no está en los datos" });
  for (const p of posts) {
    const k = claveURL(p.url);
    if (!k || !asignar.has(k)) continue;
    const id = idDe(asignar.get(k));
    if (id === "ninguna") {
      descartados.add(p);
      continue;
    }
    if (p.ficha) continue; // la misma URL dos veces en los datos: ya quedó con la ficha
    const f = fichas.find((x) => !usadas.has(x) && x.id === id);
    if (f) poner(p, f, "asignado");
    else
      sinEfecto.push({
        url: urlDe(k, asignar.get(k)),
        ficha: id,
        motivo: fichas.some((x) => x.id === id) ? "esa ficha ya quedó asignada a otro post" : "no hay ninguna ficha con ese id",
      });
  }
  const libres = () => posts.filter((p) => !p.ficha && !descartados.has(p));
  for (const p of libres()) {
    const k = claveURL(p.url);
    if (!k) continue;
    const f = fichas.find((x) => !usadas.has(x) && claveURL(x.url) === k);
    if (f) poner(p, f, "url");
  }
  for (const p of libres()) {
    if (!p.texto) continue;
    const candidatas = fichas.filter((x) => !usadas.has(x) && x.estado !== "descartado" && (!x.url || !p.url) && mismoArranque(p, x) && fechaCompatible(p, x));
    candidatas.sort((a, b) => Math.abs(diasEntre(diaPrevisto(a), p.fecha)) - Math.abs(diasEntre(diaPrevisto(b), p.fecha)));
    if (candidatas.length) poner(p, candidatas[0], "texto");
  }
  const porDia = new Map();
  for (const p of libres()) porDia.set(p.fecha, [...(porDia.get(p.fecha) ?? []), p]);
  for (const [dia, lista] of porDia) {
    if (lista.length !== 1) continue;
    const p = lista[0];
    const candidatas = fichas.filter((x) => !usadas.has(x) && x.estado !== "descartado" && diaPrevisto(x) === dia && !contradice(p, x));
    if (candidatas.length === 1) poner(p, candidatas[0], "fecha");
  }
  return sinEfecto;
}

// ---------------------------------------------------------------------------------------------------------------
// Análisis
// ---------------------------------------------------------------------------------------------------------------
function confianza(n) {
  if (n >= NIVELES.alta) return "alta";
  if (n >= NIVELES.media) return "media";
  if (n >= NIVELES.baja) return "baja";
  return "no hay patrón";
}
const redondear = (x, d = 2) => (x == null || !Number.isFinite(x) ? null : Number(x.toFixed(d)));

export function analizarFilas(filas, opciones = {}) {
  const { mapa = {}, desde = null, hasta = null, fuente = null, asignar = new Map(), zona = undefined } = opciones;
  const fichas = (opciones.fichas ?? []).map((f) => ({ ...f, publicado_en: horaLocal(f.publicado_en, zona), programado_para: horaLocal(f.programado_para, zona) }));
  let formatoFecha = opciones.formatoFecha ?? null;
  // Encabezado: la primera fila (de las primeras 15) que trae una columna de impresiones.
  let iEnc = filas.slice(0, FILAS_BUSCAR_ENCABEZADO).findIndex((f) => {
    const { columnas } = reconocerColumnas(f, mapa);
    return columnas.impresiones !== undefined;
  });
  if (iEnc < 0) iEnc = 0;
  // Dos tablas lado a lado (p. ej. «URL | fecha | interacciones» junto a «URL | fecha | impresiones»): si cada una
  // trae URL se unen por URL; si no, no hay forma segura de saber qué número es de qué post y se detiene.
  const bloques = bloquesDeEncabezado(filas[iEnc] ?? [], mapa);
  let unidas = false;
  if (bloques.length > 1) {
    if (!bloques.every((b) => b.columnas.url !== undefined))
      return { error: "La hoja trae dos tablas lado a lado y no todas tienen columna de URL para unirlas. No mezclo números de un post con los de otro: separa las tablas o pega solo una." };
    filas = unirPorURL(filas, iEnc, bloques);
    iEnc = 0;
    unidas = true;
  }
  const { columnas, sinUsar, repetidas } = reconocerColumnas(filas[iEnc] ?? [], mapa);
  if (repetidas.length)
    return { error: `El encabezado repite columnas que significan lo mismo: ${repetidas.map((r) => `«${r.encabezado}» (${r.campo})`).join(", ")}. No sé cuál usar y no voy a adivinar: borra la que sobra o usa --mapa para decir cuál es cuál.`, columnas_sin_usar: sinUsar };
  const faltan = ["fecha", "impresiones"].filter((c) => columnas[c] === undefined);
  if (faltan.length) {
    const encontradas = Object.keys(columnas);
    return { error: `No encontré la columna de ${faltan.join(" ni de ")}. Reconocí: ${encontradas.join(", ") || "ninguna"}. Columnas sin reconocer: ${sinUsar.join(", ") || "ninguna"}. Usa --mapa "Columna=campo".`, columnas_sin_usar: sinUsar };
  }
  const datos = filas.slice(iEnc + 1).filter((f) => f.some((x) => String(x ?? "").trim()));
  // Formato de fecha: si no lo dieron, se deduce de las fechas que solo tienen una lectura posible.
  const formatos = contarFormatos(datos.map((f) => f[columnas.fecha]));
  let aviso_fechas = null;
  if (!formatoFecha) {
    if (formatos.solo_dma && formatos.solo_mda)
      return { error: `Las fechas vienen mezcladas: ${formatos.solo_dma} solo se leen como día/mes/año y ${formatos.solo_mda} solo como mes/día/año. Revisa el archivo o repite con --fecha-formato dma o mda.` };
    if (formatos.solo_mda) {
      formatoFecha = "mda";
      aviso_fechas = `Leí las fechas como mes/día/año: ${formatos.solo_mda} solo tienen sentido así (el segundo número pasa de 12).`;
    } else {
      formatoFecha = "dma";
      if (formatos.ambiguas && !formatos.solo_dma)
        aviso_fechas = `Las ${formatos.ambiguas} fechas con barras son ambiguas (día y mes menores de 13): las leí como día/mes/año. Si tu export está en inglés, repite con --fecha-formato mda; el día de la semana y el periodo cambian.`;
    }
  }
  // Totales por día en vez de posts: sin URL ni texto, y una fecha distinta por renglón, todas seguidas.
  // Si las fechas eran ambiguas se prueban las dos lecturas: «11/1 … 11/8» son 8 días seguidos leídos como mes/día.
  const seguidos = (formato) => {
    const dias = datos.map((f) => parsearFecha(f[columnas.fecha], formato)?.fecha).filter(Boolean);
    const unicos = [...new Set(dias)].sort();
    const rango = unicos.length ? Math.round((Date.parse(unicos.at(-1)) - Date.parse(unicos[0])) / 86400000) + 1 : 0;
    return unicos.length === dias.length && dias.length === datos.length && rango === unicos.length ? unicos : null;
  };
  if (columnas.url === undefined && columnas.texto === undefined && datos.length >= DIAS_SEGUIDOS_SOSPECHA) {
    const unicos = seguidos(formatoFecha) ?? (formatos.solo_dma || formatos.solo_mda ? null : seguidos(formatoFecha === "mda" ? "dma" : "mda"));
    if (unicos)
      return { error: `La tabla parece traer totales por día (${unicos.length} días seguidos, sin URL ni texto de cada post), no un renglón por post. No la cuento como ${unicos.length} posts. Exporta las estadísticas por publicación, o agrega la URL o el texto de cada post.` };
  }
  const posts = [];
  const filasConError = [];
  filas.slice(iEnc + 1).forEach((f, k) => {
    const filaNum = iEnc + k + 2;
    const celda = (c) => (columnas[c] === undefined ? null : f[columnas[c]]);
    if (!f.some((x) => String(x ?? "").trim())) return;
    const fecha = parsearFecha(celda("fecha"), formatoFecha);
    if (!fecha) {
      filasConError.push({ fila: filaNum, motivo: `fecha imposible o vacía: «${celda("fecha") ?? ""}»` });
      return;
    }
    if (fecha.hora == null && columnas.hora !== undefined) fecha.hora = parsearFecha(`2000-01-01 ${celda("hora")}`)?.hora ?? null;
    const impresiones = parsearNumero(celda("impresiones"));
    if (impresiones == null || impresiones <= 0) {
      const donde = unidas ? ` (${celda("url")}: sale en una sola de las tablas)` : "";
      filasConError.push({ fila: filaNum, motivo: `impresiones vacías o en cero: «${celda("impresiones") ?? ""}»${donde}` });
      return;
    }
    if ((desde && fecha.fecha < desde) || (hasta && fecha.fecha > hasta)) return;
    const n = (c) => parsearNumero(celda(c));
    posts.push({ fila: filaNum, fecha: fecha.fecha, hora: fecha.hora, url: celda("url")?.trim() || null, texto: celda("texto")?.trim() || null, impresiones, reacciones: n("reacciones"), comentarios: n("comentarios"), compartidos: n("compartidos"), clics: n("clics"), guardados: n("guardados"), envios: n("envios"), interacciones: n("interacciones") });
  });

  if (!posts.length) {
    const lista = filasConError.slice(0, 20).map((e) => `  - fila ${e.fila}: ${e.motivo}`).join("\n");
    const mas = filasConError.length > 20 ? `\n  … y ${filasConError.length - 20} más.` : "";
    const rango = desde || hasta ? ` (o ninguno cae entre ${desde ?? "el inicio"} y ${hasta ?? "hoy"})` : "";
    return { error: `No quedó ningún post con impresiones${rango}: no hay nada que analizar.${filasConError.length ? `\nFilas descartadas (${filasConError.length}):\n${lista}${mas}` : ""}\nRevisa que el export sea el de estadísticas por publicación y que la columna de impresiones traiga números.`, filas_con_error: filasConError };
  }
  const variante = columnas.interacciones !== undefined ? "columna de interacciones del export" : `reacciones + comentarios + compartidos${columnas.clics !== undefined ? " + clics" : ""}`;
  const medImp = mediana(posts.map((p) => p.impresiones));
  const familias = familiasDeArranque();
  const asignaciones_sin_efecto = cruzarTodos(posts, fichas, asignar);
  for (const p of posts) {
    // Sin ningún número de interacción en el renglón no hay porcentaje: se deja vacío en vez de poner 0.
    const partes = columnas.interacciones !== undefined ? [p.interacciones] : [p.reacciones, p.comentarios, p.compartidos, p.clics];
    const inter = partes.every((x) => x == null) ? null : partes.reduce((a, x) => a + (x ?? 0), 0);
    p.interaccion_pct = inter == null ? null : redondear((100 * inter) / p.impresiones);
    p.conversacion_x1000 = p.comentarios == null ? null : redondear((1000 * p.comentarios) / p.impresiones);
    p.alcance_relativo = redondear(p.impresiones / medImp);
    p.guardado_x1000 = p.guardados == null ? null : redondear((1000 * p.guardados) / p.impresiones);
    p.envio_x1000 = p.envios == null ? null : redondear((1000 * p.envios) / p.impresiones);
    const ficha = p.ficha;
    // La hora sale del export si la trae; si no (el libro TOP POSTS no la trae), de la ficha: primero la hora real
    // de publicado_en y, si no, la de programado_para cuando ese día coincide con el del post.
    const horaFicha = (c) => {
      const f = c ? parsearFecha(c) : null;
      return f && f.fecha === p.fecha ? f.hora : null;
    };
    p.rasgos = {
      dia: diaDe(p.fecha),
      franja: franjaDe(p.hora ?? horaFicha(ficha?.publicado_en) ?? horaFicha(ficha?.programado_para)),
      trabajo: ficha?.trabajo ?? null,
      pilar: ficha?.pilar ?? null,
      formato: ficha?.formato ?? null,
      arranque: ficha?.arranque ? familias.get(ficha.arranque) ?? ficha.arranque : null,
      talla: ficha?.talla ?? null,
      cierre: ficha?.cierre ?? null,
    };
  }

  // Patrones: mediana del grupo contra mediana del resto, por rasgo y métrica principal.
  const total = posts.length;
  const nivel = confianza(total);
  const patrones = [];
  const gruposChicos = [];
  if (total >= NIVELES.baja) {
    for (const rasgo of ["trabajo", "pilar", "formato", "arranque", "talla", "cierre", "dia", "franja"]) {
      const valores = [...new Set(posts.map((p) => p.rasgos[rasgo]).filter((v) => v != null))].sort();
      for (const valor of valores) {
        const grupo = posts.filter((p) => p.rasgos[rasgo] === valor);
        const resto = posts.filter((p) => p.rasgos[rasgo] !== valor);
        if (grupo.length < MIN_GRUPO) {
          if (!["dia", "franja"].includes(rasgo)) gruposChicos.push({ rasgo, valor, n: grupo.length });
          continue;
        }
        if (!resto.length) continue;
        for (const metrica of ["conversacion_x1000", "alcance_relativo"]) {
          const g = mediana(grupo.map((p) => p[metrica]).filter((x) => x != null));
          const r = mediana(resto.map((p) => p[metrica]).filter((x) => x != null));
          if (g == null || r == null || r === 0) continue;
          const dif = (g - r) / r;
          // La confianza de un patrón la pone el lado más chico de la comparación (grupo o resto), con los mismos
          // NIVELES: un grupo de 3 entre 12 posts es una pista (baja), no un patrón de confianza alta.
          const nivelPatron = confianza(Math.min(grupo.length, resto.length));
          if (Math.abs(dif) >= DIFERENCIA) patrones.push({ rasgo, valor, metrica, grupo_n: grupo.length, resto_n: resto.length, diferencia_pct: Math.round(dif * 100), confianza: nivelPatron, sentido: dif > 0 ? "arriba" : "abajo" });
        }
      }
    }
  }
  patrones.sort((a, b) => Math.abs(b.diferencia_pct) - Math.abs(a.diferencia_pct) || a.rasgo.localeCompare(b.rasgo) || String(a.valor).localeCompare(String(b.valor)));
  const nombreMetrica = { conversacion_x1000: "conversación por mil", alcance_relativo: "alcance relativo" };
  const frase = (p) => `${p.rasgo} = ${p.valor}: ${p.diferencia_pct > 0 ? "+" : ""}${p.diferencia_pct} % en ${nombreMetrica[p.metrica]} (n = ${p.grupo_n}, confianza ${p.confianza})`;
  gruposChicos.sort((a, b) => a.n - b.n || a.rasgo.localeCompare(b.rasgo) || String(a.valor).localeCompare(String(b.valor)));

  let franja_recomendada = null;
  for (const f of FRANJAS.map((x) => x.id)) {
    const g = posts.filter((p) => p.rasgos.franja === f);
    const r = posts.filter((p) => p.rasgos.franja && p.rasgos.franja !== f);
    if (g.length < MIN_FRANJA || r.length < MIN_FRANJA) continue;
    const mg = mediana(g.map((p) => p.alcance_relativo));
    const mr = mediana(r.map((p) => p.alcance_relativo));
    const dif = mr ? (mg - mr) / mr : 0;
    if (dif >= DIFERENCIA && (!franja_recomendada || dif * 100 > franja_recomendada.diferencia_pct)) franja_recomendada = { franja: f, diferencia_pct: Math.round(dif * 100), grupo_n: g.length, resto_n: r.length };
  }

  const orden = [...posts].sort((a, b) => (b.conversacion_x1000 ?? -1) - (a.conversacion_x1000 ?? -1) || b.alcance_relativo - a.alcance_relativo || a.fecha.localeCompare(b.fecha));
  const resumir = (p) => ({ fecha: p.fecha, texto: p.texto ? p.texto.slice(0, 80) : null, url: p.url, impresiones: p.impresiones, comentarios: p.comentarios, interaccion_pct: p.interaccion_pct, conversacion_x1000: p.conversacion_x1000, alcance_relativo: p.alcance_relativo, ficha: p.ficha?.id ?? null, cruce: p.cruce, rasgos: Object.fromEntries(Object.entries(p.rasgos).filter(([, v]) => v != null)) });
  const nMostrar = Math.min(MOSTRAR, Math.floor(orden.length / 2));
  const fechas = posts.map((p) => p.fecha).sort();
  return {
    periodo: { desde: fechas[0] ?? null, hasta: fechas.at(-1) ?? null },
    posts: total,
    con_ficha: posts.filter((p) => p.ficha).length,
    cruce_por_fecha: posts.filter((p) => p.cruce === "fecha").map((p) => ({ fecha: p.fecha, url: p.url, ficha: p.ficha.id })),
    sin_ficha: posts.filter((p) => !p.ficha).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((p) => ({ fecha: p.fecha, url: p.url, texto: p.texto ? p.texto.slice(0, 80) : null })),
    fichas_sin_post: fichasSinPost(fichas, posts, fechas),
    asignaciones_sin_efecto,
    confianza: nivel,
    fuente,
    variante_interaccion: variante,
    formato_fecha: formatoFecha,
    aviso_fechas,
    tablas_unidas_por_url: unidas,
    medianas: {
      impresiones: redondear(medImp),
      interaccion_pct: redondear(mediana(posts.map((p) => p.interaccion_pct).filter((x) => x != null))),
      conversacion_x1000: redondear(mediana(posts.map((p) => p.conversacion_x1000).filter((x) => x != null))),
    },
    mejores: orden.slice(0, nMostrar).map(resumir),
    flojos: orden.slice(orden.length - nMostrar).reverse().map(resumir),
    patrones,
    repite: patrones.filter((p) => p.sentido === "arriba").map(frase),
    deja: patrones.filter((p) => p.sentido === "abajo").map(frase),
    prueba: gruposChicos.slice(0, MOSTRAR).map((g) => `${g.rasgo} = ${g.valor}: solo ${g.n} post${g.n === 1 ? "" : "s"}; publica más para saber si funciona`),
    franja_recomendada,
    columnas_sin_usar: sinUsar,
    filas_con_error: filasConError,
    _posts: posts,
  };
}

// Fichas de post o carrusel con día previsto dentro del periodo de los datos que no cruzaron con ningún post: son
// las candidatas para preguntarle a la persona a cuál corresponde cada post «sin ficha». La ventana se abre hacia
// atrás VENTANA_LOTE días: un lote redactado el domingo, sin programado_para, tiene como día previsto ese domingo.
function fichasSinPost(fichas, posts, fechas) {
  const usadas = new Set(posts.map((p) => p.ficha).filter(Boolean));
  const hasta = fechas.at(-1);
  const desde = fechas[0] ? new Date(Date.parse(`${fechas[0]}T12:00:00Z`) - VENTANA_LOTE * unDia).toISOString().slice(0, 10) : undefined;
  return fichas
    .filter((f) => !usadas.has(f) && f.estado !== "descartado")
    .map((f) => ({ id: f.id, dia_previsto: diaPrevisto(f), primera_linea: f.primera_linea ?? null, url: f.url ?? null }))
    .filter((f) => f.dia_previsto && f.dia_previsto >= desde && f.dia_previsto <= hasta)
    .sort((a, b) => a.dia_previsto.localeCompare(b.dia_previsto) || String(a.id).localeCompare(String(b.id)));
}

export function resumenMarkdown(r) {
  const l = [`# Auditoría de LinkedIn · ${r.periodo.desde ?? "?"} a ${r.periodo.hasta ?? "?"}`, ""];
  const porFecha = r.cruce_por_fecha.length ? ` (${r.cruce_por_fecha.length} por fecha, a confirmar)` : "";
  const delArchivo = r.fuente?.fecha_datos ? `, datos del ${r.fuente.fecha_datos}` : "";
  l.push(`Fuente: ${r.fuente?.archivo ?? "datos pegados"} (${r.fuente?.tipo ?? "tabla"}${delArchivo}) · ${r.posts} posts · ${r.con_ficha} con ficha${porFecha} · confianza: ${r.confianza}`);
  l.push(`Interacción calculada con: ${r.variante_interaccion}.`);
  if (r.tablas_unidas_por_url) l.push("La hoja traía dos tablas lado a lado; las uní por la URL de cada post.");
  if (r.aviso_fechas) l.push(`Fechas: ${r.aviso_fechas}`);
  l.push(`Medianas: ${r.medianas.impresiones} impresiones · ${r.medianas.interaccion_pct} % de interacción · ${r.medianas.conversacion_x1000 ?? "[FALTA: comentarios]"} comentarios por mil impresiones.`, "");
  const tabla = (titulo, lista) => {
    l.push(`## ${titulo}`, "", "| Fecha | Post | Impresiones | Conversación por mil | Alcance relativo |", "|---|---|---|---|---|");
    for (const p of lista) l.push(`| ${p.fecha} | ${(p.texto ?? p.url ?? "[sin texto]").replace(/\|/g, "/").slice(0, 50)} | ${p.impresiones} | ${p.conversacion_x1000 ?? "[FALTA]"} | ${p.alcance_relativo} |`);
    l.push("");
  };
  tabla("Mejores", r.mejores);
  tabla("Más flojos", r.flojos);
  const lista = (titulo, xs, vacio) => {
    l.push(`## ${titulo}`, "");
    if (xs.length) for (const x of xs) l.push(`- ${x}`);
    else l.push(`- ${vacio}`);
    l.push("");
  };
  const motivo = r.posts < NIVELES.baja ? `con ${r.posts} posts no hay patrón todavía` : r.con_ficha < MIN_GRUPO ? "sin fichas suficientes solo se puede mirar el día y la franja" : "ningún grupo llega a 20 % de diferencia con 3 posts o más";
  lista("Repite", r.repite, motivo);
  lista("Deja", r.deja, motivo);
  lista("Prueba", r.prueba, "nada pendiente de probar");
  if (r.asignaciones_sin_efecto?.length) {
    l.push("## --asignar sin efecto", "", "Estas asignaciones no cambiaron nada. Revisa la URL o el id de la ficha y repite.", "");
    for (const a of r.asignaciones_sin_efecto) l.push(`- ${a.url} = ${a.ficha}: ${a.motivo}`);
    l.push("");
  }
  if (r.cruce_por_fecha.length) {
    l.push("## Cruce por fecha (confírmalo)", "", "Solo coincide el día: ese día hubo un post y una ficha. Si alguno está mal, repite con --asignar \"URL=ninguna\".", "");
    for (const c of r.cruce_por_fecha) l.push(`- ${c.fecha} · ${c.url ?? "[sin URL]"} → ${c.ficha}`);
    l.push("");
  }
  if (r.sin_ficha.length) {
    l.push("## Sin ficha", "", "Pregunta a qué pieza corresponde cada uno y repite con --asignar \"URL=id-de-la-ficha\".", "");
    for (const p of r.sin_ficha.slice(0, MOSTRAR_SIN_FICHA)) l.push(`- ${p.fecha} · ${p.url ?? "[sin URL]"}${p.texto ? ` · ${p.texto.replace(/\s+/g, " ").slice(0, 50)}` : ""}`);
    if (r.sin_ficha.length > MOSTRAR_SIN_FICHA) l.push(`- … y ${r.sin_ficha.length - MOSTRAR_SIN_FICHA} más (están en resumen.json).`);
    if (r.fichas_sin_post.length) l.push("", `Fichas del periodo sin post: ${r.fichas_sin_post.map((f) => `${f.id} (${f.dia_previsto})`).join(", ")}.`);
    l.push("");
  }
  if (r.franja_recomendada) l.push(`Franja recomendada para plan-semanal: ${r.franja_recomendada.franja} (+${r.franja_recomendada.diferencia_pct} % de alcance relativo, ${r.franja_recomendada.grupo_n} posts contra ${r.franja_recomendada.resto_n}).`, "");
  if (r.columnas_sin_usar.length) l.push(`Columnas sin usar: ${r.columnas_sin_usar.join(", ")}.`);
  if (r.filas_con_error.length) l.push(`Filas con error (no se adivinaron): ${r.filas_con_error.map((f) => `fila ${f.fila} (${f.motivo})`).join("; ")}.`);
  return l.join("\n").trim() + "\n";
}

// Anota en cada ficha cruzada sus métricas y, si estaban vacíos, la URL del post y el día en que salió (con la hora
// de programado_para si ese día coincide). No toca ningún otro campo.
export function escribirFichas(r, hoy) {
  let n = 0;
  const f0 = r.fuente ?? {};
  const fuente = `${f0.archivo ?? "datos pegados"}${f0.fecha_datos ? ` (datos del ${f0.fecha_datos})` : ""}`;
  for (const p of r._posts) {
    if (!p.ficha) continue;
    const ruta = p.ficha._ruta;
    const f = JSON.parse(fs.readFileSync(ruta, "utf8"));
    f.metricas = { impresiones: p.impresiones, reacciones: p.reacciones, comentarios: p.comentarios, compartidos: p.compartidos, clics: p.clics, guardados: p.guardados, envios: p.envios, fuente, fecha: hoy };
    if (!f.url && p.url) f.url = p.url;
    if (!f.publicado_en) {
      // programado_para ya viene en hora local (si traía zona, analizarFilas lo convirtió): publicado_en es local.
      const local = p.ficha.programado_para;
      const prog = local ? parsearFecha(local) : null;
      f.publicado_en = prog && prog.fecha === p.fecha ? local : p.fecha;
    }
    fs.writeFileSync(ruta, JSON.stringify(f, null, 2) + "\n");
    n++;
  }
  return n;
}

export function leerDatos(ruta, hoja = null) {
  const ext = path.extname(ruta).toLowerCase();
  if (ext === ".xlsx") {
    const libro = leerLibroXLSX(fs.readFileSync(ruta), hoja);
    return { filas: libro.filas, tipo: "xlsx", hoja: libro.hoja };
  }
  if (hoja) throw new ErrorDatos("--hoja solo sirve con un archivo .xlsx.");
  const texto = fs.readFileSync(ruta, "utf8");
  if (ext === ".csv") return { filas: leerCSV(texto), tipo: "csv" };
  return { filas: leerTabla(texto), tipo: "tabla" };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
const AYUDA = `analizar.mjs: analiza los números de tus publicaciones de LinkedIn (export o tabla pegada).

Uso:
  node analizar.mjs --datos <archivo> [--fichas trabajo/] [--hoja nombre] [--mapa "Columna=campo,…"]
                    [--fecha-formato dma|mda|amd] [--desde AAAA-MM-DD] [--hasta AAAA-MM-DD] [--salida dir]
                    [--asignar "URL=id"]… [--fecha-datos AAAA-MM-DD] [--escribir-fichas] [--hoy AAAA-MM-DD]
                    [--zona America/Mexico_City] [--json] [--help]

Lee .csv (coma, punto y coma o tabulador), .xlsx y tablas en .md o .txt. Reconoce columnas en español e inglés;
--mapa gana siempre. Campos: ${CAMPOS.join(", ")}.
--hoja  qué hoja del .xlsx leer. Sin ella usa «TOP POSTS» en el libro de estadísticas de un perfil personal (y une
        sus dos tablas por URL) o la primera hoja con fecha e impresiones en el encabezado. Las hojas de totales
        (DISCOVERY, ENGAGEMENT, FOLLOWERS, DEMOGRAPHICS) se rechazan: no traen un renglón por post.
--fecha-formato  sin él, se deduce de las fechas que solo admiten una lectura; si vienen mezcladas, sale con 1.
Métricas: interacción %, conversación por mil impresiones, alcance relativo (contra tu post típico).
Patrones: grupos de ${MIN_GRUPO} posts o más con ${DIFERENCIA * 100} % de diferencia contra la mediana del resto.
Cruce con fichas: por URL, por primera línea y fecha, y por fecha sola cuando ese día hay un solo post y una sola
        ficha (sale en «Cruce por fecha» para confirmarlo). La franja usa la hora del export o la de la ficha.
--asignar "URL=id"  dice a qué ficha corresponde un post (se repite; «URL=ninguna» quita un cruce equivocado). Si
        la URL no está en los datos, el id no existe o la ficha ya quedó con otro post, lo dice en «--asignar sin
        efecto» (y en asignaciones_sin_efecto del JSON).
--zona  zona horaria de la persona (la de memoria/metas.md). Sin ella, la de la computadora. Sirve para pasar a hora
        local un publicado_en o programado_para que venga con zona («…Z» o «…-06:00»).
--fecha-datos  día en que se bajó el export (si no, la fecha del archivo). Va en la fuente de las métricas.
--escribir-fichas  anota en trabajo/*/ficha.json el campo metricas y, si estaban vacíos, url y publicado_en. Úsalo
        después del «sí».

Salida: 0 = ok · 1 = faltan las columnas de fecha o de impresiones, encabezados repetidos, tablas sin URL para unir,
totales por día en vez de posts, fechas mezcladas, o el archivo no se pudo leer · 2 = error de uso.`;

export function main(argv) {
  const op = { datos: null, fichas: null, hoja: null, mapa: null, "fecha-formato": null, desde: null, hasta: null, salida: null, hoy: null, "fecha-datos": null, zona: null, escribir: false, json: false };
  const conValor = ["--datos", "--fichas", "--hoja", "--mapa", "--fecha-formato", "--desde", "--hasta", "--salida", "--hoy", "--fecha-datos", "--zona"];
  const asignar = new Map();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") return { codigo: 0, salida: AYUDA };
    if (a === "--json") op.json = true;
    else if (a === "--escribir-fichas") op.escribir = true;
    else if (a === "--asignar") {
      const v = argv[++i];
      const corte = v?.lastIndexOf("=") ?? -1;
      if (!v || corte < 1 || corte === v.length - 1) return { codigo: 2, error: '--asignar va como "URL=id-de-la-ficha" (o "URL=ninguna").' };
      const k = claveURL(v.slice(0, corte));
      if (!k) return { codigo: 2, error: "--asignar: falta la URL." };
      asignar.set(k, { id: v.slice(corte + 1).trim(), url: v.slice(0, corte).trim() });
    }
    else if (conValor.includes(a)) {
      if (argv[i + 1] === undefined) return { codigo: 2, error: `Falta el valor de ${a}.` };
      op[a.slice(2)] = argv[++i];
    } else return { codigo: 2, error: `No entiendo «${a}». Usa --help.` };
  }
  if (!op.datos) return { codigo: 2, error: "Falta --datos <archivo>. Usa --help." };
  if (op["fecha-formato"] !== null && !["dma", "mda", "amd"].includes(op["fecha-formato"])) return { codigo: 2, error: "--fecha-formato acepta dma, mda o amd." };
  if (op.zona !== null && !zonaValida(op.zona)) return { codigo: 2, error: `--zona: no conozco «${op.zona}». Va como America/Mexico_City, America/Bogota, Europe/Madrid…` };
  const fechaReal = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(`${x}T12:00:00Z`)) && new Date(`${x}T12:00:00Z`).toISOString().slice(0, 10) === x;
  for (const f of ["desde", "hasta", "hoy", "fecha-datos"]) if (op[f] && !fechaReal(op[f])) return { codigo: 2, error: `--${f} va como AAAA-MM-DD y tiene que ser una fecha que exista.` };
  let mapa;
  try {
    mapa = parsearMapa(op.mapa);
  } catch (e) {
    return { codigo: 2, error: e.message };
  }
  if (!fs.existsSync(op.datos)) return { codigo: 2, error: `No existe el archivo ${op.datos}.` };
  let leido;
  try {
    leido = leerDatos(op.datos, op.hoja);
  } catch (e) {
    if (e instanceof ErrorDatos) return { codigo: 1, error: e.message };
    return { codigo: 1, error: `No pude leer ${path.basename(op.datos)}: ${e.message}. Ábrelo y guárdalo como CSV, o pega la tabla.` };
  }
  const fechaDatos = op["fecha-datos"] ?? hoyLocal(fs.statSync(op.datos).mtime);
  const r = analizarFilas(leido.filas, { mapa, asignar, fichas: leerFichas(op.fichas), zona: op.zona ?? undefined, formatoFecha: op["fecha-formato"], desde: op.desde, hasta: op.hasta, fuente: { archivo: path.basename(op.datos), tipo: leido.tipo, fecha_datos: fechaDatos, ...(leido.hoja ? { hoja: leido.hoja } : {}) } });
  if (r.error) return { codigo: 1, error: r.error, salida: op.json ? JSON.stringify(r, null, 2) : null };
  const { _posts, ...publico } = r;
  const md = resumenMarkdown(r);
  const hoy = op.hoy ?? hoyLocal();
  if (op.salida) {
    try {
      fs.mkdirSync(op.salida, { recursive: true });
      fs.writeFileSync(path.join(op.salida, "resumen.json"), JSON.stringify(publico, null, 2) + "\n");
      fs.writeFileSync(path.join(op.salida, "resumen.md"), md);
    } catch (e) {
      return { codigo: 2, error: `No pude guardar en «${op.salida}» (${e.code ?? e.message}). Revisa que la carpeta se pueda crear y que tengas permiso de escribir ahí.` };
    }
  }
  let notaFichas = "";
  if (op.escribir) notaFichas = `\nAnoté métricas en ${escribirFichas(r, hoy)} fichas.`;
  if (op.json) return { codigo: 0, salida: JSON.stringify(publico, null, 2) };
  return { codigo: 0, salida: md + (op.salida ? `\nGuardé resumen.json y resumen.md en ${op.salida}.` : "") + notaFichas };
}

// La fecha de hoy en la zona de la computadora (no en UTC: en México, después de las 18:00 la fecha UTC ya es la de mañana).
function hoyLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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

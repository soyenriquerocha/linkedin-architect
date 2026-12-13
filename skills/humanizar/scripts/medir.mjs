#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// medir.mjs: mide si un texto para LinkedIn suena prestado. Seis señales con semáforo (verde, amarillo, rojo o
// sin-datos) y un veredicto por conteo: pasa, revisar o rehacer. Solo librería estándar de Node 20 o más, sin red.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const LEXICO_BASE = path.join(AQUI, "..", "assets", "lexico.json");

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

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------
// Con menos de 5 frases o 40 palabras, cualquier estadística de ritmo o de anclas es ruido: se reporta sin-datos.
const MIN_FRASES = 5;
const MIN_PALABRAS = 40;
// Una frase «se parece» a la mediana si está a 2 palabras o menos: es la diferencia que el oído no distingue.
const TOLERANCIA_RITMO = 2;
// Si la mitad de las frases miden casi igual se oye el metrónomo; con 7 de cada 10 ya es plantilla.
const RITMO_AMARILLO = 0.5;
const RITMO_ROJO = 0.7;
// Párrafos de una sola frase corta (12 palabras o menos): una lista de 3 a 5 es un recurso; 6 seguidos, una escalera.
const PARRAFO_CORTO = 12;
const RACHA_AMARILLO = 6;
// Anclas por cada 100 palabras: un post de unas 200 palabras debería traer al menos 3 (un número, un nombre, un
// momento) = 1.5. Con menos de la mitad no hay de dónde agarrarse.
const CONCRETO_AMARILLO = 1.5;
const CONCRETO_ROJO = 0.75;
// Peso del léxico por cada 100 palabras: 0.6 es un relleno leve cada 170 palabras, normal al escribir; 1.8 equivale a
// tres rellenos o a una marca fuerte cada 100 palabras.
const MULETILLAS_AMARILLO = 0.6;
const MULETILLAS_ROJO = 1.8;
// En textos cortos (comentarios, mensajes) se suma el peso sin dividir: 1 punto ya se nota, 2 suena a plantilla.
const CORTO_AMARILLO = 1;
const CORTO_ROJO = 2;
// Moldes distintos: uno puede ser un recurso; dos en un texto corto ya son un patrón.
const MOLDES_ROJO = 2;
// Restos de formato: uno o dos se cuelan al pegar; tres indican texto pegado sin revisar.
const HUELLAS_ROJO = 3;
// Más de 80 palabras sin ninguna marca de primera persona suena a folleto, no a alguien contando algo.
const PRIMERA_PERSONA_MIN_PALABRAS = 80;
// Una entrada de evitar del léxico personal sin peso propio vale 2: es algo que la persona corrigió más de una vez.
const PESO_EVITAR = 2;
// Margen de emojis sobre el máximo medido en la huella: uno más se tolera, más que eso ya no es su voz.
const MARGEN_EMOJIS = 1;
// Textos de menos de 40 palabras se miden en modo corto si se pide --corto.
export const PALABRAS_CORTO = 40;

const MESES_DIAS = new Set(["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "setiembre", "octubre", "noviembre", "diciembre", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]);
const PRIMERA_PERSONA = new Set(["yo", "me", "mi", "mis", "conmigo", "nosotros", "nosotras", "nuestro", "nuestra", "nuestros", "nuestras", "nos"]);
// Trato: heurística corta: unas 35 formas frecuentes repartidas entre tú, usted y vos; por eso mezclar da amarillo y solo
// contradecir el trato declarado da rojo.
const FORMAS_TU = new Set(["tu", "tus", "te", "ti", "contigo", "tienes", "puedes", "quieres", "sabes", "haces", "necesitas", "buscas", "crees", "piensas", "eres", "vas"]);
// Usted sin duda: el pronombre y los imperativos con pronombre pegado. «Ustedes» no entra: en LATAM es el plural de tú.
const FORMAS_USTED = new Set(["usted", "cuenteme", "digame", "permitame", "escribame", "llameme"]);
// Estas formas son también subjuntivo de yo y de él/ella («que el cliente me llame»), así que solo cuentan como usted
// cuando abren la frase, que es donde va el imperativo («Revise sus gastos»).
const FORMAS_USTED_AL_INICIO = new Set(["escriba", "llame", "revise", "piense", "comparta", "considere", "agende"]);
// En vos solo van formas que no chocan con tú al quitar la tilde («sabés» sin tilde sería «sabes»).
const FORMAS_VOS = new Set(["vos", "tenes", "podes", "queres", "sos", "decime", "contame", "fijate"]);

const NIVELES = { rojo: 3, amarillo: 2, verde: 1, "sin-datos": 0 };
const COMO_ARREGLAR = {
  ritmo: "Mezcla frases de 4 a 25 palabras; junta dos cortas o parte una larga.",
  concreto: "Agrega un número, un nombre o un momento que sí pasó. Si no lo tienes: [FALTA: …].",
  muletillas: "Borra o cambia las frases marcadas; di la idea sin relleno.",
  moldes: "Reescribe cada molde como frase normal (references/como-reescribir.md).",
  huellas: "Pasa el texto por limpiar.mjs y revisa las rayas a mano.",
  voz: "Compáralo con memoria/voz.md: quita lo que nunca dirías y respeta el trato.",
};

// ---------------------------------------------------------------------------------------------------------------
// Léxico
// ---------------------------------------------------------------------------------------------------------------
function escaparRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
export function regexEntrada(t, raiz = false, banderas = "giu") {
  const cuerpo = escaparRegex(sinAcentos(t)) + (raiz ? "[\\p{L}]*" : "");
  return new RegExp(`(?<![\\p{L}\\p{N}])${cuerpo}(?![\\p{L}\\p{N}])`, banderas);
}
export function cargarLexico(ruta = LEXICO_BASE) {
  return JSON.parse(fs.readFileSync(ruta, "utf8"));
}
export function cargarPersonal(ruta) {
  if (!ruta) return { evitar: [], permitidas: [] };
  const j = JSON.parse(fs.readFileSync(ruta, "utf8"));
  const norm = (x) => (typeof x === "string" ? { t: x } : x);
  return {
    evitar: (j.evitar ?? []).map(norm).filter((e) => e && e.t),
    permitidas: (j.permitidas ?? []).map((x) => sinAcentos(typeof x === "string" ? x : x.t ?? "")).filter(Boolean),
  };
}
export function compilarMoldes(lexico) {
  return (lexico.moldes ?? []).map((m) => ({ ...m, re: new RegExp(m.expresion, "iu") }));
}

// Busca las entradas del léxico en el texto. Devuelve [{ t, familia, peso, veces, cuenta }].
export function buscarLexico(texto, lexico, personal = { evitar: [], permitidas: [] }) {
  const base = sinAcentos(texto);
  const hallados = [];
  const permitidas = new Set(personal.permitidas);
  const todas = [
    ...lexico.entradas,
    ...personal.evitar.map((e) => ({ t: e.t, familia: "personal", peso: e.peso ?? PESO_EVITAR, accion: e.por ? "cambiar" : "marcar", por: e.por })),
  ];
  for (const e of todas) {
    if (permitidas.has(sinAcentos(e.t))) continue;
    const veces = (base.match(regexEntrada(e.t, e.raiz)) ?? []).length;
    if (!veces) continue;
    // Los enlaces de ensayo («además», «por otro lado») solo cuentan desde la segunda vez: una vez es normal.
    const cuenta = e.familia === "enlaces" ? veces - 1 : veces;
    if (cuenta <= 0) continue;
    hallados.push({ t: e.t, familia: e.familia, peso: e.peso, veces, cuenta });
  }
  return hallados;
}

// ---------------------------------------------------------------------------------------------------------------
// Huellas de formato (lo que limpiar.mjs arregla)
// ---------------------------------------------------------------------------------------------------------------
const RE_EMOJI = /\p{RGI_Emoji}/gv;
export function contarHuellas(texto) {
  const sinEmoji = String(texto).replace(RE_EMOJI, "");
  const detalle = [];
  const sumar = (nombre, n) => {
    if (n > 0) detalle.push({ tipo: nombre, veces: n });
  };
  sumar("invisibles", (sinEmoji.match(/\p{Cf}/gu) ?? []).length);
  sumar("espacios raros", (sinEmoji.match(/[^\S\n\r\t ]/gu) ?? []).filter((c) => /\p{Zs}/u.test(c)).length);
  sumar("rayas a media frase", (sinEmoji.match(/(?<=[^\s\n])[\t ]*—[\t ]*(?=\S)/gu) ?? []).length);
  // Las comillas curvas vienen en pares: un par cuenta como un resto.
  sumar("comillas curvas", Math.ceil((sinEmoji.match(/[“”‘’]/gu) ?? []).length / 2));
  sumar("negrita falsa", (sinEmoji.match(/[\u{1D400}-\u{1D7FF}]+/gu) ?? []).length);
  sumar("markdown", (sinEmoji.match(/\*\*[^*\n]+\*\*|__[^_\n]+__|^#{1,6}\s/gmu) ?? []).length);
  sumar("viñetas tipográficas", (sinEmoji.match(/^[\t ]*[•▪◦‣●○■□➤►▸]/gmu) ?? []).length);
  return { total: detalle.reduce((a, d) => a + d.veces, 0), detalle };
}

// ---------------------------------------------------------------------------------------------------------------
// Voz
// ---------------------------------------------------------------------------------------------------------------
export function leerVoz(texto) {
  const voz = { nunca: [], trato: null };
  const m = String(texto).match(/^##\s*Lo que nunca dir[ií]a\s*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/mu);
  if (m) {
    for (const linea of m[1].split("\n")) {
      const limpia = linea.replace(/^\s*[-*]\s*/, "").trim();
      if (!limpia || /^«[A-ZÁÉÍÓÚÑ_]+»$/.test(limpia)) continue;
      const citadas = [...limpia.matchAll(/[«"“]([^»"”]+)[»"”]/gu)].map((x) => x[1].trim());
      const partes = citadas.length ? citadas : limpia.split(/[,;]/).map((x) => x.replace(/\(.*?\)/g, "").trim());
      for (const p of partes) if (p && p.length <= 60) voz.nunca.push(p);
    }
  }
  const t = String(texto).match(/(?<![\p{L}])de (tú|tu|usted|vos)(?![\p{L}])/iu);
  if (t) voz.trato = sinAcentos(t[1]) === "tu" ? "tu" : sinAcentos(t[1]);
  return voz;
}

export function contarTrato(texto) {
  const c = { tu: 0, usted: 0, vos: 0 };
  // Frase = lo que va después de un punto, signo de apertura o salto de renglón.
  for (const frase of String(texto).split(/[.!?…\n¿¡]+/u)) {
    palabras(frase).forEach((p, i) => {
      const w = sinAcentos(p);
      if (FORMAS_USTED.has(w) || (i === 0 && FORMAS_USTED_AL_INICIO.has(w))) c.usted++;
      else if (FORMAS_VOS.has(w)) c.vos++;
      else if (FORMAS_TU.has(w)) c.tu++;
    });
  }
  return c;
}

// ---------------------------------------------------------------------------------------------------------------
// Señales
// ---------------------------------------------------------------------------------------------------------------
function senal(id, nivel, valor, detalle = []) {
  return { id, nivel, valor, detalle, como_arreglar: nivel === "verde" || nivel === "sin-datos" ? "" : COMO_ARREGLAR[id] };
}

export function contarAnclas(texto) {
  const anclas = [];
  for (const m of String(texto).matchAll(/[$€]?\d+(?:[.,:]\d+)*\s*%?/gu)) anclas.push(m[0].trim());
  for (const m of String(texto).matchAll(/[«"“]([^»"”\n]{3,})[»"”]/gu)) anclas.push(`«${m[1]}»`);
  for (const f of frases(texto)) {
    const ps = palabras(f);
    let enNombre = false;
    for (let i = 1; i < ps.length; i++) {
      const esNombre = /^\p{Lu}/u.test(ps[i]) && ps[i].length >= 2;
      if (esNombre && !enNombre) anclas.push(ps[i]);
      enNombre = esNombre;
    }
    for (const p of ps) if (MESES_DIAS.has(sinAcentos(p))) anclas.push(p);
  }
  return anclas;
}

export function medir(texto, opciones = {}) {
  const { corto = false, voz = null, huella = null, lexico = cargarLexico(), personal = { evitar: [], permitidas: [] } } = opciones;
  const ps = palabras(texto);
  const fs_ = frases(texto);
  const n = ps.length;
  const senales = [];
  const suficiente = fs_.length >= MIN_FRASES && n >= MIN_PALABRAS;

  if (!corto) {
    // ritmo
    if (!suficiente) senales.push(senal("ritmo", "sin-datos", null, [`${fs_.length} frases y ${n} palabras: hacen falta ${MIN_FRASES} y ${MIN_PALABRAS}`]));
    else {
      const largos = fs_.map((f) => palabras(f).length);
      const med = mediana(largos);
      const parecidas = largos.filter((l) => Math.abs(l - med) <= TOLERANCIA_RITMO).length / largos.length;
      let racha = 0;
      let maxRacha = 0;
      for (const p of parrafos(texto)) {
        const fp = frases(p);
        if (fp.length === 1 && palabras(fp[0]).length <= PARRAFO_CORTO) maxRacha = Math.max(maxRacha, ++racha);
        else racha = 0;
      }
      const nivel = parecidas >= RITMO_ROJO ? "rojo" : parecidas >= RITMO_AMARILLO || maxRacha >= RACHA_AMARILLO ? "amarillo" : "verde";
      senales.push(senal("ritmo", nivel, Number(parecidas.toFixed(2)), [`${Math.round(parecidas * 100)} % de las frases miden ${med} ± ${TOLERANCIA_RITMO} palabras`, `racha de párrafos cortos: ${maxRacha}`]));
    }
    // concreto
    if (!suficiente) senales.push(senal("concreto", "sin-datos", null, ["texto demasiado corto para contar anclas"]));
    else {
      const anclas = contarAnclas(texto);
      const por100 = (anclas.length * 100) / n;
      const nivel = por100 < CONCRETO_ROJO ? "rojo" : por100 < CONCRETO_AMARILLO ? "amarillo" : "verde";
      senales.push(senal("concreto", nivel, Number(por100.toFixed(2)), [`${anclas.length} anclas en ${n} palabras`, ...anclas.slice(0, 6)]));
    }
  }

  // muletillas
  const hallados = buscarLexico(texto, lexico, personal);
  const peso = hallados.reduce((a, h) => a + h.peso * h.cuenta, 0);
  const detalleLex = hallados.map((h) => `«${h.t}» (${h.familia}, peso ${h.peso}${h.cuenta > 1 ? ` × ${h.cuenta}` : ""})`);
  if (corto) {
    const nivel = peso >= CORTO_ROJO ? "rojo" : peso >= CORTO_AMARILLO ? "amarillo" : "verde";
    senales.push(senal("muletillas", nivel, peso, detalleLex));
  } else if (n === 0) senales.push(senal("muletillas", "sin-datos", null));
  else {
    const por100 = (peso * 100) / n;
    const nivel = por100 > MULETILLAS_ROJO ? "rojo" : por100 > MULETILLAS_AMARILLO ? "amarillo" : "verde";
    senales.push(senal("muletillas", nivel, Number(por100.toFixed(2)), detalleLex));
  }

  // moldes
  const moldes = compilarMoldes(lexico).filter((m) => m.re.test(texto));
  senales.push(senal("moldes", moldes.length >= MOLDES_ROJO ? "rojo" : moldes.length === 1 ? "amarillo" : "verde", moldes.length, moldes.map((m) => `${m.id}: «${(texto.match(m.re)?.[0] ?? "").replace(/\s+/g, " ").trim().slice(0, 60)}»`)));

  // huellas
  if (!corto) {
    const h = contarHuellas(texto);
    senales.push(senal("huellas", h.total >= HUELLAS_ROJO ? "rojo" : h.total >= 1 ? "amarillo" : "verde", h.total, h.detalle.map((d) => `${d.tipo}: ${d.veces}`)));
  }

  // voz
  if (!voz && !huella) senales.push(senal("voz", "sin-datos", null, ["sin memoria/voz.md ni memoria/huella.json"]));
  else {
    const rojos = [];
    const amarillos = [];
    const base = sinAcentos(texto);
    for (const x of voz?.nunca ?? []) if (regexEntrada(x).test(base)) rojos.push(`dice «${x}», que está en «Lo que nunca diría»`);
    const trato = contarTrato(texto);
    const usados = Object.entries(trato).filter(([, v]) => v > 0).map(([k]) => k);
    if (voz?.trato) {
      const contrarios = usados.filter((k) => k !== voz.trato);
      if (contrarios.length && !usados.includes(voz.trato)) rojos.push(`trata de ${contrarios.join(" y ")}, y tu trato es de ${voz.trato}`);
      else if (contrarios.length) amarillos.push(`mezcla trato (${usados.join(", ")})`);
    } else if (usados.length > 1) amarillos.push(`mezcla trato (${usados.join(", ")})`);
    if (n > PRIMERA_PERSONA_MIN_PALABRAS && !ps.some((p) => PRIMERA_PERSONA.has(sinAcentos(p)))) amarillos.push("no hay ninguna marca de primera persona (yo, mi, nosotros)");
    if (huella) {
      const med = mediana(fs_.map((f) => palabras(f).length));
      const fr = huella.frase ?? {};
      if (!corto && med != null && Number.isFinite(fr.p10) && Number.isFinite(fr.p90) && (med < fr.p10 || med > fr.p90)) amarillos.push(`mediana de frase ${med}, tu rango es ${fr.p10}–${fr.p90}`);
      const emojis = (String(texto).match(RE_EMOJI) ?? []).length;
      const e100 = n ? (emojis * 100) / n : 0;
      if (Number.isFinite(huella.emojis_max) && e100 > huella.emojis_max + MARGEN_EMOJIS) amarillos.push(`${e100.toFixed(1)} emojis por 100 palabras; tu máximo es ${huella.emojis_max}`);
    }
    const nivel = rojos.length ? "rojo" : amarillos.length ? "amarillo" : "verde";
    senales.push(senal("voz", nivel, rojos.length + amarillos.length, [...rojos, ...amarillos]));
  }

  const rojos = senales.filter((s) => s.nivel === "rojo").length;
  const amarillos = senales.filter((s) => s.nivel === "amarillo").length;
  // Un rojo es algo que el lector nota; dos, y el texto entero suena prestado. sin-datos no cuenta.
  const veredicto = rojos >= 2 ? "rehacer" : rojos === 1 || amarillos >= 3 ? "revisar" : "pasa";
  senales.sort((a, b) => NIVELES[b.nivel] - NIVELES[a.nivel]);
  return { veredicto, rojos, amarillos, palabras: n, frases: fs_.length, modo: corto ? "corto" : "normal", senales };
}

export function lineaHumanizar(r) {
  return `Humanizar: ${r.veredicto} · ${r.rojos} rojos · ${r.amarillos} amarillos`;
}

export function informe(r, antes = null) {
  const lineas = [lineaHumanizar(r), ""];
  const cab = antes ? "señal | antes → después | qué vio | qué cambiar" : "señal | nivel | qué vio | qué cambiar";
  lineas.push(cab);
  for (const s of r.senales) {
    const previo = antes?.senales.find((x) => x.id === s.id);
    const nivel = antes ? `${previo?.nivel ?? "-"} → ${s.nivel}` : s.nivel;
    lineas.push(`${s.id} | ${nivel} | ${s.detalle.slice(0, 3).join("; ") || "-"} | ${s.como_arreglar || "-"}`);
  }
  const peor = r.senales.find((s) => s.nivel === "rojo" || s.nivel === "amarillo");
  lineas.push("", peor ? `Empieza por: ${peor.id}` : "Nada que arreglar.");
  if (antes) lineas.push(`Antes: ${lineaHumanizar(antes)}`);
  return lineas.join("\n");
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
const AYUDA = `medir.mjs: mide si un texto para LinkedIn suena prestado.

Uso:
  node medir.mjs <archivo|-> [--corto] [--voz memoria/voz.md] [--huella memoria/huella.json]
                 [--lexico-personal memoria/lexico.json] [--antes archivo] [--json] [--help]

Señales: ritmo, concreto, muletillas, moldes, huellas y voz (verde, amarillo, rojo o sin-datos).
Veredicto: pasa (0 rojos y 2 amarillos o menos) · revisar (1 rojo, o 3 amarillos o más) · rehacer (2 rojos o más).
--corto  para comentarios, respuestas y mensajes (menos de ${PALABRAS_CORTO} palabras): solo muletillas, moldes y voz.

Salida: 0 = pasa · 1 = revisar o rehacer · 2 = error de uso.`;

function leerEntrada(ruta) {
  return ruta === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(ruta, "utf8");
}

export function main(argv) {
  const op = { corto: false, json: false };
  const sueltos = [];
  const conValor = new Set(["--voz", "--huella", "--lexico-personal", "--antes"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") return { codigo: 0, salida: AYUDA };
    if (a === "--corto") op.corto = true;
    else if (a === "--json") op.json = true;
    else if (conValor.has(a)) {
      if (argv[i + 1] === undefined) return { codigo: 2, error: `Falta el valor de ${a}.` };
      op[a.slice(2)] = argv[++i];
    } else if (a.startsWith("--")) return { codigo: 2, error: `Opción desconocida: ${a}. Usa --help.` };
    else sueltos.push(a);
  }
  if (sueltos.length !== 1) return { codigo: 2, error: "Dame un archivo (o - para leer de la entrada). Usa --help." };
  let texto, voz = null, huella = null, personal, antes = null;
  try {
    texto = leerEntrada(sueltos[0]);
    if (op.voz) voz = leerVoz(fs.readFileSync(op.voz, "utf8"));
    if (op.huella) huella = JSON.parse(fs.readFileSync(op.huella, "utf8"));
    personal = cargarPersonal(op["lexico-personal"]);
    if (op.antes) antes = fs.readFileSync(op.antes, "utf8");
  } catch (e) {
    return { codigo: 2, error: `No pude leer un archivo: ${e.message}` };
  }
  // Un texto vacío no «pasa»: no hay nada que medir (igual que revisar-post, sale como error de uso).
  if (!/[\p{L}\p{N}]/u.test(String(texto ?? ""))) return { codigo: 2, error: "El texto está vacío: no hay nada que medir. Pásame el archivo con el borrador." };
  const lexico = cargarLexico();
  const r = medir(texto, { corto: op.corto, voz, huella, lexico, personal });
  const rAntes = antes != null ? medir(antes, { corto: op.corto, voz, huella, lexico, personal }) : null;
  const codigo = r.veredicto === "pasa" ? 0 : 1;
  if (op.json) return { codigo, salida: JSON.stringify(rAntes ? { ...r, antes: rAntes } : r, null, 2) };
  return { codigo, salida: informe(r, rAntes) };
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

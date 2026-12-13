#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// revisar-mensaje.mjs: revisa un mensaje privado de LinkedIn antes de que la persona lo mande a mano: largo contra el
// tope de su tipo, enlaces, cuántas preguntas trae, si pide algo en la nota de invitación y si el seguimiento suena a
// reclamo. Con --trabajo cuenta las invitaciones con nota de hoy. Node 20 o más, sin red.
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

// Topes por tipo de mensaje. Los de la plataforma cambian: van con fecha y se pueden mover con --tope.
export const TOPES = {
  // Tope de la nota de invitación en cuentas gratuitas, a diciembre de 2026. Con Premium: --tope 300. Además, la cuenta
  // gratuita solo deja nota en unas 5 invitaciones al mes (ayuda de LinkedIn, consultada el 2026-12-12; cambia y
  // varía por cuenta), así que el tope diario de abajo casi nunca se alcanza con una cuenta gratuita.
  nota: 200,
  // Lo que cabe en la pantalla de un teléfono sin deslizar: si hay que deslizar, se siente carta de ventas.
  primero: 420,
  // Más corto que el primero: es un recordatorio con algo nuevo, no otra presentación.
  seguimiento: 300,
};
// Cada invitación pide un motivo real y eso no se sostiene con más de 10 al día; además deja la semana muy lejos de
// cualquier límite de la plataforma.
export const MAX_INVITACIONES_DIA = 10;
// Una semana laboral larga: suficiente para que lo haya visto sin que parezca insistencia.
export const DIAS_SEGUIMIENTO = 6;

const RE_ENLACE = /(?:https?:\/\/|www\.)\S+|(?<![@\p{L}\p{N}])[\p{L}\p{N}-]+\.(?:com|mx|co|io|me|net|org|app|link|ly|la|ar|cl|pe|es)(?:\/\S*)?(?![\p{L}])/iu;
const RE_AGENDA = /calendly|cal\.com|tidycal|zcal|hubspot\.com\/meetings|meet\.google|zoom\.us|teams\.microsoft|savvycal/i;
// Verbos y palabras de pedir que no van en una nota de invitación: la nota abre la puerta, no vende.
const RE_PEDIR = /(?<![\p{L}])(?:agend\p{L}*|llamad\p{L}*|reuni[oó]n\p{L}*|videollamad\p{L}*|cotizaci[oó]n\p{L}*|demo|propuesta comercial|\d+\s*min(?:utos)?\s+de\s+tu\s+tiempo|te\s+(?:vendo|ofrezco))(?![\p{L}])/iu;
// Fórmulas de reclamo en un seguimiento: no aportan nada nuevo y suenan a cobranza.
const RE_RECLAMO = /(?<![\p{L}])(?:viste mi mensaje|vist[ae] mi (?:nota|correo)|solo para dar seguimiento|s[oó]lo paso a recordar|retomo|te escribo de nuevo|no he tenido respuesta|sigo esperando|por si se te pas[oó])(?![\p{L}])/iu;

// Fecha AAAA-MM-DD que existe en el calendario (2026-13-45 o 2026-02-30 no pasan).
function fechaReal(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function contarPreguntas(texto) {
  return (String(texto).match(/\?+/g) ?? []).length;
}

export function sumarHabiles(fechaISO, dias) {
  const d = new Date(`${fechaISO}T12:00:00Z`);
  let n = 0;
  while (n < dias) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dia = d.getUTCDay();
    if (dia !== 0 && dia !== 6) n++;
  }
  return d.toISOString().slice(0, 10);
}

export function invitacionesDeHoy(dirTrabajo, hoy) {
  let n = 0;
  if (!dirTrabajo || !fs.existsSync(dirTrabajo)) return 0;
  for (const carpeta of fs.readdirSync(dirTrabajo)) {
    const ruta = path.join(dirTrabajo, carpeta, "ficha.json");
    if (!fs.existsSync(ruta)) continue;
    try {
      const f = JSON.parse(fs.readFileSync(ruta, "utf8"));
      const conNota = Array.isArray(f.piezas) ? f.piezas.includes("nota") : f.nota === true;
      if (f.tipo === "mensajes" && f.fecha === hoy && conNota && f.estado !== "descartado") n++;
    } catch {
      // Una ficha rota no detiene la revisión; se ignora.
    }
  }
  return n;
}

export function revisar(texto, { tipo, tope = null, trabajo = null, hoy = null, desde = null } = {}) {
  const limpio = String(texto).trim();
  const limite = tope ?? TOPES[tipo];
  const caracteres = Math.max(grafemas(limpio), unidades(limpio));
  const bloqueos = [];
  const avisos = [];
  if (caracteres > limite) bloqueos.push(`mide ${caracteres} caracteres y el tope de ${tipo} es ${limite}`);
  if (!limpio) bloqueos.push("el mensaje está vacío");
  if (tipo !== "seguimiento") {
    if (RE_AGENDA.test(limpio)) bloqueos.push("trae un enlace de agenda: en el primer contacto no se agenda");
    else if (RE_ENLACE.test(limpio)) bloqueos.push("trae un enlace: en la nota y en el primer mensaje no van enlaces");
  }
  const preguntas = contarPreguntas(limpio);
  if (preguntas > 1) bloqueos.push(`trae ${preguntas} preguntas: deja una sola, pequeña`);
  if (tipo === "nota") {
    const m = limpio.match(RE_PEDIR);
    if (m) bloqueos.push(`la nota pide algo («${m[0]}»): la nota solo abre la puerta`);
  }
  if (tipo === "seguimiento") {
    const m = limpio.match(RE_RECLAMO);
    if (m) avisos.push(`«${m[0]}» suena a reclamo: trae algo nuevo en su lugar`);
  }
  let deHoy = null;
  if (tipo === "nota" && trabajo && hoy) {
    deHoy = invitacionesDeHoy(trabajo, hoy);
    if (deHoy >= MAX_INVITACIONES_DIA) avisos.push(`hoy ya van ${deHoy} invitaciones con nota (máximo ${MAX_INVITACIONES_DIA}): deja esta para mañana`);
  }
  const cuando = { nota: "cuando quieras; una por persona", primero: "cuando acepte la invitación, no antes", seguimiento: `${DIAS_SEGUIMIENTO} días hábiles después del primero; es el único` }[tipo];
  return {
    tipo,
    caracteres,
    tope: limite,
    preguntas,
    bloqueos,
    avisos,
    invitaciones_hoy: deHoy,
    cuando,
    seguimiento_el: desde && tipo !== "nota" ? sumarHabiles(desde, DIAS_SEGUIMIENTO) : null,
    pasa: bloqueos.length === 0,
  };
}

const AYUDA = `revisar-mensaje.mjs: revisa un mensaje privado de LinkedIn antes de mandarlo a mano.

Uso:
  node revisar-mensaje.mjs <archivo|-> --tipo nota|primero|seguimiento [--tope N] [--trabajo dir]
                           [--hoy AAAA-MM-DD] [--desde AAAA-MM-DD] [--json] [--help]

Topes: nota ${TOPES.nota} (cuenta gratuita; con Premium --tope 300) · primero ${TOPES.primero} · seguimiento ${TOPES.seguimiento}.
Bloquea: pasarse del tope, enlaces o agenda en nota y primero, más de una pregunta, pedir algo en la nota.
Avisa: fórmulas de reclamo en el seguimiento; ${MAX_INVITACIONES_DIA} invitaciones con nota hoy (con --trabajo y --hoy).
--desde  fecha en que mandaste el primero: calcula el día del seguimiento (${DIAS_SEGUIMIENTO} días hábiles).

Salida: 0 = pasa · 1 = algo bloquea · 2 = error de uso.`;

export function main(argv) {
  const op = { tipo: null, tope: null, trabajo: null, hoy: null, desde: null, json: false };
  const sueltos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") return { codigo: 0, salida: AYUDA };
    if (a === "--json") op.json = true;
    else if (["--tipo", "--tope", "--trabajo", "--hoy", "--desde"].includes(a)) {
      if (argv[i + 1] === undefined) return { codigo: 2, error: `Falta el valor de ${a}.` };
      op[a.slice(2)] = argv[++i];
    } else if (a.startsWith("--")) return { codigo: 2, error: `Opción desconocida: ${a}. Usa --help.` };
    else sueltos.push(a);
  }
  if (!Object.hasOwn(TOPES, op.tipo ?? "")) return { codigo: 2, error: "--tipo debe ser nota, primero o seguimiento." };
  if (op.tope !== null) {
    op.tope = Number(op.tope);
    if (!Number.isInteger(op.tope) || op.tope < 1) return { codigo: 2, error: "--tope va como número entero." };
  }
  for (const f of ["hoy", "desde"]) if (op[f] && !fechaReal(op[f])) return { codigo: 2, error: `--${f} va como AAAA-MM-DD y tiene que ser una fecha que exista (llegó «${op[f]}»).` };
  if (sueltos.length !== 1) return { codigo: 2, error: "Dame un archivo (o - para leer de la entrada). Usa --help." };
  let texto;
  try {
    texto = sueltos[0] === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(sueltos[0], "utf8");
  } catch (e) {
    return { codigo: 2, error: `No pude leer el archivo: ${e.message}` };
  }
  const r = revisar(texto, op);
  const codigo = r.pasa ? 0 : 1;
  if (op.json) return { codigo, salida: JSON.stringify(r, null, 2) };
  const l = [`${r.tipo}: ${r.caracteres} / ${r.tope} caracteres · ${r.pasa ? "pasa" : "no pasa"}`];
  for (const b of r.bloqueos) l.push(`- bloquea: ${b}`);
  for (const a of r.avisos) l.push(`- aviso: ${a}`);
  l.push(`Cuándo mandarlo: ${r.cuando}.`);
  if (r.seguimiento_el) l.push(`Seguimiento: el ${r.seguimiento_el}.`);
  return { codigo, salida: l.join("\n") };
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

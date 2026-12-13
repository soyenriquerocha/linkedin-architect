#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// senales.mjs: busca en los mensajes que llegaron a la bandeja de LinkedIn las señales de plantilla automática y de
// posible estafa, y dice cuál delató a cada uno. No clasifica ni contesta: eso lo hace Claude con estas señales como
// apoyo. Los mensajes entran pegados en un JSON. Node 20 o más, sin red.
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

// Un primer mensaje que llega 10 minutos o menos después de aceptar casi nunca lo escribió una persona: nadie lee un
// perfil, piensa y redacta en ese tiempo.
export const MINUTOS_RAPIDO = 10;
// Más de 60 palabras antes de la primera pregunta: una presentación de vendedor, no una conversación.
export const PALABRAS_ANTES_DE_PREGUNTAR = 60;
// Plantilla probable con 2 señales o más: una sola le pasa a cualquiera que escribe rápido.
export const MIN_PLANTILLA = 2;
// Posible estafa con 1 señal fuerte: aquí un falso positivo cuesta poco y un falso negativo, mucho.
export const MIN_ESTAFA = 1;
// «sacar-de-aqui» es señal débil: en LATAM WhatsApp es el canal normal de negocio. Solo cuenta en un primer mensaje
// al que no contestaste, y aun así necesita 1 señal más (de plantilla o de estafa) para dar «posible estafa».
export const DEBILES = new Set(["sacar-de-aqui"]);
export const OTRAS_CON_DEBIL = 1;

// Las expresiones van en español y en inglés (muchos mensajes de venta llegan en inglés). Bordes de palabra con
// propiedades Unicode para que funcionen con tildes y ñ.
const B = "(?<![\\p{L}\\p{N}])";
const E = "(?![\\p{L}\\p{N}])";
const re = (cuerpo) => new RegExp(`${B}(?:${cuerpo})${E}`, "iu");

const RE_PERFIL_GENERICO = re("(?:vi|revis[eé]|estuve viendo|me top[eé] con|me encontr[eé] con|encontr[eé]) tu perfil|tu perfil (?:me llam[oó] la atenci[oó]n|es impresionante|destaca)|perfil (?:muy )?interesante|(?:came across|saw|noticed|checked out|viewed) your profile|impressive (?:profile|background)");
const RE_ALGO_CONCRETO = re("tu (?:post|publicaci[oó]n|art[ií]culo|comentario|charla|webinar|video|libro)|publicaste|escribiste|comentaste|mencionaste|your (?:post|article|comment|talk)|you (?:wrote|posted|mentioned)");
const RE_SALUDO_NOMBRE = /^(?:hola|hi|hello|buen(?:os|as) (?:d[ií]as|tardes|noches)|estimad[oa]|hey|qu[eé] tal)[,!\s]+([^\n,!:.]{1,60})/iu;
const RE_HUECO = /[[{<%]\s*(?:nombre|name|first[_ ]?name|empresa|company)\s*[\]}>%]/iu;
const RE_AGENDA = /calendly|cal\.com|tidycal|zcal|hubspot\.com\/meetings|savvycal|meet\.google|zoom\.us|teams\.microsoft|(?:agenda|book|schedule)[^\n]{0,20}https?:\/\//i;
const RE_PIDE_LLAMADA = re("llamada|videollamada|reuni[oó]n|agend(?:ar|emos|amos)|\\d+\\s*min(?:utos)?|platicar por zoom|call|meeting|hop on|quick chat|jump on");
const RE_RECLAMO = re("te escribo de nuevo|retomo|viste mi mensaje|solo para dar seguimiento|s[oó]lo paso a recordar|no he tenido respuesta|por si se te pas[oó]|following up|bumping this|circling back|just checking in|did you see my");

const RE_SACAR = re("whats\\s?app|telegram|signal app|por signal|wechat|wa\\.me|t\\.me|p[aá]same tu (?:n[uú]mero|celular|whats)|escr[ií]beme al|por otra app|seguimos por (?:whats|telegram|correo personal)|text me|my number is|other app");
const RE_PAGO = re("pago (?:inicial|adelantado|por adelantado|[uú]nico de)|cuota de (?:inscripci[oó]n|registro|ingreso)|dep[oó]sito (?:inicial|de garant[ií]a)|kit de inicio|inversi[oó]n (?:inicial|m[ií]nima)|invertir (?:solo|desde|[uú]nicamente)?\\s*\\$?\\d|upfront|registration fee|small fee|starter kit");
const RE_ACORTADO = /(?<![\p{L}\p{N}])(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|rb\.gy|ow\.ly|is\.gd|shorturl\.at|tiny\.cc|rebrand\.ly|lnkd\.in)\//iu;
const RE_DINERO = re("ganancias? garantizad[oa]s?|ingresos (?:pasivos|garantizados|extra desde casa)|gana(?:r)? (?:hasta )?\\$?\\s?\\d[\\d.,]*\\s*(?:d[oó]lares|pesos|usd|mxn)?\\s*(?:al|por|a la|cada)\\s*(?:d[ií]a|semana|mes)|duplica tu (?:dinero|inversi[oó]n)|solo por hoy|[uú]ltimos lugares|cupo limitado hoy|guaranteed (?:returns|income|profit)|double your money|urgently need");
const RE_DATOS = re("identificaci[oó]n oficial|INE|pasaporte|CURP|n[uú]mero de cuenta|cuenta bancaria|CLABE|tarjeta de (?:cr[eé]dito|d[eé]bito)|c[oó]digo de verificaci[oó]n|c[oó]digo que te (?:lleg[oó]|mand[eé])|contrase[nñ]a|NIP|password|bank account|verification code|SSN|ID card");

export function senalesDe(m) {
  const texto = String(m.texto ?? "");
  const primero = m.es_primer_mensaje !== false;
  const plantilla = [];
  const estafa = [];
  if (primero && Number.isFinite(m.minutos_desde_aceptar) && m.minutos_desde_aceptar <= MINUTOS_RAPIDO) plantilla.push({ id: "rapido", detalle: `llegó ${m.minutos_desde_aceptar} minutos después de aceptar` });
  if (RE_PERFIL_GENERICO.test(texto) && !RE_ALGO_CONCRETO.test(texto)) plantilla.push({ id: "sin-ti", detalle: `«${texto.match(RE_PERFIL_GENERICO)[0]}» sin nombrar nada concreto tuyo` });
  const saludo = texto.trim().match(RE_SALUDO_NOMBRE);
  if (RE_HUECO.test(texto)) plantilla.push({ id: "nombre-de-molde", detalle: `hueco sin rellenar: «${texto.match(RE_HUECO)[0]}»` });
  else if (saludo) {
    const nombre = saludo[1].trim();
    const partes = nombre.split(/\s+/).filter((p) => /^\p{Lu}/u.test(p));
    if (/^\p{Lu}{3,}$/u.test(partes[0] ?? "")) plantilla.push({ id: "nombre-de-molde", detalle: `saludo con el nombre en mayúsculas: «${partes[0]}»` });
    else if (partes.length >= 3) plantilla.push({ id: "nombre-de-molde", detalle: `saludo con nombre y apellidos completos: «${partes.join(" ")}»` });
  }
  if (primero && RE_AGENDA.test(texto)) plantilla.push({ id: "agenda", detalle: "trae enlace de agenda en el primer mensaje" });
  if (primero && RE_PIDE_LLAMADA.test(texto)) plantilla.push({ id: "pide-llamada", detalle: `pide «${texto.match(RE_PIDE_LLAMADA)[0]}» en el primer mensaje` });
  const iPregunta = texto.search(/[¿?]/);
  if (iPregunta > 0) {
    const antes = palabras(texto.slice(0, iPregunta)).length;
    if (antes > PALABRAS_ANTES_DE_PREGUNTAR) plantilla.push({ id: "presentacion-larga", detalle: `${antes} palabras antes de la primera pregunta` });
  }
  if (!primero && m.contestaste === false && RE_RECLAMO.test(texto)) plantilla.push({ id: "reclamo", detalle: `insiste («${texto.match(RE_RECLAMO)[0]}») sin que hayas contestado` });

  const sinRespuesta = primero && m.contestaste !== true;
  for (const [id, rx, que] of [
    ...(sinRespuesta ? [["sacar-de-aqui", RE_SACAR, "pide pasar a otra app de mensajes sin que hayas contestado"]] : []),
    ["pago-adelantado", RE_PAGO, "pide pagar o invertir primero"],
    ["enlace-acortado", RE_ACORTADO, "trae un enlace acortado que esconde a dónde lleva"],
    ["urgencia-de-dinero", RE_DINERO, "promete dinero o mete prisa con dinero"],
    ["datos-sensibles", RE_DATOS, "pide identificación, datos bancarios o códigos"],
  ]) {
    const hallado = texto.match(rx);
    if (hallado) estafa.push({ id, detalle: `${que}: «${hallado[0]}»` });
  }
  const fuertes = estafa.filter((s) => !DEBILES.has(s.id)).length;
  const debiles = estafa.length - fuertes;
  const conDebil = debiles > 0 && fuertes + plantilla.length >= OTRAS_CON_DEBIL;
  const veredicto = fuertes >= MIN_ESTAFA || conDebil ? "posible estafa" : plantilla.length >= MIN_PLANTILLA ? "plantilla probable" : "normal";
  return { de: m.de ?? null, plantilla, estafa, veredicto };
}

export function analizar(entrada) {
  if (!Array.isArray(entrada)) throw new Error("entrada.json debe ser una lista de mensajes.");
  entrada.forEach((m, i) => {
    if (!m || typeof m !== "object" || typeof m.texto !== "string") throw new Error(`El mensaje ${i + 1} no trae «texto».`);
  });
  const mensajes = entrada.map(senalesDe);
  const conteo = { normal: 0, "plantilla probable": 0, "posible estafa": 0 };
  for (const m of mensajes) conteo[m.veredicto]++;
  return { total: mensajes.length, conteo, mensajes };
}

const AYUDA = `senales.mjs: señales de plantilla automática y de posible estafa en mensajes de la bandeja de LinkedIn.

Uso:
  node senales.mjs <entrada.json> [--json] [--help]

entrada.json: [ { "de": "…", "texto": "…", "minutos_desde_aceptar": null, "es_primer_mensaje": true, "contestaste": false } ]

Plantilla (7): rapido · sin-ti · nombre-de-molde · agenda · pide-llamada · presentacion-larga · reclamo.
Estafa (5): sacar-de-aqui · pago-adelantado · enlace-acortado · urgencia-de-dinero · datos-sensibles.
Veredicto: «posible estafa» con ${MIN_ESTAFA} señal de estafa o más; «plantilla probable» con ${MIN_PLANTILLA} de plantilla o más.

Salida: 0 = ok · 1 = hay al menos una posible estafa · 2 = error de uso o JSON mal formado.`;

export function main(argv) {
  let json = false;
  const sueltos = [];
  for (const a of argv) {
    if (a === "--help" || a === "-h") return { codigo: 0, salida: AYUDA };
    if (a === "--json") json = true;
    else if (a.startsWith("--")) return { codigo: 2, error: `Opción desconocida: ${a}. Usa --help.` };
    else sueltos.push(a);
  }
  if (sueltos.length !== 1) return { codigo: 2, error: "Dame el archivo entrada.json. Usa --help." };
  let r;
  try {
    const crudo = sueltos[0] === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(sueltos[0], "utf8");
    r = analizar(JSON.parse(crudo));
  } catch (e) {
    return { codigo: 2, error: `No pude leer los mensajes: ${e.message}` };
  }
  const codigo = r.conteo["posible estafa"] ? 1 : 0;
  if (json) return { codigo, salida: JSON.stringify(r, null, 2) };
  const l = [`${r.total} mensajes · normales ${r.conteo.normal} · plantilla probable ${r.conteo["plantilla probable"]} · posible estafa ${r.conteo["posible estafa"]}`];
  r.mensajes.forEach((m, i) => {
    const todas = [...m.estafa, ...m.plantilla];
    l.push(`${i + 1}. ${m.de ?? "(sin nombre)"} · ${m.veredicto}${todas.length ? " · " + todas.map((s) => `${s.id}: ${s.detalle}`).join("; ") : ""}`);
  });
  if (r.conteo["posible estafa"]) l.push("Ante una posible estafa: no abras enlaces, no des datos y repórtalo a mano desde LinkedIn.");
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

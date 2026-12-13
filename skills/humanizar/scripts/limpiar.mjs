#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// limpiar.mjs: quita de un texto para LinkedIn lo que se puede quitar sin pensar (caracteres invisibles, espacios
// raros, restos de formato, relleno seguro) y lista lo que hay que reescribir a mano. Respeta enlaces, correos,
// menciones, etiquetas, emojis completos, «comillas angulares» y la raya de diálogo. Node 20 o más, sin red.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const LEXICO_BASE = path.join(AQUI, "..", "assets", "lexico.json");

// Marcadores de uso privado (categoría Co): ninguna pasada los toca, así lo protegido sale tal cual.
const ABRE = "";
const CIERRA = "";
// Viñetas tipográficas que se pegan desde otros programas. La raya (—) no está: al inicio de renglón es diálogo.
const RE_VINETA = /^[\t ]*[•▪◦‣●○■□➤►▸][\t ]*/gmu;
// Bloque matemático alfanumérico: la «negrita falsa» que usan los generadores de letras raras.
const RE_NEGRITA_FALSA = /[\u{1D400}-\u{1D7FF}]/gu;
const RE_EMOJI = /\p{RGI_Emoji}/gv;
// Vocales con sus variantes acentuadas: el léxico casa aunque la persona escriba sin tildes.
const VARIANTES = { a: "aáà", e: "eéè", i: "iíï", o: "oóò", u: "uúü" };

const SUGERENCIA = {
  aperturas: "Empieza por un hecho o una escena, no por un anuncio.",
  cierres: "Termina con lo que pasó después o con una pregunta concreta.",
  relleno: "Bórralo y revisa que la frase siga en pie.",
  infladas: "Cámbialo por lo que pasó, con un número si lo tienes.",
  oficina: "Dilo como se lo dirías a un cliente en persona.",
  solemnes: "Da la noticia directo, sin ceremonia.",
  enlaces: "Ya lo usaste antes: quítalo o une las frases.",
  personal: "Está en tu léxico personal (evitar).",
};

function escapar(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function sinTildes(s) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
export function patronFlexible(t, raiz = false) {
  let p = "";
  for (const c of sinTildes(t)) p += VARIANTES[c] ? `[${VARIANTES[c]}]` : escapar(c);
  return p + (raiz ? "[\\p{L}]*" : "");
}
function mayusInicial(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export function cargarLexicos(rutaPersonal) {
  const base = JSON.parse(fs.readFileSync(LEXICO_BASE, "utf8"));
  let personal = { evitar: [], permitidas: [] };
  if (rutaPersonal) {
    const j = JSON.parse(fs.readFileSync(rutaPersonal, "utf8"));
    personal = {
      evitar: (j.evitar ?? []).map((x) => (typeof x === "string" ? { t: x } : x)).filter((x) => x && x.t),
      permitidas: (j.permitidas ?? []).map((x) => sinTildes(typeof x === "string" ? x : x.t ?? "")).filter(Boolean),
    };
  }
  return { base, personal };
}

// ---------------------------------------------------------------------------------------------------------------
// Pasadas
// ---------------------------------------------------------------------------------------------------------------
function proteger(texto) {
  const guardados = [];
  const guardar = (s) => {
    guardados.push(s);
    return `${ABRE}${guardados.length - 1}${CIERRA}`;
  };
  let t = texto;
  // Código entre acentos graves: se protege el contenido; los acentos graves se quitan en la pasada de formato.
  t = t.replace(/`([^`\n]+)`/g, (_, c) => "`" + guardar(c) + "`");
  t = t.replace(/(?:https?:\/\/|www\.)[^\s<>«»"“”]+/giu, (m) => {
    const cola = m.match(/[.,;:!?)\]]+$/)?.[0] ?? "";
    return guardar(m.slice(0, m.length - cola.length)) + cola;
  });
  t = t.replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu, guardar);
  t = t.replace(/(?<![\p{L}\p{N}])@[\p{L}\p{N}_.-]*[\p{L}\p{N}_]/gu, guardar);
  t = t.replace(/(?<![\p{L}\p{N}&])#[\p{L}\p{N}_]+/gu, guardar);
  t = t.replace(RE_EMOJI, guardar);
  return { t, guardados };
}
function restaurar(t, guardados) {
  return t.replace(new RegExp(`${ABRE}(\\d+)${CIERRA}`, "g"), (_, i) => guardados[Number(i)]);
}

function pasarInvisibles(t, cuenta) {
  const invisibles = t.match(/\p{Cf}/gu) ?? [];
  cuenta.invisibles += invisibles.length;
  t = t.replace(/\p{Cf}/gu, "");
  t = t.replace(/\p{Zs}/gu, (c) => {
    if (c === " ") return c;
    cuenta.espacios++;
    return " ";
  });
  t = t.normalize("NFC");
  t = t.replace(/[ \t]+$/gm, "");
  t = t.replace(/\n{3,}/g, "\n\n");
  return t;
}

function pasarFormato(t, cuenta, comillas) {
  t = t.replace(RE_NEGRITA_FALSA, (c) => {
    cuenta.formato++;
    return c.normalize("NFKD");
  });
  t = t.replace(/\*\*([^*\n]+)\*\*|__([^_\n]+)__/g, (_, a, b) => {
    cuenta.formato++;
    return a ?? b;
  });
  t = t.replace(/`/g, () => {
    cuenta.formato++;
    return "";
  });
  t = t.replace(/^#{1,6}[ \t]+/gm, () => {
    cuenta.formato++;
    return "";
  });
  t = t.replace(RE_VINETA, () => {
    cuenta.formato++;
    return "- ";
  });
  if (comillas !== "dejar") {
    if (comillas === "angulares") {
      t = t.replace(/“([^“”\n]*)”/g, (_, x) => {
        cuenta.formato++;
        return `«${x}»`;
      });
    }
    t = t.replace(/[“”]/g, () => {
      cuenta.formato++;
      return '"';
    });
    t = t.replace(/[‘’]/g, () => {
      cuenta.formato++;
      return "'";
    });
  }
  t = t.replace(/…/g, () => {
    cuenta.formato++;
    return "...";
  });
  return t;
}

// La raya a media frase. Los renglones que empiezan con raya son diálogo y no se tocan.
function pasarRayas(t, cuenta, modo) {
  return t
    .split("\n")
    .map((renglon) => {
      if (/^[\t ]*—/.test(renglon)) return renglon;
      return renglon.replace(/(?<=\S)[\t ]*—[\t ]*(?=\S)/g, (m) => {
        if (modo === "marcar") return m;
        cuenta.rayas++;
        return modo === "coma" ? ", " : ". ";
      });
    })
    .join("\n")
    .replace(/\. (\p{Ll})/gu, (m, l) => (modo === "punto" ? `. ${l.toUpperCase()}` : m));
}

// ¿La frase es todo el contenido de su envoltorio (la oración, unas comillas o una viñeta)? Entonces borrarla dejaría
// basura («.», «""», «- »): no se toca y va a «Por reescribir». Los incisos con raya o paréntesis no cuentan aquí:
// esos se quitan enteros más abajo.
function esTodoElEnvoltorio(todo, off, largo) {
  const antes = todo.slice(0, off);
  const izq = antes.slice(antes.lastIndexOf("\n") + 1).split(/[.!?¡¿«“"]/u).pop();
  const der = todo.slice(off + largo).split("\n")[0].split(/[.!?»”"]/u)[0];
  return !/[\p{L}\p{N}]/u.test(izq) && !/[\p{L}\p{N}]/u.test(der);
}

function pasarLexico(t, cuenta, lexicos, porReescribir = []) {
  const { base, personal } = lexicos;
  const permitidas = new Set(personal.permitidas);
  const aplicables = [
    ...base.entradas.filter((e) => e.seguro && (e.accion === "quitar" || e.accion === "cambiar")),
    ...personal.evitar.filter((e) => e.por).map((e) => ({ t: e.t, accion: "cambiar", por: e.por })),
  ].filter((e) => !permitidas.has(sinTildes(e.t)));
  for (const e of aplicables) {
    const pat = patronFlexible(e.t, e.raiz);
    if (e.accion === "cambiar") {
      const re = new RegExp(`(?<![\\p{L}\\p{N}])${pat}(?![\\p{L}\\p{N}])`, "giu");
      t = t.replace(re, (m) => {
        cuenta.lexico++;
        return /^\p{Lu}/u.test(m) ? mayusInicial(e.por) : e.por;
      });
      continue;
    }
    const re = new RegExp(`(,[\\t ]*)?(?<![\\p{L}\\p{N}])${pat}(?![\\p{L}\\p{N}])([\\t ]*,)?([\\t ]*)(\\p{Ll})?`, "giu");
    t = t.replace(re, (m, comaAntes, comaDespues, espacio, letra, off, todo) => {
      if (!letra && esTodoElEnvoltorio(todo, off, m.length)) {
        porReescribir.push({
          renglon: todo.slice(0, off).split("\n").length,
          fragmento: m.replace(/^[,\t ]+|[,\t ]+$/g, ""),
          motivo: "relleno que es toda la frase",
          sugerencia: "Quitarlo dejaría la frase, las comillas o la viñeta vacías: bórralo entero o di algo concreto en su lugar.",
        });
        return m;
      }
      cuenta.lexico++;
      const previo = todo.slice(0, off);
      const inicioFrase = !comaAntes && (/^[\t ]*$/.test(previo.split("\n").pop()) || /[.!?¿¡][\t ]*$/.test(previo));
      const sigue = letra ? (inicioFrase ? letra.toUpperCase() : letra) : "";
      if (comaAntes && comaDespues) return " " + sigue;
      if (comaAntes) return (letra ? " " : "") + sigue;
      return (inicioFrase ? "" : letra ? "" : espacio) + sigue;
    });
  }
  // Si la entrada era todo un inciso, quedan «— —» o «()» vacíos: se quitan y, si el inciso abría la frase, la
  // letra que sigue pasa a mayúscula. Un renglón que empieza con raya es diálogo y no se toca.
  const restoVacio = (re) => {
    t = t.replace(re, (m, siguiente, off, todo) => {
      const inicioRenglon = todo.lastIndexOf("\n", off - 1) + 1;
      if (/—/.test(m) && /^[\t ]*—/.test(todo.slice(inicioRenglon))) return m;
      const previo = todo.slice(0, off);
      const renglon = previo.slice(inicioRenglon);
      const abreRenglon = /^[\t ]*$/.test(renglon);
      const inicioFrase = abreRenglon || /[.!?¿¡][\t ]*$/.test(previo);
      if (!siguiente) return "";
      const letra = inicioFrase ? siguiente.toUpperCase() : siguiente;
      if (/[,.;:!?)\]»]/.test(siguiente)) return siguiente;
      return (abreRenglon ? "" : " ") + letra;
    });
  };
  restoVacio(/[\t ]*—[\t ]*—[\t ]*(\S)?/gu);
  // Solo paréntesis sueltos (con espacio o inicio antes): «print()» en un ejemplo de código no se toca.
  restoVacio(/(?<!\S)\([\t ]*\)[\t ]*(\S)?/gu);
  // Ordenar lo que dejó cada borrado: dobles espacios, espacios antes de puntuación, comas huérfanas.
  t = t.replace(/[ \t]{2,}/g, " ");
  t = t.replace(/[ \t]+([,.;:!?])/g, "$1");
  t = t.replace(/,{2,}/g, ",");
  t = t.replace(/(^|[.!?][\t ]*)[\t ]*,[\t ]*/gm, "$1");
  t = t.replace(/^[ \t]+(?=\S)/gm, (m, off, todo) => (todo[off + m.length] === "-" ? m : ""));
  return t;
}

function buscarPorReescribir(t, lexicos, porReescribir, rayas) {
  const { base, personal } = lexicos;
  const permitidas = new Set(personal.permitidas);
  const renglones = t.split("\n");
  if (rayas === "marcar") {
    renglones.forEach((r, i) => {
      if (/^[\t ]*—/.test(r)) return;
      for (const m of r.matchAll(/(?:[^\s—]+\s+){0,3}[^\s—]*[\t ]*—[\t ]*(?=\S)[^\s—]*(?:\s+[^\s—]+){0,3}/g)) {
        if (!/\S[\t ]*—/.test(m[0])) continue;
        porReescribir.push({ renglon: i + 1, fragmento: m[0].trim(), motivo: "raya a media frase", sugerencia: "Reescribe el inciso: punto y seguido, paréntesis o dos frases." });
      }
    });
  }
  const marcar = [
    ...base.entradas.filter((e) => !(e.seguro && (e.accion === "quitar" || e.accion === "cambiar"))),
    ...personal.evitar.filter((e) => !e.por).map((e) => ({ t: e.t, familia: "personal" })),
  ].filter((e) => !permitidas.has(sinTildes(e.t)));
  for (const e of marcar) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${patronFlexible(e.t, e.raiz)}(?![\\p{L}\\p{N}])`, "giu");
    let vista = 0;
    renglones.forEach((r, i) => {
      for (const m of r.matchAll(re)) {
        vista++;
        if (e.familia === "enlaces" && vista === 1) continue;
        const sug = e.accion === "cambiar" && e.por ? `Prueba «${e.por}». ${SUGERENCIA[e.familia] ?? ""}`.trim() : SUGERENCIA[e.familia] ?? "Reescríbelo con tus palabras.";
        porReescribir.push({ renglon: i + 1, fragmento: m[0], motivo: `léxico: ${e.familia}`, sugerencia: sug });
      }
    });
  }
  for (const m of base.moldes ?? []) {
    const re = new RegExp(m.expresion, "iu");
    const hallado = t.match(re);
    if (!hallado) continue;
    const renglon = t.slice(0, hallado.index + (hallado[0].length - hallado[0].trimStart().length)).split("\n").length;
    porReescribir.push({ renglon, fragmento: hallado[0].replace(/\s+/g, " ").trim().slice(0, 70), motivo: `molde: ${m.id}`, sugerencia: m.como_arreglar });
  }
}

export function limpiar(texto, opciones = {}) {
  const { rayas = "marcar", comillas = "rectas", lexicos = cargarLexicos() } = opciones;
  const cuenta = { invisibles: 0, espacios: 0, formato: 0, rayas: 0, lexico: 0 };
  const porReescribir = [];
  const { t: protegido, guardados } = proteger(String(texto));
  let t = pasarInvisibles(protegido, cuenta);
  t = pasarFormato(t, cuenta, comillas);
  t = pasarRayas(t, cuenta, rayas);
  t = pasarLexico(t, cuenta, lexicos, porReescribir);
  buscarPorReescribir(t, lexicos, porReescribir, rayas);
  const salida = restaurar(t, guardados);
  for (const p of porReescribir) p.fragmento = restaurar(p.fragmento, guardados);
  porReescribir.sort((a, b) => a.renglon - b.renglon);
  return { texto: salida, cambios: cuenta, por_reescribir: porReescribir, cambio: salida !== String(texto) };
}

export function informe(r) {
  const c = r.cambios;
  const l = [
    `Limpieza: ${c.invisibles} invisibles · ${c.espacios} espacios raros · ${c.formato} de formato · ${c.rayas} rayas · ${c.lexico} del léxico`,
    "",
    r.por_reescribir.length ? `Por reescribir (${r.por_reescribir.length}):` : "Por reescribir: nada.",
  ];
  for (const p of r.por_reescribir) l.push(`- renglón ${p.renglon} · ${p.motivo} · «${p.fragmento}» → ${p.sugerencia}`);
  return l.join("\n");
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
const AYUDA = `limpiar.mjs: limpia un texto para LinkedIn sin cambiar lo que dice.

Uso:
  node limpiar.mjs <archivo|-> [-o salida] [--rayas marcar|coma|punto] [--comillas rectas|angulares|dejar]
                   [--lexico-personal memoria/lexico.json] [--informe] [--comprobar] [--json] [--help]

Pasadas: proteger (enlaces, correos, @menciones, #etiquetas, emojis) · invisibles · formato · rayas · léxico.
Solo aplica lo seguro; lo demás sale en «Por reescribir» con su renglón.
--rayas     marcar (por defecto: no cambia la raya a media frase, la reporta) · coma · punto
--comillas  rectas (por defecto) · angulares · dejar. Las «angulares» nunca se tocan.
--comprobar no escribe nada; sale con 1 si habría cambios.

Salida: 0 = ok · 1 = con --comprobar, habría cambios · 2 = error de uso.`;

export function main(argv) {
  const op = { rayas: "marcar", comillas: "rectas", informe: false, comprobar: false, json: false, salida: null, personal: null };
  const sueltos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => {
      if (argv[i + 1] === undefined) throw new Error(`Falta el valor de ${a}.`);
      return argv[++i];
    };
    try {
      if (a === "--help" || a === "-h") return { codigo: 0, salida: AYUDA };
      else if (a === "-o" || a === "--salida") op.salida = valor();
      else if (a === "--rayas") op.rayas = valor();
      else if (a === "--comillas") op.comillas = valor();
      else if (a === "--lexico-personal") op.personal = valor();
      else if (a === "--informe") op.informe = true;
      else if (a === "--comprobar") op.comprobar = true;
      else if (a === "--json") op.json = true;
      else if (a.startsWith("--")) return { codigo: 2, error: `Opción desconocida: ${a}. Usa --help.` };
      else sueltos.push(a);
    } catch (e) {
      return { codigo: 2, error: e.message };
    }
  }
  if (!["marcar", "coma", "punto"].includes(op.rayas)) return { codigo: 2, error: "--rayas acepta marcar, coma o punto." };
  if (!["rectas", "angulares", "dejar"].includes(op.comillas)) return { codigo: 2, error: "--comillas acepta rectas, angulares o dejar." };
  if (sueltos.length !== 1) return { codigo: 2, error: "Dame un archivo (o - para leer de la entrada). Usa --help." };
  let texto, lexicos;
  try {
    texto = sueltos[0] === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(sueltos[0], "utf8");
    lexicos = cargarLexicos(op.personal);
  } catch (e) {
    return { codigo: 2, error: `No pude leer un archivo: ${e.message}` };
  }
  const r = limpiar(texto, { rayas: op.rayas, comillas: op.comillas, lexicos });
  if (op.comprobar) {
    const msg = r.cambio ? "Habría cambios." : "Sin cambios.";
    return { codigo: r.cambio ? 1 : 0, salida: op.json ? JSON.stringify({ cambio: r.cambio, cambios: r.cambios, por_reescribir: r.por_reescribir }, null, 2) : `${msg}\n${informe(r)}` };
  }
  if (op.json) {
    if (op.salida) fs.writeFileSync(op.salida, r.texto);
    return { codigo: 0, salida: JSON.stringify(r, null, 2) };
  }
  if (op.salida) {
    fs.writeFileSync(op.salida, r.texto);
    return { codigo: 0, salida: op.informe ? `Guardé ${op.salida}.\n${informe(r)}` : `Guardé ${op.salida}.` };
  }
  return { codigo: 0, salida: r.texto.replace(/\n$/, ""), aviso: op.informe ? informe(r) : null };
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
  if (r.salida != null) console.log(r.salida);
  if (r.aviso) console.error(r.aviso);
  process.exit(r.codigo);
}

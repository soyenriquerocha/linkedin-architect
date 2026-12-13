#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// ediciones.mjs — aprende de lo que la persona cambia a mano. Recorre trabajo/*/, compara el último borrador de cada
// pieza con lo que de verdad salió (publicado.md, o final.md si no hay) y junta los cambios que se repiten en varias
// piezas: palabras que siempre sustituye, palabras que siempre borra y palabras marcadas por el léxico base que ella
// vuelve a poner. No escribe en memoria/: solo propone. Sin red, sin azar, sin reloj.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Un tramo cambiado de más de 4 palabras ya no es una costumbre de vocabulario sino una idea reescrita: eso no se
// convierte en regla del léxico. 4 alcanza para frases hechas como «nadie habla de esto».
export const TRAMO_MAX = 4;
// Por qué 2: una vez es el gusto del día; dos veces en piezas distintas ya es costumbre.
export const MIN_VECES = 2;
// Tope de palabras por texto para la comparación (la tabla crece con el producto de los dos largos). 5 000 palabras es
// más del doble del post más largo que admite LinkedIn; un texto más largo se compara solo hasta ahí y se avisa.
export const MAX_PALABRAS = 5000;

const AYUDA = `ediciones.mjs — lo que cambias siempre en los borradores

Uso:
  node ediciones.mjs --trabajo <carpeta> [--desde AAAA-MM-DD] [--min-veces 2] [--lexico <léxico base.json>]
                     [--salida <archivo.json>] [--json] [--help]

Qué hace:
  En cada carpeta de --trabajo compara el borrador-vN.md de número más alto con publicado.md (o final.md si no hay)
  y saca sustituciones (tramo quitado → tramo puesto, de ${TRAMO_MAX} palabras o menos) y borrados (tramo quitado sin
  reemplazo). Un cambio es candidato si aparece en --min-veces piezas distintas o más (por defecto ${MIN_VECES}).
  Con --lexico, también lista palabras del léxico base que pusiste tú en la versión final (candidatas a «permitidas»).
  --desde salta las carpetas cuya fecha (el inicio del nombre) es anterior.

Salida: 0 si corrió (aunque no haya piezas para comparar) · 2 error de uso.
`;

// ───────────────────────── texto ─────────────────────────

const PALABRA = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

/** Palabras de un texto con su forma original y su forma para comparar (minúsculas). */
export function tokens(texto) {
  return [...String(texto).matchAll(PALABRA)].map((m) => ({ o: m[0], k: m[0].toLocaleLowerCase("es") }));
}

/**
 * Tramos cambiados entre dos listas de palabras, por subsecuencia común más larga.
 * Devuelve [{ quitado: [tok], puesto: [tok] }] en orden.
 */
export function tramos(a, b) {
  const n = a.length;
  const m = b.length;
  // dp[i][j] = largo de la subsecuencia común más larga de a[i..] y b[j..]
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i].k === b[j].k ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const salida = [];
  let quitado = [];
  let puesto = [];
  const cerrar = () => {
    if (quitado.length || puesto.length) salida.push({ quitado, puesto });
    quitado = [];
    puesto = [];
  };
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i].k === b[j].k) {
      cerrar();
      i++;
      j++;
    } else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) {
      puesto.push(b[j++]);
    } else {
      quitado.push(a[i++]);
    }
  }
  cerrar();
  return salida;
}

const unir = (toks, campo) => toks.map((t) => t[campo]).join(" ");

/** Expresión para encontrar una entrada del léxico base en un texto en minúsculas. */
export function expresionDe(entrada) {
  const palabras = String(entrada.t).toLocaleLowerCase("es").match(PALABRA) || [];
  if (!palabras.length) return null;
  const esc = palabras.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const cola = entrada.raiz ? "[\\p{L}\\p{N}]*" : "";
  return new RegExp(`(?<![\\p{L}\\p{N}])${esc.join("[^\\p{L}\\p{N}]+")}${cola}(?![\\p{L}\\p{N}])`, "u");
}

// ───────────────────────── piezas ─────────────────────────

/** Encuentra, en una carpeta de pieza, el último borrador y la versión final. */
export function parDe(carpeta) {
  let nombres;
  try {
    nombres = fs.readdirSync(carpeta);
  } catch {
    return { motivo: "no se pudo leer la carpeta" };
  }
  let mejor = null;
  for (const n of nombres) {
    const m = /^borrador-v(\d+)\.md$/.exec(n);
    if (m && (!mejor || Number(m[1]) > mejor.v)) mejor = { v: Number(m[1]), archivo: n };
  }
  const final = nombres.includes("publicado.md") ? "publicado.md" : nombres.includes("final.md") ? "final.md" : null;
  if (!mejor) return { motivo: "sin borrador-vN.md" };
  if (!final) return { motivo: "sin versión final (publicado.md o final.md)" };
  return { borrador: path.join(carpeta, mejor.archivo), final: path.join(carpeta, final), deFinal: final };
}

/** Analiza una carpeta de trabajo/. Función pura sobre el disco: no escribe nada. */
export function analizar({ trabajo, desde = null, minVeces = MIN_VECES, lexico = null }) {
  const carpetas = fs
    .readdirSync(trabajo, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith("."))
    .map((e) => e.name)
    .sort();
  const subs = new Map();
  const bors = new Map();
  const perms = new Map();
  const piezas = [];
  const saltadas = [];
  const avisos = [];
  const expresiones = (lexico?.entradas || []).map((e) => ({ t: e.t, re: expresionDe(e) })).filter((x) => x.re);

  const sumar = (mapa, clave, pieza, extra) => {
    if (!mapa.has(clave)) mapa.set(clave, { ...extra, piezas: new Set() });
    mapa.get(clave).piezas.add(pieza);
  };

  for (const nombre of carpetas) {
    const fecha = /^(\d{4}-\d{2}-\d{2})/.exec(nombre)?.[1] || null;
    if (desde && (!fecha || fecha < desde)) continue;
    const par = parDe(path.join(trabajo, nombre));
    if (par.motivo) {
      saltadas.push({ carpeta: nombre, motivo: par.motivo });
      continue;
    }
    const textoA = fs.readFileSync(par.borrador, "utf8");
    const textoB = fs.readFileSync(par.final, "utf8");
    let a = tokens(textoA);
    let b = tokens(textoB);
    if (a.length > MAX_PALABRAS || b.length > MAX_PALABRAS) {
      avisos.push(`${nombre}: más de ${MAX_PALABRAS} palabras; comparé solo las primeras ${MAX_PALABRAS}.`);
      a = a.slice(0, MAX_PALABRAS);
      b = b.slice(0, MAX_PALABRAS);
    }
    piezas.push(nombre);
    for (const { quitado, puesto } of tramos(a, b)) {
      if (!quitado.length || quitado.length > TRAMO_MAX) continue;
      if (puesto.length > TRAMO_MAX) continue;
      if (puesto.length) {
        sumar(subs, `${unir(quitado, "k")}\u0000${unir(puesto, "k")}`, nombre, { de: unir(quitado, "o"), a: unir(puesto, "o") });
      } else {
        sumar(bors, unir(quitado, "k"), nombre, { de: unir(quitado, "o") });
      }
    }
    if (expresiones.length) {
      const minA = a.map((t) => t.k).join(" ");
      const minB = b.map((t) => t.k).join(" ");
      for (const { t, re } of expresiones) if (re.test(minB) && !re.test(minA)) sumar(perms, t, nombre, { t });
    }
  }

  const lista = (mapa) =>
    [...mapa.values()]
      .filter((x) => x.piezas.size >= minVeces)
      .map(({ piezas: p, ...resto }) => ({ ...resto, veces: p.size, piezas: [...p].sort() }))
      .sort((x, y) => y.veces - x.veces || JSON.stringify(x).localeCompare(JSON.stringify(y)));

  return {
    version: 1,
    min_veces: minVeces,
    piezas_comparadas: piezas.length,
    piezas,
    saltadas,
    sustituciones: lista(subs),
    borrados: lista(bors),
    permitidas_candidatas: lista(perms),
    avisos,
  };
}

// ───────────────────────── salida ─────────────────────────

export function enTexto(r) {
  const l = [];
  l.push(`Ediciones: ${r.piezas_comparadas} piezas comparadas · ${r.sustituciones.length} sustituciones · ${r.borrados.length} borrados · ${r.permitidas_candidatas.length} permitidas`);
  if (r.piezas_comparadas < 2) l.push("Todavía no hay dos piezas con versión final: no se puede ver qué se repite.");
  for (const s of r.sustituciones) l.push(`  cambias «${s.de}» por «${s.a}» · ${s.veces} piezas: ${s.piezas.join(", ")}`);
  for (const b of r.borrados) l.push(`  borras «${b.de}» · ${b.veces} piezas: ${b.piezas.join(", ")}`);
  for (const p of r.permitidas_candidatas) l.push(`  vuelves a poner «${p.t}» (el léxico la marca) · ${p.veces} piezas`);
  for (const s of r.saltadas) l.push(`  salté ${s.carpeta}: ${s.motivo}`);
  for (const a of r.avisos) l.push(`  aviso: ${a}`);
  return l.join("\n");
}

class ErrorDeUso extends Error {}

export function leerArgs(argv) {
  const op = { json: false, help: false, minVeces: MIN_VECES };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) throw new ErrorDeUso(`${a} necesita un valor`);
      return v;
    };
    if (a === "--help" || a === "-h") op.help = true;
    else if (a === "--json") op.json = true;
    else if (a === "--trabajo") op.trabajo = valor();
    else if (a === "--desde") op.desde = valor();
    else if (a === "--lexico") op.lexico = valor();
    else if (a === "--salida") op.salida = valor();
    else if (a === "--min-veces") op.minVeces = Number(valor());
    else throw new ErrorDeUso(`no conozco la opción ${a}`);
  }
  return op;
}

export function main(argv = process.argv.slice(2)) {
  let op;
  try {
    op = leerArgs(argv);
    if (op.help) {
      process.stdout.write(AYUDA);
      return 0;
    }
    if (!op.trabajo) throw new ErrorDeUso("falta --trabajo <carpeta>");
    if (!fs.existsSync(op.trabajo) || !fs.statSync(op.trabajo).isDirectory()) throw new ErrorDeUso(`${op.trabajo} no es una carpeta`);
    if (!Number.isInteger(op.minVeces) || op.minVeces < 1) throw new ErrorDeUso("--min-veces debe ser un entero de 1 o más");
    if (op.desde && !/^\d{4}-\d{2}-\d{2}$/.test(op.desde)) throw new ErrorDeUso("--desde va como AAAA-MM-DD");
    let lexico = null;
    if (op.lexico) {
      try {
        lexico = JSON.parse(fs.readFileSync(op.lexico, "utf8"));
      } catch {
        throw new ErrorDeUso(`no pude leer el léxico ${op.lexico} como JSON`);
      }
      if (!Array.isArray(lexico.entradas)) throw new ErrorDeUso("el léxico no trae «entradas»");
    }
    const r = analizar({ trabajo: op.trabajo, desde: op.desde || null, minVeces: op.minVeces, lexico });
    if (op.salida) {
      fs.mkdirSync(path.dirname(path.resolve(op.salida)), { recursive: true });
      fs.writeFileSync(op.salida, JSON.stringify(r, null, 2) + "\n");
    }
    process.stdout.write((op.json ? JSON.stringify(r, null, 2) : enTexto(r)) + "\n");
    return 0;
  } catch (e) {
    if (e instanceof ErrorDeUso) {
      process.stderr.write(`Error de uso: ${e.message}\n\n${AYUDA}`);
      return 2;
    }
    process.stderr.write(`Error: ${e.message}\n`);
    return 2;
  }
}

// Se compara la ruta real de los dos lados: si el script se corre por un enlace simbólico (~/.claude enlazado, un
// proyecto en Dropbox), argv trae la ruta del enlace y el módulo la real; sin realpath no correría nada y saldría con 0.
const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  process.exitCode = main();
}

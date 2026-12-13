#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// instalar.mjs — escribe en el proyecto de la persona la carpeta de su agente, a partir de plantilla-agente/ y de las
// respuestas de la entrevista. Sin --si solo muestra el plan. Nunca pisa lo que ya hay en memoria/ ni en trabajo/,
// nunca escribe dentro del plugin ni en tu carpeta personal, y nunca escribe a través de un enlace simbólico.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
// skills/empezar/scripts → raíz del plugin (tres carpetas arriba).
export const PLUGIN = path.resolve(AQUI, "..", "..", "..");

// Carpetas de la persona: lo que ya existe ahí es suyo y no se pisa jamás. Solo se crean los archivos que faltan.
const INTOCABLES = ["memoria", "trabajo"];
// Se combinan línea a línea (se agregan las que faltan) en vez de pisarse: son listas que la persona suele ampliar.
const COMBINAR = new Set([".gitignore", "env.example"]);
// ESTADO.md es la libreta del proyecto: se crea si falta; si existe, solo se le agrega una línea en «Qué se hizo».
const ESTADO = "ESTADO.md";
const IGNORAR = new Set([".DS_Store", "Thumbs.db"]);
// Archivos que la plantilla guarda sin punto y se escriben con punto en el destino. Un «.gitignore» dentro de
// plantilla-agente/ sería un ignore anidado del propio repo del plugin: git lo aplicaría a la plantilla y dejaría
// fuera de cada clon los archivos que nombra (memoria/circulo.md, por ejemplo).
const CON_PUNTO = new Map([["gitignore", ".gitignore"]]);
// Un campo es «MAYÚSCULAS_CON_GUION_BAJO». Las comillas «así» en minúsculas son texto normal y no se tocan.
const CAMPO = /«([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*)»/g;
// Valor seguro para usar como nombre de archivo o carpeta (un campo dentro de una ruta de la plantilla).
const NOMBRE_SEGURO = /^[\p{L}\p{N}][\p{L}\p{N}._-]*$/u;
// Patrones de llaves reales. Son los prefijos públicos y documentados de cada proveedor; el largo mínimo evita
// confundir un texto corto como «sk-1» con una llave. Si alguno aparece en las respuestas, el instalador se niega:
// las llaves van en .env, nunca en respuestas.json ni en .mcp.json.
const SECRETOS = [
  /sk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/, // Anthropic / OpenAI
  /(?:sk|rk)_live_[A-Za-z0-9]{16,}/, // Stripe
  /gh[pousr]_[A-Za-z0-9]{30,}/, // GitHub
  /xox[abprs]-[A-Za-z0-9-]{10,}/, // Slack
  /AKIA[0-9A-Z]{16}/, // AWS
  /AIza[0-9A-Za-z_-]{30,}/, // Google
  /EAA[A-Za-z0-9]{60,}/, // Meta (tokens de acceso de Graph)
  /eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\./, // JWT
  /sk_[A-Fa-f0-9]{64}/, // Zernio («sk_» + 64 caracteres hexadecimales, según su página de llaves)
];
// Ritmo de publicación: de 1 a 5 posts por semana. Regla de casa: uno por día hábil como máximo, para que cada post
// tenga su conversación; menos de uno no es un plan semanal.
const POSTS_SEMANA_MIN = 1;
const POSTS_SEMANA_MAX = 5;
// Valores cerrados (references/entrevista.md): los scripts de las skills los usan tal cual, así que uno distinto
// rompe después (armar-semana sale con 2 por --meta, analizar por --zona).
const VALORES_CERRADOS = {
  META_LINKEDIN: ["clientes", "empleo", "reclutar", "conocer"],
  TIPO_CUENTA: ["perfil personal", "página de empresa"],
};
export function zonaValida(z) {
  if (typeof z !== "string" || !z.trim()) return false;
  try {
    new Intl.DateTimeFormat("es", { timeZone: z.trim() });
    return true;
  } catch {
    return false;
  }
}
// Un valor de env/headers en .mcp.json debe traer al menos una referencia ${VARIABLE}.
const REFERENCIA = /\$\{[A-Z_][A-Z0-9_]*(?::-[^}]*)?\}/;
const TIPOS_MCP = new Set(["stdio", "http", "sse"]);

const AYUDA = `instalar.mjs — escribe la carpeta de tu agente en tu proyecto

Uso:
  node instalar.mjs --plantilla <dir> --destino <proyecto> --datos <respuestas.json>        muestra el plan (no escribe)
  node instalar.mjs --plantilla <dir> --destino <proyecto> --datos <respuestas.json> --si   escribe
  Opciones: --json (salida en JSON) · --help

Qué hace:
  - Copia cada archivo de --plantilla a --destino y rellena los campos «CAMPO» con los valores de --datos.
    Texto, número o sí/no se pegan tal cual; una lista se escribe como renglones «- …». «FECHA» se llena sola con hoy.
  - Lo que ya existe en memoria/ y trabajo/ no se toca nunca. Otros archivos distintos se pisan, pero antes se
    guarda una copia en .respaldo/<fecha-hora>/.
  - .gitignore y env.example se combinan: solo se agregan los renglones que faltan. (En la plantilla el primero se
    llama «gitignore», sin punto, para que git no lo aplique al repo del plugin; se escribe como .gitignore.)
  - .claude/settings.json, si ya existe, se combina: conserva tus permisos y hooks, agrega las negativas y preguntas
    que faltan y el hook de la guardia, y deja el modo sin bypass (con copia en .respaldo/).
  - En CLAUDE.md y .claude/rules/*.md se conserva lo que haya entre <!-- aprendidas:inicio --> y
    <!-- aprendidas:fin --> (las reglas que agregó evolucionar con tu «sí»).
  - ESTADO.md se crea si falta; si ya existe, solo se le agrega una línea en «## Qué se hizo» cuando algo cambió.
  - Si --datos trae «mcpServers», escribe .mcp.json (cada servidor con "type" explícito y llaves como \${VAR}) y
    agrega esas variables vacías a env.example.

Se niega (salida 1) si: --destino es la carpeta del plugin o está dentro, es tu carpeta personal ($HOME), está en
~/.claude, hay un enlace simbólico en el camino, las respuestas traen algo que parece una llave, un campo viene
vacío, un campo que va en un encabezado YAML trae saltos de línea, POSTS_SEMANA no es de 1 a 5, o con --si falta
algún campo.
Salida: 0 bien · 1 no pasa (se negó o faltan campos) · 2 error de uso.
`;

// ───────────────────────── utilidades de rutas ─────────────────────────

const real = (p) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return p;
  }
};

/** Ruta real aunque todavía no exista (resuelve el padre más cercano que sí existe). */
export function realDeDestino(p) {
  const abs = path.resolve(p);
  if (fs.existsSync(abs)) return real(abs);
  const padre = path.dirname(abs);
  return padre === abs ? abs : path.join(realDeDestino(padre), path.basename(abs));
}

export function dentroDe(hijo, padre) {
  const rel = path.relative(padre, hijo);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

const esEnlace = (p) => {
  try {
    return fs.lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
};

// Hoy en la zona de la computadora, no en UTC: en México, después de las 18:00 la fecha UTC ya es la de mañana.
export const hoyISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Carpetas del sistema: escribir ahí rompe la computadora o pide permisos de administrador. Se comparan con la ruta
// real (en macOS /etc es /private/etc). No incluye /var ni /private enteros: ahí vive la carpeta temporal.
const SISTEMA = ["/etc", "/private/etc", "/usr", "/bin", "/sbin", "/System", "/Library", "/Applications", "/opt", "/dev", "/proc", "/sys", "/boot", "C:\\Windows", "C:\\Program Files"];
const sello = () => new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);

/** ¿Por qué no se puede instalar aquí? Devuelve el motivo en español, o null si se puede. */
export function motivoParaNegarse(destino, { plugin = PLUGIN, plantilla, home = os.homedir() } = {}) {
  const d = realDeDestino(destino);
  const casa = real(home);
  if (dentroDe(d, real(plugin))) {
    return `No instalo dentro de la carpeta del plugin (${plugin}): ahí se borraría en cada actualización. Abre la carpeta de tu proyecto y repite.`;
  }
  if (plantilla && dentroDe(d, real(plantilla))) return "No instalo dentro de la plantilla misma.";
  if (d === casa) return `No instalo en tu carpeta personal (${home}): crea una carpeta para tu proyecto y repite ahí.`;
  if (d === path.parse(d).root) return "No instalo en la raíz del disco: crea una carpeta para tu proyecto.";
  if (d !== casa && dentroDe(casa, d)) return `No instalo en ${d}: contiene tu carpeta personal. Usa la carpeta de tu proyecto.`;
  if (SISTEMA.some((x) => dentroDe(d, x))) return `No instalo en una carpeta del sistema (${d}). Usa la carpeta de tu proyecto.`;
  if (dentroDe(d, path.join(casa, ".claude"))) return "No instalo en ~/.claude: lo tuyo vive en la carpeta de tu proyecto.";
  if (fs.existsSync(d) && !fs.statSync(d).isDirectory()) return `${destino} es un archivo, no una carpeta.`;
  return null;
}

// ───────────────────────── rellenar campos ─────────────────────────

/** Convierte un valor de respuestas.json en texto. Devuelve undefined si falta. */
export function formatear(valor) {
  if (valor === null || valor === undefined) return undefined;
  if (Array.isArray(valor)) return valor.map((x) => `- ${String(x)}`).join("\n");
  if (typeof valor === "object") throw usoMal("un campo debe ser texto, número, sí/no o lista; no un objeto");
  return String(valor);
}

/** Campos «X» que aparecen en un texto. */
export function camposEn(texto) {
  return [...new Set([...texto.matchAll(CAMPO)].map((m) => m[1]))];
}

/** Rellena los «CAMPO» de un texto. Los que no tienen valor se dejan como están y se devuelven en `faltan`. */
export function rellenar(texto, datos) {
  const faltan = new Set();
  const salida = texto.replace(CAMPO, (todo, nombre) => {
    const v = formatear(datos[nombre]);
    if (v === undefined) {
      faltan.add(nombre);
      return todo;
    }
    return v;
  });
  return { texto: salida, faltan: [...faltan] };
}

function usoMal(msg) {
  return Object.assign(new Error(msg), { codigo: 2 });
}
function noPasa(msg) {
  return Object.assign(new Error(msg), { codigo: 1 });
}

/** Rutas del objeto (a.b.c) cuyos textos parecen llaves reales. */
export function buscarSecretos(obj, ruta = "") {
  const hallazgos = [];
  if (typeof obj === "string") {
    if (SECRETOS.some((re) => re.test(obj))) hallazgos.push(ruta || "(raíz)");
  } else if (Array.isArray(obj)) {
    obj.forEach((x, i) => hallazgos.push(...buscarSecretos(x, `${ruta}[${i}]`)));
  } else if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) hallazgos.push(...buscarSecretos(v, ruta ? `${ruta}.${k}` : k));
  }
  return hallazgos;
}

/** Revisa los servidores MCP: tipo explícito y llaves solo como ${VAR}. Devuelve { problemas, variables }. */
export function revisarMcp(servidores) {
  const problemas = [];
  const variables = new Map(); // VAR → servidor
  if (!servidores || typeof servidores !== "object" || Array.isArray(servidores)) {
    return { problemas: ["mcpServers debe ser un objeto { nombre: { type, … } }"], variables };
  }
  for (const [nombre, s] of Object.entries(servidores)) {
    if (!s || typeof s !== "object") {
      problemas.push(`${nombre}: debe ser un objeto`);
      continue;
    }
    if (!TIPOS_MCP.has(s.type)) problemas.push(`${nombre}: falta "type" explícito (stdio, http o sse)`);
    if (s.type === "stdio" && !s.command) problemas.push(`${nombre}: un servidor stdio necesita "command"`);
    if ((s.type === "http" || s.type === "sse") && !/^https:\/\//.test(s.url || "")) {
      problemas.push(`${nombre}: un servidor ${s.type} necesita "url" con https://`);
    }
    for (const grupo of ["env", "headers"]) {
      for (const [k, v] of Object.entries(s[grupo] || {})) {
        if (typeof v !== "string" || !REFERENCIA.test(v)) {
          problemas.push(`${nombre}.${grupo}.${k}: escribe la llave como \${VARIABLE}, nunca el valor`);
        }
      }
    }
    for (const m of JSON.stringify(s).matchAll(/\$\{([A-Z_][A-Z0-9_]*)/g)) if (!variables.has(m[1])) variables.set(m[1], nombre);
  }
  return { problemas, variables };
}

/** Campos de la plantilla: todos los que aparecen y los que caen dentro de un frontmatter YAML (entre «---»). */
export function camposDePlantilla(plantilla) {
  const todos = new Set();
  const enFrontmatter = new Set();
  for (const rel of archivosDe(plantilla)) {
    const bruto = fs.readFileSync(path.join(plantilla, rel));
    if (esBinario(bruto)) continue;
    const texto = bruto.toString("utf8");
    camposEn(rel).forEach((c) => enFrontmatter.add(c)); // un campo en una ruta tampoco admite saltos de línea
    camposEn(texto).forEach((c) => todos.add(c));
    const fm = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(texto);
    if (fm) camposEn(fm[1]).forEach((c) => enFrontmatter.add(c));
  }
  camposEn(archivosDe(plantilla).join("\n")).forEach((c) => todos.add(c));
  return { todos, enFrontmatter };
}

/**
 * Revisa los valores antes de escribir: vacíos en campos que la plantilla usa, saltos de línea en campos que van dentro
 * de un frontmatter (romperían el YAML o inyectarían claves como «model: opus»), POSTS_SEMANA fuera de 1 a 5 y los
 * valores cerrados (META_LINKEDIN, TIPO_CUENTA, ZONA_HORARIA) que no son ninguno de los que aceptan los scripts.
 * Devuelve la lista de problemas en español (vacía si todo está bien).
 */
export function revisarValores(datos, { todos, enFrontmatter }) {
  const problemas = [];
  for (const campo of [...todos].sort()) {
    if (campo === "FECHA" || !(campo in datos)) continue; // FECHA se llena sola; los ausentes los reporta «faltan»
    const v = datos[campo];
    const vacio = v === null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && (!v.length || v.some((x) => !String(x ?? "").trim())));
    if (vacio) problemas.push(`«${campo}» está vacío${Array.isArray(v) ? " (o trae un renglón vacío)" : ""}: pregúntalo de nuevo o pon un valor real`);
    else if (enFrontmatter.has(campo) && /[\r\n]/.test(Array.isArray(v) ? "\n" : String(v)))
      problemas.push(`«${campo}» va dentro del encabezado YAML de un archivo y no puede traer saltos de línea ni ser una lista`);
  }
  if ("POSTS_SEMANA" in datos) {
    const n = Number(datos.POSTS_SEMANA);
    if (!Number.isInteger(n) || n < POSTS_SEMANA_MIN || n > POSTS_SEMANA_MAX)
      problemas.push(`«POSTS_SEMANA» debe ser un número entero de ${POSTS_SEMANA_MIN} a ${POSTS_SEMANA_MAX} (llegó «${datos.POSTS_SEMANA}»)`);
  }
  for (const [campo, permitidos] of Object.entries(VALORES_CERRADOS)) {
    if (!(campo in datos) || datos[campo] == null || (typeof datos[campo] === "string" && !datos[campo].trim())) continue; // el vacío ya se reportó
    if (!permitidos.includes(String(datos[campo]).trim()))
      problemas.push(`«${campo}» solo acepta ${permitidos.map((x) => `«${x}»`).join(", ")} (llegó «${datos[campo]}»)`);
  }
  if ("ZONA_HORARIA" in datos && typeof datos.ZONA_HORARIA === "string" && datos.ZONA_HORARIA.trim() && !zonaValida(datos.ZONA_HORARIA))
    problemas.push(`«ZONA_HORARIA» no es una zona horaria que reconozca (llegó «${datos.ZONA_HORARIA}»): usa el nombre IANA, como «America/Mexico_City» o «America/Bogota»`);
  return problemas;
}

// ───────────────────────── plantilla → plan ─────────────────────────

function archivosDe(dir, base = "") {
  const salida = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORAR.has(e.name) || e.isSymbolicLink()) continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) salida.push(...archivosDe(path.join(dir, e.name), rel));
    else if (e.isFile()) salida.push(rel);
  }
  return salida.sort();
}

const esBinario = (buf) => buf.subarray(0, 8000).includes(0);

/** Ruta de destino de un archivo de la plantilla: rellena los campos del nombre y comprueba que sea seguro. */
function rutaDestino(rel, datos, faltan) {
  const partes = rel.split("/").map((parte) => {
    const r = rellenar(parte, datos);
    r.faltan.forEach((f) => faltan.add(f));
    for (const nombre of camposEn(parte)) {
      const v = formatear(datos[nombre]);
      if (v !== undefined && (!NOMBRE_SEGURO.test(v) || v === "." || v === "..")) {
        throw noPasa(`El campo «${nombre}» se usa en un nombre de archivo y «${v}» no sirve: solo letras, números, punto, guion y guion bajo.`);
      }
    }
    return r.texto;
  });
  return partes.join("/");
}

const esIntocable = (rel) => INTOCABLES.some((c) => rel === c || rel.startsWith(`${c}/`));

/** Bloques «comentarios + renglón» de un archivo de lista; clave para comparar (env: lo de antes del =). */
function bloques(texto, archivo) {
  const clave = (l) => (archivo === "env.example" ? l.split("=")[0].trim() : l.trim());
  const res = [];
  let comentarios = [];
  for (const linea of texto.split(/\r?\n/)) {
    const t = linea.trim();
    if (!t) {
      comentarios = [];
      continue;
    }
    if (t.startsWith("#")) {
      comentarios.push(linea);
      continue;
    }
    res.push({ clave: clave(linea), lineas: [...comentarios, linea] });
    comentarios = [];
  }
  return res;
}

/** Lo que hay que agregar a un archivo de lista existente para que tenga todos los renglones de la plantilla. */
export function lineasQueFaltan(existente, nuevo, archivo) {
  const ya = new Set(bloques(existente, archivo).map((b) => b.clave));
  return bloques(nuevo, archivo)
    .filter((b) => !ya.has(b.clave))
    .flatMap((b) => b.lineas);
}

/**
 * Calcula qué haría la instalación. No escribe nada.
 * Devuelve: archivos (rel, accion, contenido), faltan (campos sin valor), enlaces (simbólicos en el camino), mcp.
 */
export function planear({ plantilla, destino, datos, hoy = hoyISO() }) {
  const valores = { FECHA: hoy, ...datos };
  const secretos = buscarSecretos(datos);
  if (secretos.length) {
    throw noPasa(`Las respuestas traen algo que parece una llave (${secretos.join(", ")}). Las llaves van en .env, nunca en respuestas.json. Bórrala de ahí y cámbiala en su servicio.`);
  }
  const problemas = revisarValores(datos, camposDePlantilla(plantilla));
  if (problemas.length) throw noPasa(`Las respuestas no pasan (no escribí nada):\n  - ${problemas.join("\n  - ")}`);
  const faltan = new Set();
  const archivos = [];
  let envExtra = [];
  let mcp = null;

  if (datos.mcpServers !== undefined) {
    const { problemas, variables } = revisarMcp(datos.mcpServers);
    if (problemas.length) throw noPasa(`.mcp.json no pasa:\n  - ${problemas.join("\n  - ")}`);
    mcp = { servidores: Object.keys(datos.mcpServers), variables: [...variables.keys()] };
    envExtra = [...variables].map(([v, s]) => ({ v, texto: `# Para el conector ${s}. Ver la guía de conectores.\n${v}=` }));
  }

  for (const rel of archivosDe(plantilla)) {
    const bruto = fs.readFileSync(path.join(plantilla, rel));
    const relDestino = rutaDestino(CON_PUNTO.get(rel) ?? rel, valores, faltan);
    let contenido = bruto;
    if (!esBinario(bruto)) {
      const r = rellenar(bruto.toString("utf8"), valores);
      r.faltan.forEach((f) => faltan.add(f));
      let texto = r.texto;
      if (relDestino === "env.example") {
        // Si la plantilla ya documenta la variable (con su comentario de dónde sale), no se repite.
        const extra = envExtra.filter((e) => !new RegExp(`^${e.v}=`, "m").test(texto)).map((e) => e.texto);
        if (extra.length) texto = `${texto.replace(/\s*$/, "")}\n\n${extra.join("\n")}\n`;
      }
      contenido = Buffer.from(texto, "utf8");
    }
    archivos.push(decidir(destino, relDestino, contenido));
  }

  if (mcp) {
    const ruta = path.join(destino, ".mcp.json");
    let previo = {};
    if (fs.existsSync(ruta)) {
      try {
        previo = JSON.parse(fs.readFileSync(ruta, "utf8"));
      } catch {
        throw noPasa(".mcp.json ya existe y no es JSON válido: arréglalo o muévelo y repite.");
      }
    }
    const junto = { ...previo, mcpServers: { ...(previo.mcpServers || {}), ...datos.mcpServers } };
    archivos.push(decidir(destino, ".mcp.json", Buffer.from(JSON.stringify(junto, null, 2) + "\n")));
  }

  if (!archivos.some((a) => a.rel === ESTADO)) {
    const texto = `# Estado\nEstado: agente instalado el ${hoy}.\n\n## Qué se hizo\n\n## Qué sigue\n\n## Decisiones\n`;
    archivos.push(decidir(destino, ESTADO, Buffer.from(texto)));
  }

  const enlaces = enlacesEnElCamino(destino, archivos.map((a) => a.rel));
  return { archivos, faltan: [...faltan].sort(), enlaces, mcp, hoy };
}

// Bloque de reglas aprendidas: lo escribe evolucionar con el «sí» de la persona y el instalador lo conserva al pisar.
const APRENDIDAS = /<!-- aprendidas:inicio -->\n?([\s\S]*?)<!-- aprendidas:fin -->/;
/** Pasa el bloque de reglas aprendidas del archivo actual al nuevo (si el nuevo no trae marcas, lo agrega al final). */
export function conservarAprendidas(actual, nuevo) {
  const m = actual.match(APRENDIDAS);
  if (!m || !m[1].trim()) return nuevo;
  const bloque = `<!-- aprendidas:inicio -->\n${m[1].replace(/\n*$/, "\n")}<!-- aprendidas:fin -->`;
  if (APRENDIDAS.test(nuevo)) return nuevo.replace(APRENDIDAS, () => bloque);
  return `${nuevo.replace(/\s*$/, "")}\n\n## Reglas aprendidas\n${bloque}\n`;
}
const CON_APRENDIDAS = (rel) => rel === "CLAUDE.md" || /^\.claude\/rules\/[^/]+\.md$/.test(rel);

// .claude/settings.json del proyecto: si ya existe, se combina en vez de pisarse. Se conservan los permisos, hooks y
// demás ajustes de la persona; se agregan las negativas y preguntas de la plantilla que falten y el hook de la guardia
// (sin borrar los otros hooks). Nunca se importa un «allow» desde la plantilla, y el modo queda sin bypass.
const SETTINGS = ".claude/settings.json";
export function combinarSettings(actual, plantilla) {
  const r = JSON.parse(JSON.stringify(actual));
  for (const [k, v] of Object.entries(plantilla)) if (!(k in r) && k !== "permissions" && k !== "hooks") r[k] = v;
  const pa = r.permissions && typeof r.permissions === "object" ? r.permissions : {};
  const pp = plantilla.permissions || {};
  const unir = (a = [], b = []) => [...new Set([...(Array.isArray(a) ? a : []), ...b])];
  r.permissions = { ...pa, deny: unir(pa.deny, pp.deny), ask: unir(pa.ask, pp.ask) };
  if (pp.defaultMode && (!pa.defaultMode || pa.defaultMode === "bypassPermissions")) r.permissions.defaultMode = pp.defaultMode;
  if (pp.disableBypassPermissionsMode) r.permissions.disableBypassPermissionsMode = pp.disableBypassPermissionsMode;
  const ha = r.hooks && typeof r.hooks === "object" ? r.hooks : {};
  r.hooks = { ...ha };
  const comandos = (lista) => (Array.isArray(lista) ? lista : []).flatMap((e) => (e?.hooks || []).map((h) => h?.command));
  for (const [evento, entradas] of Object.entries(plantilla.hooks || {})) {
    const ya = new Set(comandos(r.hooks[evento]));
    const nuevas = entradas.filter((e) => !(e.hooks || []).every((h) => ya.has(h.command)));
    if (nuevas.length) r.hooks[evento] = [...(Array.isArray(r.hooks[evento]) ? r.hooks[evento] : []), ...nuevas];
  }
  return r;
}

// Lo que se conserva de un settings.json previo y conviene que la persona sepa: «allow» amplios (dejan pasar una
// herramienta entera sin preguntar) y un modo distinto del de la plantilla. Con «dontAsk» la guardia niega en vez
// de preguntar, así que el agente no podrá programar ni publicar aunque digas «sí».
const ALLOW_AMPLIO = /^(Bash|Write|Edit|MultiEdit|NotebookEdit|WebFetch)(\((\*|\*\*|\/\*\*|\.\/\*\*)\))?$|^mcp__[^_]+(__\*)?$|^mcp__.+__\*$/;
export function avisosSettings(previo, plantilla) {
  const avisos = [];
  const pa = previo?.permissions && typeof previo.permissions === "object" ? previo.permissions : {};
  const amplios = (Array.isArray(pa.allow) ? pa.allow : []).filter((x) => typeof x === "string" && ALLOW_AMPLIO.test(x.trim()));
  if (amplios.length) avisos.push(`conservo tus «allow» amplios (${amplios.join(", ")}): pasan sin preguntar; la guardia sigue frenando publicar, mandar y gastar`);
  const modo = pa.defaultMode;
  const modoPlantilla = plantilla?.permissions?.defaultMode;
  if (modo && modo !== "bypassPermissions" && modo !== modoPlantilla) {
    avisos.push(modo === "dontAsk"
      ? "conservo tu modo «dontAsk»: con él la guardia niega en vez de preguntar y no podré programar ni publicar aunque digas «sí»; cámbialo a «default» si quieres hacerlo desde aquí"
      : `conservo tu modo «${modo}»`);
  }
  return avisos;
}

function decidir(destino, rel, contenido) {
  const ruta = path.join(destino, ...rel.split("/"));
  const existe = fs.existsSync(ruta);
  const base = path.posix.basename(rel);
  if (rel === ESTADO) return { rel, accion: existe ? "anotar" : "crear", contenido };
  if (!existe) return { rel, accion: "crear", contenido };
  const actual = fs.readFileSync(ruta);
  if (CON_APRENDIDAS(rel)) contenido = Buffer.from(conservarAprendidas(actual.toString("utf8"), contenido.toString("utf8")), "utf8");
  if (actual.equals(contenido)) return { rel, accion: "igual" };
  if (esIntocable(rel)) return { rel, accion: "conservar" };
  if (rel === SETTINGS) {
    let previo;
    try {
      previo = JSON.parse(actual.toString("utf8"));
    } catch {
      throw noPasa(".claude/settings.json ya existe y no es JSON válido: arréglalo o muévelo y repite.");
    }
    const deLaPlantilla = JSON.parse(contenido.toString("utf8"));
    const junto = Buffer.from(JSON.stringify(combinarSettings(previo, deLaPlantilla), null, 2) + "\n");
    const avisos = avisosSettings(previo, deLaPlantilla);
    if (actual.equals(junto)) return { rel, accion: "igual", avisos };
    return { rel, accion: "pisar", contenido: junto, fusion: true, avisos };
  }
  if (COMBINAR.has(base) && rel === base) {
    const faltan = lineasQueFaltan(actual.toString("utf8"), contenido.toString("utf8"), base);
    return faltan.length ? { rel, accion: "combinar", lineas: faltan } : { rel, accion: "igual" };
  }
  return { rel, accion: "pisar", contenido };
}

/** Enlaces simbólicos por los que se escribiría (la carpeta destino, una intermedia o el archivo mismo). */
export function enlacesEnElCamino(destino, rels) {
  const vistos = new Set();
  const enlaces = [];
  const revisar = (p) => {
    if (vistos.has(p)) return;
    vistos.add(p);
    if (esEnlace(p)) enlaces.push(p);
  };
  revisar(path.resolve(destino));
  for (const rel of [...rels, ".respaldo"]) {
    const partes = rel.split("/");
    for (let i = 1; i <= partes.length; i++) revisar(path.join(path.resolve(destino), ...partes.slice(0, i)));
  }
  return enlaces;
}

// ───────────────────────── escribir ─────────────────────────

/** Agrega la línea de instalación en «## Qué se hizo» de ESTADO.md (o crea la sección si no está). */
export function anotarEstado(texto, linea) {
  const lineas = texto.replace(/\s*$/, "").split("\n");
  const i = lineas.findIndex((l) => /^##\s+Qu[ée] se hizo/i.test(l));
  if (i < 0) return `${lineas.join("\n")}\n\n## Qué se hizo\n${linea}\n`;
  // Si la sección ya tiene renglones «- …», la línea va al final de ellos; si está vacía, justo debajo del título.
  let j = i + 1;
  while (j < lineas.length && lineas[j].trim() === "") j++;
  if (j < lineas.length && lineas[j].startsWith("- ")) {
    while (j < lineas.length && lineas[j].startsWith("- ")) j++;
    lineas.splice(j, 0, linea);
  } else lineas.splice(i + 1, 0, linea);
  return lineas.join("\n") + "\n";
}

export function resumen(plan) {
  const cuenta = (a) => plan.archivos.filter((x) => x.accion === a).length;
  return {
    crear: cuenta("crear"),
    pisar: cuenta("pisar"),
    combinar: cuenta("combinar"),
    conservar: cuenta("conservar"),
    igual: cuenta("igual"),
  };
}

export function instalar({ plantilla, destino, datos, hoy }) {
  // La misma negativa que la línea de comandos, por si alguien llama a esta función directo.
  const motivo = motivoParaNegarse(destino, { plantilla });
  if (motivo) throw noPasa(motivo);
  const plan = planear({ plantilla, destino, datos, hoy });
  if (plan.enlaces.length) throw noPasa(`No escribo a través de enlaces simbólicos: ${plan.enlaces.join(", ")}`);
  if (plan.faltan.length) {
    throw noPasa(`Faltan campos en las respuestas: ${plan.faltan.map((f) => `«${f}»`).join(", ")}. No escribí nada.`);
  }
  const dest = path.resolve(destino);
  const respaldo = path.join(dest, ".respaldo", sello());
  fs.mkdirSync(dest, { recursive: true });
  for (const a of plan.archivos) {
    const ruta = path.join(dest, ...a.rel.split("/"));
    if (a.accion === "crear" && a.rel !== ESTADO) {
      fs.mkdirSync(path.dirname(ruta), { recursive: true });
      fs.writeFileSync(ruta, a.contenido);
    } else if (a.accion === "pisar") {
      const copia = path.join(respaldo, ...a.rel.split("/"));
      fs.mkdirSync(path.dirname(copia), { recursive: true });
      fs.copyFileSync(ruta, copia);
      fs.writeFileSync(ruta, a.contenido);
    } else if (a.accion === "combinar") {
      const actual = fs.readFileSync(ruta, "utf8");
      const sep = actual.endsWith("\n") ? "" : "\n";
      fs.writeFileSync(ruta, `${actual}${sep}\n# Agregado por el instalador del agente (${plan.hoy})\n${a.lineas.join("\n")}\n`);
    }
  }
  const r = resumen(plan);
  const a = plan.archivos.find((x) => x.rel === ESTADO);
  // Reinstalación idéntica: nada nuevo, nada pisado, nada combinado. ESTADO.md no gana una línea vacía de sentido.
  if (a.accion === "anotar" && r.crear === 0 && r.pisar === 0 && r.combinar === 0) return { ...plan, respaldo: null };
  const linea = `- ${plan.hoy} · Instalé el agente con instalar.mjs: ${r.crear} archivos nuevos, ${r.pisar} actualizados (copia en .respaldo/), ${r.conservar} tuyos sin tocar.`;
  const estado = path.join(dest, ESTADO);
  const base = a.accion === "anotar" ? fs.readFileSync(estado, "utf8") : a.contenido.toString("utf8");
  fs.writeFileSync(estado, anotarEstado(base, linea));
  return { ...plan, respaldo: r.pisar ? respaldo : null };
}

// ───────────────────────── línea de comandos ─────────────────────────

function leerArgs(argv) {
  const conValor = new Set(["--plantilla", "--destino", "--datos"]);
  const banderas = new Set(["--si", "--json", "--help", "-h"]);
  const op = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (conValor.has(a)) {
      const v = argv[i + 1];
      if (!v || v.startsWith("--")) throw usoMal(`Falta el valor de ${a}.`);
      op[a.slice(2)] = v;
      i++;
    } else if (banderas.has(a)) op[a.replace(/^-+/, "")] = true;
    else throw usoMal(`No conozco «${a}». Mira: node instalar.mjs --help`);
  }
  return op;
}

function lista(rels, tope = 25) {
  return rels.length > tope ? `${rels.slice(0, tope).join(", ")} … y ${rels.length - tope} más` : rels.join(", ");
}

function textoPlan(plan, destino, escrito) {
  const de = (acc) => plan.archivos.filter((a) => a.accion === acc).map((a) => a.rel);
  const estado = plan.archivos.find((a) => a.rel === ESTADO);
  const l = [escrito ? `Listo. Escribí en ${destino}:` : `Esto haría en ${destino} (no escribí nada; repite con --si):`];
  const crear = de("crear").filter((r) => r !== ESTADO);
  if (crear.length) l.push(`  ${escrito ? "creé" : "crear"} (${crear.length}): ${lista(crear)}`);
  const pisar = plan.archivos.filter((a) => a.accion === "pisar" && !a.fusion).map((a) => a.rel);
  if (pisar.length) l.push(`  ${escrito ? "actualicé" : "pisar"} (${pisar.length}, con copia en .respaldo/): ${lista(pisar)}`);
  for (const a of plan.archivos.filter((x) => x.accion === "pisar" && x.fusion)) {
    l.push(`  ${escrito ? "combiné" : "combinar"} ${a.rel} con lo tuyo (con copia en .respaldo/): conserva tus permisos y hooks; agrega las negativas que faltan y el hook de la guardia; sin modo bypass`);
  }
  for (const a of plan.archivos.filter((x) => x.accion === "combinar")) {
    l.push(`  ${escrito ? "agregué a" : "agregar a"} ${a.rel}: ${a.lineas.filter((x) => !x.trim().startsWith("#")).join(", ")}`);
  }
  if (de("conservar").length) l.push(`  no toco (son tuyos): ${lista(de("conservar"))}`);
  if (de("igual").length) l.push(`  ya iguales: ${de("igual").length}`);
  for (const a of plan.archivos) for (const aviso of a.avisos ?? []) l.push(`  ojo, ${a.rel}: ${aviso}`);
  const r = resumen(plan);
  const sinCambios = r.crear === 0 && r.pisar === 0 && r.combinar === 0;
  const textoEstado = estado.accion !== "anotar" ? (escrito ? "creado" : "crear") : sinCambios ? "sin cambios (no hay nada nuevo que anotar)" : escrito ? "agregué una línea en «Qué se hizo»" : "agregar una línea en «Qué se hizo»";
  l.push(`  ESTADO.md: ${textoEstado}`);
  if (plan.mcp) l.push(`  .mcp.json: conectores ${plan.mcp.servidores.join(", ")} · llaves en .env: ${plan.mcp.variables.join(", ") || "ninguna"}`);
  if (plan.faltan.length) l.push(`Faltan campos: ${plan.faltan.map((f) => `«${f}»`).join(", ")}. Agrégalos a las respuestas y repite.`);
  return l.join("\n") + "\n";
}

function principal() {
  const op = leerArgs(process.argv.slice(2));
  if (op.help || op.h) {
    process.stdout.write(AYUDA);
    return 0;
  }
  for (const k of ["plantilla", "destino", "datos"]) if (!op[k]) throw usoMal(`Falta --${k}. Mira: node instalar.mjs --help`);
  const plantilla = path.resolve(op.plantilla);
  if (!fs.existsSync(plantilla) || !fs.statSync(plantilla).isDirectory()) throw usoMal(`No encuentro la plantilla: ${plantilla}`);
  let datos;
  try {
    datos = JSON.parse(fs.readFileSync(path.resolve(op.datos), "utf8"));
  } catch (e) {
    throw usoMal(`No pude leer las respuestas (${op.datos}): ${e.code === "ENOENT" ? "no existe" : "no es JSON válido"}.`);
  }
  if (!datos || typeof datos !== "object" || Array.isArray(datos)) throw usoMal("Las respuestas deben ser un objeto JSON { \"CAMPO\": \"valor\" }.");
  const destino = path.resolve(op.destino);
  const motivo = motivoParaNegarse(destino, { plantilla });
  if (motivo) throw noPasa(motivo);

  const plan = op.si ? instalar({ plantilla, destino, datos }) : planear({ plantilla, destino, datos });
  if (!op.si && plan.enlaces.length) throw noPasa(`No escribo a través de enlaces simbólicos: ${plan.enlaces.join(", ")}`);
  const ok = plan.faltan.length === 0;
  if (op.json) {
    const archivos = plan.archivos.map(({ rel, accion, lineas, avisos }) => ({ rel, accion, ...(lineas ? { lineas } : {}), ...(avisos?.length ? { avisos } : {}) }));
    process.stdout.write(JSON.stringify({ ok, escrito: !!op.si, destino, ...resumen(plan), archivos, faltan: plan.faltan, mcp: plan.mcp, respaldo: plan.respaldo || null }, null, 2) + "\n");
  } else process.stdout.write(textoPlan(plan, destino, !!op.si));
  return ok ? 0 : 1;
}

if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  const json = process.argv.includes("--json");
  try {
    process.exitCode = principal();
  } catch (e) {
    const codigo = e.codigo ?? 1;
    if (json) process.stdout.write(JSON.stringify({ ok: false, error: e.message }, null, 2) + "\n");
    else process.stderr.write(`${e.message}\n`);
    process.exitCode = codigo;
  }
}

// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/auditoria/scripts/analizar.mjs. Los números de los fixtures son de ejemplo, inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { deflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { analizarFilas, leerCSV, leerTabla, leerXLSX, parsearNumero, parsearFecha, leerFichas, horaLocal, resumenMarkdown, claveURL, cruzarTodos } from "../skills/auditoria/scripts/analizar.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, "..", "skills", "auditoria", "scripts", "analizar.mjs");
const F = (n) => join(AQUI, "fixtures", "auditoria", n);
const tmp = mkdtempSync(join(tmpdir(), "analizar-"));
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

// Caso calculado a mano. Impresiones: 700, 800, 900, 1000, 1100, 1200, 1500, 2000 → mediana 1050.
// «Deducciones que se te pasan»: 20 comentarios / 2000 × 1000 = 10 por mil; alcance 2000 / 1050 = 1.90;
// interacción (50 + 20 + 5) / 2000 = 3.75 %.
function revisarCaso(r) {
  assert.equal(r.posts, 8);
  assert.equal(r.medianas.impresiones, 1050);
  const mejor = r.mejores[0];
  assert.equal(mejor.texto, "Deducciones que se te pasan");
  assert.equal(mejor.conversacion_x1000, 10);
  assert.equal(mejor.alcance_relativo, 1.9);
  assert.equal(mejor.interaccion_pct, 3.75);
  assert.equal(r.confianza, "media");
}

test("CSV con punto y coma, BOM y encabezados en español", () => {
  const r = analizarFilas(leerCSV(readFileSync(F("export-es.csv"), "utf8")));
  revisarCaso(r);
  assert.deepEqual(r.columnas_sin_usar, ["Origen"]);
});

test("fecha 31/02/2026 va a filas_con_error", () => {
  const r = analizarFilas(leerCSV(readFileSync(F("export-es.csv"), "utf8")));
  assert.equal(r.filas_con_error.length, 1);
  assert.match(r.filas_con_error[0].motivo, /31\/02\/2026/);
});

test("mismo contenido con encabezados en inglés y fechas mes/día", () => {
  revisarCaso(analizarFilas(leerCSV(readFileSync(F("export-en.csv"), "utf8")), { formatoFecha: "mda" }));
});

test("tabla con barras", () => {
  revisarCaso(analizarFilas(leerTabla(readFileSync(F("export.md"), "utf8"))));
});

// Zip mínimo hecho en la prueba: lo justo para que el lector lo abra.
function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function zip(archivos) {
  const locales = [];
  const centrales = [];
  let offset = 0;
  for (const [nombre, texto, comprimir] of archivos) {
    const datos = Buffer.from(texto, "utf8");
    const cuerpo = comprimir ? deflateRawSync(datos) : datos;
    const n = Buffer.from(nombre, "utf8");
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(comprimir ? 8 : 0, 8);
    l.writeUInt32LE(crc32(datos), 14); l.writeUInt32LE(cuerpo.length, 18); l.writeUInt32LE(datos.length, 22); l.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(comprimir ? 8 : 0, 10);
    c.writeUInt32LE(crc32(datos), 16); c.writeUInt32LE(cuerpo.length, 20); c.writeUInt32LE(datos.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(offset, 42);
    locales.push(l, n, cuerpo);
    centrales.push(c, n);
    offset += 30 + n.length + cuerpo.length;
  }
  const dir = Buffer.concat(centrales);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(archivos.length, 8); fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(dir.length, 12); fin.writeUInt32LE(offset, 16);
  return Buffer.concat([...locales, dir, fin]);
}
// Libro con varias hojas: [{ nombre, filas }]. Números como celda numérica, texto como cadena compartida.
function xlsxHojas(hojas) {
  const textos = [];
  const idx = (s) => (textos.includes(s) ? textos.indexOf(s) : textos.push(s) - 1);
  const col = (i) => String.fromCharCode(65 + i);
  const xmlHoja = (filas) => filas.map((f, r) => `<row r="${r + 1}">${f.map((v, i) => (typeof v === "number" ? `<c r="${col(i)}${r + 1}"><v>${v}</v></c>` : `<c r="${col(i)}${r + 1}" t="s"><v>${idx(v)}</v></c>`)).join("")}</row>`).join("");
  const cuerpos = hojas.map((h) => xmlHoja(h.filas));
  return zip([
    ["xl/workbook.xml", `<workbook xmlns:r="r"><sheets>${hojas.map((h, i) => `<sheet name="${h.nombre}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`, true],
    ["xl/_rels/workbook.xml.rels", `<Relationships>${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`, false],
    ["xl/sharedStrings.xml", `<sst>${textos.map((t) => `<si><t>${t.replace(/&/g, "&amp;")}</t></si>`).join("")}</sst>`, true],
    ...cuerpos.map((c, i) => [`xl/worksheets/sheet${i + 1}.xml`, `<worksheet><sheetData>${c}</sheetData></worksheet>`, true]),
  ]);
}
function xlsxDesde(filas) {
  return xlsxHojas([{ nombre: "Resumen", filas: [["Resumen del periodo"]] }, { nombre: "Publicaciones", filas }]);
}

test(".xlsx mínimo creado en la prueba da lo mismo", () => {
  const filas = leerCSV(readFileSync(F("export-es.csv"), "utf8")).slice(0, 9);
  const conNumeros = filas.map((f, i) => (i === 0 ? f : f.map((v, j) => (j >= 2 && j <= 5 ? parsearNumero(v) : v))));
  const buf = xlsxDesde(conNumeros);
  const ruta = join(tmp, "datos.xlsx");
  writeFileSync(ruta, buf);
  revisarCaso(analizarFilas(leerXLSX(buf)));
  const r = correr(["--datos", ruta, "--json"]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).fuente.tipo, "xlsx");
});

test("«1.234», «1,234» y «1 234» son 1234; «12,5» es 12.5", () => {
  assert.equal(parsearNumero("1.234"), 1234);
  assert.equal(parsearNumero("1,234"), 1234);
  assert.equal(parsearNumero("1 234"), 1234);
  assert.equal(parsearNumero("12,5"), 12.5);
  assert.equal(parsearNumero("3,75 %"), 3.75);
});

test("fechas: ISO, día/mes, serie de hoja de cálculo e imposibles", () => {
  assert.deepEqual(parsearFecha("2026-11-09 18:00"), { fecha: "2026-11-09", hora: 18 });
  assert.equal(parsearFecha("09/11/2026").fecha, "2026-11-09");
  assert.equal(parsearFecha("46000").fecha, "2025-12-09");
  assert.equal(parsearFecha("31/02/2026"), null);
});

test("--mapa reasigna una columna", () => {
  const filas = [["Día", "Vistas", "Coment"], ["2026-11-02", "100", "1"], ["2026-11-03", "200", "4"], ["2026-11-04", "300", "3"]];
  assert.ok(analizarFilas(filas).error);
  const r = analizarFilas(filas, { mapa: { dia: "fecha", vistas: "impresiones", coment: "comentarios" } });
  assert.equal(r.posts, 3);
});

test("sin columna de impresiones sale con 1 y lo dice", () => {
  const p = join(tmp, "sin.csv");
  writeFileSync(p, "Fecha,Reacciones\n2026-11-02,4\n");
  const r = correr(["--datos", p]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /impresiones/);
});

function fichas(dir) {
  const hacer = (id, extra) => {
    mkdirSync(join(dir, id), { recursive: true });
    writeFileSync(join(dir, id, "ficha.json"), JSON.stringify({ version: 1, id, tipo: "post", estado: "aprobado", metricas: null, ...extra }, null, 2));
  };
  hacer("2026-11-09-post-deducciones", { fecha: "2026-11-08", primera_linea: "Deducciones que se te pasan", trabajo: "creer", url: null });
  hacer("2026-11-02-post-cobro", { fecha: "2026-11-02", primera_linea: "Otra cosa", trabajo: "encontrar", url: "https://www.linkedin.com/feed/update/1" });
  hacer("2026-11-16-post-perder", { fecha: "2026-11-16", primera_linea: "Lo que aprendí de perder un cliente", trabajo: "creer" });
  hacer("2026-11-23-post-cobro-mas", { fecha: "2026-11-23", primera_linea: "Por qué cobro más", trabajo: "creer" });
  return dir;
}

test("cruce por url y por fecha más primera línea", () => {
  const dir = fichas(join(tmp, "trabajo-cruce"));
  const filas = leerCSV(readFileSync(F("export-es.csv"), "utf8"));
  filas[0].push("URL");
  filas[1].push("https://www.linkedin.com/feed/update/1");
  const r = analizarFilas(filas, { fichas: leerFichas(dir) });
  assert.equal(r.con_ficha, 4);
  const conFicha = r._posts.filter((p) => p.ficha).map((p) => p.ficha.id).sort();
  assert.ok(conFicha.includes("2026-11-02-post-cobro") && conFicha.includes("2026-11-09-post-deducciones"));
});

test("patrón solo con grupo de 3 o más y 20 % de diferencia", () => {
  const dir = fichas(join(tmp, "trabajo-patron"));
  const filas = leerCSV(readFileSync(F("export-es.csv"), "utf8"));
  filas[0].push("URL");
  filas[1].push("https://www.linkedin.com/feed/update/1");
  const r = analizarFilas(filas, { fichas: leerFichas(dir) });
  // trabajo = creer: 3 posts (conversación 10, 6, 3.64) contra resto → mediana 6 contra 2.5: patrón arriba.
  assert.ok(r.patrones.some((p) => p.rasgo === "trabajo" && p.valor === "creer" && p.sentido === "arriba" && p.grupo_n === 3));
  // trabajo = encontrar tiene 1 post: no hay patrón, va a «prueba».
  assert.ok(!r.patrones.some((p) => p.valor === "encontrar"));
  assert.ok(r.prueba.some((x) => x.includes("encontrar")));
  for (const p of r.patrones) assert.ok(p.grupo_n >= 3 && Math.abs(p.diferencia_pct) >= 20);
});

test("4 posts dan confianza baja y 2 posts «no hay patrón»", () => {
  const filas = leerCSV(readFileSync(F("export-es.csv"), "utf8"));
  assert.equal(analizarFilas(filas.slice(0, 5)).confianza, "baja");
  const dos = analizarFilas(filas.slice(0, 3));
  assert.equal(dos.confianza, "no hay patrón");
  assert.equal(dos.patrones.length, 0);
});

test("la confianza de un patrón sale del lado más chico, no del total", () => {
  const dir = fichas(join(tmp, "trabajo-confianza"));
  const filas = leerCSV(readFileSync(F("export-es.csv"), "utf8"));
  filas[0].push("URL");
  filas[1].push("https://www.linkedin.com/feed/update/1");
  const r = analizarFilas(filas, { fichas: leerFichas(dir) });
  assert.equal(r.confianza, "media");
  const creer = r.patrones.find((p) => p.rasgo === "trabajo" && p.valor === "creer");
  assert.equal(creer.confianza, "baja");
  for (const p of r.patrones) assert.ok(Math.min(p.grupo_n, p.resto_n) >= 6 || p.confianza === "baja");
});

test("sin ningún post con impresiones sale con 1, lo dice y lista las filas descartadas", () => {
  const p = join(tmp, "ceros.csv");
  writeFileSync(p, "Fecha,Impresiones,Comentarios\n2026-11-02,0,1\n2026-11-03,0,2\n");
  const r = correr(["--datos", p]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /No quedó ningún post con impresiones/);
  assert.match(r.stderr, /fila 2/);
  assert.doesNotMatch(r.stdout + r.stderr, /null/);
});

test("--escribir-fichas toca metricas y llena url/publicado_en solo si estaban vacíos", () => {
  const dir = fichas(join(tmp, "trabajo-escribir"));
  const antes = JSON.parse(readFileSync(join(dir, "2026-11-16-post-perder", "ficha.json"), "utf8"));
  const r = correr(["--datos", F("export-es.csv"), "--fichas", dir, "--escribir-fichas", "--hoy", "2026-12-12", "--salida", join(tmp, "salida")]);
  assert.equal(r.status, 0, r.stderr);
  const despues = JSON.parse(readFileSync(join(dir, "2026-11-16-post-perder", "ficha.json"), "utf8"));
  const { metricas, publicado_en, ...resto } = despues;
  const { metricas: _m, ...restoAntes } = antes;
  assert.deepEqual(resto, restoAntes);
  assert.equal(publicado_en, "2026-11-16");
  assert.equal(metricas.impresiones, 1500);
  assert.equal(metricas.comentarios, 9);
  assert.equal(metricas.fecha, "2026-12-12");
  // La fuente es el archivo y la fecha de los datos, no la del último post.
  assert.match(metricas.fuente, /^export-es\.csv \(datos del \d{4}-\d{2}-\d{2}\)$/);
  // La que ya traía url no se pisa.
  const cobro = JSON.parse(readFileSync(join(dir, "2026-11-02-post-cobro", "ficha.json"), "utf8"));
  assert.equal(cobro.url, "https://www.linkedin.com/feed/update/1");
  assert.ok(JSON.parse(readFileSync(join(tmp, "salida", "resumen.json"), "utf8")).posts === 8);
});

test("errores de uso salen con 2", () => {
  assert.equal(correr([]).status, 2);
  assert.equal(correr(["--datos", F("export-es.csv"), "--fecha-formato", "xyz"]).status, 2);
  assert.equal(correr(["--datos", F("export-es.csv"), "--mapa", "Algo=cosa"]).status, 2);
  assert.equal(correr(["--help"]).status, 0);
});

// Libro de estadísticas de un perfil personal (forma en fixtures/auditoria/estadisticas-personal.json).
const LIBRO = JSON.parse(readFileSync(F("estadisticas-personal.json"), "utf8"));
const rutaLibro = join(tmp, "estadisticas.xlsx");
writeFileSync(rutaLibro, xlsxHojas(LIBRO.hojas));

test("libro personal: sin --hoja usa TOP POSTS y une sus dos tablas por URL", () => {
  const r = correr(["--datos", rutaLibro, "--json"]);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.fuente.hoja, "TOP POSTS");
  assert.equal(j.tablas_unidas_por_url, true);
  assert.equal(j.formato_fecha, "mda");
  assert.equal(j.posts, 4);
  // El post del 2 de noviembre tiene 90 interacciones y SUS 3000 impresiones (no las 5000 de otro post).
  const todos = [...j.mejores, ...j.flojos];
  const del2 = todos.find((p) => p.url.endsWith("1001"));
  assert.equal(del2.fecha, "2026-11-02");
  assert.equal(del2.impresiones, 3000);
  assert.equal(del2.interaccion_pct, 3);
  // El que solo sale en la tabla de interacciones no recibe impresiones inventadas.
  assert.ok(j.filas_con_error.some((f) => /1004/.test(f.motivo)));
  // El que solo sale en la tabla de impresiones no tiene interacción inventada (no 0 %).
  const sinInter = todos.find((p) => p.url.endsWith("1005"));
  if (sinInter) assert.equal(sinInter.interaccion_pct, null);
});

test("libro personal: --hoja ENGAGEMENT o DISCOVERY sale con 1 y no cuenta días como posts", () => {
  for (const hoja of ["ENGAGEMENT", "DISCOVERY", "followers"]) {
    const r = correr(["--datos", rutaLibro, "--hoja", hoja]);
    assert.equal(r.status, 1, hoja + r.stdout);
    assert.match(r.stderr, /no un renglón por post/);
    assert.doesNotMatch(r.stdout, /posts/);
  }
});

test("--hoja inexistente sale con 1 y lista las hojas; --hoja con CSV es error", () => {
  const r = correr(["--datos", rutaLibro, "--hoja", "Otra"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /TOP POSTS/);
  assert.equal(correr(["--datos", F("export-es.csv"), "--hoja", "x"]).status, 1);
});

test("totales por día en una tabla suelta: sale con error, no «7 posts»", () => {
  const eng = LIBRO.hojas.find((h) => h.nombre === "ENGAGEMENT").filas;
  const r = analizarFilas(eng);
  assert.ok(r.error, JSON.stringify(r).slice(0, 200));
  assert.match(r.error, /totales por día/);
});

test("encabezados repetidos sin tablas separadas: error, no se adivina", () => {
  const r = analizarFilas([["Fecha", "Impresiones", "Impressions"], ["2026-11-02", "100", "200"]]);
  assert.match(r.error, /repite columnas/);
});

test("dos tablas lado a lado sin URL: error", () => {
  const r = analizarFilas([["Fecha", "Interacciones", "", "Fecha", "Impresiones"], ["2026-11-02", "10", "", "2026-11-03", "500"]]);
  assert.match(r.error, /lado a lado/);
});

test("fechas mes/día sin --fecha-formato: se deducen y se avisa", () => {
  const r = correr(["--datos", F("export-en.csv"), "--json"]);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.posts, 8);
  assert.equal(j.formato_fecha, "mda");
  assert.equal(j.periodo.desde, "2026-11-02");
  assert.equal(j.periodo.hasta, "2026-11-26");
  assert.match(j.aviso_fechas, /mes\/día\/año/);
});

test("fechas mezcladas sin --fecha-formato salen con 1; todas ambiguas dejan aviso", () => {
  const mezcla = [["Fecha", "Impresiones"], ["25/11/2026", "100"], ["11/25/2026", "200"]];
  assert.match(analizarFilas(mezcla).error, /mezcladas/);
  const ambiguas = analizarFilas([["Fecha", "Impresiones"], ["02/11/2026", "100"], ["05/11/2026", "200"]]);
  assert.equal(ambiguas.formato_fecha, "dma");
  assert.match(ambiguas.aviso_fechas, /ambiguas/);
  // Con --fecha-formato explícito no se deduce nada.
  assert.equal(analizarFilas(mezcla, { formatoFecha: "dma" }).aviso_fechas, null);
});

// ---------------------------------------------------------------------------------------------------------------
// Cruce con el libro TOP POSTS (solo URL, fecha y números) y con fichas redactadas por adelantado.
// ---------------------------------------------------------------------------------------------------------------
function fichasEn(dir, lista) {
  mkdirSync(dir, { recursive: true });
  for (const f of lista) {
    mkdirSync(join(dir, f.id), { recursive: true });
    writeFileSync(join(dir, f.id, "ficha.json"), JSON.stringify({ version: 1, tipo: "post", estado: "aprobado", metricas: null, url: null, publicado_en: null, programado_para: null, ...f }, null, 2));
  }
  return dir;
}
const U = (n) => `https://www.linkedin.com/feed/update/urn:li:activity:${n}`;

test("libro TOP POSTS + fichas con url: cruzan por URL aunque el enlace traiga parámetros", () => {
  // Tres fichas del mismo día con la misma primera línea: solo la URL las distingue.
  const dir = fichasEn(join(tmp, "trabajo-top-url"), [
    { id: "a", fecha: "2026-11-01", primera_linea: "Igual", trabajo: "creer", url: `${U(1001)}?utm_source=share&utm_medium=member_desktop` },
    { id: "b", fecha: "2026-11-01", primera_linea: "Igual", trabajo: "creer", url: "https://www.linkedin.com/posts/ana_tema-activity-1002-AbCd" },
    { id: "c", fecha: "2026-11-01", primera_linea: "Igual", trabajo: "encontrar", url: U(1003) },
  ]);
  const r = correr(["--datos", rutaLibro, "--fichas", dir, "--json"]);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.con_ficha, 3);
  assert.equal(j.cruce_por_fecha.length, 0);
  const todos = [...j.mejores, ...j.flojos];
  assert.equal(todos.find((p) => p.url.endsWith("1001")).ficha, "a");
});

test("libro TOP POSTS sin url en las fichas: cruza por fecha solo si hay una candidata ese día, y lo marca", () => {
  const dir = fichasEn(join(tmp, "trabajo-top-fecha"), [
    // Redactada el 31 de octubre, programada para el 2 de noviembre a las 8:30: única de ese día.
    { id: "dos", fecha: "2026-10-31", primera_linea: "Uno", programado_para: "2026-11-02T08:30:00" },
    // Dos fichas para el 14: ambiguo, no se cruza.
    { id: "catorce-a", fecha: "2026-11-14", primera_linea: "Dos" },
    { id: "catorce-b", fecha: "2026-11-14", primera_linea: "Tres" },
  ]);
  const r = correr(["--datos", rutaLibro, "--fichas", dir, "--json"]);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.con_ficha, 1);
  assert.deepEqual(j.cruce_por_fecha.map((c) => c.ficha), ["dos"]);
  const del2 = [...j.mejores, ...j.flojos].find((p) => p.url.endsWith("1001"));
  assert.equal(del2.cruce, "fecha");
  // La hora de programado_para da la franja aunque TOP POSTS no traiga hora.
  assert.equal(del2.rasgos.franja, "mañana");
  // Los demás quedan «sin ficha» con su URL y fecha, y las dos fichas del 14 quedan como candidatas.
  assert.ok(j.sin_ficha.some((p) => p.fecha === "2026-11-14" && p.url.endsWith("1002")));
  assert.deepEqual(j.fichas_sin_post.map((f) => f.id), ["catorce-a", "catorce-b"]);
  const md = correr(["--datos", rutaLibro, "--fichas", dir]).stdout;
  assert.match(md, /## Cruce por fecha/);
  assert.match(md, /## Sin ficha/);
});

test("--asignar une un post sin ficha y --escribir-fichas guarda su url; URL=ninguna quita un cruce", () => {
  const dir = fichasEn(join(tmp, "trabajo-asignar"), [
    { id: "catorce-a", fecha: "2026-11-14", primera_linea: "Dos" },
    { id: "catorce-b", fecha: "2026-11-14", primera_linea: "Tres" },
    { id: "dos", fecha: "2026-11-02", primera_linea: "Uno" },
  ]);
  const r = correr(["--datos", rutaLibro, "--fichas", dir, "--asignar", `${U(1002)}=catorce-b`, "--asignar", `${U(1001)}=ninguna`, "--escribir-fichas", "--hoy", "2026-12-12", "--fecha-datos", "2026-12-01", "--json"]);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.con_ficha, 1);
  const b = JSON.parse(readFileSync(join(dir, "catorce-b", "ficha.json"), "utf8"));
  assert.equal(b.url, U(1002));
  assert.equal(b.publicado_en, "2026-11-14");
  assert.equal(b.metricas.impresiones, 2500);
  assert.equal(b.metricas.fuente, "estadisticas.xlsx (datos del 2026-12-01)");
  const dos = JSON.parse(readFileSync(join(dir, "dos", "ficha.json"), "utf8"));
  assert.equal(dos.metricas, null);
  assert.equal(correr(["--datos", rutaLibro, "--asignar", "sin-igual"]).status, 2);
});

test("fichas redactadas días antes (lote del domingo) cruzan por texto con programado_para", () => {
  const filas = [
    ["Fecha", "Texto", "Impresiones", "Comentarios"],
    ["2026-11-09 08:10", "Lo mismo de siempre, versión uno", "1000", "5"],
    ["2026-11-12 08:05", "Lo mismo de siempre, versión dos", "900", "4"],
    ["2026-11-16 12:30", "Lo mismo de siempre, versión tres", "1100", "6"],
  ];
  const lote = [
    { id: "lunes", fecha: "2026-11-08", primera_linea: "Lo mismo de siempre, versión uno", programado_para: "2026-11-09T08:00:00" },
    { id: "jueves", fecha: "2026-11-08", primera_linea: "Lo mismo de siempre, versión dos", programado_para: "2026-11-12T08:00:00" },
    { id: "otro-lunes", fecha: "2026-11-08", primera_linea: "Lo mismo de siempre, versión tres", programado_para: "2026-11-16T12:00:00" },
  ].map((f) => ({ version: 1, tipo: "post", ...f }));
  const r = analizarFilas(filas, { fichas: lote });
  assert.equal(r.con_ficha, 3);
  assert.deepEqual(r._posts.map((p) => p.ficha.id), ["lunes", "jueves", "otro-lunes"]);
  // Aun sin programado_para, dentro de la ventana del lote cruzan por texto.
  const sinProg = lote.map(({ programado_para, ...f }) => f);
  assert.equal(analizarFilas(filas, { fichas: sinProg }).con_ficha, 3);
});

// Tabla mínima con URL y fecha (como TOP POSTS), sin texto ni hora.
const filasURL = (dias) => [["URL", "Fecha", "Impresiones", "Comentarios"], ...dias.map((d, i) => [U(2000 + i), d, String(1000 + 100 * i), String(3 + i)])];

test("--asignar que no tiene efecto se dice: URL fuera de los datos, id inexistente, ficha ya asignada", () => {
  const fichas = [{ version: 1, tipo: "post", id: "a", fecha: "2026-11-01", primera_linea: "Uno" }];
  const asignar = new Map([
    ["activity:2000", { id: "a", url: U(2000) }],
    ["activity:2001", { id: "a", url: U(2001) }],
    ["activity:2002", { id: "no-existe", url: U(2002) }],
    ["activity:9999", { id: "a", url: U(9999) }],
  ]);
  const r = analizarFilas(filasURL(["2026-11-09", "2026-11-12", "2026-11-16"]), { fichas, asignar });
  assert.equal(r._posts[0].ficha.id, "a");
  const motivos = Object.fromEntries(r.asignaciones_sin_efecto.map((a) => [a.url, a.motivo]));
  assert.match(motivos[U(9999)], /no está en los datos/);
  assert.match(motivos[U(2001)], /ya quedó asignada/);
  assert.match(motivos[U(2002)], /ninguna ficha con ese id/);
  assert.match(resumenMarkdown(r), /## --asignar sin efecto/);
  // Por la línea de comandos sale 0 pero lo dice en el informe y en el JSON.
  const c = correr(["--datos", rutaLibro, "--asignar", "https://www.linkedin.com/feed/update/urn:li:activity:424242=x", "--json"]);
  assert.equal(c.status, 0, c.stderr);
  assert.equal(JSON.parse(c.stdout).asignaciones_sin_efecto.length, 1);
  // Sin --asignar no hay sección.
  assert.doesNotMatch(resumenMarkdown(analizarFilas(filasURL(["2026-11-09"]), {})), /sin efecto/);
});

test("programado_para con zona (Z o desfase) se pasa a hora local antes de sacar día y franja", () => {
  assert.equal(horaLocal("2026-11-09T14:00:00Z", "America/Mexico_City"), "2026-11-09T08:00:00");
  assert.equal(horaLocal("2026-11-21T02:30:00Z", "America/Mexico_City"), "2026-11-20T20:30:00");
  assert.equal(horaLocal("2026-11-09T09:00:00-05:00", "America/Mexico_City"), "2026-11-09T08:00:00");
  assert.equal(horaLocal("2026-11-09T08:00:00", "America/Mexico_City"), "2026-11-09T08:00:00", "sin zona no se toca");
  const fichas = [
    { version: 1, tipo: "post", id: "manana", fecha: "2026-11-05", programado_para: "2026-11-09T14:00:00Z" },
    { version: 1, tipo: "post", id: "noche", fecha: "2026-11-05", programado_para: "2026-11-21T02:30:00Z" },
  ];
  const r = analizarFilas(filasURL(["2026-11-09", "2026-11-20"]), { fichas, zona: "America/Mexico_City" });
  const [p9, p20] = r._posts;
  assert.equal(p9.ficha?.id, "manana");
  assert.equal(p9.rasgos.franja, "mañana");
  assert.equal(p20.ficha?.id, "noche", "la noche local del 20 cruza con el post del 20");
  // --escribir-fichas guarda publicado_en en hora local, sin «Z».
  const dir = fichasEn(join(tmp, "trabajo-zona"), fichas);
  const filas = filasURL(["2026-11-09", "2026-11-20"]).map((f) => f.join(",")).join("\n");
  const csv = join(tmp, "zona.csv");
  writeFileSync(csv, filas);
  const c = correr(["--datos", csv, "--fichas", dir, "--zona", "America/Mexico_City", "--escribir-fichas", "--json"]);
  assert.equal(c.status, 0, c.stderr);
  assert.equal(JSON.parse(readFileSync(join(dir, "noche", "ficha.json"), "utf8")).publicado_en, "2026-11-20T20:30:00");
  assert.equal(correr(["--datos", csv, "--zona", "Marte/Olimpo"]).status, 2);
});

test("fichas de un lote redactado antes del primer post (sin fechas de salida) quedan como candidatas", () => {
  const fichas = ["x", "y", "z"].map((id) => ({ version: 1, tipo: "post", id, fecha: "2026-11-08", primera_linea: `Pieza ${id}` }));
  const r = analizarFilas(filasURL(["2026-11-09", "2026-11-16", "2026-11-23"]), { fichas });
  assert.deepEqual(r.fichas_sin_post.map((f) => f.id), ["x", "y", "z"]);
  // Una ficha de mucho antes (fuera de la ventana del lote) no entra.
  const vieja = [{ version: 1, tipo: "post", id: "vieja", fecha: "2026-10-01" }];
  assert.deepEqual(analizarFilas(filasURL(["2026-11-09"]), { fichas: vieja }).fichas_sin_post, []);
});

test("claveURL toma el número de la publicación aunque el texto del enlace diga «share-5» o «activity-2» antes", () => {
  assert.equal(claveURL("https://www.linkedin.com/posts/ana_share-5-tips-activity-7000-AbCd"), "activity:7000");
  assert.equal(claveURL("https://www.linkedin.com/posts/ana_activity-2-cosas-activity-7412345678901234567-XyZ?utm_source=share"), "activity:7412345678901234567");
  assert.equal(claveURL("https://www.linkedin.com/feed/update/urn:li:activity:7000"), "activity:7000");
  const posts = [{ url: "https://www.linkedin.com/feed/update/urn:li:activity:7000", fecha: "2026-11-02" }];
  cruzarTodos(posts, [{ id: "a", fecha: "2026-11-01", url: "https://www.linkedin.com/posts/ana_share-5-tips-activity-7000-AbCd" }]);
  assert.equal(posts[0].ficha?.id, "a");
  assert.equal(posts[0].cruce, "url");
});

test("el cruce por fecha o por texto no usa fichas descartadas", () => {
  const posts = [{ url: "https://www.linkedin.com/feed/update/urn:li:activity:8000", fecha: "2026-11-02" }];
  cruzarTodos(posts, [{ id: "tirada", fecha: "2026-11-02", estado: "descartado" }]);
  assert.equal(posts[0].ficha, null);
  const conTexto = [{ url: null, fecha: "2026-11-02", texto: "Tres errores de caja\nmás texto" }];
  cruzarTodos(conTexto, [{ id: "tirada", fecha: "2026-11-02", estado: "descartado", primera_linea: "Tres errores de caja" }]);
  assert.equal(conTexto[0].ficha, null);
  const valida = [{ url: "https://www.linkedin.com/feed/update/urn:li:activity:8000", fecha: "2026-11-02" }];
  cruzarTodos(valida, [{ id: "tirada", fecha: "2026-11-02", estado: "descartado" }, { id: "buena", fecha: "2026-11-02", estado: "aprobado" }]);
  assert.equal(valida[0].ficha?.id, "buena");
  assert.equal(valida[0].cruce, "fecha");
});

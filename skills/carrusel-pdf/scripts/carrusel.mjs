#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// carrusel.mjs: valida el texto de un carrusel de LinkedIn (laminas.json) y escribe el PDF (un «documento» de
// LinkedIn) y una vista previa en HTML. El PDF se escribe a mano: sin navegador, sin red y sin dependencias, con las
// fuentes base Helvetica y Helvetica-Bold, que todo lector de PDF trae y que cubren á, é, í, ó, ú, ñ, ¿ y ¡.
//
// Salida: 0 = ok · 1 = no pasa la validación · 2 = error de uso.

import { readFileSync, writeFileSync, mkdirSync, existsSync, realpathSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const AYUDA = `carrusel.mjs: valida laminas.json y genera carrusel.pdf + vista.html.

Uso:
  node carrusel.mjs <laminas.json> [opciones]

Opciones:
  --salida dir                 Carpeta donde escribir (por defecto, la del laminas.json).
  --formato vertical|cuadrado  1080×1350 (por defecto) o 1080×1080.
  --tema claro|oscuro          Colores si laminas.json no trae «tema» (por defecto claro).
  --max-laminas N              Máximo de láminas (por defecto 10).
  --solo-validar               Revisa y no escribe nada ([FALTA: …] queda como aviso).
  --con-faltas                 Genera aunque quede algún [FALTA: …] (borrador). Sin esta opción, no genera.
  --json                       Salida en JSON.
  --help                       Esta ayuda.

laminas.json:
  { "titulo_documento": "…", "autor": "…", "pie": "linkedin.com/in/…", "formato": "vertical",
    "tema": { "fondo": "#FFFFFF", "texto": "#141414", "acento": "#C2410C" },
    "laminas": [ { "tipo": "portada", "titulo": "…", "sub": "…" }, { "tipo": "idea", "titulo": "…", "cuerpo": "…" } ] }
  Tipos: portada (1, primera) · porque (0 o 1) · idea · dato (al menos 1) · resumen (0 o 1, con 8 o más) · cierre (1, última).

Salida: 0 = ok · 1 = no pasa la validación · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Menos de 6 láminas no justifica el formato (sería un post); más de 10 cansa. Regla de casa, ajustable.
export const MIN_LAMINAS = 6;
export const MAX_LAMINAS = 10;
export const TIPOS = ['portada', 'porque', 'idea', 'dato', 'resumen', 'cierre'];
// El resumen solo se justifica cuando ya hay mucho que recordar: 8 láminas o más.
export const MIN_PARA_RESUMEN = 8;
// Palabras por campo. Portada: un título que se lee de un vistazo (8) y una promesa corta (14). Demás láminas: título
// de 9 y cuerpo de 32. Con cuerpo de 44 pt en una caja de 888 de ancho caben unas 7 palabras por renglón: 32 palabras
// son unos 5 renglones, que con el título ocupan cerca de dos tercios de la lámina.
export const TOPES = { portada: { titulo: 8, sub: 14 }, otras: { titulo: 9, cuerpo: 32 } };
// Medidas en puntos PDF (1 punto = 1 píxel a 1080 de ancho).
export const FORMATOS = { vertical: [1080, 1350], cuadrado: [1080, 1080] };
const MARGEN = 96;            // margen exterior: deja aire y evita el borde que algunos lectores recortan
const TITULO_PT = 84;         // título de lámina: legible en teléfono sin tocar
const TITULO_PORTADA_PT = 104; // la portada compite en el feed: más grande
const CUERPO_PT = 44;         // cuerpo: lo mínimo cómodo en una pantalla de teléfono
const INTERLINEA_TITULO = 1.12; // títulos apretados se leen como bloque
const INTERLINEA_CUERPO = 1.35; // cuerpo con aire para leer varias líneas
const PIE_PT = 26;            // pie discreto pero legible
const AJUSTE = 0.94;          // se usa el 94 % del ancho de caja como margen de seguridad al partir renglones
const NEGRITA = 1.07;         // la negrita es en promedio 5 a 7 % más ancha; se toma el extremo
const MAX_RENGLONES_TITULO = 3;
const MAX_RENGLONES_CUERPO = 9;
// Temas por defecto. Son neutros, no la marca de la persona: si memoria/marca.md trae colores, van en «tema».
export const TEMAS = {
  claro: { fondo: '#FFFFFF', texto: '#141414', acento: '#C2410C' },
  oscuro: { fondo: '#0A0A0B', texto: '#F5F5F4', acento: '#FA8625' },
};

// Anchos de Helvetica en milésimas de em (métricas públicas de las 14 fuentes base de PDF). Solo lo necesario para
// partir renglones; un carácter que no está aquí usa el ancho de su letra base, y si no, 556 (el de una cifra).
const ANCHOS = (() => {
  const t = {};
  const poner = (chars, w) => { for (const c of chars) t[c] = w; };
  poner('ijl\'', 222);
  poner(' !,./:;I[\\]ft·', 278);
  poner('r()-`¡«»', 333);
  poner('*', 389);
  poner('^', 469);
  poner('ckvxyzsJ', 500);
  poner('abdeghnopqu0123456789#$_?L€', 556);
  poner('+<=>~', 584);
  poner('FTZ¿', 611);
  poner('ABEKPSVXY&', 667);
  poner('CDHNRUw', 722);
  poner('GOQ', 778);
  poner('mM', 833);
  poner('%', 889);
  poner('W', 944);
  poner('—…', 1000);
  poner('@', 1015);
  poner('"', 355); poner('{}', 334); poner('|', 260); poner('“”', 333); poner('‘’', 222); poner('•', 350);
  poner('–', 556); poner('°', 400);
  return t;
})();

export function anchoTexto(s, pt, negrita = false) {
  let total = 0;
  for (const c of s) {
    let w = ANCHOS[c];
    if (w == null) { const base = c.normalize('NFD')[0]; w = ANCHOS[base] ?? 556; }
    total += w;
  }
  return (total / 1000) * pt * (negrita ? NEGRITA : 1);
}

export function partirRenglones(texto, pt, ancho, negrita = false) {
  const limite = ancho * AJUSTE;
  const renglones = [];
  for (const parrafo of String(texto).split(/\n/)) {
    let actual = '';
    for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
      const prueba = actual ? `${actual} ${palabra}` : palabra;
      if (anchoTexto(prueba, pt, negrita) <= limite || !actual) actual = prueba;
      else { renglones.push(actual); actual = palabra; }
    }
    renglones.push(actual);
  }
  return renglones.filter((r, i, a) => r || (i > 0 && i < a.length - 1));
}

// ---------------------------------------------------------------------------------------------------------------
// Codificación Windows-1252 (WinAnsiEncoding): lo que las fuentes base pueden dibujar.
// ---------------------------------------------------------------------------------------------------------------

// Los 27 caracteres del bloque 0x80-0x9F de Windows-1252 que no coinciden con Latin-1.
const CP1252_ALTOS = new Map([
  ['€', 0x80], ['‚', 0x82], ['ƒ', 0x83], ['„', 0x84], ['…', 0x85], ['†', 0x86], ['‡', 0x87], ['ˆ', 0x88],
  ['‰', 0x89], ['Š', 0x8a], ['‹', 0x8b], ['Œ', 0x8c], ['Ž', 0x8e], ['‘', 0x91], ['’', 0x92], ['“', 0x93],
  ['”', 0x94], ['•', 0x95], ['–', 0x96], ['—', 0x97], ['˜', 0x98], ['™', 0x99], ['š', 0x9a], ['›', 0x9b],
  ['œ', 0x9c], ['ž', 0x9e], ['Ÿ', 0x9f],
]);
export function byteWinAnsi(c) {
  const cp = c.codePointAt(0);
  if ((cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff)) return cp;
  return CP1252_ALTOS.get(c) ?? null;
}
export function noDibujables(s) {
  const fuera = [];
  for (const c of String(s).normalize('NFC')) if (c !== '\n' && byteWinAnsi(c) == null) fuera.push(c);
  return [...new Set(fuera)];
}
// Metadatos (Title, Author) como texto UTF-16BE con BOM, en hexadecimal: así los visores leen bien «€», comillas
// curvas o la raya. En bytes WinAnsi se leerían como PDFDocEncoding y saldrían cambiados.
export function cadenaInfo(s) {
  const t = String(s).normalize('NFC');
  const b = Buffer.alloc(2 + t.length * 2);
  b[0] = 0xfe; b[1] = 0xff;
  for (let i = 0; i < t.length; i++) b.writeUInt16BE(t.charCodeAt(i), 2 + i * 2);
  return `<${b.toString('hex').toUpperCase()}>`;
}
const RE_FALTA = /\[FALTA:[^\]]*\]/u;
// Dónde quedó algún [FALTA: …]: lámina (o null para el documento) y campo.
export function faltasDe(datos) {
  const out = [];
  for (const campo of ['titulo_documento', 'autor', 'pie']) if (RE_FALTA.test(String(datos?.[campo] ?? ''))) out.push({ lamina: null, campo });
  (Array.isArray(datos?.laminas) ? datos.laminas : []).forEach((l, i) => {
    for (const campo of ['titulo', 'sub', 'cuerpo']) if (l && RE_FALTA.test(String(l[campo] ?? ''))) out.push({ lamina: i + 1, campo });
  });
  return out;
}

function cadenaPdf(s) {
  let out = '(';
  for (const c of String(s).normalize('NFC')) {
    const b = byteWinAnsi(c);
    if (b == null) continue; // la validación ya lo rechazó; aquí solo por seguridad
    if (b === 0x28 || b === 0x29 || b === 0x5c) out += '\\' + c;
    else if (b < 0x80) out += c;
    else out += '\\' + b.toString(8).padStart(3, '0');
  }
  return out + ')';
}

// ---------------------------------------------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------------------------------------------

const contarPalabras = (s) => (String(s || '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
const HEX = /^#[0-9a-fA-F]{6}$/;

export function validar(datos, op = {}) {
  const max = op.maxLaminas ?? MAX_LAMINAS;
  const formato = op.formato ?? datos.formato ?? 'vertical';
  const errores = [];
  const avisos = [];
  const err = (lamina, msg) => errores.push({ lamina, mensaje: msg });
  if (!FORMATOS[formato]) err(null, `formato desconocido «${formato}» (vertical o cuadrado).`);
  const laminas = Array.isArray(datos.laminas) ? datos.laminas : null;
  if (!laminas) { err(null, 'falta la lista «laminas».'); return { errores, avisos, formato }; }
  if (laminas.length < MIN_LAMINAS || laminas.length > max) err(null, `${laminas.length} láminas; van de ${MIN_LAMINAS} a ${max}.`);
  if (!datos.autor && !datos.pie) err(null, 'falta «autor» o «pie»: el nombre o el perfil va en el pie de todas las láminas.');
  if (!datos.titulo_documento) avisos.push('falta «titulo_documento»: LinkedIn lo pide al subir el documento.');
  if (datos.tema) for (const k of ['fondo', 'texto', 'acento']) if (datos.tema[k] && !HEX.test(datos.tema[k])) err(null, `tema.${k} debe ser un color #RRGGBB.`);

  const cuenta = Object.fromEntries(TIPOS.map((t) => [t, 0]));
  const [ancho] = FORMATOS[formato] || FORMATOS.vertical;
  const caja = ancho - 2 * MARGEN;
  laminas.forEach((l, i) => {
    const n = i + 1;
    if (!l || typeof l !== 'object' || Array.isArray(l)) { err(n, 'cada lámina debe ser un objeto { tipo, titulo, … }.'); return; }
    if (!TIPOS.includes(l.tipo)) { err(n, `tipo desconocido «${l.tipo}».`); return; }
    cuenta[l.tipo]++;
    if (!l.titulo || !String(l.titulo).trim()) err(n, 'falta el título.');
    const topes = l.tipo === 'portada' ? TOPES.portada : TOPES.otras;
    for (const [campo, tope] of Object.entries(topes)) {
      const p = contarPalabras(l[campo]);
      if (p > tope) err(n, `${campo} de ${p} palabras; el tope es ${tope}.`);
    }
    if (l.tipo !== 'portada' && l.tipo !== 'cierre' && !l.cuerpo) avisos.push(`lámina ${n}: sin cuerpo.`);
    for (const campo of ['titulo', 'sub', 'cuerpo']) {
      const fuera = noDibujables(l[campo] ?? '');
      if (fuera.length) err(n, `${campo} trae caracteres que el PDF no puede dibujar: ${fuera.map((c) => `«${c}» (U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`).join(', ')}. Quítalos o cámbialos por palabras.`);
    }
    const ptTitulo = l.tipo === 'portada' ? TITULO_PORTADA_PT : TITULO_PT;
    if (l.titulo && partirRenglones(l.titulo, ptTitulo, caja, true).length > MAX_RENGLONES_TITULO) err(n, `el título no cabe en ${MAX_RENGLONES_TITULO} renglones.`);
    const cuerpo = l.tipo === 'portada' ? l.sub : l.cuerpo;
    if (cuerpo && partirRenglones(cuerpo, CUERPO_PT, caja).length > MAX_RENGLONES_CUERPO) err(n, `el texto no cabe en ${MAX_RENGLONES_CUERPO} renglones.`);
    else if (FORMATOS[formato] && l.titulo && maquetar(l, FORMATOS[formato]).choca) err(n, 'título y texto juntos chocan con el pie: acórtalos.');
  });
  for (const campo of ['titulo_documento', 'autor', 'pie']) {
    const fuera = noDibujables(datos[campo] ?? '');
    if (fuera.length) err(null, `${campo} trae caracteres que el PDF no puede dibujar: ${fuera.join(' ')}.`);
  }
  if (cuenta.portada !== 1) err(null, `debe haber exactamente 1 portada (hay ${cuenta.portada}).`);
  else if (laminas[0]?.tipo !== 'portada') err(1, 'la portada va primero.');
  if (cuenta.cierre !== 1) err(null, `debe haber exactamente 1 cierre (hay ${cuenta.cierre}).`);
  else if (laminas[laminas.length - 1]?.tipo !== 'cierre') err(laminas.length, 'el cierre va al final.');
  if (cuenta.dato < 1) err(null, 'falta al menos una lámina «dato» (con un número de memoria/pruebas.md o [FALTA: …]).');
  if (cuenta.porque > 1) err(null, `«porque» va 0 o 1 vez (hay ${cuenta.porque}).`);
  if (cuenta.resumen > 1) err(null, `«resumen» va 0 o 1 vez (hay ${cuenta.resumen}).`);
  if (cuenta.resumen === 1 && laminas.length < MIN_PARA_RESUMEN) err(null, `el resumen solo va con ${MIN_PARA_RESUMEN} láminas o más.`);
  return { errores, avisos, formato, laminas: laminas.length, cuenta };
}

// ---------------------------------------------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------------------------------------------

// Posición de cada renglón de una lámina (línea base en puntos PDF, con el origen abajo a la izquierda). La usan la
// validación (para saber si el texto choca con el pie) y el PDF, así que miden lo mismo.
const SEPARACION = 36;   // aire entre el título y el cuerpo
const TOPE_SUPERIOR = 60; // distancia de la barra de acento al primer renglón del título
export function maquetar(l, [W, H]) {
  const caja = W - 2 * MARGEN;
  const esPortada = l.tipo === 'portada';
  const ptTitulo = esPortada ? TITULO_PORTADA_PT : TITULO_PT;
  const titulo = partirRenglones(l.titulo || '', ptTitulo, caja, true).filter(Boolean);
  const cuerpo = partirRenglones((esPortada ? l.sub : l.cuerpo) || '', CUERPO_PT, caja).filter(Boolean);
  const pasoT = ptTitulo * INTERLINEA_TITULO;
  const pasoC = CUERPO_PT * INTERLINEA_CUERPO;
  const alto = titulo.length * pasoT + (cuerpo.length ? SEPARACION + cuerpo.length * pasoC : 0);
  // La portada va centrada en vertical; las demás arrancan bajo la barra de acento.
  const arriba = esPortada ? (H + alto) / 2 : H - MARGEN - TOPE_SUPERIOR;
  const renglones = [];
  let y = arriba - ptTitulo;
  for (const r of titulo) { renglones.push({ texto: r, y, pt: ptTitulo, negrita: true }); y -= pasoT; }
  y += pasoT - ptTitulo * 0.25 - SEPARACION - CUERPO_PT;
  for (const r of cuerpo) { renglones.push({ texto: r, y, pt: CUERPO_PT, negrita: false }); y -= pasoC; }
  const ultimo = renglones.length ? renglones[renglones.length - 1].y : arriba;
  // El texto no puede bajar del pie: margen + pie + 24 de aire.
  return { renglones, titulo: titulo.length, cuerpo: cuerpo.length, choca: ultimo - CUERPO_PT * 0.25 < MARGEN + 24 };
}

const rgb = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
const num = (x) => (Math.round(x * 100) / 100).toString();

function contenidoLamina(l, i, total, datos, tema, [W, H]) {
  const ops = [];
  ops.push(`${rgb(tema.fondo)} rg 0 0 ${W} ${H} re f`);
  // Barra de acento arriba a la izquierda: da identidad sin depender de imágenes.
  ops.push(`${rgb(tema.acento)} rg ${MARGEN} ${H - MARGEN - 14} 132 14 re f`);
  const texto = (s, x, y, pt, negrita, color) => ops.push(`BT /${negrita ? 'F2' : 'F1'} ${pt} Tf ${rgb(color)} rg 1 0 0 1 ${num(x)} ${num(y)} Tm ${cadenaPdf(s)} Tj ET`);

  const colorTitulo = l.tipo === 'dato' || l.tipo === 'cierre' ? tema.acento : tema.texto;
  for (const r of maquetar(l, [W, H]).renglones) texto(r.texto, MARGEN, r.y, r.pt, r.negrita, r.negrita ? colorTitulo : tema.texto);

  const pie = [datos.autor, datos.pie].filter(Boolean).join(' · ');
  const yPie = MARGEN - PIE_PT;
  texto(pie, MARGEN, yPie, PIE_PT, false, tema.texto);
  const numero = `${i + 1} / ${total}`;
  texto(numero, W - MARGEN - anchoTexto(numero, PIE_PT, true), yPie, PIE_PT, true, tema.acento);
  return ops.join('\n');
}

export function generarPdf(datos, op = {}) {
  const formato = op.formato ?? datos.formato ?? 'vertical';
  const [W, H] = FORMATOS[formato];
  const tema = { ...TEMAS[op.tema ?? 'claro'], ...(datos.tema || {}) };
  const total = datos.laminas.length;
  const objetos = []; // índice 0 = objeto 1
  const nuevo = (contenido) => { objetos.push(contenido); return objetos.length; };
  const catalogo = nuevo(null);
  const paginas = nuevo(null);
  const f1 = nuevo(Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', 'latin1'));
  const f2 = nuevo(Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', 'latin1'));
  const hijos = [];
  datos.laminas.forEach((l, i) => {
    const flujo = deflateSync(Buffer.from(contenidoLamina(l, i, total, datos, tema, [W, H]), 'latin1'));
    const cont = nuevo(Buffer.concat([Buffer.from(`<< /Length ${flujo.length} /Filter /FlateDecode >>\nstream\n`, 'latin1'), flujo, Buffer.from('\nendstream', 'latin1')]));
    const pag = nuevo(Buffer.from(`<< /Type /Page /Parent ${paginas} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cont} 0 R >>`, 'latin1'));
    hijos.push(pag);
  });
  objetos[catalogo - 1] = Buffer.from(`<< /Type /Catalog /Pages ${paginas} 0 R >>`, 'latin1');
  objetos[paginas - 1] = Buffer.from(`<< /Type /Pages /Kids [${hijos.map((h) => `${h} 0 R`).join(' ')}] /Count ${hijos.length} >>`, 'latin1');
  const info = nuevo(Buffer.from(`<< /Title ${cadenaInfo(datos.titulo_documento || 'Carrusel')} /Author ${cadenaInfo(datos.autor || datos.pie || '')} /Producer (linkedin-architect carrusel.mjs) >>`, 'latin1'));

  const partes = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1')];
  let pos = partes[0].length;
  const desplazamientos = [];
  objetos.forEach((cuerpo, k) => {
    desplazamientos.push(pos);
    const b = Buffer.concat([Buffer.from(`${k + 1} 0 obj\n`, 'latin1'), cuerpo, Buffer.from('\nendobj\n', 'latin1')]);
    partes.push(b);
    pos += b.length;
  });
  const xref = [`xref\n0 ${objetos.length + 1}\n`, '0000000000 65535 f \n', ...desplazamientos.map((d) => `${String(d).padStart(10, '0')} 00000 n \n`)].join('');
  partes.push(Buffer.from(`${xref}trailer\n<< /Size ${objetos.length + 1} /Root ${catalogo} 0 R /Info ${info} 0 R >>\nstartxref\n${pos}\n%%EOF\n`, 'latin1'));
  return Buffer.concat(partes);
}

// ---------------------------------------------------------------------------------------------------------------
// Vista previa HTML (solo local)
// ---------------------------------------------------------------------------------------------------------------

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function generarHtml(datos, op = {}) {
  const formato = op.formato ?? datos.formato ?? 'vertical';
  const [W, H] = FORMATOS[formato];
  const tema = { ...TEMAS[op.tema ?? 'claro'], ...(datos.tema || {}) };
  const total = datos.laminas.length;
  const pie = esc([datos.autor, datos.pie].filter(Boolean).join(' · '));
  const secciones = datos.laminas.map((l, i) => {
    const cuerpo = l.tipo === 'portada' ? l.sub : l.cuerpo;
    const clase = l.tipo === 'dato' || l.tipo === 'cierre' ? ' acento' : '';
    return `<section class="${esc(l.tipo)}"><div class="barra"></div><h2 class="t${clase}">${esc(l.titulo)}</h2>${cuerpo ? `<p>${esc(cuerpo).replace(/\n/g, '<br>')}</p>` : ''}<footer><span>${pie}</span><b>${i + 1} / ${total}</b></footer></section>`;
  }).join('\n');
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${esc(datos.titulo_documento || 'Carrusel')}</title>
<style>
body { margin: 0; padding: 24px; background: #8882; font-family: Helvetica, Arial, sans-serif; display: grid; gap: 24px; justify-content: center; }
section { position: relative; box-sizing: border-box; width: ${W / 2}px; height: ${H / 2}px; padding: ${MARGEN / 2}px; background: ${tema.fondo}; color: ${tema.texto}; overflow: hidden; }
section.portada { display: flex; flex-direction: column; justify-content: center; }
.barra { position: absolute; top: ${MARGEN / 2}px; left: ${MARGEN / 2}px; width: 66px; height: 7px; background: ${tema.acento}; }
h2 { font-size: ${TITULO_PT / 2}px; line-height: ${INTERLINEA_TITULO}; margin: 50px 0 20px; }
.portada h2 { font-size: ${TITULO_PORTADA_PT / 2}px; margin-top: 0; }
.acento { color: ${tema.acento}; }
p { font-size: ${CUERPO_PT / 2}px; line-height: ${INTERLINEA_CUERPO}; margin: 0; }
footer { position: absolute; left: ${MARGEN / 2}px; right: ${MARGEN / 2}px; bottom: ${MARGEN / 4}px; display: flex; justify-content: space-between; font-size: ${PIE_PT / 2}px; }
footer b { color: ${tema.acento}; }
</style>
</head>
<body>
${secciones}
</body>
</html>
`;
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------

function errorDeUso(msg) { process.stderr.write(`Error: ${msg}\nUsa --help para ver las opciones.\n`); process.exit(2); }

export function main(argv) {
  let archivo = null; let salida = null; let json = false; let soloValidar = false; let conFaltas = false; const op = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const sig = () => { if (i + 1 >= argv.length) errorDeUso(`${a} necesita un valor.`); return argv[++i]; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--json') json = true;
    else if (a === '--solo-validar') soloValidar = true;
    else if (a === '--con-faltas') conFaltas = true;
    else if (a === '--salida') salida = sig();
    else if (a === '--formato') { op.formato = sig(); if (!FORMATOS[op.formato]) errorDeUso('--formato es vertical o cuadrado.'); }
    else if (a === '--tema') { op.tema = sig(); if (!TEMAS[op.tema]) errorDeUso('--tema es claro u oscuro.'); }
    else if (a === '--max-laminas') { op.maxLaminas = Number(sig()); if (!Number.isInteger(op.maxLaminas) || op.maxLaminas < MIN_LAMINAS) errorDeUso(`--max-laminas debe ser un entero de ${MIN_LAMINAS} o más.`); }
    else if (a.startsWith('--')) errorDeUso(`opción desconocida ${a}.`);
    else if (archivo == null) archivo = a;
    else errorDeUso(`sobra el argumento «${a}».`);
  }
  if (!archivo) errorDeUso('falta laminas.json.');
  if (!existsSync(archivo)) errorDeUso(`no existe «${archivo}».`);
  let datos;
  try { datos = JSON.parse(readFileSync(archivo, 'utf8')); } catch { errorDeUso(`«${archivo}» no es JSON válido.`); }

  const v = validar(datos, op);
  // Un [FALTA: …] en el PDF final se imprime tal cual en la lámina. Al validar es solo aviso (es un borrador); al
  // generar bloquea, salvo que se pida un borrador con --con-faltas.
  const faltas = faltasDe(datos);
  if (faltas.length) {
    const donde = faltas.map((f) => (f.lamina ? `lámina ${f.lamina} (${f.campo})` : f.campo)).join(', ');
    if (soloValidar || conFaltas) v.avisos.push(`queda [FALTA: …] en ${donde}: ${conFaltas && !soloValidar ? 'el PDF sale como borrador y lo imprime tal cual' : 'complétalo antes de generar el PDF'}.`);
    else v.errores.push({ lamina: faltas[0].lamina, mensaje: `queda [FALTA: …] en ${donde}: se imprimiría en el PDF. Completa el dato, o genera un borrador con --con-faltas.` });
  }
  const resultado = { valido: v.errores.length === 0, laminas: v.laminas ?? 0, formato: v.formato, errores: v.errores, avisos: v.avisos, faltas, archivos: [] };
  if (resultado.valido && !soloValidar) {
    const dir = salida || dirname(resolve(archivo));
    const pdf = join(dir, 'carrusel.pdf');
    const html = join(dir, 'vista.html');
    try {
      mkdirSync(dir, { recursive: true });
      writeFileSync(pdf, generarPdf(datos, op));
      writeFileSync(html, generarHtml(datos, op));
    } catch (e) { errorDeUso(`no pude escribir en «${dir}» (${e.code ?? e.message}).`); }
    resultado.archivos = [pdf, html];
  }
  if (json) process.stdout.write(JSON.stringify(resultado, null, 2) + '\n');
  else {
    const l = [`Carrusel: ${resultado.valido ? 'pasa' : 'no pasa'} · ${resultado.laminas} láminas · ${resultado.formato}`];
    for (const e of v.errores) l.push(`  [error]${e.lamina ? ` lámina ${e.lamina}:` : ''} ${e.mensaje}`);
    for (const a of v.avisos) l.push(`  [aviso] ${a}`);
    for (const f of resultado.archivos) l.push(`Escribí ${f}`);
    process.stdout.write(l.join('\n') + '\n');
  }
  process.exit(resultado.valido ? 0 : 1);
}

// Se compara la ruta real de los dos lados: si el script se corre por un enlace simbólico (~/.claude enlazado, un
// proyecto en Dropbox), argv trae la ruta del enlace y el módulo la real; sin realpath no correría nada y saldría con 0.
const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) main(process.argv.slice(2));

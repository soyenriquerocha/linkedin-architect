#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// armar-semana.mjs: calcula el esqueleto del plan de LinkedIn de una semana: qué día y a qué hora va cada post,
// qué trabajo hace, de qué pilar, en qué formato, qué arranques probar y a quién comentar cada día. Los temas los
// pone Claude con la persona. Determinista: sin azar ni reloj (salvo que no le des --inicio ni --hoy); los empates
// se rompen por orden alfabético. Sin red.
//
// Salida: 0 = ok · 1 = no pasa (no se pudo armar algo que la regla exige) · 2 = error de uso.

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync, realpathSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AYUDA = `armar-semana.mjs: esqueleto del plan semanal de LinkedIn.

Uso:
  node armar-semana.mjs --posts N --meta M --pilares "a|b|c" --inicio AAAA-MM-DD [opciones]

Opciones:
  --posts 1..5            Posts de la semana.
  --meta M                clientes | empleo | reclutar | conocer
  --pilares "a|b|c"       De 1 a 4 temas, separados por «|».
  --inicio AAAA-MM-DD     Lunes de la semana a planear.
  --historial dir         Carpeta trabajo/ (lee las ficha.json de los últimos 28 días).
  --circulo archivo       memoria/circulo.md (tabla Nombre | Anillo | Puesto y por qué | Última interacción).
  --minutos N             Minutos al día para comentar (por defecto 15).
  --zona TZ               Zona horaria de la persona (por ejemplo America/Mexico_City).
  --franjas "HH:MM,HH:MM" Las dos franjas que se alternan (por defecto 07:45,13:15).
  --franja-fija HH:MM     Una sola hora para todos (cuando la auditoría ya eligió).
  --salida dir            Escribe dir/plan.json y dir/ronda.json (los nombres del círculo, aparte).
  --hoy AAAA-MM-DD        Fecha de referencia si no das --inicio (se usa el lunes siguiente).
  --json                  Imprime el plan en JSON.
  --help                  Esta ayuda.

Salida: 0 = ok · 1 = no pasa · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

export const TRABAJOS = ['creer', 'encontrar', 'escribir', 'recordar']; // en orden alfabético: así se rompen empates
// Cuotas por meta sobre una ventana de 28 días. Quien busca clientes necesita sobre todo que le crean; quien busca
// empleo, pruebas y postura, y nunca pedir; quien recluta puede invitar más porque publicar la vacante es justo el
// servicio; quien busca que lo conozcan, que lo encuentren y lo recuerden. Pedir más de una vez cada seis o siete
// posts gasta la confianza (de ahí el 15 % en clientes).
export const CUOTAS = {
  clientes: { encontrar: 0.30, recordar: 0.15, creer: 0.40, escribir: 0.15 },
  empleo: { encontrar: 0.25, recordar: 0.25, creer: 0.50, escribir: 0 },
  reclutar: { encontrar: 0.25, recordar: 0.15, creer: 0.35, escribir: 0.25 },
  conocer: { encontrar: 0.40, recordar: 0.35, creer: 0.25, escribir: 0 },
};
// Ventana de historial: 4 semanas alcanzan para ver la mezcla sin arrastrar temas viejos.
export const VENTANA_DIAS = 28;
// Arranques usados en los últimos 14 días no se sugieren: dos semanas bastan para que no se note la repetición.
export const VENTANA_ARRANQUES = 14;
// Días por cantidad de posts: un día de aire entre posts cuando se puede, para que cada uno tenga su conversación.
export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes'];
export const DIAS_POR_POSTS = {
  1: ['miércoles'],
  2: ['martes', 'jueves'],
  3: ['lunes', 'miércoles', 'viernes'],
  4: ['lunes', 'martes', 'jueves', 'viernes'],
  5: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes'],
};
// Más de 5 posts por semana no se planea: mejor 3 buenos que 7 de relleno.
export const MAX_POSTS = 5;
// Franjas de arranque: antes de entrar a trabajar y la pausa de comida en buena parte de LATAM. Son hipótesis, no
// datos; se reemplazan cuando la auditoría tiene 6 posts por franja.
export const FRANJAS = ['07:45', '13:15'];
// 5 minutos por comentario pensado (leer el post, escribir, revisar). Tope de 8 por día: más ya no es conversación.
export const MINUTOS_POR_COMENTARIO = 5;
export const TOPE_RONDA = 8;
export const MINUTOS_POR_DEFECTO = 15;
// A una misma persona, como mucho una vez cada 7 días: más seguido se siente persecución.
export const DIAS_ENTRE_INTERACCIONES = 7;
// Círculo mínimo que se le pide a la persona: 3 por anillo. Con 9 la ronda reparte 1 o 2 al día los 5 días; solo
// debajo de eso se avisa que falta gente.
export const MIN_CIRCULO = 9;
export const ANILLOS = ['clientes posibles', 'colegas', 'voces'];
// Copia mínima de skills/post/assets/arranques.json (id → familia) y del mapa trabajo → familias. Cada skill viaja
// sola, así que no se importa; una prueba comprueba que coincidan.
export const ARRANQUES = {
  'escena-en-curso': 'escena', 'frase-oida': 'escena', 'lo-que-creia': 'escena',
  'numero-propio': 'dato', 'lado-a-lado': 'dato', 'recuento': 'dato',
  'regla-de-casa': 'postura', 'desacuerdo-acotado': 'postura', 'lo-que-deje': 'postura',
  'herramienta-en-mano': 'utilidad', 'error-de-tu-puesto': 'utilidad', 'pregunta-de-oficio': 'utilidad',
  'otra-definicion': 'giro', 'costo-escondido': 'giro',
};
export const FAMILIAS_POR_TRABAJO = {
  encontrar: ['utilidad', 'giro'],
  recordar: ['postura', 'giro'],
  creer: ['dato', 'escena'],
  escribir: ['dato', 'utilidad'],
};

// ---------------------------------------------------------------------------------------------------------------
// Fechas (todo en UTC para no depender de la zona de la máquina)
// ---------------------------------------------------------------------------------------------------------------

const DIA_MS = 86400000;
export function aFecha(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
const iso = (d) => d.toISOString().slice(0, 10);
const sumarDias = (d, n) => new Date(d.getTime() + n * DIA_MS);
export function semanaIso(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dia = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dia);
  const inicioAnio = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { anio: t.getUTCFullYear(), semana: Math.ceil(((t - inicioAnio) / DIA_MS + 1) / 7) };
}
const diasEntre = (a, b) => Math.round((b - a) / DIA_MS);

// ---------------------------------------------------------------------------------------------------------------
// Entradas
// ---------------------------------------------------------------------------------------------------------------

export function leerHistorial(dir) {
  const fichas = [];
  if (!dir || !existsSync(dir)) return fichas;
  for (const nombre of readdirSync(dir).sort()) {
    const ruta = join(dir, nombre, 'ficha.json');
    try {
      if (!statSync(join(dir, nombre)).isDirectory() || !existsSync(ruta)) continue;
      fichas.push(JSON.parse(readFileSync(ruta, 'utf8')));
    } catch { /* una ficha rota no detiene el plan: se ignora */ }
  }
  return fichas;
}

export function leerCirculo(texto) {
  const personas = [];
  for (const linea of (texto || '').split(/\r?\n/)) {
    if (!linea.trim().startsWith('|')) continue;
    const celdas = linea.split('|').slice(1, -1).map((c) => c.trim());
    if (celdas.length < 2) continue;
    const [nombre, anilloCrudo, , ultima = ''] = celdas;
    if (!nombre || /^-+$/.test(nombre.replace(/[:\s]/g, '')) || nombre.toLowerCase() === 'nombre') continue;
    const anillo = ANILLOS.find((a) => anilloCrudo.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').startsWith(a.split(' ')[0]));
    if (!anillo) continue;
    const m = ultima.match(/\d{4}-\d{2}-\d{2}/);
    personas.push({ nombre, anillo, ultima: m ? m[0] : null });
  }
  return personas;
}

// ---------------------------------------------------------------------------------------------------------------
// El plan
// ---------------------------------------------------------------------------------------------------------------

const EPS = 1e-9;

export function asignarTrabajos(posts, meta, hechos) {
  const cuota = CUOTAS[meta];
  const totalVentana = Object.values(hechos).reduce((s, n) => s + n, 0) + posts;
  const conteo = { ...hechos };
  const salida = [];
  let escribirSemana = 0;
  for (let i = 0; i < posts; i++) {
    const previo = salida[i - 1];
    const candidatos = TRABAJOS.filter((t) => cuota[t] > 0 && !(t === 'escribir' && escribirSemana >= 1));
    const sinRepetir = candidatos.filter((t) => t !== previo);
    const opciones = sinRepetir.length ? sinRepetir : candidatos;
    let mejor = null; let mejorDeficit = -Infinity;
    for (const t of opciones) {
      const deficit = cuota[t] * totalVentana - (conteo[t] || 0);
      if (deficit > mejorDeficit + EPS) { mejor = t; mejorDeficit = deficit; }
    }
    salida.push(mejor);
    conteo[mejor] = (conteo[mejor] || 0) + 1;
    if (mejor === 'escribir') escribirSemana++;
  }
  // Con 2 posts o más, al menos uno debe ser «creer»: sin pruebas, lo demás no se sostiene.
  if (posts >= 2 && !salida.includes('creer')) {
    let peor = -1; let menorDeficit = Infinity;
    salida.forEach((t, i) => {
      const deficit = cuota[t] * totalVentana - conteo[t];
      const vecinosOk = salida[i - 1] !== 'creer' && salida[i + 1] !== 'creer';
      if (vecinosOk && deficit < menorDeficit - EPS) { peor = i; menorDeficit = deficit; }
    });
    if (peor >= 0) { conteo[salida[peor]]--; salida[peor] = 'creer'; conteo.creer = (conteo.creer || 0) + 1; }
  }
  return salida;
}

export function asignarPilares(n, pilares, usados) {
  const conteo = Object.fromEntries(pilares.map((p) => [p, usados[p] || 0]));
  const orden = [...pilares].sort((a, b) => a.localeCompare(b, 'es'));
  const salida = [];
  for (let i = 0; i < n; i++) {
    let mejor = orden[0];
    for (const p of orden) if (conteo[p] < conteo[mejor]) mejor = p;
    salida.push(mejor);
    conteo[mejor]++;
  }
  return salida;
}

export function sugerirArranques(trabajo, recientes, usadosSemana) {
  const ids = Object.keys(ARRANQUES).sort();
  const libres = (familia) => ids.filter((id) => ARRANQUES[id] === familia && !recientes.has(id) && !usadosSemana.has(id));
  const elegidos = [];
  for (const familia of FAMILIAS_POR_TRABAJO[trabajo]) {
    const id = libres(familia)[0];
    if (id) elegidos.push(id);
  }
  // Si una familia se agotó, se completa con la otra preferida y, si no, con cualquiera libre.
  const extra = [...FAMILIAS_POR_TRABAJO[trabajo].flatMap(libres), ...ids.filter((id) => !recientes.has(id) && !usadosSemana.has(id))];
  for (const id of extra) { if (elegidos.length >= 2) break; if (!elegidos.includes(id)) elegidos.push(id); }
  for (const id of elegidos) usadosSemana.add(id);
  return elegidos;
}

// La ronda reparte a la gente disponible entre los 5 días en vez de llenar los primeros: con 9 personas y 3 por día
// quedaban lunes a miércoles llenos y jueves y viernes vacíos. Por día: lo que alcanza el tiempo (tope) o, si el
// círculo es chico, ceil(disponibles / 5), lo que sea menor. Disponible = puede salir al menos un día de la semana.
export function armarRonda(personas, inicio, minutos) {
  const tope = Math.min(TOPE_RONDA, Math.floor(minutos / MINUTOS_POR_COMENTARIO));
  const ultima = new Map(personas.map((p) => [p.nombre, p.ultima ? aFecha(p.ultima) : null]));
  const viernes = sumarDias(inicio, DIAS.length - 1);
  const disponibles = personas.filter((p) => { const f = ultima.get(p.nombre); return !f || diasEntre(f, viernes) >= DIAS_ENTRE_INTERACCIONES; }).length;
  const porDia = Math.min(tope, Math.ceil(disponibles / DIAS.length));
  const orden = (a, b) => {
    const fa = ultima.get(a.nombre); const fb = ultima.get(b.nombre);
    if (!fa && fb) return -1; if (fa && !fb) return 1;
    if (fa && fb && fa - fb !== 0) return fa - fb;
    return a.nombre.localeCompare(b.nombre, 'es');
  };
  const ronda = {};
  let turno = 0;
  DIAS.forEach((dia, k) => {
    const fecha = sumarDias(inicio, k);
    const elegidos = [];
    for (let j = 0; j < porDia; j++) {
      let elegido = null;
      for (let intento = 0; intento < ANILLOS.length && !elegido; intento++) {
        const anillo = ANILLOS[(turno + intento) % ANILLOS.length];
        const listos = personas
          .filter((p) => p.anillo === anillo)
          .filter((p) => { const f = ultima.get(p.nombre); return !f || diasEntre(f, fecha) >= DIAS_ENTRE_INTERACCIONES; })
          .sort(orden);
        if (listos.length) elegido = listos[0];
      }
      turno++;
      if (!elegido) break;
      elegidos.push({ nombre: elegido.nombre, anillo: elegido.anillo });
      ultima.set(elegido.nombre, fecha);
    }
    ronda[dia] = elegidos;
  });
  return { porDia, tope, disponibles, ronda };
}

export function armarSemana(op) {
  const avisos = [];
  const inicio = aFecha(op.inicio);
  const fichas = (op.historial || []).filter((f) => f && f.estado !== 'descartado' && (f.tipo === 'post' || f.tipo === 'carrusel'));
  const enVentana = (f, dias) => { const d = aFecha(f.fecha || ''); return d && d < inicio && diasEntre(d, inicio) <= dias; };
  const ventana = fichas.filter((f) => enVentana(f, VENTANA_DIAS));

  const hechos = Object.fromEntries(TRABAJOS.map((t) => [t, 0]));
  for (const f of ventana) if (f.trabajo in hechos) hechos[f.trabajo]++;
  const trabajos = asignarTrabajos(op.posts, op.meta, hechos);

  let pilares;
  if (op.pilares.length) {
    const usados = {};
    for (const f of ventana) if (f.pilar) usados[f.pilar] = (usados[f.pilar] || 0) + 1;
    pilares = asignarPilares(op.posts, op.pilares, usados);
  } else {
    pilares = Array(op.posts).fill('[FALTA: tus pilares, de 2 a 4 temas]');
    avisos.push('Sin pilares: pídeselos a la persona (o léelos de memoria/pilares.md) y vuelve a correr.');
  }

  const { anio, semana } = semanaIso(inicio);
  const paridad = semana % 2;
  const franjas = op.franjaFija ? [op.franjaFija] : (op.franjas || FRANJAS);
  const recientes = new Set(fichas.filter((f) => enVentana(f, VENTANA_ARRANQUES) && f.arranque).map((f) => f.arranque));
  const usadosSemana = new Set();
  let carrusel = false;
  const huecos = DIAS_POR_POSTS[op.posts].map((dia, i) => {
    const fecha = iso(sumarDias(inicio, DIAS.indexOf(dia)));
    const hora = op.franjaFija ? op.franjaFija : franjas[(i + paridad) % 2];
    let formato = 'texto';
    // Con 3 posts o más, un «encontrar» por semana va en carrusel: es el formato que se guarda y se comparte.
    if (op.posts >= 3 && trabajos[i] === 'encontrar' && !carrusel) { formato = 'carrusel-pdf'; carrusel = true; }
    return { dia, fecha, hora, trabajo: trabajos[i], pilar: pilares[i], formato, arranques: sugerirArranques(trabajos[i], recientes, usadosSemana), tema: null };
  });

  let ronda = {};
  let porDia = Math.min(TOPE_RONDA, Math.floor(op.minutos / MINUTOS_POR_COMENTARIO));
  if (op.circulo && op.circulo.length) {
    const r = armarRonda(op.circulo, inicio, op.minutos);
    ronda = r.ronda; porDia = r.porDia;
    if (op.circulo.length < MIN_CIRCULO) avisos.push(`Tu círculo tiene ${op.circulo.length} persona${op.circulo.length === 1 ? '' : 's'}: con ${MIN_CIRCULO} o más (3 por anillo) la ronda cubre la semana sin repetir a nadie.`);
    else {
      const vacios = DIAS.filter((d) => !ronda[d].length);
      if (vacios.length) avisos.push(`Sin ronda el ${vacios.join(', ')}: a quienes quedan ya les comentaste hace menos de ${DIAS_ENTRE_INTERACCIONES} días. Es normal; no hace falta agregar gente.`);
    }
  } else {
    for (const d of DIAS) ronda[d] = [];
    avisos.push('[FALTA: tu círculo, 9 a 15 personas] Llena memoria/circulo.md; el agente no busca gente en LinkedIn.');
  }
  if (!op.zona) avisos.push('[FALTA: zona horaria] Las horas son de la zona de la persona; pregúntala.');

  return {
    version: 1,
    semana: `${anio}-S${String(semana).padStart(2, '0')}`,
    inicio: iso(inicio),
    zona: op.zona || null,
    meta: op.meta,
    posts: op.posts,
    experimento: op.franjaFija
      ? { franjas: [op.franjaFija], nota: 'Franja ya elegida con los números de la persona.' }
      : { franjas, nota: 'Se alternan dos franjas por hueco y por semana para que la auditoría compare con sus números. No hay una mejor hora universal.' },
    comentarios_por_dia: porDia,
    huecos,
    ronda,
    avisos,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------

function errorDeUso(msg) { process.stderr.write(`Error: ${msg}\nUsa --help para ver las opciones.\n`); process.exit(2); }
const HORA_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function main(argv) {
  const op = { pilares: [], minutos: MINUTOS_POR_DEFECTO };
  let json = false; let historial = null; let circulo = null; let salida = null; let hoy = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const sig = () => { if (i + 1 >= argv.length) errorDeUso(`${a} necesita un valor.`); return argv[++i]; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--json') json = true;
    else if (a === '--posts') {
      const n = Number(sig());
      if (!Number.isInteger(n) || n < 1) errorDeUso('--posts va de 1 a 5.');
      if (n > MAX_POSTS) errorDeUso(`--posts ${n}: el máximo es ${MAX_POSTS}. Prefiero 3 buenos que 7 de relleno.`);
      op.posts = n;
    }
    else if (a === '--meta') { op.meta = sig(); if (!CUOTAS[op.meta]) errorDeUso(`meta desconocida «${op.meta}» (clientes, empleo, reclutar o conocer).`); }
    else if (a === '--pilares') { op.pilares = [...new Set(sig().split('|').map((s) => s.trim()).filter(Boolean))]; if (op.pilares.length > 4) errorDeUso('de 1 a 4 pilares.'); }
    else if (a === '--inicio') op.inicio = sig();
    else if (a === '--hoy') hoy = sig();
    else if (a === '--historial') historial = sig();
    else if (a === '--circulo') circulo = sig();
    else if (a === '--minutos') { op.minutos = Number(sig()); if (!Number.isInteger(op.minutos) || op.minutos < 0) errorDeUso('--minutos debe ser un entero.'); }
    else if (a === '--zona') op.zona = sig();
    else if (a === '--franjas') { op.franjas = sig().split(',').map((s) => s.trim()); if (op.franjas.length !== 2 || !op.franjas.every((h) => HORA_RE.test(h))) errorDeUso('--franjas son dos horas HH:MM separadas por coma.'); }
    else if (a === '--franja-fija') { op.franjaFija = sig(); if (!HORA_RE.test(op.franjaFija)) errorDeUso('--franja-fija es una hora HH:MM.'); }
    else if (a === '--salida') salida = sig();
    else errorDeUso(`argumento desconocido «${a}».`);
  }
  if (!op.posts) errorDeUso('falta --posts.');
  if (!op.meta) errorDeUso('falta --meta.');
  if (!op.inicio) {
    // Sin --hoy, la fecha local de la computadora, no la de UTC: en México, después de las 18:00 la fecha UTC ya es
    // la de mañana y el lunes calculado se correría.
    const local = new Date();
    const base = hoy ? aFecha(hoy) : new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()));
    if (!base) errorDeUso(`--hoy «${hoy}» no es una fecha AAAA-MM-DD.`);
    const dia = base.getUTCDay();
    op.inicio = iso(sumarDias(base, dia === 1 ? 0 : (8 - dia) % 7 || 7));
  }
  const inicio = aFecha(op.inicio);
  if (!inicio) errorDeUso(`--inicio «${op.inicio}» no es una fecha AAAA-MM-DD.`);
  if (inicio.getUTCDay() !== 1) errorDeUso(`--inicio ${op.inicio} no es lunes.`);
  if (historial && !existsSync(historial)) errorDeUso(`no existe la carpeta «${historial}».`);
  if (circulo && !existsSync(circulo)) errorDeUso(`no existe «${circulo}».`);
  op.historial = leerHistorial(historial);
  op.circulo = circulo ? leerCirculo(readFileSync(circulo, 'utf8')) : [];

  const plan = armarSemana(op);
  if (salida) {
    mkdirSync(salida, { recursive: true });
    // Los nombres del círculo van aparte, en ronda.json, que el .gitignore de la carpeta deja fuera
    // (trabajo/*-plan-semana/ronda.*): plan.json sí se sube a GitHub para /schedule y no debe llevar a nadie.
    const { ronda, ...sinRonda } = plan;
    writeFileSync(join(salida, 'plan.json'), JSON.stringify({ ...sinRonda, ronda_en: 'ronda.json' }, null, 2) + '\n');
    writeFileSync(join(salida, 'ronda.json'), JSON.stringify({ version: 1, semana: plan.semana, inicio: plan.inicio, comentarios_por_dia: plan.comentarios_por_dia, ronda }, null, 2) + '\n');
  }
  if (json) process.stdout.write(JSON.stringify(plan, null, 2) + '\n');
  else {
    const l = [`Plan ${plan.semana} (desde el lunes ${plan.inicio}) · ${plan.posts} posts · meta ${plan.meta} · zona ${plan.zona ?? '[FALTA]'}`];
    for (const h of plan.huecos) l.push(`  ${h.dia} ${h.fecha} ${h.hora} · ${h.trabajo} · ${h.pilar} · ${h.formato} · arranques: ${h.arranques.join(', ')}`);
    l.push(`Ronda (${plan.comentarios_por_dia} al día):`);
    for (const d of DIAS) l.push(`  ${d}: ${plan.ronda[d].map((p) => `${p.nombre} (${p.anillo})`).join(', ') || '—'}`);
    l.push(`Experimento: ${plan.experimento.franjas.join(' / ')}. ${plan.experimento.nota}`);
    for (const a of plan.avisos) l.push(`  [aviso] ${a}`);
    if (salida) l.push(`Escribí ${join(salida, 'plan.json')} y ${join(salida, 'ronda.json')} (la ronda, con nombres, no se sube a git).`);
    process.stdout.write(l.join('\n') + '\n');
  }
  process.exit(0);
}

// Se compara la ruta real de los dos lados: si el script se corre por un enlace simbólico (~/.claude enlazado, un
// proyecto en Dropbox), argv trae la ruta del enlace y el módulo la real; sin realpath no correría nada y saldría con 0.
const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) main(process.argv.slice(2));

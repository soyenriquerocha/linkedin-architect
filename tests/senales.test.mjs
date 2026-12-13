// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/bandeja/scripts/senales.mjs con mensajes inventados para este repo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { senalesDe } from "../skills/bandeja/scripts/senales.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, "..", "skills", "bandeja", "scripts", "senales.mjs");
const tmp = mkdtempSync(join(tmpdir(), "senales-"));
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
const msg = (texto, extra = {}) => ({ de: "X", texto, minutos_desde_aceptar: null, es_primer_mensaje: true, contestaste: false, ...extra });
const ids = (r, tipo) => r[tipo].map((s) => s.id);

test("mensaje personal no trae señales", () => {
  const r = senalesDe(msg("Hola Mariana, leí tu post sobre facturas vencidas y me pasó igual en la ferretería. ¿Cómo le hiciste con los clientes de crédito?"));
  assert.equal(r.plantilla.length + r.estafa.length, 0);
  assert.equal(r.veredicto, "normal");
});

test("a los 4 minutos con enlace de agenda: plantilla probable con rapido y agenda", () => {
  const r = senalesDe(msg("Hola, te comparto mi agenda para conocernos: https://calendly.com/ventas/intro", { minutos_desde_aceptar: 4 }));
  assert.equal(r.veredicto, "plantilla probable");
  assert.ok(ids(r, "plantilla").includes("rapido") && ids(r, "plantilla").includes("agenda"));
});

test("una sola señal de plantilla no alcanza", () => {
  const r = senalesDe(msg("Hola Mariana, gracias por aceptar. Me gustó tu post de deducciones.", { minutos_desde_aceptar: 3 }));
  assert.deepEqual(ids(r, "plantilla"), ["rapido"]);
  assert.equal(r.veredicto, "normal");
});

test("pedir seguir por otra app a los 2 minutos de aceptar es posible estafa", () => {
  const r = senalesDe(msg("Pásame tu número para seguir por otra app, aquí casi no entro.", { minutos_desde_aceptar: 2 }));
  assert.equal(r.veredicto, "posible estafa");
  assert.ok(ids(r, "estafa").includes("sacar-de-aqui"));
});

test("WhatsApp solo no basta: sola es señal débil y con respuesta previa no cuenta", () => {
  const sola = senalesDe(msg("Hola Mariana, te dejo mi WhatsApp por si es más fácil para ti."));
  assert.equal(sola.veredicto, "normal");
  const yaContestaste = senalesDe(msg("¿Seguimos por WhatsApp? Te paso el contrato que me pediste.", { es_primer_mensaje: false, contestaste: true }));
  assert.equal(yaContestaste.estafa.length, 0);
  assert.equal(yaContestaste.veredicto, "normal");
});

test("oferta con pago adelantado es posible estafa", () => {
  const r = senalesDe(msg("Tenemos un empleo desde casa para ti. Solo cubres una cuota de inscripción de 450 pesos y empiezas el lunes."));
  assert.ok(ids(r, "estafa").includes("pago-adelantado"));
});

test("nombre en mayúsculas, perfil genérico y reclamo", () => {
  const r = senalesDe(msg("Hola MARIANA, vi tu perfil y creo que podemos colaborar.", { es_primer_mensaje: true }));
  assert.ok(ids(r, "plantilla").includes("nombre-de-molde") && ids(r, "plantilla").includes("sin-ti"));
  const s = senalesDe(msg("Just following up on my last message.", { es_primer_mensaje: false, contestaste: false }));
  assert.ok(ids(s, "plantilla").includes("reclamo"));
});

test("CLI: JSON mal formado sale con 2, estafa con 1, normal con 0", () => {
  const malo = join(tmp, "malo.json");
  writeFileSync(malo, "[{ esto no es json");
  assert.equal(correr([malo]).status, 2);
  const estafa = join(tmp, "estafa.json");
  writeFileSync(estafa, JSON.stringify([msg("Gana 2000 dólares por semana desde casa, escríbeme por WhatsApp")]));
  assert.equal(correr([estafa]).status, 1);
  const normal = join(tmp, "normal.json");
  writeFileSync(normal, JSON.stringify([msg("Hola Mariana, ¿llevas contabilidad de negocios chicos?")]));
  const r = correr([normal, "--json"]);
  assert.equal(r.status, 0);
  assert.equal(JSON.parse(r.stdout).conteo.normal, 1);
  assert.equal(correr(["--help"]).status, 0);
});

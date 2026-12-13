// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/humanizar/scripts/huella.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { calcularHuella, percentil } from "../skills/humanizar/scripts/huella.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, "..", "skills", "humanizar", "scripts", "huella.mjs");
const F = (n) => join(AQUI, "fixtures", "humanizar", n);
const tmp = mkdtempSync(join(tmpdir(), "huella-"));
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

test("percentiles calculados a mano", () => {
  // Largos 2, 4, 6, 8, 10: mediana 6, p10 = 2 + 0.4 × 2 = 2.8, p90 = 8 + 0.6 × 2 = 9.2.
  assert.equal(percentil([2, 4, 6, 8, 10], 50), 6);
  assert.ok(Math.abs(percentil([2, 4, 6, 8, 10], 10) - 2.8) < 1e-9);
  assert.ok(Math.abs(percentil([2, 4, 6, 8, 10], 90) - 9.2) < 1e-9);
});

test("frase en la huella: caso calculado a mano", () => {
  const relleno = "palabra ".repeat(75).trim() + ".";
  // Texto 1: frases de 2 y 4 palabras + una de 76. Texto 2: frases de 6 y 8 palabras + una de 76.
  const t1 = `Uno dos. Tres cuatro cinco seis. Siete ${relleno}`;
  const t2 = `Uno dos tres cuatro cinco seis. Uno dos tres cuatro cinco seis siete ocho. Siete ${relleno}`;
  const h = calcularHuella([t1, t2], "2026-12-12");
  // Largos ordenados: 2, 4, 6, 8, 76, 76 → mediana (6 + 8) / 2 = 7.
  assert.equal(h.frase.mediana, 7);
  assert.equal(h.fecha, "2026-12-12");
  assert.equal(h.textos, 2);
});

test("dos textos reales: trato de tú y giros repetidos", () => {
  const h = calcularHuella([readFileSync(F("huella-1.md"), "utf8"), readFileSync(F("huella-2.md"), "utf8")], "2026-12-12");
  assert.ok(h.trato.tu > 0 && h.trato.usted === 0);
  assert.ok(h.giros.some((g) => g.texto === "sin rodeos"), JSON.stringify(h.giros));
  assert.ok(h.frase.p10 <= h.frase.mediana && h.frase.mediana <= h.frase.p90);
});

test("un solo texto sale con 1 y no escribe", () => {
  const salida = join(tmp, "h1.json");
  const r = correr([F("huella-1.md"), "--salida", salida]);
  assert.equal(r.status, 1);
  assert.equal(existsSync(salida), false);
});

test("--salida escribe el JSON con los campos acordados", () => {
  const salida = join(tmp, "memoria", "huella.json");
  const r = correr([F("huella-1.md"), F("huella-2.md"), "--salida", salida, "--hoy", "2026-12-12"]);
  assert.equal(r.status, 0, r.stderr);
  const h = JSON.parse(readFileSync(salida, "utf8"));
  for (const k of ["version", "fecha", "textos", "palabras", "frase", "parrafo", "trato", "primera_persona_por_100", "emojis_por_100", "emojis_max", "emojis_max_por_texto", "signos", "hashtags_por_texto", "giros", "arranca_con"]) assert.ok(k in h, k);
});

test("--help 0, sin archivos 2", () => {
  assert.equal(correr(["--help"]).status, 0);
  assert.equal(correr([]).status, 2);
});

test("--salida en una carpeta que no se puede crear sale con 2 y mensaje en español", () => {
  const r = correr([F("huella-1.md"), F("huella-2.md"), "--salida", "/dev/null/no/huella.json", "--hoy", "2026-12-12"]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /No pude guardar la huella/);
  assert.equal(correr([F("huella-1.md"), F("huella-2.md"), "--hoy", "2026-02-30"]).status, 2);
});

test("el mismo archivo dos veces no cuenta como 2 textos ni inventa giros", () => {
  const r = correr([F("huella-1.md"), F("huella-1.md"), "--hoy", "2026-12-12"]);
  assert.equal(r.status, 1);
  assert.match(r.stdout + r.stderr, /descarté 1 repetido/);
});

test("los giros se muestran con sus tildes", () => {
  // Relleno sin palabras compartidas entre los dos textos: el único giro común es «7 de la mañana».
  const r1 = Array.from({ length: 90 }, (_, i) => `alfa${i}`).join(" ");
  const r2 = Array.from({ length: 90 }, (_, i) => `beta${i}`).join(" ");
  const h = calcularHuella([`Me levanto a las 7 de la mañana. ${r1}.`, `Otra vez, 7 de la mañana. ${r2}.`], "2026-12-12");
  assert.ok(h.giros.some((g) => g.texto.includes("mañana")), JSON.stringify(h.giros));
  assert.ok(!h.giros.some((g) => g.texto.includes("manana")));
});

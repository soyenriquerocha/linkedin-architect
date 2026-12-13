// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/humanizar/scripts/medir.mjs con textos dorados escritos para este repo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { medir, leerVoz, palabras, contarTrato } from "../skills/humanizar/scripts/medir.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, "..", "skills", "humanizar", "scripts", "medir.mjs");
const F = (n) => join(AQUI, "fixtures", "humanizar", n);
const HUMANO = readFileSync(F("humano.md"), "utf8");
const MOLDE = readFileSync(F("molde.md"), "utf8");
const tmp = mkdtempSync(join(tmpdir(), "medir-"));
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
const nivel = (r, id) => r.senales.find((s) => s.id === id)?.nivel;

test("texto dorado humano pasa", () => {
  const r = medir(HUMANO);
  assert.equal(r.veredicto, "pasa", JSON.stringify(r.senales, null, 1));
});

test("texto dorado de molde da rehacer con moldes y muletillas en rojo", () => {
  const r = medir(MOLDE);
  assert.equal(r.veredicto, "rehacer");
  assert.equal(nivel(r, "moldes"), "rojo");
  assert.equal(nivel(r, "muletillas"), "rojo");
});

test("20 palabras sin --corto dejan ritmo y concreto en sin-datos", () => {
  const r = medir("Ayer hablé con Toño del almacén. Me dijo que el inventario cuadra. Le creo. Mañana lo reviso con calma y te cuento.");
  assert.equal(nivel(r, "ritmo"), "sin-datos");
  assert.equal(nivel(r, "concreto"), "sin-datos");
});

test("--corto solo mide muletillas, moldes y voz", () => {
  const r = medir("Gracias, Lucía. Lo reviso el lunes.", { corto: true });
  assert.deepEqual(r.senales.map((s) => s.id).sort(), ["moldes", "muletillas", "voz"]);
  assert.equal(r.veredicto, "pasa");
});

test("una palabra de «Lo que nunca diría» pone voz en rojo", () => {
  const voz = leerVoz(readFileSync(F("voz.md"), "utf8"));
  assert.equal(voz.trato, "tu");
  const r = medir(HUMANO + "\nY así se vuelve uno emprendedor exitoso.", { voz });
  assert.equal(nivel(r, "voz"), "rojo");
});

test("subjuntivo de yo o de él no cuenta como usted", () => {
  const t = contarTrato("Le pedí a mi socio que revise el contrato antes de que el cliente me llame.");
  assert.equal(t.usted, 0);
  assert.equal(contarTrato("Revise sus gastos antes de abril.").usted, 1);
});

test("trato de usted cuando la voz es de tú da rojo", () => {
  const voz = { nunca: [], trato: "tu" };
  const r = medir("Si usted tiene una pyme, considere revisar sus gastos antes de abril.", { voz, corto: true });
  assert.equal(nivel(r, "voz"), "rojo");
});

test("--antes muestra la mejora y la primera línea tiene la forma exacta", () => {
  const antes = join(tmp, "antes.md");
  const despues = join(tmp, "despues.md");
  writeFileSync(antes, MOLDE);
  writeFileSync(despues, HUMANO);
  const r = correr([despues, "--antes", antes]);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout.split("\n")[0], /^Humanizar: (pasa|revisar|rehacer) · \d+ rojos · \d+ amarillos$/);
  assert.match(r.stdout, /rojo → verde/);
});

test("salidas 0, 1 y 2", () => {
  assert.equal(correr([F("humano.md")]).status, 0);
  assert.equal(correr([F("molde.md")]).status, 1);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(["--rara", F("humano.md")]).status, 2);
  assert.equal(correr(["--help"]).status, 0);
});

test("--json trae veredicto, rojos, amarillos y señales", () => {
  const j = JSON.parse(correr([F("molde.md"), "--json"]).stdout);
  for (const k of ["veredicto", "rojos", "amarillos", "senales"]) assert.ok(k in j);
  assert.ok(j.senales.every((s) => "id" in s && "nivel" in s && "valor" in s && "detalle" in s && "como_arreglar" in s));
});

test("tildes y ñ se tokenizan completas", () => {
  assert.deepEqual(palabras("Año nuevo, señal pública: pingüino."), ["Año", "nuevo", "señal", "pública", "pingüino"]);
});

test("texto vacío o solo espacios: sale con 2, no «pasa»", () => {
  for (const t of ["", "   \n\n  "]) {
    const f = join(tmp, "vacio.md");
    writeFileSync(f, t);
    const r = correr([f]);
    assert.equal(r.status, 2, r.stdout);
    assert.match(r.stderr, /vacío/);
  }
});

// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/humanizar/scripts/limpiar.mjs con textos escritos para este repo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { limpiar, cargarLexicos } from "../skills/humanizar/scripts/limpiar.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, "..", "skills", "humanizar", "scripts", "limpiar.mjs");
const tmp = mkdtempSync(join(tmpdir(), "limpiar-"));
const correr = (args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", input });
const archivo = (nombre, texto) => {
  const p = join(tmp, nombre);
  writeFileSync(p, texto);
  return p;
};

test("quita un espacio de ancho cero y conserva emoji de familia y bandera", () => {
  const familia = "\u{1F468}‍\u{1F469}‍\u{1F467}";
  const bandera = "\u{1F1F2}\u{1F1FD}";
  const r = limpiar(`Hola​ equipo ${familia} ${bandera}`);
  assert.equal(r.texto, `Hola equipo ${familia} ${bandera}`);
  assert.equal(r.cambios.invisibles, 1);
});

test("convierte espacios raros en espacio normal", () => {
  const r = limpiar("Gané tres clientes.");
  assert.equal(r.texto, "Gané tres clientes.");
  assert.equal(r.cambios.espacios, 2);
});

test("«comillas angulares» y raya de diálogo quedan intactas", () => {
  const texto = "Me dijo «no hay prisa».\n—¿Seguro? —le pregunté.";
  assert.equal(limpiar(texto).texto, texto);
});

test("la raya a media frase se reporta y no se cambia por defecto", () => {
  const r = limpiar("Lo aprendí tarde — muy tarde.");
  assert.equal(r.texto, "Lo aprendí tarde — muy tarde.");
  assert.ok(r.por_reescribir.some((p) => p.motivo === "raya a media frase"));
  assert.equal(limpiar("Lo aprendí tarde — muy tarde.", { rayas: "coma" }).texto, "Lo aprendí tarde, muy tarde.");
});

test("negrita falsa pasa a letras normales", () => {
  assert.equal(limpiar("\u{1D404}\u{1D42C}\u{1D42D}\u{1D428} importa").texto, "Esto importa");
});

test("título de markdown fuera y #hashtag intacto", () => {
  const r = limpiar("## Lo que aprendí\n\nCobra a tiempo. #Contabilidad");
  assert.equal(r.texto, "Lo que aprendí\n\nCobra a tiempo. #Contabilidad");
});

test("URL, correo y mención quedan intactos", () => {
  const texto = "Escríbeme a mariana@despacho.mx o a @toño, y lee https://ejemplo.mx/guia_fiscal?a=1.";
  assert.equal(limpiar(texto).texto, texto);
});

test("comillas curvas a rectas, viñetas a guion y puntos suspensivos", () => {
  const r = limpiar("Dijo “ya”…\n• uno\n• dos");
  assert.equal(r.texto, 'Dijo "ya"...\n- uno\n- dos');
  assert.equal(limpiar("Dijo “ya”.", { comillas: "angulares" }).texto, "Dijo «ya».");
});

test("aplica lo seguro del léxico y solo reporta lo demás", () => {
  const r = limpiar("Dicho esto, el plan cambió. Es, sin lugar a dudas, clave. Fue revolucionario.");
  assert.equal(r.texto, "El plan cambió. Es clave. Fue revolucionario.");
  assert.equal(r.cambios.lexico, 2);
  assert.ok(r.por_reescribir.some((p) => p.fragmento === "revolucionario"));
});

test("permitidas del léxico personal se respetan y evitar con por se aplica", () => {
  const p = archivo("lexico.json", JSON.stringify({ version: 1, evitar: [{ t: "chamba", por: "trabajo" }], permitidas: ["dicho esto"] }));
  const r = limpiar("Dicho esto, la chamba sigue.", { lexicos: cargarLexicos(p) });
  assert.equal(r.texto, "Dicho esto, la trabajo sigue.");
});

test("--comprobar sale con 1 si habría cambios y con 0 si no", () => {
  assert.equal(correr(["--comprobar", archivo("a.md", "Hola​")]).status, 1);
  assert.equal(correr(["--comprobar", archivo("b.md", "Hola equipo.")]).status, 0);
});

test("-o escribe el archivo y --json devuelve el informe", () => {
  const salida = join(tmp, "limpio.md");
  const r = correr([archivo("c.md", "Básicamente funcionó."), "-o", salida, "--json"]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(salida, "utf8"), "Funcionó.");
  assert.equal(JSON.parse(r.stdout).cambios.lexico, 1);
});

test("--help sale con 0, sin archivo con 2 y opción rara con 2", () => {
  assert.equal(correr(["--help"]).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(["--rayas", "guion", "x.md"]).status, 2);
});

test("una entrada segura que era todo el inciso no deja «— —» ni «()»", () => {
  assert.equal(limpiar("Ese cambio fue clave — sin lugar a dudas — para crecer.").texto, "Ese cambio fue clave para crecer.");
  assert.equal(limpiar("(sin lugar a dudas) sirve para todo.").texto, "Sirve para todo.");
  assert.equal(limpiar("Hola. Esto (sin lugar a dudas) sirve.").texto, "Hola. Esto sirve.");
  // Un paréntesis vacío pegado a una palabra (código) no se toca.
  assert.equal(limpiar("Usa print() para ver.").texto, "Usa print() para ver.");
});

test("una frase segura que es todo su envoltorio no se borra: va a «Por reescribir» en vez de dejar «.», ««»» o «- »", () => {
  for (const x of ["Sin lugar a dudas.", "«sin lugar a dudas» dijo", "- sin lugar a dudas", "Fue rápido. Sin lugar a dudas."]) {
    const r = limpiar(x);
    assert.equal(r.texto, x, x);
    assert.ok(r.por_reescribir.some((p) => p.motivo === "relleno que es toda la frase" && /sin lugar a dudas/i.test(p.fragmento)), x);
  }
  // Dentro de una frase con más texto se sigue quitando.
  assert.equal(limpiar("Es, sin lugar a dudas, lo mejor.").texto, "Es lo mejor.");
  assert.equal(limpiar("Sin lugar a dudas, esto funciona.").texto, "Esto funciona.");
  assert.equal(limpiar("Esto (sin lugar a dudas) sirve.").texto, "Esto sirve.");
});

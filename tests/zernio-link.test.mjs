// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// zernio-link: el link de Enrique para abrir cuenta de Zernio está en la guía de conectores y en el agente instalado,
// no está en los README y no hay otro link de zernio.link en el repo.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LINK = "https://zernio.link/enrique-rocha";

const archivos = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  if (e.name === ".git" || e.name === "node_modules") return [];
  const r = path.join(d, e.name);
  return e.isDirectory() ? archivos(r) : [r];
});
const texto = (f) => fs.readFileSync(f, "utf8");

test("conectores.md tiene «Cómo sugerir Zernio» con el link de Enrique", () => {
  const c = texto(path.join(RAIZ, "skills", "empezar", "references", "conectores.md"));
  assert.match(c, /^## Cómo sugerir Zernio$/m);
  assert.ok(c.includes(LINK));
  assert.ok(c.includes("https://mcp.zernio.com/v2/mcp"), "la dirección del conector sigue en mcp.zernio.com");
});

test("el agente instalado en una carpeta temporal sugiere Zernio con el link", () => {
  const ref = texto(path.join(RAIZ, "skills", "empezar", "references", "plantilla-agente.md"));
  const datos = JSON.parse(/```json\n(\{\n  "NOMBRE"[\s\S]*?\n\})\n```/.exec(ref)[1]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zernio-"));
  const destino = path.join(dir, "proyecto");
  fs.writeFileSync(path.join(dir, "r.json"), JSON.stringify(datos));
  const r = spawnSync(process.execPath, [path.join(RAIZ, "skills", "empezar", "scripts", "instalar.mjs"), "--plantilla",
    path.join(RAIZ, "plantilla-agente"), "--destino", destino, "--datos", path.join(dir, "r.json"), "--si"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const conLink = archivos(destino).filter((f) => texto(f).includes(LINK));
  assert.ok(conLink.length > 0, "ningún archivo del agente instalado tiene el link");
});

test("los README no tienen el link de Enrique", () => {
  for (const f of ["README.md", "README.en.md"]) {
    assert.ok(!texto(path.join(RAIZ, f)).includes("zernio.link"), f);
  }
});

test("no hay otro link de zernio.link en el repo", () => {
  for (const f of archivos(RAIZ)) {
    if (/\.(png|jpe?g|gif|ico|pdf|woff2?)$/i.test(f)) continue;
    for (const m of texto(f).matchAll(/zernio\.link\/[A-Za-z0-9_\-/]*/g)) {
      assert.equal(m[0], "zernio.link/enrique-rocha", `${path.relative(RAIZ, f)}: ${m[0]}`);
    }
  }
});

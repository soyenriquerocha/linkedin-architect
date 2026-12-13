// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Cada script de las skills debe correr igual si se llama por un enlace simbólico (~/.claude enlazado por dotfiles, un
// proyecto en Dropbox). Si el guard de entrada no compara rutas reales, el script no hace nada y sale con 0 en silencio,
// y «listo cuando sale con 0» se cumpliría en falso. Sin red.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS = path.join(RAIZ, "skills");
const enlaces = fs.mkdtempSync(path.join(os.tmpdir(), "enlace-"));
// Enlace a la carpeta skills/ completa: así los scripts que leen archivos vecinos (../assets) los siguen encontrando.
fs.symlinkSync(SKILLS, path.join(enlaces, "skills"), "dir");

const scripts = fs.readdirSync(SKILLS).flatMap((s) => {
  const dir = path.join(SKILLS, s, "scripts");
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".mjs")).map((f) => path.join(s, "scripts", f)) : [];
});

test("hay scripts que probar", () => assert.ok(scripts.length >= 15, String(scripts.length)));

for (const rel of scripts) {
  test(`${rel} imprime --help y sale con 0 aunque se llame por un enlace simbólico`, () => {
    const r = spawnSync(process.execPath, [path.join(enlaces, "skills", rel), "--help"], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.stdout.trim().length > 20, `sin ayuda por el enlace: «${r.stdout}»`);
  });
}

test("revisar-post por un enlace simbólico no sale con 0 en silencio ante un borrador vacío", () => {
  const vacio = path.join(enlaces, "vacio.txt");
  fs.writeFileSync(vacio, "");
  const r = spawnSync(process.execPath, [path.join(enlaces, "skills", "post", "scripts", "revisar-post.mjs"), vacio], { encoding: "utf8" });
  assert.notEqual(r.status, 0, r.stdout);
});

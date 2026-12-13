// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// El revisor busca campos sin rellenar con el mismo patrón que el instalador y no mira el código de la guardia
// (.claude/hooks/), donde un «_» entre comillas angulares daría un falso positivo.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

test("agents/revisor.md usa el patrón del instalador y excluye .claude/hooks/", () => {
  const t = fs.readFileSync(path.join(RAIZ, "agents", "revisor.md"), "utf8");
  assert.ok(t.includes("«[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*»"));
  assert.doesNotMatch(t, /«\[A-Z_\]\+»/);
  assert.match(t, /\.claude\/hooks\//);
  const inst = fs.readFileSync(path.join(RAIZ, "skills", "empezar", "scripts", "instalar.mjs"), "utf8");
  assert.ok(inst.includes("«([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*)»"));
});

// El instalador conserva los allow amplios y el modo dontAsk de un settings.json previo (con aviso «ojo»). Si la
// persona decide dejarlos, empezar lo anota en el brief y el revisor lo acepta; sin esa marca, el paso 5 de empezar
// nunca llegaría a PASA.
test("revisor y empezar comparten la marca (PERMISOS_PREVIOS) para los permisos amplios que la persona decidió dejar", () => {
  const revisor = fs.readFileSync(path.join(RAIZ, "agents", "revisor.md"), "utf8");
  const empezar = fs.readFileSync(path.join(RAIZ, "skills", "empezar", "SKILL.md"), "utf8");
  const punto3 = revisor.slice(revisor.indexOf("3. **`.claude/settings.json`**"), revisor.indexOf("4. **`.mcp.json`**"));
  assert.match(punto3, /\(PERMISOS_PREVIOS\)/);
  assert.match(punto3, /dontAsk/);
  assert.match(empezar, /\(PERMISOS_PREVIOS\)/);
  const inst = fs.readFileSync(path.join(RAIZ, "skills", "empezar", "scripts", "instalar.mjs"), "utf8");
  assert.match(inst, /ojo/, "el instalador sigue avisando con «ojo» de los permisos que conserva");
});

// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// La carpeta del agente generado trae su propia guardia: debe ser copia byte a byte de scripts/ (CONVENCIONES §8),
// y settings.json debe registrarla con $CLAUDE_PROJECT_DIR para que siga protegida sin el plugin. Sin red.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOOKS = path.join(RAIZ, "plantilla-agente", ".claude", "hooks");

for (const nombre of ["guardia.mjs", "guardia-reglas.json"]) {
  test(`plantilla-agente/.claude/hooks/${nombre} es idéntico byte a byte a scripts/${nombre}`, () => {
    const original = fs.readFileSync(path.join(RAIZ, "scripts", nombre));
    const copia = fs.readFileSync(path.join(HOOKS, nombre));
    assert.ok(original.equals(copia), `Copia de nuevo: cp scripts/${nombre} plantilla-agente/.claude/hooks/`);
  });
}

test("settings.json de la plantilla registra la guardia con $CLAUDE_PROJECT_DIR", () => {
  const s = JSON.parse(fs.readFileSync(path.join(RAIZ, "plantilla-agente", ".claude", "settings.json"), "utf8"));
  const comandos = (s.hooks?.PreToolUse ?? []).flatMap((g) => g.hooks ?? []).map((h) => h.command);
  assert.ok(comandos.some((c) => c.includes("$CLAUDE_PROJECT_DIR/.claude/hooks/guardia.mjs")), comandos.join(" | "));
});

test("settings.json de la plantilla niega WebFetch a LinkedIn (la guardia no mira WebFetch)", () => {
  const s = JSON.parse(fs.readFileSync(path.join(RAIZ, "plantilla-agente", ".claude", "settings.json"), "utf8"));
  for (const d of ["linkedin.com", "www.linkedin.com", "lnkd.in"]) {
    assert.ok((s.permissions?.deny ?? []).includes(`WebFetch(domain:${d})`), d);
  }
});

const SKILLS_DOMINIO = ["post", "comentar", "responder", "perfil", "plan-semanal", "carrusel-pdf", "reciclar", "mensajes", "bandeja", "auditoria", "humanizar"];

test("existen los subagentes estratega y editor-de-voz (plantilla y plugin) con memory: project, sin Bash, model y effort", () => {
  for (const base of [path.join(RAIZ, "plantilla-agente", ".claude", "agents"), path.join(RAIZ, "agents")]) {
    for (const n of ["estratega", "editor-de-voz"]) {
      const t = fs.readFileSync(path.join(base, `${n}.md`), "utf8");
      const cabeza = t.split("\n---")[0];
      assert.match(cabeza, new RegExp(`^name: ${n}$`, "m"));
      assert.match(cabeza, /^memory: project$/m);
      assert.match(cabeza, /^model: \w+$/m);
      assert.match(cabeza, /^effort: (low|medium|high)$/m);
      const tools = /^tools: (.*)$/m.exec(cabeza)?.[1] || "";
      assert.doesNotMatch(tools, /\bBash\b/, `${base}/${n}.md no lleva Bash`);
    }
  }
});

test("rules/terceros.md tiene paths: y lexico.json es JSON válido con evitar y permitidas", () => {
  const t = fs.readFileSync(path.join(RAIZ, "plantilla-agente", ".claude", "rules", "terceros.md"), "utf8");
  assert.match(t, /^---\npaths:\n\s+- "memoria\/circulo\.md"/);
  const lex = JSON.parse(fs.readFileSync(path.join(RAIZ, "plantilla-agente", "memoria", "lexico.json"), "utf8"));
  assert.ok(Array.isArray(lex.evitar) && Array.isArray(lex.permitidas));
});

test("el CLAUDE.md instalado con el ejemplo de Mariana queda < 200 líneas, sin campos y con una fila por skill", () => {
  const ref = fs.readFileSync(path.join(RAIZ, "skills", "empezar", "references", "plantilla-agente.md"), "utf8");
  const datos = JSON.parse(/```json\n(\{\n  "NOMBRE"[\s\S]*?\n\})\n```/.exec(ref)[1]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "plant-"));
  const destino = path.join(dir, "proyecto");
  fs.writeFileSync(path.join(dir, "r.json"), JSON.stringify(datos));
  const r = spawnSync(process.execPath, [path.join(RAIZ, "skills", "empezar", "scripts", "instalar.mjs"), "--plantilla",
    path.join(RAIZ, "plantilla-agente"), "--destino", destino, "--datos", path.join(dir, "r.json"), "--si"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const claude = fs.readFileSync(path.join(destino, "CLAUDE.md"), "utf8");
  assert.ok(claude.split("\n").length < 200);
  for (const s of SKILLS_DOMINIO) assert.match(claude, new RegExp("\\| skill `" + s + "` \\|"), `fila de ${s}`);
  const resto = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? resto(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of resto(destino)) assert.doesNotMatch(fs.readFileSync(f, "utf8"), /«[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*»/, f);
});

test("las reglas de LinkedIn están en la guardia", () => {
  const r = JSON.parse(fs.readFileSync(path.join(RAIZ, "scripts", "guardia-reglas.json"), "utf8"));
  const ids = new Set([...r.pedir_si, ...r.negar_siempre].map((x) => x.id));
  for (const id of ["zernio-escribe", "zernio-despachador", "linkedin-mcp-escribe", "linkedin-api-escribe", "zernio-api-escribe",
    "linkedin-api-interna", "linkedin-api-interna-codigo", "linkedin-bajar-paginas", "linkedin-librerias-no-oficiales", "linkedin-scraper-mcp"]) {
    assert.ok(ids.has(id), `falta la regla ${id}`);
  }
});

// Un .gitignore dentro de plantilla-agente/ sería un ignore anidado del repo del plugin: git lo aplicaría a la propia
// plantilla y cada clon desde GitHub llegaría sin los archivos que nombra (memoria/circulo.md). La plantilla lo guarda
// como «gitignore» y el instalador lo escribe con punto.
function archivosBajo(dir, base = "") {
  const salida = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) salida.push(...archivosBajo(path.join(dir, e.name), rel));
    else if (e.isFile()) salida.push(rel);
  }
  return salida;
}

test("plantilla-agente/ no trae ningún .gitignore anidado (va como «gitignore», sin punto)", () => {
  const anidados = archivosBajo(path.join(RAIZ, "plantilla-agente")).filter((r) => path.posix.basename(r) === ".gitignore");
  assert.deepEqual(anidados, [], "Renómbralo a «gitignore»: instalar.mjs lo escribe como .gitignore en el destino.");
  assert.ok(fs.existsSync(path.join(RAIZ, "plantilla-agente", "gitignore")), "falta plantilla-agente/gitignore");
});

const hayGit = spawnSync("git", ["--version"]).status === 0;
test("ningún archivo de plantilla-agente/ cae en un patrón de ignore del repo (llegaría incompleto a cada clon)", { skip: !hayGit && "sin git" }, () => {
  // Copia de la estructura en una carpeta temporal: los .gitignore con su contenido real, el resto vacío.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ignore-plantilla-"));
  try {
    const todos = archivosBajo(RAIZ);
    for (const rel of todos) {
      const destino = path.join(tmp, ...rel.split("/"));
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      if (path.posix.basename(rel) === ".gitignore") fs.copyFileSync(path.join(RAIZ, ...rel.split("/")), destino);
      else fs.writeFileSync(destino, "");
    }
    const env = { ...process.env, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: "1" };
    assert.equal(spawnSync("git", ["init", "-q"], { cwd: tmp, env }).status, 0);
    const plantilla = todos.filter((r) => r.startsWith("plantilla-agente/"));
    const r = spawnSync("git", ["check-ignore", "-v", "--stdin"], { cwd: tmp, env, input: plantilla.join("\n") + "\n", encoding: "utf8" });
    assert.equal(r.stdout.trim(), "", `git ignoraría estos archivos de la plantilla:\n${r.stdout}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("el gitignore de la plantilla deja fuera la ronda con nombres del plan de la semana, pero no plan.json", { skip: !hayGit && "sin git" }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ignore-agente-"));
  try {
    fs.copyFileSync(path.join(RAIZ, "plantilla-agente", "gitignore"), path.join(tmp, ".gitignore"));
    const env = { ...process.env, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: "1" };
    assert.equal(spawnSync("git", ["init", "-q"], { cwd: tmp, env }).status, 0);
    const ignorado = (rel) => spawnSync("git", ["check-ignore", "-q", rel], { cwd: tmp, env }).status === 0;
    for (const rel of ["trabajo/2026-12-14-plan-semana/ronda.json", "trabajo/2026-12-14-plan-semana/ronda.md", "memoria/circulo.md", "trabajo/2026-12-14-comentarios/ronda.md"])
      assert.ok(ignorado(rel), `${rel} debería quedar fuera de git`);
    for (const rel of ["trabajo/2026-12-14-plan-semana/plan.json", "trabajo/2026-12-14-plan-semana/plan.md", "trabajo/2026-12-14-plan-semana/ficha.json"])
      assert.ok(!ignorado(rel), `${rel} se sube para /schedule`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

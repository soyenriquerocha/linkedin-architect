// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Las reglas propias de LinkedIn (scripts/guardia-reglas.json) probadas por comportamiento, no solo por id: una tabla
// de casos con nombres reales de herramientas de Zernio y comandos reales. tests/guardia.test.mjs es el del molde y
// prueba la guardia genérica; este prueba los regex del dominio. Sin red.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { decidir, cargarReglas } from "../scripts/guardia.mjs";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const reglas = cargarReglas(path.join(RAIZ, "scripts", "guardia-reglas.json"));
const ENV = {}; // sin ARQ_NO_INTERACTIVO ni CLAUDE_CODE_ENTRYPOINT: hay una persona delante.

const mcp = (tool_name, tool_input = {}) => ({ tool_name, tool_input, permission_mode: "default" });
const bash = (command) => ({ tool_name: "Bash", tool_input: { command }, permission_mode: "default" });
const escribe = (file_path, content) => ({ tool_name: "Write", tool_input: { file_path, content }, permission_mode: "default" });

// [entrada, decisión esperada, regla esperada (opcional)]
const CASOS = [
  // Zernio: lectura pasa.
  [mcp("mcp__zernio__posts_list", { platform: "linkedin" }), "pasa"],
  [mcp("mcp__zernio__posts_get", { id: "1" }), "pasa"],
  [mcp("mcp__zernio__posts_list_failed"), "pasa"],
  [mcp("mcp__zernio__accounts_list", { platform: "linkedin" }), "pasa"],
  [mcp("mcp__zernio__analytics_get_best_time_to_post", { platform: "linkedin" }), "pasa"],
  [mcp("mcp__zernio__comments_get_inbox_post_comments"), "pasa"],
  [mcp("mcp__zernio__show_post_preview", { text: "hola" }), "pasa"],
  [mcp("mcp__zernio__validate_post", { platform: "linkedin" }), "pasa"],
  [mcp("mcp__zernio__docs_search", { q: "linkedin documentTitle" }), "pasa"],
  [mcp("mcp__zernio__search_tools", { q: "schedule a post" }), "pasa"],
  [mcp("mcp__zernio__media_check_upload_status"), "pasa"],
  [mcp("mcp__zernio__zernio_overview"), "pasa"],
  // Zernio: todo lo demás pide.
  [mcp("mcp__zernio__posts_create", { platform: "linkedin" }), "pide"],
  [mcp("mcp__zernio__posts_publish_now"), "pide"],
  [mcp("mcp__zernio__posts_delete", { id: "1" }), "pide"],
  [mcp("mcp__zernio__posts_retry_all_failed"), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__support_ask", { question: "¿por qué falla?" }), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__support_assistant_get_support_answer"), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__feedback_submit_feedback"), "pide"],
  [mcp("mcp__zernio__messages_send_inbox_message"), "pide"],
  [mcp("mcp__zernio__comments_reply_to_inbox_post"), "pide"],
  [mcp("mcp__zernio__posts_schedule"), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__schedule_post"), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__posts_bulk_upload"), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__comments_hide"), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__ad_campaigns_pause"), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__whatsapp_broadcast"), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__calls_start"), "pide", "zernio-escribe"],
  [mcp("mcp__zernio__email_schedule"), "pide", "zernio-escribe"],
  [mcp("mcp__plugin_x_zernio__profiles_create"), "pide"],
  // Zernio: despachador. Solo cuenta el «name» de primer nivel.
  [mcp("mcp__zernio__call_tool", { name: "posts_list", arguments: { platform: "linkedin" } }), "pasa"],
  [mcp("mcp__zernio__call_tool", { name: "analytics_get_daily_metrics", arguments: {} }), "pasa"],
  [mcp("mcp__zernio__call_tool", { name: "posts_create", arguments: { text: "hola" } }), "pide"],
  [mcp("mcp__zernio__call_tool", { name: "posts_publish_now", arguments: { text: "hola", tool: "get" } }), "pide", "zernio-despachador"],
  [mcp("mcp__zernio__call_tool", { name: "profiles_create", arguments: { name: "list" } }), "pide", "zernio-despachador"],
  [mcp("mcp__zernio__call_tool", { arguments: { x: 1 }, name: "posts_list" }), "pide", "zernio-despachador"],
  [mcp("mcp__zernio__call_tool", { name: "support_ask", arguments: {} }), "pide", "zernio-despachador"],
  // Conectores y despachadores de LinkedIn.
  [mcp("mcp__linkedin__post", { text: "hola" }), "pide", "linkedin-mcp-escribe"],
  [mcp("mcp__linkedin-mcp__createPost", { text: "hola" }), "pide", "linkedin-mcp-escribe"],
  [mcp("mcp__linkedin__get_profile", {}), "pasa"],
  [mcp("mcp__linkedin__getPosts", {}), "pasa"],
  [mcp("mcp__claude_ai_Composio_MCP__COMPOSIO_MULTI_EXECUTE_TOOL", { tools: [{ tool_slug: "LINKEDIN_CREATE_LINKED_IN_POST", arguments: { commentary: "hola" } }] }), "pide", "linkedin-despachador"],
  [mcp("mcp__claude_ai_Composio_MCP__COMPOSIO_MULTI_EXECUTE_TOOL", { tools: [{ tool_slug: "LINKEDIN_DELETE_POST", arguments: {} }] }), "pide", "linkedin-despachador"],
  [mcp("mcp__claude_ai_Composio_MCP__COMPOSIO_MULTI_EXECUTE_TOOL", { tools: [{ tool_slug: "LINKEDIN_GET_MY_INFO", arguments: {} }] }), "pasa"],
  [mcp("mcp__claude_ai_Composio_MCP__COMPOSIO_PROXY_EXECUTE", { endpoint: "https://api.linkedin.com/rest/posts", method: "POST" }), "pide", "linkedin-despachador"],
  [mcp("mcp__claude_ai_Composio_MCP__COMPOSIO_PROXY_EXECUTE", { endpoint: "https://api.linkedin.com/v2/userinfo", method: "GET" }), "pasa"],
  [mcp("mcp__proxycurl__person_lookup", { linkedin_profile: "ana-lopez" }), "niega", "linkedin-scraper-mcp"],
  [mcp("mcp__apify__call-actor", { actor: "x/linkedin-profile-scraper", input: { url: "https://www.linkedin.com/in/ana" } }), "niega"],
  // Zernio versión 2, también cuando el conector viene de la cuenta de Claude.
  ...["mcp__zernio__", "mcp__claude_ai_Zernio__", "mcp__claude_ai_Zernio_MCP__"].flatMap((z) => [
    ...["list_posts", "get_post_metrics", "list_post_comments", "search_operations", "get_media_upload_link"].map((n) => [mcp(z + n, {}), "pasa"]),
    ...["create_post", "delete_post", "support_ask", "open_managed_ad_account"].map((n) => [mcp(z + n, { body: {} }), "pide", "zernio-escribe"]),
    ...["create_comment_reply", "send_message"].map((n) => [mcp(z + n, { body: {} }), "pide"]),
    ...["listOperations", "listAccountHealth", "getInsightsMetrics", "list_account_destinations", "validatePost"]
      .map((operation_id) => [mcp(`${z}call_operation`, { operation_id, arguments: {} }), "pasa"]),
    ...["createPost", "likePost", "updateComment", "createExternalPostsSync", "deletePost"]
      .map((operation_id) => [mcp(`${z}call_operation`, { operation_id, arguments: { operation_id: "listPosts" } }), "pide", "zernio-despachador"]),
    [mcp(`${z}call_operation`, { arguments: {}, operation_id: "listPosts" }), "pide", "zernio-despachador"],
    [mcp(`${z}call_operation`, {}), "pide", "zernio-despachador"],
  ]),
  // El programa de terminal de Zernio y su dirección MCP.
  [bash("zernio posts:create --text hola"), "pide", "zernio-cli-escribe"],
  [bash("npx @zernio/cli posts:delete 1"), "pide", "zernio-cli-escribe"],
  [bash("zernio inbox:send"), "pide", "zernio-cli-escribe"],
  [bash("zernio posts:list"), "pasa"],
  [bash("curl https://mcp.zernio.com/v2/mcp -d '{}'"), "pide", "zernio-api-escribe"],
  // API de Zernio por terminal (v1 y v2).
  [bash("curl -X POST https://api.zernio.com/v2/posts -d '{\"text\":\"hola\"}'"), "pide", "zernio-api-escribe"],
  [bash("curl -X DELETE https://api.zernio.com/v2/posts/123"), "pide", "zernio-api-escribe"],
  [bash("curl -X POST https://zernio.com/api/v1/posts -d '{}'"), "pide", "zernio-api-escribe"],
  [bash("curl https://api.zernio.com/v2/posts"), "pasa"],
  // API oficial de LinkedIn: leer pasa, escribir pide.
  [bash("curl -H 'Authorization: Bearer $T' https://api.linkedin.com/v2/userinfo"), "pasa"],
  [bash("curl -X POST https://api.linkedin.com/rest/posts -d @post.json"), "pide", "linkedin-api-escribe"],
  // Bajar páginas, API interna, librerías no oficiales: se niega.
  [bash("curl -s https://www.linkedin.com/in/ana-lopez"), "niega", "linkedin-bajar-paginas"],
  [bash("wget https://lnkd.in/abc"), "niega", "linkedin-bajar-paginas"],
  [bash("curl https://www.linkedin.com/voyager/api/me"), "niega", "linkedin-api-interna"],
  [bash("pip install linkedin-api"), "niega", "linkedin-librerias-no-oficiales"],
  [bash("python3 -c \"import requests; print(requests.get('https://www.linkedin.com/in/x').text)\""), "niega", "linkedin-bajar-paginas-interprete"],
  [bash("node -e \"fetch('https://www.linkedin.com/in/x').then(r=>r.text())\""), "niega", "linkedin-bajar-paginas-interprete"],
  [bash("ruby -e \"require 'open-uri'; puts URI.open('https://www.linkedin.com/company/acme').read\""), "niega", "linkedin-bajar-paginas-interprete"],
  [bash("php -r \"echo file_get_contents('https://www.linkedin.com/posts/ana_123');\""), "niega", "linkedin-bajar-paginas-interprete"],
  [bash("deno eval \"await fetch('https://www.linkedin.com/feed/')\""), "niega", "linkedin-bajar-paginas-interprete"],
  // Control de pantalla y scripts raspadores propios: se niega.
  [mcp("mcp__computer-use__open", { url: "https://www.linkedin.com/in/x" }), "niega", "linkedin-control-pantalla"],
  [mcp("mcp__desktop-control__navigate", { url: "mx.linkedin.com/in/x" }), "niega", "linkedin-control-pantalla"],
  [mcp("mcp__computer-use__screenshot", {}), "pasa"],
  [bash("python3 scrape.py --url https://www.linkedin.com/in/x"), "niega", "linkedin-script-raspador"],
  [bash("./crawler.sh lnkd.in/abc"), "niega", "linkedin-script-raspador"],
  [bash("git commit -m 'docs: nada de scraping en linkedin.com'"), "pasa"],
  [bash("node skills/auditoria/scripts/analizar.mjs --datos d.xlsx --asignar \"https://www.linkedin.com/feed/update/urn:li:activity:1=pieza\""), "pasa"],
  // Lo normal del plugin pasa: un script local con un texto que menciona un perfil no baja nada.
  [bash("node skills/post/scripts/revisar-post.mjs trabajo/2026-12-12-post/borrador.md"), "pasa"],
  [bash("node revisar-mensaje.mjs --texto 'te vi en linkedin.com/in/ana'"), "pasa"],
  // Escribir código: librerías no oficiales y bajar páginas se niegan; un .md que lo explica pasa.
  [escribe("/p/raspar.py", "from linkedin_api import Linkedin\napi = Linkedin(u, p)\n"), "niega", "linkedin-librerias-codigo"],
  [escribe("/p/raspar.js", "const L = require('linkedin-private-api');\n"), "niega", "linkedin-librerias-codigo"],
  [escribe("/p/requirements.txt", "requests\nlinkedin-api==2.0\n"), "niega", "linkedin-librerias-codigo"],
  [escribe("/p/bajar.py", "import requests\nrequests.get('https://www.linkedin.com/in/x')\n"), "niega", "linkedin-librerias-codigo"],
  [escribe("/p/notas.md", "No uses from linkedin_api import Linkedin: va contra el acuerdo.\n"), "pasa"],
  [escribe("/p/trabajo/2026-12-12-post/ficha.json", "{\"url\":\"https://www.linkedin.com/posts/ana_123\"}\n"), "pasa"],
];

for (const [entrada, esperada, regla] of CASOS) {
  const nombre = entrada.tool_name === "Bash" ? entrada.tool_input.command : `${entrada.tool_name} ${JSON.stringify(entrada.tool_input)}`;
  test(`${esperada}${regla ? ` [${regla}]` : ""}: ${nombre.slice(0, 110)}`, () => {
    const d = decidir(entrada, { reglas, env: ENV });
    assert.equal(d.decision, esperada, d.motivo ?? "pasó");
    if (regla) assert.equal(d.regla, regla, d.motivo);
  });
}

test("lo que pide aprobación se niega en bypassPermissions y dontAsk", () => {
  for (const [entrada, esperada] of CASOS) {
    if (esperada !== "pide") continue;
    for (const modo of ["bypassPermissions", "dontAsk"]) {
      const d = decidir({ ...entrada, permission_mode: modo }, { reglas, env: ENV });
      assert.equal(d.decision, "niega", `${entrada.tool_name} en ${modo}`);
    }
  }
});

test("todas las reglas compilan y cada regla de LinkedIn o Zernio tiene al menos un caso que la dispara", () => {
  assert.deepEqual(reglas.errores, []);
  const disparadas = new Set(CASOS.map(([e]) => decidir(e, { reglas, env: ENV }).regla).filter(Boolean));
  for (const r of [...reglas.pedir_si, ...reglas.negar_siempre]) {
    if (!/linkedin|zernio/.test(r.id)) continue;
    if (r.id === "linkedin-api-interna-codigo") continue; // la prueba el bloque de abajo
    assert.ok(disparadas.has(r.id), `ningún caso dispara ${r.id}`);
  }
  assert.equal(decidir(escribe("/p/x.py", "cookies = {'li_at': token}\n"), { reglas, env: ENV }).regla, "linkedin-api-interna-codigo");
});

test("la guardia acepta reglas de tipo web (URL de WebFetch), como dice su cabecera", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guardia-web-"));
  try {
    const ruta = path.join(dir, "reglas.json");
    fs.writeFileSync(ruta, JSON.stringify({ nombre: "t", negar_siempre: [{ id: "li-web", tipo: "web", patron: "linkedin\\.com/in/", motivo: "no" }], pedir_si: [] }));
    const r = cargarReglas(ruta);
    assert.deepEqual(r.errores, []);
    assert.equal(decidir({ tool_name: "WebFetch", tool_input: { url: "https://www.linkedin.com/in/x" }, permission_mode: "default" }, { reglas: r, env: ENV }).decision, "niega");
    assert.equal(decidir({ tool_name: "WebFetch", tool_input: { url: "https://ejemplo.com" }, permission_mode: "default" }, { reglas: r, env: ENV }).decision, "pasa");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

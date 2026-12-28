<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Conectores y llaves

Un conector (servidor MCP: un programa que le da a Claude herramientas para leer o hacer cosas en otro servicio) es
opcional. El agente funciona sin ninguno: los datos entran porque la persona los pega o exporta.

## Cómo entran los datos (en este orden de preferencia)
1. **Lo pega o exporta la persona** (un CSV, una captura, un texto). Gratis, sin llaves. Recomiéndalo para el primer
   agente.
2. **Un conector que ella conecta** con su cuenta (MCP). Cómodo para leer métricas cada semana.
3. **Una API oficial con su propia llave.** Solo si el conector no existe.

Nunca: scraping (un robot que abre la página y copia datos). Ni de LinkedIn ni de ningún otro sitio.

## Los conectores de LinkedIn
No existe un conector oficial de LinkedIn para publicar desde Claude Code: no lo inventes. LinkedIn prohíbe en su
acuerdo de usuario el scraping y la automatización del sitio, así que tampoco hay «conector» que entre con tu sesión.

| Conector | Qué lee o hace | ¿Escribe? | Tipo | URL oficial | Variable | De dónde sale la llave |
|---|---|---|---|---|---|---|
| **Zernio** (recomendado para conectar; opcional) | Programa posts de LinkedIn (texto, imagen, documento PDF con título, primer comentario), lee estadísticas y comentarios (en un perfil personal, los de cada post que salió por Zernio; en una página de empresa, los de todos). No lee mensajes privados: LinkedIn no los da a otras apps | Sí: programar, publicar, responder. Siempre espera tu «sí» y la guardia lo frena | `http` | `https://mcp.zernio.com/v2/mcp` | ninguna si inicias sesión; `ZERNIO_API_KEY` si prefieres llave | `https://zernio.com/dashboard/api-keys` |

### Dos formas de conectarlo (elige una, nunca las dos)
**A. Desde su cuenta de Claude (la recomendada).** Sirve en la app y en la terminal, sin archivos ni llaves:
1. Abre su cuenta de Zernio y conecta ahí su LinkedIn.
2. Abre este enlace con la misma cuenta de Claude que usa en Claude Code; el nombre y la dirección ya vienen puestos:
   https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Zernio&connectorUrl=https%3A%2F%2Fmcp.zernio.com%2Fv2%2Fmcp
   Clic en Continue, luego en Add, y en la pantalla de Zernio, Authorize.
3. Al terminar la entrevista y la instalación, cierra Claude Code y lo abre otra vez en su carpeta. Si lo cierra antes,
   no pasa nada: `empezar` retoma donde se quedó.

En este caso **no** escribas `mcpServers`: deja ese campo fuera de `respuestas.json` y pon en `CONECTORES` «Zernio, desde
tu cuenta de Claude» (sin decir que ya está conectado si todavía no ves sus herramientas). Las herramientas llegan con un nombre como `mcp__claude_ai_Zernio…__list_posts`
y la guardia las reconoce igual. Si no aparecen: que `/mcp` lo muestre, que las dos cuentas sean la misma y que no
haya una `ANTHROPIC_API_KEY` activa (con llave, Claude Code no carga los conectores de la cuenta).

Si su plan de Claude es Team o Enterprise, primero un Owner (dueño) de la organización agrega el conector y después
ella lo conecta con su cuenta. Si no se puede, usa la forma B.

**B. En el proyecto, con `.mcp.json`.** Si la forma A no le sirve, o si quiere que solo viva en esta carpeta.
Va en `respuestas.json` → `mcpServers`. Sin llave (Claude Code te abre el
navegador para iniciar sesión con `/mcp`; no hay llave que cuidar):
```json
{ "zernio": { "type": "http", "url": "https://mcp.zernio.com/v2/mcp" } }
```
Con llave, para corridas programadas o sin navegador:
```json
{ "zernio": { "type": "http", "url": "https://mcp.zernio.com/v2/mcp", "headers": { "Authorization": "Bearer ${ZERNIO_API_KEY}" } } }
```

Lo que sabes de Zernio (comprobado en su documentación el 2026-12-28; vuelve a mirarlo si pasó mucho tiempo):
- Usa solo la dirección v2 de arriba: la versión 1 de su API deja de tener soporte el 7 de marzo de 2027.
- Costo: las primeras 2 cuentas conectadas no se cobran y desde la tercera cobra por mes (visto el 2026-12-28 en
  `https://zernio.com/pricing`; di que lo confirme ahí).
- La versión 2 nombra sus herramientas `list_posts`, `create_post`, `get_post_metrics`, `list_post_comments`; la 1 las
  nombra `posts_list`, `posts_create`. Lo que no está en la lista se busca con `search_operations` y se corre con
  `call_operation` (`operation_id` y `arguments`). No fijes nombres: míralos en la sesión.
- Para subir un archivo de la computadora: `create_media_upload_link` da un enlace de 30 minutos; la persona suelta ahí
  el archivo y `get_media_upload_link` devuelve la dirección que va en el post.
- En un post de LinkedIn, el título del PDF va en `platformOptions.documentTitle` y el primer comentario en
  `platformOptions.firstComment`.
- Un post que la persona subió a mano en su perfil personal se puede importar por su enlace
  (`createExternalPostsSync` con `url`): trae sus números, sin texto. De uno en uno, y la guardia pregunta.
- LinkedIn rechaza un post repetido, aunque el primero sea de hace semanas.
- Las skills no escriben nombres de herramientas de Zernio a fuego: buscan entre las herramientas del conector la que
  programa un post (`create_post` en la versión 2), primero validan o previsualizan y nunca usan «publicar ahora» sin
  que la persona lo pida así.

## Cómo sugerir Zernio
Antes de sugerirlo, mira si ya hay herramientas con «zernio» en el nombre en esta sesión. Si las hay, ya está
conectado: dilo, no lo sugieras, no escribas `mcpServers` y pon en `CONECTORES` «Zernio, desde tu cuenta de
Claude» (si viene del `.mcp.json` que ya estaba en la carpeta, «Zernio, conectado en este proyecto»). Si dice que sí quiere conectarlo, dale los pasos de la
forma A. La entrevista sigue aunque todavía no lo tenga.

Zernio es la forma recomendada de conectar LinkedIn (programar, leer estadísticas y comentarios). Sugiérelo **una vez**
en la pregunta de conectores de la entrevista, y otra solo si más adelante quiere programar, publicar o leer métricas
y no tiene conector. Nunca es requisito: en el mismo mensaje ofrece el camino sin conector (pegar o exportar).
Di, tal cual: «Si todavía no tienes cuenta de Zernio, puedes abrirla con el link de Enrique, el creador de esta
herramienta: https://zernio.link/enrique-rocha». No prometas descuentos, precios ni beneficios. Precio,
documentación, llaves y la dirección del conector siguen en zernio.com y mcp.zernio.com.

Otros conectores de tu cuenta de Claude (Google Drive, Sheets, Calendar) tampoco van en `.mcp.json`. Si ya los tienes
conectados en tu cuenta, el agente puede leer tu export desde ahí; aquí no se configuran.

Nunca, aunque los ofrezca un tercero: scrapers de LinkedIn, librerías no oficiales que entran con tu sesión, ni la
cookie de sesión de LinkedIn. La guardia los niega por código.

## Cómo se escribe en `respuestas.json`
La clave `mcpServers` va igual que en `.mcp.json`. Reglas que el instalador comprueba por código:
- Cada servidor con `"type"` explícito: `"http"`, `"sse"` o `"stdio"`.
- `http`/`sse` con `"url"` que empieza con `https://`. `stdio` con `"command"`.
- Todo valor en `env` y `headers` lleva `${VARIABLE}`, nunca la llave escrita.
- Si algo en las respuestas parece una llave real, el instalador se niega.

```json
{
  "mcpServers": {
    "ejemplo-http": {
      "type": "http",
      "url": "https://mcp.ejemplo.com/mcp",
      "headers": { "Authorization": "Bearer ${EJEMPLO_API_KEY}" }
    },
    "ejemplo-local": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "paquete-oficial-del-servicio"],
      "env": { "EJEMPLO_TOKEN": "${EJEMPLO_TOKEN}" }
    }
  }
}
```
El instalador agrega a `env.example` cada variable que encuentra (vacía y comentada). La persona copia `env.example`
como `.env` y pone sus llaves ella misma, fuera del chat.

## Lo que dices al ofrecer un conector
- Qué va a poder leer o hacer el agente, en una línea.
- Si puede escribir (publicar, mandar), que eso siempre espera su «sí» y la guardia lo frena si no.
- Cuánto cuesta, solo si lo sabes con fuente y fecha; si no, `s/d` (sin dato) y dónde consultarlo.
- Dónde saca la llave (página oficial) y que la pone en `.env`, nunca en el chat.

## Si la persona pega una llave en el chat
No la repitas. Dile que la cambie en su servicio hoy mismo, que la nueva va solo en `.env`, y sigue sin usarla.

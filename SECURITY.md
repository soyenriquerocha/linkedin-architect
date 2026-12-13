# Seguridad

## Cómo reportar un problema
Si encuentras una falla de seguridad (por ejemplo, una forma de que el agente publique, mande mensajes o gaste sin tu
«sí», o de que lea tu `.env`), **no abras un issue público**. Usa el reporte privado de GitHub:
pestaña **Security → Report a vulnerability** en
[github.com/soyenriquerocha/linkedin-architect](https://github.com/soyenriquerocha/linkedin-architect/security/advisories/new).

Incluye qué escribiste, qué pasó y qué esperabas. Nunca mandes llaves reales: si una se filtró, cámbiala primero en su
servicio. Te respondo en cuanto pueda y te aviso cuando salga el arreglo.

## Qué protege la guardia
La guardia (`scripts/guardia.mjs`) es un hook (un programa que corre antes de cada acción de Claude) que viene con el
plugin. Hace esto:

- **Pide aprobación** antes de cualquier acción con efecto afuera: publicar, mandar mensajes, gastar dinero o
  créditos, desplegar, y en LinkedIn: en Zernio, todo lo que no sea una herramienta de lectura (programar, publicar,
  cambiar, borrar, responder, mandar, y su soporte de pago), también por su despachador `call_tool` y por su API v1 o
  v2; los conectores que escriben en LinkedIn y los despachadores genéricos que mandan a LinkedIn una acción que
  escribe; y escribir en la API oficial de LinkedIn. Claude Code te muestra la pregunta y tú decides.
- **Se niega siempre**, aunque digas «sí»: abrir LinkedIn con un navegador automático (Playwright, Puppeteer,
  Selenium, Chrome sin ventana), pedir páginas de LinkedIn por terminal con `curl`, `wget` y similares o con un
  intérprete (Python, Node, Ruby, PHP, Deno) que las baje, usar su API interna o la cookie de tu sesión, instalar
  librerías no oficiales que entran con tu sesión, escribir código que las importe o que baje páginas de LinkedIn, y
  usar scrapers de terceros sobre LinkedIn por conector. El acuerdo de usuario de LinkedIn lo prohíbe y tu cuenta
  puede salir restringida. Son patrones de texto: atrapan los casos comunes, no cualquier forma imaginable de
  hacerlo; por eso las skills y `CLAUDE.md` también lo prohíben.
- **Se niega** a esas acciones cuando Claude corre sin supervisión: en modo `bypassPermissions` o `dontAsk`, o con
  `claude -p`. Ahí no hay nadie para decir «sí», así que la respuesta es no.
- **Protege tus llaves**: frena lecturas de `.env` y búsquedas amplias que lo incluirían.

Las reglas exactas de este plugin están en `scripts/guardia-reglas.json`.

## Qué no protege
- Lo que apruebas tú: si dices «sí», la acción pasa.
- Las skills copiadas con `exportar`: sin el plugin no corre la guardia del plugin. La carpeta que arma `empezar` trae
  su propia copia en `.claude/hooks/`, registrada en `.claude/settings.json`.
- `WebFetch`, `WebSearch` y el control de pantalla integrado: la guardia mira `Bash`, las herramientas de escritura y
  los conectores (`mcp__*`). Entre los conectores sí niega los de control de pantalla, escritorio o navegador cuando
  van a LinkedIn, y en `Bash` los programas raspadores propios (`scrape.py`, `crawler.sh`) con una URL de LinkedIn.
  La carpeta que arma `empezar` niega `WebFetch` a linkedin.com, www.linkedin.com, los subdominios de país de LATAM,
  España, Brasil, Portugal, Reino Unido y Canadá, y lnkd.in en `.claude/settings.json`. Fuera de eso (plugin solo,
  `WebSearch`, otro subdominio, un programa con otro nombre) la barrera son las reglas de las skills y de
  `CLAUDE.md`, que prohíben abrir LinkedIn.
- El navegador de verdad manejado desde la terminal: `open -a 'Google Chrome' https://www.linkedin.com/…` seguido de
  `osascript` (AppleScript) que lee la página pasa sin preguntar. La guardia no reconoce ese camino; ahí también
  cuidan las reglas de las skills y de `CLAUDE.md`.
- Tu cuenta, tu computadora o los servicios que conectes: cuida tus llaves y usa permisos mínimos en cada servicio.

## Versiones con soporte
Solo la última versión publicada recibe arreglos de seguridad. Actualiza con
`claude plugin update linkedin-architect@linkedin-architect`.

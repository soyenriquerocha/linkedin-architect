# Cambios

Todo cambio que notes va aquí, en español y en palabras simples. Formato:
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/), versiones [semver](https://semver.org/lang/es/).

## [Sin publicar]

## [1.1.0] · 2026-12-28

### Agregado
- Conectar Zernio ya no pide terminal: `empezar` te da un enlace que lo agrega a tu cuenta de Claude y no escribe nada
  en tu carpeta. Si ya lo tienes conectado, lo nota y no te lo vuelve a ofrecer.

### Cambiado
- La entrevista recomienda conectar Zernio, y sigues sin él si prefieres esperar.
- `evolucionar` también lee tus números cuando Zernio viene de tu cuenta de Claude; antes solo miraba `.mcp.json`.
- La guardia entiende la versión 2 de Zernio: ya no frena lo que solo lee por `call_operation`; lo que
  escribe, siempre pregunta. También pregunta por el programa de terminal de Zernio.

### Arreglado
- `bandeja` ya no ofrece leer tus mensajes con Zernio: LinkedIn no los da a otras apps.
- `responder`, `auditoria` y `evolucionar` avisan qué posts alcanza a ver Zernio en un perfil personal.
- `post` y `carrusel-pdf` dicen dónde van la hora, el primer comentario y el título del PDF.

## [1.0.3] · 2026-12-25

### Cambiado
- `auditoria`: cruza los posts del libro TOP POSTS (solo URL y fecha) con sus fichas por URL, o por fecha cuando ese
  día hay un solo post y una sola ficha (y te pide confirmarlo); lista los posts sin ficha para que digas a cuál
  pieza van (`--asignar`), usa la hora de la ficha para la franja y guarda la URL en la ficha con tu «sí».
- `post` y `carrusel-pdf`: al publicar te piden el enlace y la hora reales y los guardan en la ficha.
- `plan-semanal`: la ronda de comentarios reparte a tu círculo entre los 5 días; con 9 personas ya no pide más.
- `empezar`: si tu proyecto ya tiene `.claude/settings.json`, lo combina en vez de pisarlo.
- La guardia niega conectores de control de pantalla y scripts raspadores sobre LinkedIn, y la copia del proyecto
  acepta su propia ruta en `--revisar`.

### Arreglado
- La guardia ya no frena una búsqueda en tu código cuando la frase termina en espacio (`grep -rn "def " src/`): la
  confundía con buscar en toda la carpeta. Lo que toca tu archivo de llaves se sigue frenando.
- `humanizar`: quitar una frase que era todo un inciso ya no deja «— —» ni «()»; la huella descarta textos repetidos
  y muestra los giros con tildes. `trocear` sale con 1 ante una fuente vacía; `revisar-post` no cuenta «#1» como
  hashtag. `comentar` ya no guarda nombres de terceros en la bitácora.
- Al instalar desde un clon de GitHub ya llega `memoria/circulo.md`: la plantilla guarda su ignore como `gitignore`
  (sin punto) y `empezar` lo escribe como `.gitignore` en tu carpeta.
- `auditoria`: dice cuándo un `--asignar` no tuvo efecto; pasa a tu hora local (`--zona`) las horas de las fichas que
  vienen con zona; y ofrece las fichas de un lote redactado antes del primer post.
- `humanizar`: una frase de relleno que es toda la oración, unas comillas o una viñeta ya no se borra a medias; va a
  «Por reescribir».
- `empezar`: el plan avisa de los `allow` amplios y del modo `dontAsk` que conserva, y no promete anotar ESTADO.md
  cuando no hay nada nuevo.
- `plan-semanal`: los nombres de tu círculo ya no van en `plan.json`; la ronda se escribe aparte en `ronda.json` y
  `ronda.md`, que el `.gitignore` de tu carpeta deja fuera (así `plan.json` puede subir a GitHub para `/schedule`).
- `auditoria`: el cruce por URL ya no se confunde cuando el enlace para compartir dice «share-5» o «activity-2» antes
  del número del post, y el cruce por fecha o por texto salta las fichas descartadas.
- `empezar`: el instalador rechaza una meta, un tipo de cuenta o una zona horaria que los scripts no entienden; si
  decides conservar permisos amplios de tu `settings.json`, queda anotado en el brief y el revisor lo da como aviso.
- La guardia vuelve a ser la misma del molde: acepta reglas `web`, como ya decía su cabecera.

## [1.0.2] · 2026-12-13

### Cambiado
- Portada nueva con el estilo de tododeia: el nombre del producto en grande («LinkedIn Architect»), el color
  de la herramienta, los íconos 3D y el monito de tododeia. Una sola portada sirve para tema claro y oscuro, con versión
  quieta para quien pidió menos movimiento.
- El README ahora explica con imágenes: la conversación de ejemplo, cómo funciona en 5 pasos, la carpeta que te arma,
  las skills en tarjetas y qué hace la guardia. El texto original sigue ahí, plegado debajo de cada imagen.
- `assets/social-preview.png` nuevo, a partir de la portada.

## [1.0.1] · 2026-12-12

### Agregado
- El agente sugiere Zernio (con el link de Enrique) para conectar la plataforma: una vez al elegir conectores en
  `empezar`, y otra solo si quieres programar, publicar o leer métricas sin conector. Es opcional; pegar o exportar
  sigue sirviendo igual.

## [1.0.0] · 2026-12-12

### Agregado
- `empezar`: te entrevista (máximo 3 preguntas por mensaje) y arma en tu proyecto tu agente de LinkedIn: `CLAUDE.md`,
  memoria con tu voz, marca, metas, pilares y pruebas, reglas, los subagentes estratega y editor-de-voz y permisos
  sanos. Si pegas textos tuyos, mide tu voz y la guarda. Primero te muestra el plan y
  escribe solo con tu «sí».
- `evolucionar`: lee la bitácora, la última auditoría y lo que corriges a mano en los borradores, te propone cambios a
  la memoria del agente (aprendizajes, léxico personal, huella de voz) y los aplica con tu «sí». Incluye una plantilla para programarlo cada semana.
- `exportar`: copia las skills a tu proyecto para usarlas sin el plugin.
- `post`: de una idea a un post con 3 arranques para elegir, medido y humanizado.
- `comentar`: comentarios cortos para posts de otras personas, con 6 jugadas y la ronda del día.
- `responder`: ordena los comentarios de tus posts y redacta cada respuesta.
- `perfil`: califica tu perfil en 10 puntos de revisión y reescribe lo que más pierde.
- `plan-semanal`: días, horas, temas y ronda de comentarios, calculados con tu ritmo y tu historial.
- `carrusel-pdf`: escribe las láminas y genera el PDF 1080×1350 sin programas extra.
- `reciclar`: saca posts de transcripciones y artículos, con citas comprobadas por código.
- `mensajes`: nota de invitación, primer mensaje y un seguimiento, con conteo de caracteres.
- `bandeja`: ordena tu bandeja, marca plantillas y posibles estafas, y contesta lo que vale.
- `auditoria`: lee tu export (.xlsx o .csv) y te dice qué repetir, qué dejar y qué probar. Entiende el libro de
  estadísticas de un perfil personal (une las dos tablas de TOP POSTS por URL), deduce si las fechas son día/mes o
  mes/día, y se detiene en vez de adivinar ante totales por día, encabezados repetidos o fechas mezcladas.
- `humanizar`: limpia y mide el texto con seis señales y un léxico en español; aprende tus palabras.
- Subagentes `estratega` y `editor-de-voz`, con memoria propia del proyecto.
- La guardia: pide tu aprobación antes de publicar, mandar o gastar, y se niega si Claude corre sin supervisión. Niega
  siempre el scraping de LinkedIn, su API interna y la cookie de tu sesión. En Zernio solo pasan sin preguntar las
  herramientas de lectura.
- La carpeta del agente trae su propia copia de la guardia en `.claude/hooks/`, así sigue protegida aunque uses las
  skills sin el plugin.
- Pruebas de cada script y de la guardia (`node --test tests/`) y 44 evals: cuándo se dispara cada skill, cuándo no y
  la calidad de lo que entrega.
- README en español y en inglés, con heroes animados y estáticos para tema claro y oscuro.

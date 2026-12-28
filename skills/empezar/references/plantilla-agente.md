<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Lo que se escribe en el proyecto

## Contenido
- [El árbol](#el-árbol)
- [Cada archivo](#cada-archivo)
- [Respuestas](#respuestas)
- [Qué hace el instalador con lo que ya existe](#qué-hace-el-instalador-con-lo-que-ya-existe)
- [Errores que tumban el agente](#errores-que-tumban-el-agente)

## El árbol
La plantilla está en `plantilla-agente/` del plugin. El instalador la copia al proyecto y rellena los campos
`«CAMPO»` con `.arquitecto/respuestas.json`.
```
CLAUDE.md                          quién es, qué hace, reglas, @memoria/…, qué skills usar y cuándo (< 200 líneas)
.claude/agents/estratega.md        planea la semana: memory: project, tools mínimos, model y effort
.claude/agents/editor-de-voz.md    segunda lectura de un texto contra tu voz, con las mismas reglas
.claude/rules/trabajo.md           reglas que se cargan solo al tocar trabajo/** (paths:): recibo, ficha, topes
.claude/rules/terceros.md          reglas para datos de otras personas (círculo, mensajes, bandeja, comentarios)
.claude/hooks/guardia.mjs          la guardia, copia de la del plugin, para que siga protegiendo sin él
.claude/settings.json              valores sanos: niega leer .env, pide permiso para push y curl, sin bypass
.mcp.json                          solo si eligió un conector para el proyecto; llaves como ${VAR}; type explícito
memoria/voz.md marca.md metas.md bitacora.md aprendizajes.md
memoria/pilares.md pruebas.md circulo.md lexico.json
memoria/huella.json                solo si pegó textos suyos; lo escribe huella.mjs (paso 4b)
trabajo/                           cada entrega en trabajo/<AAAA-MM-DD>-<pieza>/ con su recibo.md
ESTADO.md                          Estado · Qué se hizo · Qué sigue · Decisiones
env.example                        vacío y comentado: de dónde sale cada llave
.gitignore                         .env fuera de git (en la plantilla se llama «gitignore», sin punto)
```

## Cada archivo
- **`CLAUDE.md`**: lo lee Claude cada vez que se abre la carpeta. Importa con `@memoria/voz.md`, `@memoria/marca.md`,
  `@memoria/metas.md` y `@memoria/aprendizajes.md` (un `@ruta` mete ese archivo entero en el contexto). La bitácora
  **no** se importa: crece cada semana y llenaría el contexto; se lee cuando hace falta.
- **`.claude/agents/estratega.md`** y **`editor-de-voz.md`**: subagentes con `memory: project` (recuerdan entre
  sesiones dentro de este proyecto, en `.claude/agent-memory/<nombre>/`), solo las herramientas que necesitan (sin
  `Bash`) y `model`/`effort` escritos, para que no dependan del valor por defecto.
- **`.claude/rules/terceros.md`**: se carga al tocar `memoria/circulo.md` o las carpetas de mensajes, bandeja,
  comentarios y respuestas. Dice qué se guarda de otras personas (poco) y que todo se manda a mano.
- **`.claude/rules/trabajo.md`**: con `paths: ["trabajo/**"]` en el encabezado, Claude solo lo carga cuando toca un
  archivo de `trabajo/`. Ahí vive el formato del recibo.
- **`.claude/settings.json`**: registra la copia de la guardia (`.claude/hooks/guardia.mjs`, un programa que revisa
  cada acción antes de que pase), así la carpeta sigue protegida aunque se use sin el plugin. Correr dos veces la
  misma guardia (la del plugin y esta) no hace daño. Además pone valores sanos: modo normal, el modo
  «saltarse permisos» apagado, `.env` negado y permiso explícito para `git push` y `curl`. Nunca `allow` amplios
  (`Bash(*)`, `Write(*)`) ni `bypassPermissions`.
- **`.mcp.json`**: solo si eligió un conector para el proyecto (no si Zernio viene de su cuenta de Claude). Ver [conectores.md](conectores.md).
- **`memoria/`**: la memoria del agente. `voz` (cómo suena), `marca` (qué es el negocio), `metas` (qué empuja y cómo
  se mide, y el ritmo), `bitacora` (qué se hizo y cómo le fue), `aprendizajes` (lo que ya sabemos, con evidencia),
  `pilares` (los 2 a 4 temas y los ya tratados), `pruebas` (hechos con número y su recibo: el único lugar del que
  salen números), `circulo` (con quién conversar; lo llena la persona) y `lexico.json` (palabras que siempre cambia;
  lo propone `evolucionar`).
- **`trabajo/`**: las entregas. Empieza vacío (`.gitkeep` es un archivo vacío para que git guarde la carpeta).
- **`ESTADO.md`**: dónde va el proyecto. El instalador le agrega una línea cada vez que corre.
- **`env.example`**: la lista de llaves sin valores. La persona copia el archivo como `.env` y llena las suyas.

## Respuestas
`.arquitecto/respuestas.json` es un objeto JSON. Cada clave en MAYÚSCULAS rellena su `«CAMPO»`. Texto, número o
sí/no se pegan tal cual; una lista se escribe como renglones «- …». `FECHA` la pone el instalador (hoy). La clave
`mcpServers` (en minúsculas) es opcional y escribe `.mcp.json`.

```json
{
  "NOMBRE": "Mariana",
  "NEGOCIO": "Despacho Contable Mariana",
  "NOMBRE_AGENTE": "el agente de Mariana",
  "IDIOMA": "español",
  "TRATO": "tú",
  "OBJETIVO": "Preparar cada semana mis posts de LinkedIn y mi ronda de comentarios, con mi voz, listos para que yo los revise y los publique.",
  "PUBLICO": "Dueños de pymes en Guadalajara que ya facturan y llevan sus cuentas a medias.",
  "OFERTA": "Contabilidad mensual y declaraciones para pymes.",
  "MARCA_FRASE": "Le explico a dueños de pymes sus números sin tecnicismos.",
  "DIFERENCIA": "Explica con casos de su despacho, sin nombrar clientes (supuesto).",
  "MARCA_NO": "No es una plataforma de facturación ni da asesoría legal (supuesto).",
  "VOZ_TONO": "Cercana, directa, con ejemplos de la vida diaria.",
  "VOZ_SI": ["«vamos a lo práctico»", "ejemplos con la tiendita de la esquina"],
  "VOZ_NO": ["«hackea tus impuestos»", "promesas de ahorro garantizado"],
  "VOZ_EJEMPLOS": ["[FALTA: 2 o 3 posts de Mariana que le gusten]"],
  "REGLAS": ["Todo número sale de memoria/pruebas.md o me lo das tú."],
  "NO_HACER": ["Prometer resultados garantizados.", "Nombrar clientes ni sus cifras sin permiso."],
  "METAS": ["Que más dueños de pymes me escriban por mensaje.", "Publicar 3 veces por semana durante 8 semanas."],
  "META_LINKEDIN": "clientes",
  "TIPO_CUENTA": "perfil personal",
  "HANDLE": "[FALTA: la dirección de tu perfil, linkedin.com/in/…]",
  "PILARES": ["flujo de caja (lo que resuelve)", "cómo trabaja el despacho (su método)", "lo que aprendió en su oficio (su camino)"],
  "POSTS_SEMANA": 3,
  "MINUTOS_COMENTAR": 15,
  "ZONA_HORARIA": "America/Mexico_City",
  "PRUEBAS": ["[FALTA: 3 hechos con número y de dónde salen]"],
  "METRICA_PRINCIPAL": "conversaciones nuevas por mensaje a la semana que empiezan por un post",
  "FRECUENCIA": "cada lunes",
  "FUENTE_METRICAS": "el export de estadísticas de LinkedIn y lo que Mariana cuenta a mano",
  "PUNTO_DE_PARTIDA": "[FALTA: conversaciones de la última semana]",
  "CONECTORES": "Ninguno por ahora. Los datos entran porque Mariana los pega o exporta.",
  "PRIMERA_PIEZA": "el plan de tu primera semana y tu primer post"
}
```
El ejemplo no trae ninguna cifra a propósito: las pruebas y el punto de partida quedan en `[FALTA: …]` hasta que la
persona los dé. `POSTS_SEMANA` y `MINUTOS_COMENTAR` son números de ritmo, no resultados: se pueden suponer y decir.

Si en el plan sale como faltante un campo que no está en la tabla de
[entrevista.md](entrevista.md#de-respuesta-a-campo), la plantilla del plugin quedó a medias: no lo inventes, avísalo
como error del plugin.

## Qué hace el instalador con lo que ya existe
| Caso | Qué hace |
|---|---|
| El archivo no existe | Lo crea |
| Existe y es igual | Nada |
| Existe en `memoria/` o `trabajo/` | **Nada, nunca.** Es de la persona |
| `.gitignore` o `env.example` en la raíz | Agrega solo los renglones que faltan |
| `ESTADO.md` | Lo crea, o le agrega una línea en «Qué se hizo» |
| `.mcp.json` existente | Junta los servidores; los del mismo nombre se reemplazan (con copia) |
| Cualquier otro distinto | Lo pisa, con copia antes en `.respaldo/<fecha-hora>/` |

Se niega si el destino es el plugin, `~`, `~/.claude`, la raíz del disco, hay enlaces simbólicos en el camino, las
respuestas traen algo que parece una llave, o (con `--si`) falta un campo.

## Errores que tumban el agente
Lo mismo que revisa el `revisor`:
1. `CLAUDE.md` de 200 líneas o más, o con un `«CAMPO»` sin rellenar.
2. Un `@memoria/…` que apunta a un archivo que no existe.
3. `settings.json` con `bypassPermissions`, `allow` amplios o sin negar `.env`.
4. `.mcp.json` con una llave escrita en vez de `${VAR}`, o un servidor sin `type`.
5. Falta alguno de los cinco archivos de `memoria/` del núcleo, o `pilares.md` y `pruebas.md`.
6. Reglas que contradicen la entrevista (por ejemplo, de usted cuando pidió de tú).

<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Estructura del post

## El esqueleto
Cuatro piezas y una opcional. Se escriben en este orden, pero se piensan al revés: primero el aterrizaje (qué quieres
que el lector haga o piense distinto), después lo demás.
1. **Arranque** (1 o 2 renglones, 120 caracteres o menos). Lo eliges en el paso 2.
2. **Escena.** Dónde y cuándo pasó, quién estaba. Un solo bloque. Sin escena, el post suena a manual. En
   `encontrar` puede ser el problema del lector en vez de una anécdota.
3. **Desarrollo** en bloques de 280 caracteres o menos (unos 6 renglones en teléfono; más que eso se salta, y es el
   mismo tope que usa `revisar-post.mjs`). Cada bloque hace una sola cosa: da un hecho, explica un paso o muestra
   una consecuencia.
4. **Aterrizaje.** Una frase que diga qué cambia para el lector mañana, en concreto («antes de firmar, pide la
   lista de proveedores críticos»). No es moraleja: es algo que se puede hacer o comprobar.
5. **Invitación** (opcional si el aterrizaje ya invita). Le abre la puerta a quien quiera contestar: una propuesta y,
   si quieres, la pregunta por cómo le fue («Pruébalo en tu próximo cierre. ¿Qué encontraste?»). Una sola pregunta:
   con dos o más, el lector no sabe cuál contestar y no contesta ninguna.
6. **Hashtags** (opcional): 0 a 2, en el último renglón.

## Qué cambia según el trabajo
| Trabajo | El desarrollo lleva | El cierre suele ser |
|---|---|---|
| `encontrar` | pasos o criterios que el lector puede usar hoy, sin conocerte | instrucción («pruébalo con tu próximo cliente») |
| `recordar` | por qué piensas así, qué viste que te llevó ahí, dónde no aplica | pregunta abierta sobre la postura |
| `creer` | el caso con sus números, qué hiciste y qué salió (también lo que salió mal) | pregunta sobre la experiencia del lector |
| `escribir` | a quién le sirve lo que haces, qué cambia para esa persona, cómo se empieza | instrucción suave para escribir (sin presionar) |

## Qué cambia según la talla
- **Corta (350–700):** arranque, 2 o 3 párrafos, cierre. Sirve para una postura o una herramienta pequeña.
- **Media (700–1 400):** el caso completo o una lista de 3 a 5 puntos con su porqué.
- **Larga (1 400–2 200):** una historia con antes, durante y después, o una guía. Úsala pocas veces: cansa si cada
  post es largo.

## Cosas que se cuidan siempre
- Primera persona y el trato de `memoria/voz.md` (tú o usted, el que use la persona).
- Números con unidad y periodo; cada uno con su línea de `memoria/pruebas.md` en el recibo.
- Sin enlaces en el cuerpo (van en el primer comentario), sin negritas falsas, sin markdown.
- Sin cerrar con una moraleja que repite el post. Si el aterrizaje ya lo dijo, la invitación pregunta o propone.
- Las listas con viñeta, si las hay, con guion normal (`- `), y no más de una por post.

<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Datos, métricas y confianza

Contenido: [de dónde salen](#de-dónde-salen-los-datos) · [columnas](#columnas-que-reconoce) ·
[números y fechas](#números-y-fechas) · [métricas](#métricas) · [cruce con fichas](#cruce-con-fichas) ·
[patrones y confianza](#patrones-y-confianza) · [salida](#salida)

## De dónde salen los datos
- **Export de estadísticas**: LinkedIn deja descargar las estadísticas de las publicaciones propias. El nombre exacto
  de las columnas cambia con el idioma de la cuenta y con el tiempo; por eso el script reconoce sinónimos y acepta
  `--mapa`, y por eso aquí no se promete un formato exacto.
- **Libro .xlsx de un perfil personal**: trae varias hojas (DISCOVERY, ENGAGEMENT, TOP POSTS, FOLLOWERS,
  DEMOGRAPHICS). Solo TOP POSTS tiene un renglón por post, y ahí vienen **dos tablas lado a lado** (una ordenada por
  interacciones, otra por impresiones). Sin `--hoja`, el script usa TOP POSTS y une las dos tablas por la URL de
  cada post; nunca recibe números de otro post. Si sale solo en la tabla de interacciones, no tiene impresiones y queda
  en `filas_con_error`; si sale solo en la de impresiones, se cuenta con la interacción vacía (no en 0 %). Las
  hojas de totales (DISCOVERY, ENGAGEMENT, FOLLOWERS, DEMOGRAPHICS) se rechazan con salida 1: traen días o público,
  no posts. Ese libro solo trae los mejores posts del periodo, así que dilo en el informe. Tampoco trae texto ni hora: el cruce
  con las fichas depende de la URL guardada en cada ficha (ver [cruce con fichas](#cruce-con-fichas)).
- **Otra hoja del .xlsx**: `--hoja "Nombre"` elige cuál leer (sin distinguir mayúsculas). Sin `--hoja`, se usa la
  primera hoja con fecha e impresiones en el mismo renglón de encabezado.
- **Tabla pegada**: con barras (`| fecha | impresiones | … |`) o separada por tabuladores, guardada como `datos.md`.
- **Conector de solo lectura**: si la persona conectó uno (por ejemplo Zernio) y trae estadísticas, se guardan en una
  tabla y se analizan igual. En un perfil personal, Zernio da los números de cada post que salió por ahí o que se
  importó por su enlace, y los totales del perfil: si faltan posts, pide el export y di en el informe cuántos se midieron.
- Nunca se abre LinkedIn con un programa.

## Columnas que reconoce
Se comparan en minúsculas y sin acentos. `--mapa "Columna=campo,Otra=campo"` gana siempre.

| Campo | Encabezados que reconoce |
|---|---|
| `fecha` | fecha, fecha de publicación, publicado, date, created, post publish date |
| `hora` | hora, hora de publicación, time |
| `url` | url, enlace, post url, link |
| `texto` | título, texto, contenido, publicación, post title |
| `impresiones` | impresiones, impressions |
| `reacciones` | reacciones, reactions, me gusta, likes |
| `comentarios` | comentarios, comments |
| `compartidos` | compartidos, veces compartido, reposts, shares |
| `clics` | clics, clicks |
| `guardados` | guardados, saves |
| `envios` | envíos, sends |
| `interacciones` | interacciones, engagements |

Lo que no reconoce sale en `columnas_sin_usar`. El encabezado se busca en las primeras 15 filas (los exports suelen
traer renglones de título arriba).

El script se detiene con salida 1, en vez de adivinar, cuando:
- el encabezado repite dos columnas que significan lo mismo (p. ej. «Impresiones» e «Impressions»): se arregla
  borrando la que sobra o con `--mapa`;
- hay dos tablas lado a lado y alguna no trae URL para unirlas;
- la tabla parece traer **totales por día** (7 fechas seguidas o más, una por renglón, sin URL ni texto de cada post):
  contarlas como posts inventaría números.

## Números y fechas
- «1.234», «1,234» y «1 234» se leen como 1234. «12,5» se lee como 12.5. El `%` se quita.
- Fechas ISO (`2026-11-09`), día/mes/año, mes/día/año y número de serie de hoja de cálculo. Si trae hora, se usa
  para la franja.
- Sin `--fecha-formato`, el script mira las fechas que solo admiten una lectura: si alguna solo tiene sentido como
  mes/día/año (el segundo número pasa de 12), lee todas así y lo dice en el informe; si hay de los dos tipos, sale
  con 1 y pide `--fecha-formato dma` o `mda`; si todas son ambiguas (día y mes menores de 13), las lee como
  día/mes/año y lo avisa en el informe (pregunta a la persona si su export está en inglés).
- Una fecha imposible (31/02/2026) o una fila sin impresiones va a `filas_con_error`: no se adivina.

## Métricas
- **interacción %** = 100 × interacciones / impresiones. Interacciones = la columna del export si existe; si no,
  reacciones + comentarios + compartidos (+ clics si hay). El informe dice cuál usó.
- **conversación por mil** = 1 000 × comentarios / impresiones. Comentar es lo que más le cuesta al lector; por mil
  para que se lea sin decimales raros.
- **alcance relativo** = impresiones / mediana de impresiones del periodo. 1.0 es el post típico de la cuenta. Se
  compara contra la propia cuenta: no hace falta el número de seguidores, que casi nunca viene en el export.
- **guardados y envíos por mil**, si vienen esas columnas.

## Cruce con fichas
Cada pieza aprobada deja `trabajo/<carpeta>/ficha.json`; `post` y `carrusel-pdf` le escriben `url` y `publicado_en`
cuando la persona pega el enlace al publicar. El script cruza en este orden, de más a menos seguro:
1. lo que la persona confirmó con `--asignar "URL=id"` (`"URL=ninguna"` deja ese post sin ficha);
2. por `url`: se compara el número de la publicación (`activity`, `share` o `ugcPost`) o la URL sin parámetros, así
   que el enlace para compartir con `?utm_…` cruza con el del export;
3. por los primeros 40 caracteres normalizados de `primera_linea` contra el texto del post, si la fecha es compatible:
   a un día de `publicado_en` o `programado_para`, o hasta 14 días después de la `fecha` de la ficha (lotes
   redactados por adelantado). Si varias cumplen, gana la de día previsto más cercano;
4. **por fecha sola** (para el libro TOP POSTS, que no trae texto): si ese día hay un solo post sin ficha y una sola
   ficha sin post cuyo día previsto (`publicado_en`, si no `programado_para`, si no `fecha`) es ese, y nada en la ficha
   lo contradice. Sale en `cruce_por_fecha` y en «Cruce por fecha» del informe para que la persona lo confirme.

Lo que no cruza queda en `sin_ficha` (fecha, URL y texto si lo hay) y solo se analiza por día y franja; las fichas
del periodo que no cruzaron salen en `fichas_sin_post`, para preguntar a cuál corresponde cada post (el periodo se
abre 14 días hacia atrás, para que entre un lote redactado antes del primer post). Un `--asignar` que no cambia nada
(la URL no está en los datos, no hay ficha con ese id o la ficha ya quedó con otro post) sale en
`asignaciones_sin_efecto` y en «--asignar sin efecto» del informe. La franja usa la
hora del export; si no la trae, la de `publicado_en` y, si no, la de `programado_para` cuando el día coincide.
Esas dos van en hora local sin zona; si alguna trae `Z` o desfase (`…-06:00`), el script la pasa antes a la zona de
`--zona` (la de `memoria/metas.md`) o, sin ella, a la de la computadora, y así la escribe en `publicado_en`. Rasgos que se comparan: `trabajo`, `pilar`,
`formato`, familia de `arranque`, `talla`, `cierre`, día de la semana y franja (mañana antes de las 11, mediodía de
11 a 15, tarde después).

## Patrones y confianza
- Por cada rasgo y valor: mediana del grupo contra mediana del resto, en conversación por mil y en alcance relativo.
- Se reporta solo si el grupo tiene 3 posts o más y la diferencia es de 20 % o más.
- Confianza general por el total de posts: menos de 3, no hay patrón; 3 a 5, baja; 6 a 11, media; 12 o más, alta.
- Confianza de cada patrón por el lado más chico de la comparación (el grupo o el resto), con los mismos cortes: un
  grupo de 3 entre 12 posts da confianza baja aunque el total sea alto. Pocos datos, pocas conclusiones.
- **Prueba** son los rasgos con menos datos (1 o 2 posts): lo que conviene repetir para saber si funciona.
- **Franja recomendada**: solo con 6 posts en una franja, 6 en el resto y 20 % más de alcance relativo.

## Salida
- `resumen.json`: periodo, posts, con_ficha, cruce_por_fecha, sin_ficha, fichas_sin_post, asignaciones_sin_efecto, confianza, fuente (archivo,
  tipo, fecha_datos, hoja), variante_interaccion, medianas, mejores, flojos,
  patrones, repite, deja, prueba, franja_recomendada, columnas_sin_usar, filas_con_error.
- `resumen.md`: lo mismo, legible.
- Con `--escribir-fichas`: cada ficha cruzada recibe `metricas` (impresiones, reacciones, comentarios, compartidos,
  clics, guardados, envios; `fuente` = nombre del archivo y fecha de los datos, de `--fecha-datos` o de la fecha del
  archivo; `fecha` = el día en que se anotó) y, solo si estaban vacíos, `url` y `publicado_en`. No toca ningún otro
  campo.

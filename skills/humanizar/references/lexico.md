<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# El léxico de humanizar

Contenido: [familias](#familias) · [campos](#campos-de-una-entrada) · [pesos](#por-qué-esos-pesos) ·
[moldes](#moldes) · [léxico personal](#léxico-personal) · [agregar una entrada](#agregar-una-entrada)

El léxico base vive en `assets/lexico.json`. Es propio, en español de LATAM, y pesa más la jerga de oficina y los
anuncios solemnes que se oyen en publicaciones de trabajo. Lo leen `limpiar.mjs` (aplica lo seguro, reporta lo
demás) y `medir.mjs` (suma pesos en la señal `muletillas`).

## Familias
90 entradas en 7 familias (un test fija los conteos):

| Familia | Entradas | Qué junta |
|---|---|---|
| `aperturas` | 12 | arranques que no dicen nada («nadie habla de esto», «hoy quiero hablarte de») |
| `cierres` | 10 | remates de molde («en resumen», «te leo en los comentarios») |
| `relleno` | 14 | frases que se pueden borrar («cabe destacar que», «dicho esto») |
| `infladas` | 16 | adjetivos y verbos de folleto («revolucionario», «sin precedentes») |
| `oficina` | 16 | jerga corporativa («sinergia», «propuesta de valor») |
| `solemnes` | 10 | anuncios de ceremonia («con el corazón lleno», «un nuevo capítulo») |
| `enlaces` | 12 | conectores de ensayo; solo cuentan desde la segunda vez en el mismo texto |

## Campos de una entrada
- `t`: el texto en minúsculas. Con `"raiz": true` casa también con sus terminaciones («disruptiv» casa con
  «disruptivo», «disruptiva», «disruptivos»).
- `familia`: una de las 7.
- `peso`: 1, 2 o 3 (abajo).
- `accion`: `quitar`, `cambiar` (con `por`) o `marcar`.
- `seguro`: `true` solo si quitarla o cambiarla no rompe la gramática. `limpiar.mjs` solo aplica estas; el resto va a
  «Por reescribir».

La búsqueda ignora tildes y mayúsculas: «ademas» casa con «además».

## Por qué esos pesos
- **1 · relleno tolerable.** Cualquiera lo escribe de vez en cuando; solo molesta si se acumula.
- **2 · frase hecha.** Se nota en una lectura atenta; dos o tres por texto ya suenan a plantilla.
- **3 · marca casi segura.** Casi nadie la escribe así cuando cuenta algo propio; una sola ya pesa.

Con esos pesos, `medir.mjs` da amarillo por encima de 0.6 puntos por cada 100 palabras (un relleno leve cada 170
palabras) y rojo por encima de 1.8 (tres rellenos o una marca fuerte cada 100 palabras).

## Moldes
13 expresiones regulares con banderas `iu`, cada una con `que_es` y `como_arreglar`. Un molde suelto da amarillo; dos
distintos, rojo. La lista completa está en `assets/lexico.json` y la guía para reescribirlos en
[como-reescribir.md](como-reescribir.md#moldes).

## Léxico personal
`memoria/lexico.json` del proyecto de la persona:
```json
{ "version": 1, "evitar": [ { "t": "apalancar", "por": "usar" } ], "permitidas": ["ecosistema"] }
```
- `evitar`: lo que la persona siempre cambia. Con `por`, `limpiar.mjs` lo cambia solo; sin `por`, lo reporta. En
  `medir.mjs` cada aparición pesa 2 (es algo que ya corrigió más de una vez).
- `permitidas`: palabras que el léxico base marca pero ella sí usa. Se saltan en las dos herramientas.
- Lo propone `evolucionar` a partir de las ediciones, o `humanizar` cuando la persona rechaza el mismo cambio dos
  veces. Siempre entra con «sí».

## Agregar una entrada
1. Que sea español real de publicaciones de trabajo en LATAM, no una traducción de una lista ajena.
2. Elige familia y peso con el criterio de arriba.
3. Marca `seguro: true` solo si al quitarla la frase sigue en pie en los tres casos: al inicio, a media frase entre
   comas y al final.
4. Corre `node --test tests/`: el test del léxico revisa conteos, duplicados y que cada `cambiar` traiga `por`.
   Si agregas una entrada, actualiza el conteo de su familia en el test y en esta página.

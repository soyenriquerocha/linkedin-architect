---
paths:
  - "trabajo/**"
---

# Reglas para `trabajo/`

Se cargan cuando tocas algo dentro de `trabajo/`.

## Cada pieza en su carpeta
- Una carpeta por entrega: `trabajo/<AAAA-MM-DD>-<pieza>/` (fecha de hoy y un nombre corto en minúsculas con guiones,
  por ejemplo `trabajo/«FECHA»-primera-pieza/`).
- Adentro: el entregable, un `recibo.md` y un `ficha.json` (abajo). Si hay versiones, `v1`, `v2`… en el nombre del archivo; no se pisa la
  anterior.
- Una pieza aprobada no se edita: si cambia, se hace una nueva versión y se dice por qué.

## El recibo (`recibo.md`)
```markdown
# Recibo · <pieza>
Fecha: <AAAA-MM-DD> · Estado: borrador | aprobado (<AAAA-MM-DD>) | descartado
Qué es: <una línea>
Para qué: <la meta de memoria/metas.md que empuja>
Datos que usé: <de dónde salió cada número, con fecha: «lo pegó «NOMBRE»», «export del <fecha>», «conector X»>
Supuestos: <lo que supuse y por qué>
Falta: <cada [FALTA: …] que quedó, o «nada»>
Siguiente paso: <qué hace «NOMBRE» con esto>
Humanizar: <pasa | revisar | rehacer> · <N> rojos · <M> amarillos · <V> vueltas
```
Todo recibo de una pieza de texto lleva la línea `Humanizar: …` tal como la da la skill `humanizar`. Si la skill no
está, la línea dice `Humanizar: sin medir (falta la skill)` y la revisión se hace a mano. Máximo 2 vueltas: si no
pasa, se entrega diciendo qué señal quedó y por qué. Todo número lleva en «Datos que usé» de qué línea de
`memoria/pruebas.md` salió.

## Lo de LinkedIn
### Nombres de archivo
| Pieza | Carpeta | Archivos |
|---|---|---|
| post | `<fecha>-post-<tema-corto>/` | `arranques.md`, `borrador-v1.md` (`-v2`…), `final.md`, `publicado.md` |
| comentarios | `<fecha>-comentarios/` | `ronda.md` |
| respuestas | `<fecha>-respuestas-<tema-corto>/` | `comentarios.md` (lo pegado), `respuestas.md` |
| perfil | `<fecha>-perfil/` | `perfil-actual.md`, `evaluacion.json`, `propuesta.md`, `evaluacion-despues.json` |
| plan | `<lunes>-plan-semana/` | `plan.json`, `plan.md`, `ronda.json` y `ronda.md` (con nombres; git los ignora) |
| carrusel | `<fecha>-carrusel-<tema-corto>/` | `laminas.json`, `texto-post.md`, `carrusel.pdf`, `vista.html` |
| reciclaje | `<fecha>-reciclaje-<tema-corto>/` | `fuente.md`, `trozos.json`, `mapa.json`, `mapa.md` |
| mensajes | `<fecha>-mensajes-<iniciales>/` | `mensajes.md` |
| bandeja | `<fecha>-bandeja/` | `entrada.json`, `orden.md`, `respuestas.md` |
| auditoría | `<fecha>-auditoria/` | copia del export (`datos.csv`, `datos.xlsx` o `datos.md`), `resumen.json`, `resumen.md` |
| humanizar | `<fecha>-humanizar-<tema-corto>/` | `original.md`, `limpio.md`, `final.md` |
| evolución | `<fecha>-evolucion/` | `datos.md`, `ediciones.json`, `propuesta.md` |

Si «NOMBRE» publicó con cambios, pídele la versión final y guárdala como `publicado.md`: de ahí aprende `evolucionar`.

### Posts
- Talla: `corta` 350 a 700 caracteres, `media` 700 a 1 400, `larga` 1 400 a 2 200. Nunca más de 2 800 (deja aire bajo
  el tope de LinkedIn, que a diciembre de 2026 es de 3 000).
- Arranque (lo que se ve antes de «ver más») en 2 renglones y 120 caracteres como máximo.
- Una idea por post. Bloques de 280 caracteres o menos (unos 6 renglones en teléfono).
- 0 a 2 hashtags, al final. Los enlaces no van en el cuerpo: van en el primer comentario.
- Sin negritas falsas (letras Unicode «estilizadas») ni restos de markdown (`**`, `#`, `-` de lista con sangría).
- El cierre hace a lo sumo una pregunta (regla de casa: una sola pregunta es más fácil de contestar). Nunca pedir «comenta X», «dale like» ni «repostea».

### Carrusel en PDF
- 6 a 10 láminas, una idea por lámina, un solo cierre.

### `ficha.json` (versión 1)
La escribes al entregar; `auditoria` y `plan-semanal` la leen. Lo que no aplica va en `null`.
```json
{
  "version": 1,
  "id": "<AAAA-MM-DD>-post-<tema-corto>",
  "tipo": "post",
  "fecha": "<AAAA-MM-DD>",
  "estado": "borrador",
  "trabajo": "creer",
  "pilar": "<pilar de memoria/pilares.md>",
  "formato": "texto",
  "arranque": "<id del arranque>",
  "talla": "media",
  "caracteres": 0,
  "primera_linea": "<primera línea del post>",
  "cierre": "pregunta",
  "programado_para": null,
  "publicado_en": null,
  "url": null,
  "humanizar": { "veredicto": "pasa", "rojos": 0, "amarillos": 0, "vueltas": 1 },
  "metricas": null
}
```
- `tipo`: `post | carrusel | comentarios | respuestas | perfil | plan | mensajes | bandeja | reciclaje | auditoria |
  humanizar | evolucion`.
- `estado`: `borrador | aprobado | publicado | descartado`.
- `trabajo` (para qué sirve la pieza): `encontrar` (útil para tu público aunque no te conozca) · `recordar` (una
  postura tuya) · `creer` (una prueba: caso, número, detrás de cámaras) · `escribir` (una invitación clara a hablar
  contigo).
- `formato`: `texto | carrusel-pdf | imagen | encuesta | video`. `talla`: `corta | media | larga`.
  `cierre`: `pregunta | instruccion | ambas | ninguno` (`ambas` = propone y pregunta cómo le fue).
- `programado_para` y `publicado_en` van en hora local y sin zona (`AAAA-MM-DDTHH:MM`): si un conector da la hora
  con `Z` o con desfase, pásala a la zona de «NOMBRE» antes de escribirla.
- `url` y `publicado_en`: al publicar, pide a «NOMBRE» el enlace del post y el día y
  la hora reales y escríbelos en la ficha (y `estado: publicado`). Es lo que une la pieza con los números del export,
  que solo trae URL y fecha. Si falta, `auditoria` pregunta y los guarda con «sí».
- `metricas` la llena la skill `auditoria` con el «sí» de «NOMBRE»: impresiones, reacciones, comentarios, compartidos,
  clics, guardados, envíos (los que no vengan, `null`), más `fuente` y `fecha`.

## Nunca
- Publicar, mandar o gastar desde aquí sin el «sí» del mismo turno.
- Guardar llaves, contraseñas ni datos personales de terceros que no hagan falta.

## Reglas aprendidas
Solo `evolucionar` escribe aquí, con el «sí» de «NOMBRE». El instalador conserva lo que haya entre las marcas al
poner al día la carpeta.
<!-- aprendidas:inicio -->
<!-- aprendidas:fin -->

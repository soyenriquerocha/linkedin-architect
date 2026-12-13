<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Cómo se escriben las láminas

## Contenido
- [Cuándo sí y cuándo no](#cuándo-sí-y-cuándo-no)
- [Tipos de lámina](#tipos-de-lámina)
- [Topes de palabras](#topes-de-palabras)
- [Formato de laminas.json](#formato-de-laminasjson)
- [El texto del post que acompaña](#el-texto-del-post-que-acompaña)
- [Cómo subirlo](#cómo-subirlo)

## Cuándo sí y cuándo no
Un carrusel en PDF (LinkedIn lo llama «documento») sirve cuando la idea tiene **secuencia**: pasos de un proceso,
errores en orden, un antes y después, una lista que se recorre. Si la idea es una sola postura o una historia corta,
es un post de texto (skill `post`).

## Tipos de lámina
| Tipo | Cuántas | Para qué |
|---|---|---|
| `portada` | 1, la primera | título que se entiende solo en el feed y una línea de qué se lleva el lector |
| `porque` | 0 o 1 | por qué importa, en 1 o 2 frases |
| `idea` | las que hagan falta | una idea por lámina: un paso, un error, un criterio |
| `dato` | al menos 1 | un número de `memoria/pruebas.md` (o `[FALTA: …]`) que respalda lo demás |
| `resumen` | 0 o 1, solo con 8 láminas o más | lo esencial en 3 a 5 piezas cortas |
| `cierre` | 1, la última | un siguiente paso que el lector pueda hacer hoy, con a lo sumo una pregunta |

Total: de 6 a 10 láminas. Menos de 6 no justifica el formato; más de 10 cansa.

## Topes de palabras
| Lámina | Título | Texto |
|---|---|---|
| portada | 8 | subtítulo de 14 |
| demás | 9 | cuerpo de 32 |

Por qué 32: con letra de 44 puntos en una lámina de 1080 de ancho caben unas 7 palabras por renglón; 32 palabras son
unos 5 renglones, que con el título ocupan dos tercios de la lámina. El script también rechaza un título que no cabe
en 3 renglones, un cuerpo que no cabe en 9 y texto que choca con el pie.

Sin emojis ni flechas: las fuentes base del PDF no los dibujan. Escríbelo con palabras («de 5 a 20», no «5 → 20»).

## Formato de laminas.json
```json
{
  "titulo_documento": "Cinco errores al contratar a tu primer vendedor",
  "autor": "Mariana Ríos",
  "pie": "linkedin.com/in/…",
  "formato": "vertical",
  "tema": { "fondo": "#FFFFFF", "texto": "#141414", "acento": "#C2410C" },
  "laminas": [
    { "tipo": "portada", "titulo": "Tu primer vendedor: cinco errores caros", "sub": "Lo que aprendí contratando para una pyme" },
    { "tipo": "idea", "titulo": "1. Buscar a alguien igual a ti", "cuerpo": "Tú vendes porque conoces el producto. Él necesita un proceso." },
    { "tipo": "dato", "titulo": "[FALTA: tu número] meses", "cuerpo": "Lo que tardó la primera venta grande." },
    { "tipo": "cierre", "titulo": "¿Cuál te pasó a ti?", "cuerpo": "Cuéntamelo en los comentarios." }
  ]
}
```
- `formato`: `vertical` (1080×1350, por defecto) o `cuadrado` (1080×1080).
- `tema` es opcional. Si `memoria/marca.md` trae colores de la persona, van aquí. Si no, el script usa un tema claro
  (o `--tema oscuro`). Los colores del ejemplo no son la marca de nadie.
- `autor` y `pie` van en el pie de todas las láminas, con la numeración «n / total» a la derecha.

## El texto del post que acompaña
El documento sube con un post. Escríbelo en `texto-post.md`, talla corta (350 a 700 caracteres): de qué trata el
carrusel, para quién es y una invitación al final (a lo sumo una pregunta). Se mide con `revisar-post.mjs --talla corta` de la
skill `post` y se humaniza igual que cualquier post.

## Cómo subirlo
En LinkedIn: crear publicación → agregar documento → elegir `carrusel.pdf` → escribir el título del documento (el
mismo `titulo_documento`) → pegar el texto del post. `vista.html` es solo para revisarlo en el navegador de la
persona antes de subirlo.

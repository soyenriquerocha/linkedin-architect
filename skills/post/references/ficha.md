<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# `ficha.json`: los rasgos de cada pieza

Cada pieza en `trabajo/<carpeta>/` guarda una ficha. La escribes tú con Write al entregar. La leen `auditoria` (para
cruzar con los números cuando lleguen) y `plan-semanal` (para no repetir trabajos, pilares ni arranques). Los campos
que no aplican van en `null`. Si el proyecto tiene `.claude/rules/trabajo.md`, manda ese archivo.

## Ejemplo (post en borrador)
```json
{
  "version": 1,
  "id": "2026-12-14-post-cuentas-separadas",
  "tipo": "post",
  "fecha": "2026-12-14",
  "estado": "borrador",
  "trabajo": "creer",
  "pilar": "flujo de caja",
  "formato": "texto",
  "arranque": "numero-propio",
  "talla": "media",
  "caracteres": 1180,
  "primera_linea": "En marzo un cliente me pidió cerrar su empresa.",
  "cierre": "pregunta",
  "programado_para": null,
  "publicado_en": null,
  "url": null,
  "humanizar": { "veredicto": "pasa", "rojos": 0, "amarillos": 1, "vueltas": 1 },
  "metricas": null
}
```

## Campos
| Campo | Valores | Notas |
|---|---|---|
| `version` | `1` | sube si cambia el esquema |
| `id` | igual al nombre de la carpeta | |
| `tipo` | `post`, `carrusel`, `comentarios`, `respuestas`, `perfil`, `plan`, `mensajes`, `bandeja`, `reciclaje`, `auditoria`, `humanizar`, `evolucion` | |
| `fecha` | `AAAA-MM-DD` | día en que se hizo |
| `estado` | `borrador`, `aprobado`, `publicado`, `descartado` | pasa a `aprobado` con el «sí» |
| `trabajo` | `encontrar`, `recordar`, `creer`, `escribir` | para qué sirve la pieza |
| `pilar` | texto, uno de `memoria/pilares.md` | |
| `formato` | `texto`, `carrusel-pdf`, `imagen`, `encuesta`, `video` | |
| `arranque` | un `id` de `assets/arranques.json` | |
| `talla` | `corta`, `media`, `larga` | |
| `caracteres` | número que dio `revisar-post.mjs` | |
| `primera_linea` | el primer renglón tal cual | |
| `cierre` | `pregunta`, `instruccion`, `ambas`, `ninguno` | `ambas` = propone y pregunta cómo le fue (lo da `revisar-post.mjs`) |
| `programado_para` | `AAAA-MM-DDTHH:MM` en hora local, sin zona, o `null` | solo si se programó con conector y «sí»; si el conector da la hora con `Z` o desfase, pásala a la zona de la persona |
| `publicado_en` | `AAAA-MM-DDTHH:MM` en hora local, o `null` | día y hora reales; los pides al publicar (paso 8 de `post` y de `carrusel-pdf`) |
| `url` | el enlace del post, o `null` | lo pega la persona al publicar; si falta, `auditoria` pregunta y lo guarda con «sí» |
| `humanizar` | `{ veredicto, rojos, amarillos, vueltas }` | lo que dio `medir.mjs` |
| `metricas` | `null` hasta que `auditoria` las cruce | `{ impresiones, reacciones, comentarios, compartidos, clics, guardados, envios, fuente, fecha }` |

`url` y `publicado_en` son lo que une la pieza con los números del export (el libro de estadísticas solo trae URL y
fecha): sin ellos la auditoría solo puede cruzar por fecha y pregunta.

Una pieza aprobada no se edita: si cambia, se hace una versión nueva (`borrador-v2.md`) y la ficha se actualiza.

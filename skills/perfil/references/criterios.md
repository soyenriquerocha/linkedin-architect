<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Rúbrica del perfil y cómo reescribir cada parte

## Contenido
- [La rúbrica](#la-rúbrica)
- [Cómo calificar](#cómo-calificar)
- [Cómo reescribir cada parte](#cómo-reescribir-cada-parte)
- [Formato de propuesta.md](#formato-de-propuestamd)
- [Tareas tuyas](#tareas-tuyas)

## La rúbrica
10 criterios, 50 puntos, 3 tramos. El peso sigue a cuánta gente ve cada parte: el tramo 1 aparece junto a cada
comentario y en las búsquedas; el tramo 3 solo lo lee quien ya se interesó. Datos completos en `assets/rubrica.json`.

| Tramo | Criterio | Puntos | «Bien» significa |
|---|---|---|---|
| 1 · 3 segundos | `foto` | 3 | cara reconocible, reciente, fondo que no distrae |
| | `titular` | 9 | en sus primeros 70 caracteres dice qué resuelves y para quién; no es solo el cargo |
| 2 · primera pantalla | `portada` | 4 | la imagen repite la promesa del titular con otras palabras o muestra tu trabajo en acción; se lee en celular |
| | `acerca-arranque` | 7 | lo que se ve antes de «ver más» nombra el problema del lector, no tu biografía |
| | `destacados` | 6 | de 1 a 4 piezas, la primera responde «¿esto me sirve?» y ninguna tiene más de 18 meses |
| | `contacto` | 3 | un solo camino claro (enlace o botón) que funciona |
| 3 · si siguen leyendo | `acerca-cuerpo` | 5 | qué haces, 2 o 3 pruebas con número, un siguiente paso; 900 a 1 600 caracteres |
| | `experiencia` | 6 | cada puesto de los últimos 6 años dice qué cambió gracias a ti (antes → después) |
| | `prueba-social` | 4 | recomendaciones recientes que cuentan un resultado y aptitudes alineadas |
| | `actividad` | 3 | publicó o comentó en las últimas 4 semanas |

## Cómo calificar
- Tres niveles: `no` (0), `a-medias` (la mitad de los puntos) y `bien` (todos).
- Cada nivel lleva su **evidencia**: la frase del perfil que lo justifica, copiada tal cual. Sin evidencia no hay
  nivel; el script avisa si falta.
- Si no te dieron esa sección: `sin-dato`. No cuenta ni a favor ni en contra, y el total se muestra «sobre N».
- Sé exigente pero justo: `bien` es «no le cambiaría nada», no «está decente».

Ejemplo de `evaluacion.json`:
```json
{
  "criterios": {
    "titular": { "nivel": "no", "evidencia": "Gerente de Operaciones en Transportes del Bajío" },
    "acerca-arranque": { "nivel": "a-medias", "evidencia": "Soy ingeniero industrial con 12 años de experiencia..." },
    "foto": { "nivel": "sin-dato", "evidencia": null }
  }
}
```

## Cómo reescribir cada parte
El orden lo da el script (puntos perdidos de mayor a menor; en empate, el tramo más temprano).

**Titular** (tope de LinkedIn 220 caracteres, a verificar; lo esencial en los primeros 70). Dos versiones:
- *Sobria:* qué resuelves + para quién + cómo te reconocen. «Ordeno la logística de distribuidoras medianas del
  Bajío para que entreguen a tiempo sin contratar más choferes.»
- *Con prueba:* lo mismo + una prueba de `memoria/pruebas.md`. Si no hay prueba, `[FALTA: tu resultado con número]`.
- El cargo puede ir, pero no solo. Evita listas de palabras sueltas separadas por barras.

**Acerca de: arranque** (200 caracteres o menos). Nombra el problema del lector en su idioma, no tu biografía.
«Si tu empresa entrega tarde aunque tus choferes trabajan de más, el problema casi nunca es la gente. Es la ruta.»

**Acerca de: cuerpo** (900 a 1 600 caracteres). Primera persona, con el trato de la persona. Qué haces y cómo, 2 o 3
pruebas con número (de `memoria/pruebas.md`), para quién no es, y un siguiente paso concreto.

**Destacados.** Ordénalos por la pregunta que responde cada uno, no por tipo de archivo. El primero contesta
«¿esto me sirve?» (un caso de un cliente parecido al lector ideal, o una guía corta que resuelva algo). Después, si
hay, uno que conteste «¿le creo?» (antes y después, cifra o testimonio) y uno que conteste «¿cómo trabaja?» (una
plantilla, una lista de revisión o fotos del proceso). El contacto no va aquí: ya tiene su criterio. Con 1 bien elegido basta; más de 4 diluye la atención (regla de casa: el carrusel muestra
unos pocos sin deslizar y lo que no se ve casi nadie lo abre). Nada con más de 18 meses (regla de casa: un año y
medio es lo que tarda en cambiar la oferta de una pyme típica; si sigue vigente, se actualiza la fecha o se rehace).
Solo los nombras y dices qué texto llevan; subirlos es tarea de la persona.

**Experiencia.** Para cada puesto de los últimos 6 años (regla de casa: es el tramo que un reclutador o cliente
revisa con calma; antes de eso solo confirma la trayectoria), escribe qué estaba mal al llegar y cómo quedó, en
formato «antes → después», con número si lo hay y `[FALTA: …]` si no. Lo anterior a esos 6 años se junta en un solo
bloque «Trayectoria previa» con empresas y años, sin logros.

**Portada.** La imagen de fondo hace eco del titular, no lo repite: o la promesa con otras palabras (8 palabras o
menos, regla de casa para que se lea en celular, donde la portada se ve chica y medio tapada por la foto) o una
imagen de tu trabajo en acción (un taller, una pizarra, un evento). Sin teléfono ni correo: para eso está `contacto`.
Propones el texto o la idea; el diseño lo hace la persona.

## Formato de propuesta.md
El script `--textos` busca estos encabezados exactos:
```markdown
## Titular (sobria)
…

## Titular (con prueba)
…

## Acerca de
<arranque: primer párrafo>

<cuerpo: el resto>
```
Puedes agregar `## Destacados`, `## Experiencia` y `## Portada`; el script no los mide.

## Tareas tuyas
Lo que no se arregla con texto (`foto`, `prueba-social`, `actividad`) sale como «tareas tuyas», cada una con un paso
concreto y pequeño:
- Foto: «tómate una de frente con luz de ventana, del pecho hacia arriba».
- Prueba social: «pídele una recomendación a [FALTA: un cliente reciente] contando qué cambió».
- Actividad: «comenta 3 posts de tu círculo esta semana (skill comentar)».

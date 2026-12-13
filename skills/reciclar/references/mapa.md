<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# El mapa de material

`mapa.json` es una lista de fragmentos (o un objeto con la lista en `fragmentos`). Lo escribe Claude después de leer
`trozos.json`; `trocear.mjs verificar` lo revisa.

## Campos

| Campo | Qué va | Lo revisa el script |
|---|---|---|
| `cita` | El texto tal cual aparece en la fuente, 40 palabras o menos | que exista completa y que no pase de 40 palabras |
| `donde` | El id del trozo: `§12` o `00:14:32` (con o sin corchetes) | que exista entre los trozos (o como inicio de un subtítulo) |
| `sirve_para` | `encontrar`, `recordar`, `creer` o `escribir` | que sea uno de los cuatro |
| `pilar` | Uno de los temas de `memoria/pilares.md`, o `[FALTA: pilar]` | no |
| `fuerza` | `alta` o `media` | que sea una de las dos |
| `idea` | El post que saldría, en una frase | no |

## Para qué sirve cada trabajo
- `encontrar`: útil para el público aunque no conozca a la persona (un cómo, un error común, una lista corta).
- `recordar`: una postura de la persona, algo en lo que no está de acuerdo con su gremio.
- `creer`: una prueba (un caso, un número, algo de detrás de cámaras).
- `escribir`: una invitación clara a hablar con ella (qué problema resuelve y para quién).

## Fuerza
- `alta`: trae un dato que se puede demostrar o una escena concreta (quién, cuándo, qué pasó).
- `media`: una idea clara sin prueba. Sirve, pero el post va a necesitar un ejemplo o un `[FALTA: …]`.
- Lo que no llega a `media` (frases de relleno, saludos, chistes de contexto) no entra al mapa.

## Ejemplo
Fuente: la transcripción de un webinar de Mariana, contadora en Guadalajara.

```json
[
  {
    "cita": "nueve de mis treinta y un clientes declararon el último día y dos pagaron recargo",
    "donde": "00:14:32",
    "sirve_para": "creer",
    "pilar": "impuestos sin sustos",
    "fuerza": "alta",
    "idea": "Lo que les costó a dos clientes declarar el último día de abril."
  },
  {
    "cita": "yo no le pido a nadie que entienda un balance, le pido que me mande sus facturas el día cinco",
    "donde": "00:31:05",
    "sirve_para": "recordar",
    "pilar": "orden sin complicaciones",
    "fuerza": "media",
    "idea": "Por qué no le enseño contabilidad a mis clientes."
  }
]
```

## Al proponer
- Cuenta cuántos hay por trabajo y por fuerza (el paso de verificar lo imprime).
- Si `plan-semanal` ya dejó un plan en `trabajo/`, ordena para cubrir los trabajos que el plan pide; si no, empieza
  por un `creer` de fuerza alta y deja un `escribir` para el final de la semana.
- Si hay menos fragmentos de fuerza alta que posts por semana, dilo antes de que la persona elija.

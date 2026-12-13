<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Arranques: cómo empieza un post

## Contenido
- [Qué es un arranque](#qué-es-un-arranque)
- [Las 4 pruebas](#las-4-pruebas)
- [Qué familia va con cada trabajo](#qué-familia-va-con-cada-trabajo)
- [Los 14 arranques con un ejemplo](#los-14-arranques-con-un-ejemplo)
- [Cómo presentar los 3 a la persona](#cómo-presentar-los-3-a-la-persona)

## Qué es un arranque
Las primeras líneas del post: lo que se ve en el feed antes de «…ver más». La regla de casa es que quepa en 2
renglones y 120 caracteres. El catálogo completo vive en `assets/arranques.json` (id, familia, cómo se arma, qué dato
pide, para qué trabajos sirve y cómo se echa a perder).

Los ejemplos de abajo son de oficios inventados para este repo. Donde hay cifras, son ilustrativas: en un post real
el número sale de `memoria/pruebas.md` o se deja `[FALTA: …]`.

## Las 4 pruebas
Antes de ofrecer un arranque, pásalo por estas cuatro. Si falla una, cámbialo.
1. **Corte.** ¿Se entiende completo con lo que cabe antes de «…ver más»? Si necesita el tercer renglón, no sirve.
2. **Deuda.** ¿Abre algo que el post paga antes de la mitad? Un arranque que promete y el cuerpo no paga se nota.
3. **Recibo.** ¿El dato que trae lo puede demostrar la persona? Si no hay dato, mejor: no hace falta.
4. **Sin disfraz.** No anuncia el tema («hoy quiero hablar de…»), no grita (mayúsculas sostenidas) y no pide nada.

## Qué familia va con cada trabajo
| Trabajo | Familias preferidas | Por qué |
|---|---|---|
| `encontrar` | utilidad, giro | a quien no te conoce lo detiene algo que le sirve o que le cambia el marco |
| `recordar` | postura, giro | lo que te hace memorable es lo que piensas distinto |
| `creer` | dato, escena | la confianza la dan las pruebas y los momentos vividos |
| `escribir` | dato, utilidad | antes de invitar a hablar, demuestra que sabes y que ayudas |

## Los 14 arranques con un ejemplo

### Familia escena (te meto en un momento)
- **`escena-en-curso`** · pide fecha o lugar. Una contadora:
  «Martes, 11:40 de la noche. Una clienta me manda foto de una caja de zapatos llena de facturas.»
- **`frase-oida`** · pide una cita real. Un jefe de almacén:
  «"Si no está en el sistema, no existe." Me lo dijo mi primer jefe, el día que perdí una tarima.»
- **`lo-que-creia`** · no pide dato. Una reclutadora:
  «Durante años pensé que un buen currículum era el que tenía más logros. Una entrevista me quitó la idea.»

### Familia dato (te doy una prueba)
- **`numero-propio`** · pide cifra con unidad y periodo. Una nutrióloga con consultorio:
  «[FALTA: tu número] pacientes dejaron de faltar a su segunda cita desde que cambié el recordatorio.»
- **`lado-a-lado`** · pide dos cifras comparables. Un dueño de taller mecánico:
  «Cotizar por teléfono: [FALTA: tiempo]. Cotizar con fotos por mensaje: [FALTA: tiempo]. Mismo cliente.»
- **`recuento`** · pide un conteo propio. Una abogada laboral:
  «Revisé los contratos de [FALTA: cuántas] empresas que me llamaron este año. En casi todos faltaba lo mismo.»

### Familia postura (te digo qué pienso)
- **`regla-de-casa`** · no pide dato. Un arquitecto:
  «En mi despacho no se entrega un plano que el cliente no haya recorrido con el dedo frente a nosotros.»
- **`desacuerdo-acotado`** · no pide dato. Una gerente de ventas:
  «No creo en las metas mensuales cuando el ciclo de venta dura seis meses. Ahí solo producen descuentos.»
- **`lo-que-deje`** · pide desde cuándo. Un fotógrafo de producto:
  «Desde enero dejé de mandar presupuestos en PDF. Ahora los explico en una llamada de diez minutos.»

### Familia utilidad (te ahorro trabajo)
- **`herramienta-en-mano`** · no pide dato. Una asistente de dirección:
  «Este es el correo que mando cuando una junta no tiene agenda. Lo copio tal cual, aquí abajo.»
- **`error-de-tu-puesto`** · no pide dato. Un consultor de logística:
  «Jefes de compras: pedir la cotización más baja sin preguntar el tiempo de entrega sale caro en diciembre.»
- **`pregunta-de-oficio`** · no pide dato. Una diseñadora de interiores:
  «¿A qué altura cuelgas una lámpara sobre un comedor que también se usa para trabajar?»

### Familia giro (te cambio el marco)
- **`otra-definicion`** · no pide dato. Un maestro de inglés para empresas:
  «Para mí, "nivel intermedio" no es saber gramática. Es poder quejarte por teléfono sin colgar frustrado.»
- **`costo-escondido`** · no pide dato (si pones monto, que sea tuyo). Una contadora:
  «Mezclar la cuenta personal con la del negocio parece gratis. Lo pagas en abril, en horas de conciliación.»

## Cómo presentar los 3 a la persona
- Tres arranques, cada uno de una familia distinta, numerados, con su id y su familia en una línea pequeña.
- Recomiendas uno y dices por qué en una línea («este, porque tu trabajo de esta semana es que te crean y tienes el
  dato en pruebas.md»).
- Si alguno lleva `[FALTA: …]`, lo dices: «este necesita tu número real».
- Revisa las últimas líneas de `memoria/bitacora.md`: no ofrezcas el mismo id que se usó en los últimos 14 días,
  salvo que la persona lo pida.

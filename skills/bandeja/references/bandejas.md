<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Bandejas, urgencias y señales

Contenido: [bandejas](#las-6-bandejas) · [urgencia](#urgencia) · [qué responder](#qué-responder) ·
[señales](#señales-del-script)

## Las 6 bandejas

| Bandeja | Cómo se reconoce | Ejemplo (inventado para este repo) |
|---|---|---|
| `cliente-posible` | Pregunta por lo que la persona vende, describe un problema que ella resuelve o pide precio | «Tengo dos tiendas y mi contador se retiró, ¿llevas contabilidad de negocios chicos?» |
| `vacante` | Reclutador o empresa que ofrece un puesto | «Hola Mariana, busco contadora senior para una empresa en Zapopan» |
| `colega` | Alguien de su red que saluda, comenta o comparte sin pedir nada | «Vi tu post de facturas, nos pasó igual en el despacho» |
| `favor` | Le piden algo: una opinión, una presentación, un café, revisar algo | «¿Me presentarías con tu contacto en la cámara de comercio?» |
| `venta` | Le quieren vender algo a ella | «Generamos 50 citas calificadas al mes para despachos contables» |
| `basura` | Plantillas masivas, cadenas, estafas | «Gana 3 000 dólares al mes desde casa, escríbeme por WhatsApp» |

Si dudas entre dos, elige la que obliga a contestar antes (por ejemplo, entre `colega` y `cliente-posible`, la
segunda) y dilo en la columna «qué hacer».

## Urgencia
- `hoy`: todo `cliente-posible`, y lo que tenga fecha límite cercana.
- `esta-semana`: `vacante` que interesa, `colega`, `favor` que cabe en la respuesta (ver abajo).
- `no-contestar`: `venta`, `basura`, `favor` que cuesta más de lo que la persona quiere dar.

## Qué responder

**cliente-posible.** Contesta lo que preguntó, en dos o tres frases, y termina con una pregunta que haga avanzar
(«¿cuántas facturas emites al mes, más o menos?»). Sin catálogo, sin enlace de precios, sin agenda en la primera
respuesta, salvo que lo haya pedido.

**vacante.** Si interesa, las 4 preguntas de filtro en un solo mensaje:
1. Rango de sueldo y moneda.
2. Modalidad (presencial, híbrida, remota) y ciudad.
3. Tipo de contratación (nómina, honorarios, proyecto).
4. Por qué pensaron en ella.

Si no interesa, una línea: «Gracias por pensar en mí, Lucía. Por ahora no estoy buscando; si cambia, te escribo».

**colega.** Corto y de igual a igual. Una referencia a lo que dijo y, si cabe, una pregunta.

**favor.** La prueba no es el tiempo sino si cabe en la respuesta: un favor «chico» se resuelve dentro del mismo
mensaje, en 500 caracteres o menos, sin comprometer a otra persona (una presentación pide permiso al tercero) ni una
cita (un café ocupa agenda). Por qué 500: es lo que se lee en el teléfono sin deslizar; si la respuesta necesita más,
ya es un trabajo y no un favor (regla de casa). Si cabe, se hace ahí mismo. Si no, una línea honesta: qué sí puede
hacer o cuándo.

**venta y basura.** Nada. Si la persona pide contestar, «Gracias, no me interesa» y ya.

## Señales del script
`senales.mjs` no decide la bandeja: da evidencia. Plantilla probable con 2 señales o más; posible estafa con 1 señal
fuerte. `sacar-de-aqui` es débil (en LATAM WhatsApp es canal normal de negocio): solo cuenta en un primer mensaje al
que no contestaste y necesita otra señal más para dar posible estafa.

| Señal | Tipo | Qué ve |
|---|---|---|
| `rapido` | plantilla | primer mensaje 10 minutos o menos después de aceptar |
| `sin-ti` | plantilla | «vi tu perfil» o parecido, sin nombrar nada concreto de la persona |
| `nombre-de-molde` | plantilla | nombre en mayúsculas, con apellidos completos o un hueco sin rellenar |
| `agenda` | plantilla | enlace de agenda en el primer mensaje |
| `pide-llamada` | plantilla | pide llamada o reunión en el primer mensaje |
| `presentacion-larga` | plantilla | más de 60 palabras antes de la primera pregunta |
| `reclamo` | plantilla | insiste sin que la persona haya contestado |
| `sacar-de-aqui` | estafa (débil) | primer mensaje sin respuesta tuya que pide pasar a otra app de mensajes |
| `pago-adelantado` | estafa | empleo o negocio que pide pagar o invertir primero |
| `enlace-acortado` | estafa | un enlace que esconde a dónde lleva |
| `urgencia-de-dinero` | estafa | promete ganancias o mete prisa con dinero |
| `datos-sensibles` | estafa | pide identificación, datos bancarios o códigos |

Ante una posible estafa: no abrir enlaces, no dar datos, reportar a mano desde LinkedIn y no contestar.

<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Las tres piezas

Ejemplos escritos para este repo con una persona inventada: Mariana, contadora en Guadalajara, que quiere hablar con
Patricia, directora de compras de una cadena de farmacias que ayer publicó sobre desabasto.

## Nota de invitación (`nota`, 200 caracteres en cuenta gratuita)
Cupo: en cuenta gratuita LinkedIn solo deja poner nota en unas 5 invitaciones al mes (según su ayuda, consultada el
12 de diciembre de 2026; lo cambia y varía por cuenta, así que revísalo en la tuya). Con Premium no hay ese cupo.
Gasta cada nota en alguien con motivo real.
Se arma de atrás para adelante: primero decides qué le aportas y después cómo lo abres.
1. **Su frase**: cita en pocas palabras algo que ella dijo o hizo. La cita prueba que leíste; «vi tu perfil» no
   prueba nada.
2. **Tu ángulo**: qué le sumas o en qué ves distinto el tema, con un caso tuyo. Quién eres se nota por el ángulo;
   no hace falta presentarte con cargo.
3. **Opcional, una pregunta de opinión**: algo que ella conteste con su experiencia, nunca con su agenda. Si la
   pregunta pide tiempo (llamada, demo, «platicamos»), no va.

> Patricia, «el desabasto no se arregla en compras» me hizo ruido. En las dos cadenas que audito el hueco era cuentas
> por pagar atrasadas. ¿En farmacias pasa igual?

(162 caracteres.) Si no hay frase suya que citar, no hay nota: propón comentar primero dos o tres publicaciones suyas.

## Primer mensaje (`primero`, 420 caracteres, cuando acepte)
1. **Di para qué escribes en la primera frase**, sin cortesía de relleno: el motivo cabe en una línea.
2. **Un caso, no un consejo**: algo que te pasó o le pasó a un cliente con el tema de ella, con número si lo hay.
   Contar un caso deja que ella saque su conclusión; dar un consejo sin que lo pida suena a venta.
3. **Termina en su terreno**: una sola pregunta sobre cómo lo vive ella, que se conteste sin abrir nada.
4. **Que no tenga que salir de LinkedIn**: sin enlaces, calendarios ni archivos adjuntos.

> Patricia, te escribo por lo de las cuentas por pagar: en una de esas cadenas, ordenar los pagos por proveedor crítico bajó
> un 18 % los pedidos de último minuto en tres meses. ¿Tú lo ves más como tema de finanzas o de compras?

El 18 % sale de `memoria/pruebas.md`. Si no está ahí, va `[FALTA: dato de un cliente]` y se lo dices a la persona.

## Seguimiento (`seguimiento`, 300 caracteres, uno solo)
- Va 6 días hábiles después del primero, solo si no contestó.
- Trae **algo nuevo**: una nota que ella publicó después, un dato que encontraste, una pregunta distinta.
- Nada de «¿viste mi mensaje?», «solo para dar seguimiento» ni «retomo».

> Patricia, vi que en tu último post mencionas que van a cambiar de distribuidor en enero. Si te sirve, tengo una
> lista de 6 preguntas que uso con mis clientes antes de firmar con un proveedor nuevo.

Si tampoco contesta, la conversación se cierra. Se puede volver a escribir solo con un motivo nuevo de verdad, y eso
ya es otra `nota` o un comentario público.

## Lo que el script revisa
| Revisión | nota | primero | seguimiento |
|---|---|---|---|
| Largo (el mayor entre caracteres visibles y unidades) | 200 (Premium: `--tope 300`) | 420 | 300 |
| Enlace o agenda | bloquea | bloquea | se permite |
| Más de una pregunta | bloquea | bloquea | bloquea |
| Pedir algo (agendar, llamada, reunión, cotización, demo) | bloquea | | |
| Fórmulas de reclamo | | | aviso |
| 10 invitaciones con nota hoy (`--trabajo`, `--hoy`) | aviso | | |

Los topes de la plataforma están a diciembre de 2026 y pueden cambiar: por eso se ajustan con `--tope`.

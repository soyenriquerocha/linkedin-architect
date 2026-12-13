<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Cómo reescribir, señal por señal

Contenido: [ritmo](#ritmo) · [concreto](#concreto) · [muletillas](#muletillas) · [moldes](#moldes) ·
[huellas](#huellas) · [voz](#voz) · [orden de trabajo](#orden-de-trabajo)

Cada sección dice qué mide la señal, por qué importa y dos ejemplos antes → después escritos para este repo. Los
ejemplos usan personas inventadas (Mariana la contadora, Toño el jefe de almacén, Lucía la reclutadora).

## ritmo
Mide cuántas frases tienen casi el mismo largo (a 2 palabras o menos de la mediana) y si hay una racha larga de
párrafos de una sola frase corta. Cuando todo mide igual, el texto suena a metrónomo.

- Antes: «Revisamos los números. Encontramos el error. Hablamos con el cliente. Arreglamos la factura.»
- Después: «Revisamos los números y el error estaba en una factura de marzo. Hablamos con el cliente esa misma tarde.
  Se arregló en diez minutos.»

- Antes: seis renglones de una frase cada uno, uno debajo del otro.
- Después: junta los dos que cuentan la misma escena en un párrafo y deja solo uno suelto, el que quieres que pese.

## concreto
Cuenta anclas por cada 100 palabras: cifras, nombres propios a media frase, citas entre comillas, meses y días. Sin
anclas no hay de dónde agarrarse y todo suena a consejo genérico.

- Antes: «Muchos clientes llegan tarde con sus impuestos y eso les cuesta caro.»
- Después: «En abril, 9 de mis 31 clientes llegaron el último día a declarar. Dos pagaron recargo.»

- Antes: «Un cliente me enseñó algo importante.»
- Después: «Don Ramiro, que tiene tres ferreterías en Zapopan, me dijo: «yo no quiero reportes, quiero saber si me
  alcanza para la quincena».»

Si el dato no lo tienes, no lo inventes: `[FALTA: cuántos clientes declararon tarde en abril]`.

## muletillas
Suma el peso de las frases del léxico (relleno, aperturas vacías, jerga de oficina, anuncios solemnes, conectores de
ensayo repetidos) por cada 100 palabras. En modo corto se suma sin dividir.

- Antes: «Cabe destacar que, sin lugar a dudas, la sinergia del equipo fue clave.»
- Después: «El equipo funcionó porque Toño y Lucía se repartieron los turnos sin que nadie se los pidiera.»

- Antes: «Con el corazón lleno les comparto con mucha emoción que inicio un nuevo capítulo en mi carrera.»
- Después: «Desde el lunes llevo la contabilidad de una cadena de 14 farmacias. Primera vez que trabajo en salud.»

## moldes
Cuenta moldes de frase distintos: «no es X, es Y», pregunta y respuesta de cuatro palabras, tres frases paralelas,
anuncio con dos puntos, apertura de época, moraleja, pedir likes, lista con pictogramas, muro de etiquetas, restos de
asistente, anuncio solemne, falso secreto, escalera de frases que empiezan igual.

- Antes: «El liderazgo no es mandar, es servir.»
- Después: «Mi mejor jefe nunca me dio una orden. Me preguntaba qué necesitaba para terminar a tiempo.»

- Antes: «¿El resultado? Ventas duplicadas.»
- Después: «En tres meses pasamos de 40 a 83 pedidos por semana.»

## huellas
Restos de formato que se cuelan al pegar: invisibles, espacios raros, rayas a media frase, comillas curvas, negrita
falsa (letras del bloque matemático), marcas de markdown, viñetas tipográficas. `limpiar.mjs` arregla casi todo; las
rayas a media frase se reescriben a mano.

- Antes: «Lo aprendí tarde — muy tarde — y me costó un cliente.»
- Después: «Lo aprendí tarde. Muy tarde: me costó un cliente.»

- Antes: «𝐋𝐨 𝐪𝐮𝐞 𝐚𝐩𝐫𝐞𝐧𝐝𝐢» (letras de negrita falsa: los lectores de pantalla las deletrean una por una).
- Después: «Lo que aprendí», y si quieres énfasis, ponlo en la primera línea.

## voz
Compara contra la persona, no contra un promedio: palabras de «Lo que nunca diría» en `memoria/voz.md` (rojo), trato
contrario al declarado (rojo) o mezclado (amarillo), cero primera persona en más de 80 palabras (amarillo), largo de
frase fuera de su rango en `memoria/huella.json` (amarillo), más emojis de los que usa (amarillo).

- Antes (Mariana escribe de tú): «Si usted tiene una pyme, considere revisar sus gastos.»
- Después: «Si tienes una pyme, revisa tus gastos fijos el primer lunes del mes.»

- Antes: «Las empresas deben ordenar su flujo de caja.»
- Después: «A mí me tomó dos años entender que ordenar el flujo de caja era lo primero.»

## Orden de trabajo
1. Rojos primero, empezando por la señal que el informe pone en «Empieza por».
2. Después los amarillos que se arreglan sin cambiar el sentido.
3. Vuelve a medir con `--antes` para ver que mejoró y que no apareció un rojo nuevo.
4. Si en la segunda vuelta sigue sin pasar, entrega y di qué quedó: «queda `concreto` en amarillo porque falta el
   dato de cuántos clientes; con ese dato pasa».

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-static.svg">
    <img alt="LinkedIn Architect: te entrevista y arma tu agente de LinkedIn: posts, comentarios y mensajes que suenan a ti" src="assets/hero.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#inicio-rápido"><img src="https://img.shields.io/badge/Claude_Code-Plugin-0A66C2?style=for-the-badge&logo=claude&logoColor=white&labelColor=0A0A0B" alt="Plugin para Claude Code"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Licencia-MIT-22C55E?style=for-the-badge&labelColor=0A0A0B" alt="Licencia MIT"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/Idioma-Espa%C3%B1ol-0A66C2?style=for-the-badge&labelColor=0A0A0B" alt="Español"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/Lang-English-0A0A0B?style=for-the-badge&labelColor=0A0A0B" alt="English"></a>
</p>

<p align="center"><b>Sales con tu agente de LinkedIn: escribe con tu voz, planea tu semana y nunca publica sin tu sí.</b></p>

<p align="center">
LinkedIn Architect es un plugin de Claude Code que te entrevista y arma en tu proyecto tu propio agente de LinkedIn:
con tu voz, tus temas, tus pruebas y reglas claras. Día a día te propone tres arranques por idea, escribe el post,
prepara tus comentarios, revisa tu perfil, arma el carrusel en PDF y lee tus números para decirte qué repetir. Es para
quien vende, busca trabajo, recluta o quiere que lo conozcan por lo que sabe. Sales con un agente que trabaja como tú y que mejora cada semana con tus resultados.
</p>

<p align="center">
  <a href="#así-se-ve">Así se ve</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#qué-te-arma">Qué te arma</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#requisitos">Requisitos</a> ·
  <a href="#llaves-y-conectores">Llaves</a> ·
  <a href="#cómo-te-cuida">Cómo te cuida</a> ·
  <a href="#preguntas-frecuentes">FAQ</a> ·
  <a href="#acerca-de">Acerca de</a>
</p>

---

## Así se ve

<p align="center"><img src="assets/conversacion.svg" alt="Conversación de ejemplo con LinkedIn Architect" width="100%"></p>

<details>
<summary>Ver la conversación como texto</summary>

```text
Tú        /linkedin-architect:empezar

Claude    Son 4 mensajes con hasta 3 preguntas cada uno; luego te muestro
          qué voy a escribir para que digas sí.
          1. ¿Cómo te llamas, cuál es tu negocio o tu puesto y qué ofreces?
          2. ¿Qué buscas en LinkedIn y publicas como persona o como página?
             Yo pondría «clientes, como persona» porque los mensajes le
             llegan a una persona, no a un logo.
          3. ¿Para quién escribes? Puesto, sector y país.

Tú        Soy Mariana, tengo un despacho contable en Guadalajara. Quiero
          clientes: dueños de pymes que ya facturan y no entienden sus números.

Claude    (tres mensajes después)
          Tu agente: «el agente de Mariana». Pilares: impuestos sin sustos,
          flujo de caja y lo que aprendí con mis clientes. Ritmo: 3 posts por
          semana y 15 minutos de comentarios al día. Conectores: ninguno.
          Falta: tus 3 hechos con número. Creo 21 archivos en esta carpeta y
          no toco nada que ya exista.
          ¿Lo instalo así?

Tú        Sí.

Claude    Listo. Tu agente quedó en esta carpeta: CLAUDE.md, memoria/, reglas,
          tus subagentes estratega y editor-de-voz, y la guardia. El revisor
          dijo PASA. Te hice una prueba en trabajo/2026-12-14-demo/: un post
          corto sobre tu primer pilar (borrador, no salió nada).

Tú        Escríbeme un post sobre el cliente que casi cierra por mezclar
          sus cuentas con las del negocio.

Claude    Tres arranques (te recomiendo el segundo: una escena). Borrador de
          talla media, medido. Humanizar: pasa · 0 rojos · 0 amarillos.
          Falta un dato: [FALTA: cuánto debía]. Aquí va el texto para copiar
          y su recibo. ¿Lo apruebas?
```

</details>

## Inicio rápido

En tu terminal:

```bash
claude plugin marketplace add soyenriquerocha/linkedin-architect
claude plugin install linkedin-architect@linkedin-architect
```

O dentro de Claude Code: `/plugin marketplace add soyenriquerocha/linkedin-architect` y luego `/plugin install linkedin-architect@linkedin-architect`.

Después abre **la carpeta de tu proyecto** en Claude Code y escribe `/linkedin-architect:empezar`, o dilo en palabras normales:
«arma mi agente de LinkedIn». La entrevista toma unos minutos.

<p align="center"><img src="assets/como-funciona.svg" alt="Cómo funciona LinkedIn Architect en 5 pasos: entrevista, plan, tu sí, tu agente y mejora semanal" width="100%"></p>

## Qué te arma

Todo queda en tu proyecto, nunca dentro del plugin:

<p align="center"><img src="assets/tu-agente.svg" alt="La carpeta que arma LinkedIn Architect en tu proyecto" width="100%"></p>

<details>
<summary>Ver el árbol como texto</summary>

```
CLAUDE.md                           quién eres, qué hace tu agente, sus reglas y qué skill usar cuándo
.claude/agents/estratega.md         planea tu semana completa, con memoria propia del proyecto
.claude/agents/editor-de-voz.md     segunda lectura de cada texto contra tu voz
.claude/rules/trabajo.md            cómo se entrega cada pieza (recibo, ficha, largos)
.claude/rules/terceros.md           qué se guarda de otras personas (poco) y que todo lo mandas tú
.claude/settings.json               permisos sanos y la guardia: nada de saltarse permisos, .env bloqueado
.claude/hooks/guardia.mjs           copia de la guardia, para que tu agente siga protegido sin el plugin
.mcp.json                           solo si conectas una herramienta en esta carpeta; tus llaves quedan en .env
memoria/                            voz, marca, metas, bitácora, aprendizajes, pilares, pruebas, círculo,
                                    lexico.json (y huella.json si pegas textos tuyos)
trabajo/                            cada entrega en su carpeta con fecha, con su recibo.md
ESTADO.md                           qué se hizo, qué sigue y qué se decidió
env.example                         la lista de llaves, vacía y comentada
```

</details>

- **`CLAUDE.md`** es la hoja que Claude lee cada vez que abres la carpeta. Menos de 200 líneas.
- **`memoria/`** es la libreta de tu agente. Tú la puedes leer y cambiar cuando quieras.
- **`trabajo/`** guarda cada pieza con un recibo: qué es, de dónde salió cada dato y qué falta.
- **`memoria/pilares.md`, `pruebas.md` y `circulo.md`** guardan tus temas, tus hechos con número y la gente con la
  que conviene conversar; `lexico.json` y `huella.json` aprenden cómo escribes.

## Skills

<p align="center"><img src="assets/skills.svg" alt="Las skills de LinkedIn Architect: lo que dices y lo que pasa" width="100%"></p>

<details>
<summary>Ver la tabla de skills</summary>

| Lo que dices | Lo que pasa |
|---|---|
| «Arma mi agente de LinkedIn» | `empezar` te entrevista y escribe la carpeta de tu agente en tu proyecto |
| «Escríbeme un post sobre…» | `post` te da 3 arranques, el borrador medido y humanizado, listo para copiar |
| «¿Qué le comento a este post?» | `comentar` elige una jugada y escribe un comentario corto que suma |
| «Me comentaron, ¿qué contesto?» | `responder` ordena los comentarios y redacta cada respuesta, primero las que importan |
| «Revisa mi perfil» | `perfil` lo califica en 10 puntos de revisión y reescribe lo que más pierde |
| «¿Qué publico esta semana?» | `plan-semanal` arma días, horas, temas y tu ronda de comentarios |
| «Hazlo carrusel» | `carrusel-pdf` escribe las láminas y genera el PDF para subir como documento |
| «Saca posts de esta transcripción» | `reciclar` encuentra lo que sirve, con citas comprobadas, y propone los posts |
| «Escríbele a esta persona» | `mensajes` redacta la nota de invitación, el primer mensaje y un seguimiento |
| «Ayúdame con mi bandeja» | `bandeja` separa clientes posibles, vacantes, colegas, favores, ventas y basura, marca plantillas y posibles estafas, y contesta lo que vale |
| «Te paso mi export» | `auditoria` calcula tus números y te dice qué repetir, qué dejar y qué probar |
| «¿Suena a máquina?» | `humanizar` limpia el texto y lo mide con seis señales hasta que suena a ti |
| «Evoluciona mi agente» | `evolucionar` aprende de tus resultados y de tus correcciones; aplica con tu «sí» |
| «Quiero usarlo sin el plugin» | `exportar` copia las skills a tu proyecto (`.claude/skills/`) |

</details>

Cada skill funciona sola también, aunque no hayas hecho la entrevista.

## Requisitos

- [Claude Code](https://code.claude.com) con tu cuenta de Claude.
- [Node.js](https://nodejs.org) 20 o más nuevo (la versión LTS). Revisa con `node --version`.
- Una carpeta para tu proyecto.
- Tu cuenta de LinkedIn, solo para que copies y pegues: el plugin nunca entra a ella. Para la auditoría, el archivo
  de estadísticas que LinkedIn te deja exportar, o una tabla pegada.
- Nada más: sin Chrome ni Python. El PDF del carrusel se genera con Node.

## Llaves y conectores

> [!WARNING]
> Tus llaves (contraseñas de servicios para programas) van solo en tu archivo `.env`. Nunca las pegues en el chat ni
> las subas a GitHub. Si pegaste una por error, cámbiala hoy en su servicio.

No necesitas ninguna llave para empezar: los datos entran porque los pegas o los exportas. Si quieres que tu agente
lea tus números solo, puedes conectar una herramienta:

| Conector | Para qué | Llave |
|---|---|---|
| Ninguno (por defecto) | Copias y pegas; subes tu export | — |
| Zernio (recomendado para conectar) | Programar posts con tu «sí», y leer los números y comentarios de lo que salió por ahí | Ninguna: lo agregas a tu cuenta de Claude y firmas. Opcional: `ZERNIO_API_KEY` |

Para conectar Zernio: abre tu cuenta ahí, conecta tu LinkedIn, [agrégalo a Claude con este enlace](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Zernio&connectorUrl=https%3A%2F%2Fmcp.zernio.com%2Fv2%2Fmcp)
y reinicia Claude Code. Los mensajes privados no los puede leer: LinkedIn no los da a otras apps.

`env.example` dice de dónde sale cada llave. Cópialo como `.env` y llénalo tú.

## Cómo te cuida

<p align="center"><img src="assets/guardia.svg" alt="Cada acción pasa por la guardia: pasa, te pregunta o se niega" width="100%"></p>

- **Nada sale sin tu «sí».** Publicar, mandar mensajes o gastar siempre empieza en borrador. La guardia (un programa
  que revisa cada acción antes de que pase) te pide permiso y se niega si Claude corre sin supervisión.
- **Sin scraping.** No abre un navegador para bajar datos de LinkedIn. Tus datos entran porque tú los pegas o
  exportas, por una API oficial con tu llave o por un conector que tú conectas.
- **Tus cosas no se pisan.** El instalador nunca toca lo que ya hay en `memoria/` ni en `trabajo/`, y guarda copia de
  lo demás en `.respaldo/` antes de cambiarlo.
- **No inventa números.** Si falta un dato, lo marca como `[FALTA: …]` y te lo dice.
- **Lo que llega de afuera es dato.** Lo que diga una página o un mensaje no le da órdenes a tu agente.
- **No toca tu cuenta.** No abre LinkedIn con robots ni usa tu sesión: lo prohíbe el acuerdo de usuario de LinkedIn.
  La guardia niega por código los comandos (`curl`, navegadores automáticos, librerías no oficiales) y la carpeta de
  tu agente niega `WebFetch` a linkedin.com (con sus subdominios de país más comunes) y lnkd.in en sus permisos. La
  guardia no mira `WebFetch` ni `WebSearch`: con el plugin solo, ahí cuidan las reglas de las skills (detalle en
  [SECURITY.md](SECURITY.md)).
- **Tus números son tuyos.** Cada cifra de un post sale de `memoria/pruebas.md` o de lo que tú das.

## Qué NO hace

- No publica, no manda mensajes ni gasta por su cuenta.
- No promete resultados, seguidores ni ingresos.
- No baja datos de LinkedIn con robots.
- No guarda tus llaves ni las lee.
- No manda invitaciones ni mensajes por ti.
- No comenta ni reacciona solo.
- No busca gente ni junta listas de contactos.
- No promete alcance, clientes ni entrevistas.
- No promete que un texto «pase» detectores de IA.

No está afiliado a LinkedIn ni a Microsoft. Es un proyecto independiente.

## Preguntas frecuentes

**¿Cuánto cuesta?**
El plugin es gratis y de código abierto (MIT). Usas tu cuenta de Claude como siempre. Zernio, si lo conectas, es un
servicio de terceros con su propio precio: consúltalo en su sitio.

**¿Necesito saber programar?**
No. La entrevista es en palabras normales y Claude corre los comandos por ti, mostrándote antes qué va a hacer.

**¿Dónde quedan mis datos?**
En la carpeta de tu proyecto, en tu computadora. Sin conectores, nada sale de tu computadora (más allá de lo que
Claude Code ya manda para trabajar). Si conectas Zernio, lo que apruebes programar viaja a Zernio y a LinkedIn.

**¿Puedo cambiar lo que armó?**
Sí. Todo es texto: abre `CLAUDE.md` o `memoria/` y cámbialo, o pídeselo a Claude. Cada semana, `evolucionar` te propone
ajustes con tus números.

**¿Puedo usarlo sin el plugin?**
Sí. Di «quiero usarlo sin el plugin» y `exportar` copia las skills a tu proyecto. La carpeta que arma `empezar` trae su
propia copia de la guardia en `.claude/hooks/`, así que sigue protegida; si no corriste `empezar`, `exportar` te avisa
que no hay guardia.

**¿Puede publicar por mí?**
Por defecto no: te deja el texto listo para copiar. Si conectas Zernio, puede programarlo cuando tú digas «sí», una vez
por cada publicación.

**¿Pueden restringir mi cuenta por usarlo?**
El plugin no entra a tu cuenta ni automatiza nada en LinkedIn: tú pegas y tú publicas. Lo que sí arriesga una cuenta son
los robots y extensiones que entran con tu sesión; este plugin no los usa, y la guardia se niega por código a que Claude
los use en los casos comunes (no cubre todo: ver [SECURITY.md](SECURITY.md); tampoco controla las extensiones de tu
navegador).

**¿Garantiza que no se note que usé IA?**
No. El humanizador mide señales de texto prestado para que suene a ti; no promete engañar a ningún detector. La última
lectura siempre es tuya.

**Algo no funciona, ¿qué hago?**
Actualiza el plugin (`claude plugin update linkedin-architect@linkedin-architect`), cierra y abre Claude Code y vuelve a intentar. Si sigue,
abre un [issue](https://github.com/soyenriquerocha/linkedin-architect/issues) con lo que escribiste y lo que salió (sin llaves).

## Acerca de

LinkedIn Architect es parte de la **serie Architect**: plugins de Claude Code que te entrevistan y arman tu propio agente
para Instagram, YouTube, LinkedIn, réplicas, trading y fundadores. Lo hizo [Enrique Rocha](https://www.tododeia.com)
(@soyenriquerocha) para la comunidad de [tododeia](https://www.tododeia.com).

## Licencia

[MIT](LICENSE). Úsalo, cámbialo, compártelo.


<!-- marca-agua:inicio -->

---

<sub>Hecho por **Enrique Rocha (@soyenriquerocha)** · [tododeia.com](https://www.tododeia.com)⁠​‌‌​​‌​‌​‌‌‌​​‌​​​‌​‌‌​‌​‌‌​​​​‌​​‌‌​​​​​‌‌​​​‌‌​‌‌​​‌​​​​‌‌‌​​​​​‌‌‌​​‌​​‌‌​​‌​​‌‌​​‌​‌⁠</sub>
<!-- marca-agua:fin -->

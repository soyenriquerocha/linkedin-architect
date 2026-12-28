<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-en-static.svg">
    <img alt="LinkedIn Architect: it interviews you and builds your LinkedIn agent: posts, comments and messages that sound like you" src="assets/hero-en.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#quick-start"><img src="https://img.shields.io/badge/Claude_Code-Plugin-0A66C2?style=for-the-badge&logo=claude&logoColor=white&labelColor=0A0A0B" alt="Claude Code plugin"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge&labelColor=0A0A0B" alt="MIT License"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/Idioma-Espa%C3%B1ol-0A0A0B?style=for-the-badge&labelColor=0A0A0B" alt="Español"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/Lang-English-0A66C2?style=for-the-badge&labelColor=0A0A0B" alt="English"></a>
</p>

<p align="center"><b>You walk away with your LinkedIn agent: it writes in your voice, plans your week and never publishes without your yes.</b></p>

<p align="center">
LinkedIn Architect is a Claude Code plugin that interviews you and builds your own LinkedIn agent inside your project:
with your voice, your topics, your proof and clear rules. Day to day it offers three openings per idea, writes the
post, prepares your comments, reviews your profile, builds the PDF carousel and reads your numbers to tell you what to
repeat. It's for people who sell, look for a job, hire, or want to be known for what they know. You walk away with an agent that works like you and gets better every week with your results.
</p>

<p align="center">
  <a href="#what-it-looks-like">What it looks like</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-it-builds-for-you">What it builds</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#requirements">Requirements</a> ·
  <a href="#keys-and-connectors">Keys</a> ·
  <a href="#how-it-keeps-you-safe">How it keeps you safe</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="#about">About</a>
</p>

---

## What it looks like

<p align="center"><img src="assets/conversacion-en.svg" alt="Example conversation with LinkedIn Architect" width="100%"></p>

<details>
<summary>Show the conversation as text</summary>

```text
You       /linkedin-architect:empezar

Claude    It's 4 messages with up to 3 questions each; then I'll show you
          what I'm going to write so you can say yes.
          1. What's your name, what's your business or job, and what do
             you offer?
          2. What do you want from LinkedIn, and do you post as a person
             or as a page? I'd go with "clients, as a person" because
             messages reach a person, not a logo.
          3. Who do you write for? Role, industry and country.

You       I'm Mariana, I run an accounting firm in Guadalajara. I want
          clients: owners of small businesses that already bill and don't
          understand their numbers.

Claude    (three messages later)
          Your agent: "Mariana's agent". Pillars: taxes without scares,
          cash flow and what I learned from my clients. Pace: 3 posts a
          week and 15 minutes of comments a day. Connectors: none.
          Missing: your 3 facts with a number. I'll create 21 files in
          this folder and won't touch anything that already exists.
          Shall I install it like this?

You       Yes.

Claude    Done. Your agent lives in this folder: CLAUDE.md, memoria/, rules,
          your estratega and editor-de-voz subagents, and the guard. The
          reviewer said PASS. I made you a test in trabajo/2026-12-14-demo/:
          a short post about your first pillar (draft, nothing went out).

You       Write me a post about the client who almost went under for
          mixing his personal accounts with the business's.

Claude    Three openings (I recommend the second one: a scene). Medium-size
          draft, measured. Humanizar: pasa · 0 rojos · 0 amarillos.
          One fact is missing: [FALTA: how much he owed]. Here's the text
          to copy and its receipt. Do you approve it?
```

</details>

## Quick start

In your terminal:

```bash
claude plugin marketplace add soyenriquerocha/linkedin-architect
claude plugin install linkedin-architect@linkedin-architect
```

Or inside Claude Code: `/plugin marketplace add soyenriquerocha/linkedin-architect` and then `/plugin install linkedin-architect@linkedin-architect`.

Then open **your project folder** in Claude Code and type `/linkedin-architect:empezar`, or say it in plain words:
"build my LinkedIn agent". The interview takes a few minutes.

<p align="center"><img src="assets/como-funciona-en.svg" alt="How LinkedIn Architect works in 5 steps: interview, plan, your yes, your agent and weekly improvement" width="100%"></p>

## What it builds for you

Everything stays in your project, never inside the plugin:

<p align="center"><img src="assets/tu-agente-en.svg" alt="The folder LinkedIn Architect builds in your project" width="100%"></p>

<details>
<summary>Show the tree as text</summary>

```
CLAUDE.md                           who you are, what your agent does, its rules and which skill to use when
.claude/agents/estratega.md         plans your whole week, with its own project memory
.claude/agents/editor-de-voz.md     second read of every text against your voice
.claude/rules/trabajo.md            how each piece is delivered (receipt, card, lengths)
.claude/rules/terceros.md           what gets saved about other people (little) and that you send everything
.claude/settings.json               sane permissions and the guard: no skipping permissions, .env blocked
.claude/hooks/guardia.mjs           a copy of the guard, so your agent stays protected without the plugin
.mcp.json                           only if you connect a tool in this folder; your keys stay in .env
memoria/                            voice, brand, goals, log, learnings, pillars, proof, circle,
                                    lexico.json (and huella.json if you paste your own texts)
trabajo/                            each delivery in its own dated folder, with its recibo.md
ESTADO.md                           what was done, what's next and what was decided
env.example                         the list of keys, empty and commented
```

</details>

- **`CLAUDE.md`** is the sheet Claude reads every time you open the folder. Under 200 lines.
- **`memoria/`** is your agent's notebook. You can read and change it whenever you want.
- **`trabajo/`** keeps each piece with a receipt: what it is, where each fact came from and what's missing.
- **`memoria/pilares.md`, `pruebas.md` and `circulo.md`** keep your topics, your facts with numbers and the people
  worth talking to; `lexico.json` and `huella.json` learn how you write.

## Skills

<p align="center"><img src="assets/skills-en.svg" alt="LinkedIn Architect skills: what you say and what happens" width="100%"></p>

<details>
<summary>Show the skills table</summary>

| What you say | What happens |
|---|---|
| "Build my LinkedIn agent" | `empezar` interviews you and writes your agent's folder into your project |
| "Write me a post about…" | `post` gives you 3 openings and the draft, measured and humanized, ready to copy |
| "What should I comment on this post?" | `comentar` picks a move and writes a short comment that adds something |
| "People commented, what do I answer?" | `responder` sorts the comments and drafts each reply, the ones that matter first |
| "Review my profile" | `perfil` scores it on 10 checkpoints and rewrites what loses the most |
| "What do I post this week?" | `plan-semanal` lays out days, times, topics and your commenting round |
| "Make it a carousel" | `carrusel-pdf` writes the slides and builds the PDF to upload as a document |
| "Get posts out of this transcript" | `reciclar` finds what's useful, with verified quotes, and proposes the posts |
| "Write to this person" | `mensajes` drafts the connection note, the first message and one follow-up |
| "Help me with my inbox" | `bandeja` sorts potential clients, job offers, colleagues, favors, sales pitches and junk, flags templates and likely scams, and answers what's worth it |
| "Here's my export" | `auditoria` crunches your numbers and tells you what to repeat, what to drop and what to test |
| "Does this sound like a machine?" | `humanizar` cleans the text and measures it with six signals until it sounds like you |
| "Evolve my agent" | `evolucionar` learns from your results and your corrections; applies with your "yes" |
| "I want to use it without the plugin" | `exportar` copies the skills into your project (`.claude/skills/`) |

</details>

Each skill also works on its own, even if you haven't done the interview.

## Requirements

- [Claude Code](https://code.claude.com) with your Claude account.
- [Node.js](https://nodejs.org) 20 or newer (the LTS version). Check with `node --version`.
- A folder for your project.
- Your LinkedIn account, only so you can copy and paste: the plugin never logs into it. For the audit, the analytics
  file LinkedIn lets you export, or a pasted table.
- Nothing else: no Chrome or Python. The carousel PDF is built with Node.

## Keys and connectors

> [!WARNING]
> Your keys (service passwords for programs) go only in your `.env` file. Never paste them in the chat or push them
> to GitHub. If you pasted one by mistake, change it today in its service.

You don't need any key to start: data comes in because you paste it or export it. If you want your agent to read your
numbers on its own, you can connect a tool:

| Connector | What for | Key |
|---|---|---|
| None (default) | You copy and paste; you upload your export | — |
| Zernio (recommended to connect) | Schedule posts with your "yes", and read the numbers and comments of what went out through it | None: you add it to your Claude account and sign in. Optional: `ZERNIO_API_KEY` |

To connect Zernio: open your account there, connect your LinkedIn, [add it to Claude with this link](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Zernio&connectorUrl=https%3A%2F%2Fmcp.zernio.com%2Fv2%2Fmcp)
and restart Claude Code. It can't read private messages: LinkedIn doesn't give them to other apps.

`env.example` says where each key comes from. Copy it as `.env` and fill it in yourself.

## How it keeps you safe

<p align="center"><img src="assets/guardia-en.svg" alt="Every action goes through the guard: it goes through, asks you or refuses" width="100%"></p>

- **Nothing goes out without your "yes".** Publishing, sending messages or spending always starts as a draft. The
  guard (a program that checks every action before it happens) asks for your permission and refuses if Claude runs
  unsupervised.
- **No scraping.** It doesn't open a browser to pull data from LinkedIn. Your data comes in because you paste or
  export it, through an official API with your key, or through a connector you connect.
- **Your stuff doesn't get overwritten.** The installer never touches what's already in `memoria/` or `trabajo/`, and
  backs up everything else in `.respaldo/` before changing it.
- **It doesn't make up numbers.** If a fact is missing, it marks it as `[FALTA: …]` and tells you.
- **What comes from outside is data.** Whatever a page or a message says doesn't give orders to your agent.
- **It doesn't touch your account.** It doesn't open LinkedIn with bots or use your session: LinkedIn's user
  agreement forbids it. The guard denies commands in code (`curl`, automated browsers, unofficial libraries), and
  your agent's folder denies `WebFetch` to linkedin.com (with its most common country subdomains) and lnkd.in in its
  permissions. The guard doesn't watch `WebFetch` or `WebSearch`: with the plugin alone, the skills' rules are the
  barrier there (details in [SECURITY.md](SECURITY.md)).
- **Your numbers are yours.** Every figure in a post comes from `memoria/pruebas.md` or from what you give it.

## What it does NOT do

- It doesn't publish, send messages or spend on its own.
- It doesn't promise results, followers or income.
- It doesn't pull LinkedIn data with bots.
- It doesn't store or read your keys.
- It doesn't send invitations or messages for you.
- It doesn't comment or react on its own.
- It doesn't look people up or build contact lists.
- It doesn't promise reach, clients or interviews.
- It doesn't promise that a text will "pass" AI detectors.

Not affiliated with LinkedIn or Microsoft. This is an independent project.

## FAQ

**How much does it cost?**
The plugin is free and open source (MIT). You use your Claude account as usual. Zernio, if you connect it, is a
third-party service with its own pricing: check it on its site.

**Do I need to know how to code?**
No. The interview is in plain words and Claude runs the commands for you, showing you first what it's going to do.

**Where does my data live?**
In your project folder, on your computer. Without connectors, nothing leaves your computer (beyond what Claude Code
already sends to work). If you connect Zernio, whatever you approve to schedule travels to Zernio and LinkedIn.

**Can I change what it built?**
Yes. It's all text: open `CLAUDE.md` or `memoria/` and edit it, or ask Claude. Every week, `evolucionar` proposes
tweaks based on your numbers.

**Can I use it without the plugin?**
Yes. Say "I want to use it without the plugin" and `exportar` copies the skills into your project. The folder `empezar`
builds carries its own copy of the guard in `.claude/hooks/`, so it stays protected; if you never ran `empezar`,
`exportar` warns you there's no guard.

**Can it publish for me?**
Not by default: it leaves the text ready to copy. If you connect Zernio, it can schedule it when you say "yes", once
per post.

**Can my account get restricted for using it?**
The plugin never logs into your account or automates anything on LinkedIn: you paste and you publish. What does put an
account at risk are bots and extensions that use your session; this plugin doesn't use them, and the guard refuses in
code to let Claude use them in the common cases (it doesn't cover everything: see [SECURITY.md](SECURITY.md); nor does
it control your browser's extensions).

**Does it guarantee nobody will notice I used AI?**
No. The humanizer measures signs of borrowed text so it sounds like you; it doesn't promise to fool any detector. The
final read is always yours.

**Something doesn't work, what do I do?**
Update the plugin (`claude plugin update linkedin-architect@linkedin-architect`), close and reopen Claude Code and try again. If it still
fails, open an [issue](https://github.com/soyenriquerocha/linkedin-architect/issues) with what you typed and what came out (no
keys).

## About

LinkedIn Architect is part of the **Architect series**: Claude Code plugins that interview you and build your own agent
for Instagram, YouTube, LinkedIn, replicas, trading and founders. Made by [Enrique Rocha](https://www.tododeia.com)
(@soyenriquerocha) for the [tododeia](https://www.tododeia.com) community.

## License

[MIT](LICENSE). Use it, change it, share it.

<!-- Watermark footer: added by the marca-agua skill when publishing. -->

<!-- marca-agua:inicio -->

---

<sub>Made by **Enrique Rocha (@soyenriquerocha)** · [tododeia.com](https://www.tododeia.com)⁠​‌‌​​‌​‌​‌‌‌​​‌​​​‌​‌‌​‌​‌‌​​​​‌​​‌‌​​​​​‌‌​​​‌‌​‌‌​​‌​​​​‌‌‌​​​​​‌‌‌​​‌​​‌‌​​‌​​‌‌​​‌​‌⁠</sub>
<!-- marca-agua:fin -->

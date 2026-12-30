# Munin

**English** | [Português](README.pt-BR.md)

**A personal planning and habits system, with its business rules written in SQL and an AI assistant, Huginn, that reads everything and only proposes.**

React + TypeScript (PWA) · Postgres/Supabase with RLS · Deno Edge Functions · Claude API · Cloudflare

<p align="center">
  <img src="docs/imagens/hoje-computador.png" alt="Today: the one thing for the day, the day's time blocks and the habits being built and on routine" width="860">
</p>

> Public showcase. Development happens in a private repository since November 16, 2026 (40 commits as of this update); this one holds the code, the decision documents and the screens, without personal content.

## The problem

Tasks in one app, habits in a notebook, focus hours in another, loose notes, goals scattered across spreadsheets. Each tool works on its own, and none of them talk to each other. Worse: adding up the rules of several productivity methods, the plan asked for dozens of goals a month. Each one fit on its own; together, they didn't.

Munin starts from a simple idea: **map everything, commit to little.** It keeps the whole map, but limits how many things can be in play at the same time. When a limit is reached, the database refuses or warns instead of accepting one more.

## The flow

Everything in the app is a single flow: the plan steps down in scale, from the long term to the focus session, and the review steps back up. There are three scales, each with its own one thing: the cycle (variable length), the sprint (one or two weeks) and the day.

```mermaid
flowchart TB
  subgraph System["System: the Constitution (pillars and limits)"]
    direction TB
    Areas[Life areas] --> Vision[Long-term vision]
    Areas --> Habits[Habits<br/>being built and routine]
    Vision --> Cycle[Cycle<br/>one thing and objectives]
    Cycle --> Sprint[Sprint<br/>task board]
    Sprint --> Day[Day<br/>one thing and time blocks]
    Day --> Focus[Focus sessions]
    Cycle --> Projects
    Projects --> Tasks
    Inbox[Inbox] --> Tasks
    Inbox --> Notes[Notes: the Pensieve]
    Tasks --> Sprint
    Habits --> Day
    Focus -. review .-> Day
    Day -. review .-> Sprint
    Sprint -. review .-> Cycle
  end
```

The System screen is the app's "Constitution": six pillars, each grounded in an author (Ali Abdaal, Cal Newport, Gary Keller, David Allen, Tiago Forte), the editable limits and a clickable map of how the pieces connect. Next to it sits the Arsenal of techniques, which says how to fulfil each pillar. The Constitution only changes by amendment, with a written reason and a kept history; the Arsenal changes at any time.

## Screens

| | |
|---|---|
| ![Sprint board](docs/imagens/sprint.png) | ![An area's page](docs/imagens/area.png) |
| **Projects and Tasks**: the sprint board (Backlog, To do, Doing, In review and Done), one context at a time, work or personal, each with its own limits. | **Area**: the long-term vision, the mode (in focus, maintenance or paused), the minimum standard, the week's habits and the linked projects. |
| ![System: how the pieces connect](docs/imagens/sistema-mapa.png) | ![Huginn, the assistant](docs/imagens/huginn.png) |
| **System**: the map of the pieces next to the limits. | **Huginn**: a conversation that reads the app through tools and, when it makes sense, leaves a proposal for the person to accept or decline. |

<p align="center">
  <img src="docs/imagens/hoje-celular.png" alt="Today on the phone" width="260">
  &nbsp;&nbsp;
  <img src="docs/imagens/habitos-celular.png" alt="Habits on the phone" width="260">
</p>

On the phone, the app is installable (PWA), with tabs at the bottom and one column at a time. The interface is in Portuguese, and every screen uses fictional data.

## Engineering decisions

**Business rules live in the database.** The app doesn't decide whether a day counts toward the weekly goal, whether another area fits in focus or where the sprint starts. That's SQL: views for reading, functions for writing and triggers for the limits. The app reads `v_*`, calls functions and, when the database refuses with `raise exception`, shows the message, already written for the person.

- 23 numbered migrations, no ORM: 23 tables, 11 views, 42 functions and 33 triggers.
- Every table has row-level security; without a login, the API reads nothing. Every view uses `security_invoker`.
- Examples of rules:
  - At most 2 areas in focus per cycle and 3 habits being built: to adopt a new one, another moves to routine. These limits block.
  - "Doing" has a limit per context (3 for work, 2 for personal), and so do active projects. Going over turns the column red instead of blocking; "In review" stays out of the count, because the work has left the person's hands.
  - When the sprint turns over, what was in Doing or In review stays in the new sprint, and what was in To do goes back to the backlog. It's a view (`v_tarefa`), not a nightly job: nothing is written until the person touches the card.
  - A habit has a goal and a minimum version. The minimum counts for the week, and there's no streak to break.
- `sprint_de(day)` and `inicio_da_semana(day)` are the only definitions of sprint and week (Sunday to Saturday); the app and the assistant both use them.

**One semantic layer for people and for the AI.** The same views the screens use feed the assistant: `revisao_da_semana()` returns the whole week as JSON, and a habit's weekly goal has a single definition (`v_habito_registro`), used by everyone.

**An assistant that proposes, not executes.** Two Edge Functions (Deno + TypeScript) use the Claude API:

- **Weekly review**: structured output (JSON Schema), validated before it reaches the screen. At most 3 observations and 3 proposals, every number cited must exist in the data, and proposed ids and values are checked against the catalog.
- **Conversation**: 9 read tools with strict schemas (week, area, habit, focus, project, notes, System...) and one `propor` (propose) tool. The loop has a round limit, and the history is stored exactly as it comes back from the API.
- Nothing changes in the app without the person accepting: a proposal becomes a change through `decidir_proposta()`, with the login of whoever decides, and the limit triggers still apply.
- The API key lives only in Supabase secrets; authentication is checked in the function's code.

**Lightness as a product requirement.** Every new feature goes through one question: does it reduce simultaneous commitments or add pressure? That's why there are no monthly goals or streaks, a habit's minimum counts, the Doing limit warns instead of punishing, and each scale has a single one thing.

## Name and identity

**Munin** and **Huginn** are Odin's ravens: memory and thought. The app remembers; the assistant thinks and proposes. In the menu, screens have plain names (Today, Habits, Notes); inside them, the metaphor may show up in the title: Notes is the **Pensieve** (Penseira).

The visual identity, "Paper and petrol", follows a few rules:

- warm neutrals and **a single action color** (petrol) across all screens;
- amber only for the one thing, garnet only for a limit that was passed;
- each area's color shows only in its icon, its dot and the top of the area's page;
- headings in Bricolage Grotesque, body text in Inter, and instructions go into an ⓘ instead of sitting loose on the screen.

## How the project is run

- **Docs first.** Before the code, a briefing and the decisions in [`docs/`](docs): the data model, the build order, the integration between modules, the assistant's architecture and the adjusted flow. When a decision changes, the document changes with it.
- **Breadth before depth.** First every module in a minimal cut and connected to the others; then each one gets deeper. A perfect, isolated module is just one more place to log things.
- **Short cycles with the real user.** Each batch is tested on the local database and in the browser (desktop and phone, light and dark), shown locally and only then published. Usage feedback becomes the next batch.
- **Pair programming with AI.** The project is built with [Claude Code](https://claude.com/claude-code): I define the product, the rules and the order, and review what goes in; the agent implements, tests and documents. The commits record the co-authorship.
- **Personal data out of the repository.** Personal content lives in the database and in a folder outside git; the repository only has structure, and the screens above use fictional data.

## Stack

| Layer | Choice |
|---|---|
| Database and rules | Postgres (Supabase): SQL migrations, views with `security_invoker`, plpgsql functions, triggers, RLS |
| App | React 19, TypeScript, Vite, PWA (vite-plugin-pwa), hand-written CSS with light and dark themes |
| AI | Claude API on Supabase Edge Functions (Deno): structured outputs, strict-schema tools, prompt caching |
| Deploy | Cloudflare Workers (static assets), on every push to `main`; migrations with `supabase db push` |
| Quality | `tsc`, oxlint, Prettier; backup with a test restore (`scripts/backup.sh --testar`) |

```
app/                  the app (screens in src/telas, shared pieces in src/componentes)
supabase/migrations/  the database, in numbered SQL
supabase/functions/   the assistant (weekly review and conversation)
supabase/seed.sql     initial areas and limits
scripts/              content loading, batch amendments, backup
docs/                 decisions and specifications (in Portuguese)
```

## Running locally

You need [Docker](https://docker.com) running and [Node](https://nodejs.org) 22 or newer. One command does the rest:

```bash
git clone https://github.com/gmcosta94/hub-produtividade-public.git
cd hub-produtividade-public
node scripts/experimentar.mjs
```

It starts the database on your computer, loads a fictional cycle in progress, creates a test user, installs the app and opens the browser at `http://localhost:5174`. The e-mail and password are printed in the terminal. The first run downloads the Supabase images, about 5 GB on disk; after that it takes seconds.

- `node scripts/experimentar.mjs --zerado` starts without the fictional data. It applies to a new database: anything already loaded is kept.
- `node scripts/experimentar.mjs --parar` shuts the database down and keeps what you did.

Nothing leaves your computer. Tested on macOS; not yet on Windows or Linux. The app is in Portuguese.

Huginn shows up on screen but does not answer in this copy: it depends on a cloud function and an Anthropic API key.

## Documents

- [`docs/06-fluxo-ajustado.md`](docs/06-fluxo-ajustado.md): the current flow, the phases done and the next ones.
- [`docs/05-assistente.md`](docs/05-assistente.md): the AI assistant's architecture.
- [`docs/04-integracao.md`](docs/04-integracao.md): what connects the modules.
- [`docs/02-modelo-de-dados.md`](docs/02-modelo-de-dados.md): tables and conventions.
- [`CLAUDE.md`](CLAUDE.md): the project's rules, for people and for the agent.

## Status

In daily use and under construction. Next steps: bringing old notes into the Pensieve, with folders and links to areas and projects, and tying the reviews (end of day, end of sprint and end of cycle) to Huginn.

# PsyOps + Chronicle

A global political simulation: build a state, command its forces, shape public opinion and write the story everyone else reads - with the Chronicle, a deterministic civilization simulation, running inside the same app at `/chronicle`.

PsyOps (_psychological operations_) is a World War III simulation for the browser. You run a state across land, sea, air, space and cyber, juggling industry, diplomacy, covert action and information warfare while the world burns around you. The UI is a dark editorial field ledger, built mobile first.

The **Chronicle** is a second, self-running world on the same stack: three oligarchic polities, nine settlements and a few dozen notable inhabitants - farmers, merchants, artisans, soldiers, priests, scribes and the oligarchs who own the land they stand on - carrying on without a player and without an AI storyteller. There is no script, only needs, granaries, prices, beliefs, grudges and spears, interacting until history happens. It runs on its own 360-day calendar and is fully deterministic from a seed: same seed, same days, same history hash, on any machine.

## Gameplay at a glance

| Domain       | What it decides                                                        |
| ------------ | ---------------------------------------------------------------------- |
| 🪖 **Land**  | Takes and holds regions, digs into terrain                             |
| ⚓ **Sea**   | Blockades coasts, raids shipping, bombards shores, lands marines       |
| ✈️ **Air**   | Deep strikes on industry, reconnaissance, interdiction                 |
| 🛰️ **Space** | GPS precision, wide-area recon, early warning, ASAT and uplink attacks |
| 🕸️ **Cyber** | Grid, C2 and treasury attacks, influence and deception                 |

Around the fighting:

- **Statecraft** - parliamentary elections, parties, presidents and ministers, blocs, research, bonds and a treasury that has to fund all of it.
- **Economy** - factories, refineries, fabrication, energy grids, trade lanes, convoys, markets and civilian supply.
- **Civilians** - population, opinion, regime stability, conscription pressure, hospitals and migration all feed each other.
- **Forces** - army, navy and air arm: recruitment, formations, fleets, squadrons, docks, ports, battles and wars.
- **Information** - newspapers, broadcasts, propaganda, covert ops, infiltration and cyber intrusion.

Mechanics live in `src/lib/config/game/*.config.ts` (pure data and rules) and are applied by `src/lib/server/services/*`.

## The Chronicle simulation

Everything lives in `src/lib/sim/` as pure, framework-free TypeScript:

| File          | What it owns                                                                  |
| ------------- | ----------------------------------------------------------------------------- |
| `rng.ts`      | Seeded mulberry32 RNG. The sim never touches `Math.random()` or `Date.now()`. |
| `calendar.ts` | 12×30-day calendar, seasons, crop growth by season.                           |
| `types.ts`    | World state as plain JSON (serialisable, resumable).                          |
| `derived.ts`  | Prices, food security, military power, state hash.                            |
| `world.ts`    | Growing a civilization from a seed.                                           |
| `helpers.ts`  | Needs, decision scoring, war-tension scoring, event recording.                |
| `monthly.ts`  | Taxes, trade, knowledge, oligarch actions, edicts, migration, stability.      |
| `war.ts`      | Declarations, battles, captures, exhaustion, peace.                           |
| `engine.ts`   | The daily tick, yearly turnover, save/load.                                   |

See [docs/simulation.md](docs/simulation.md) for the systems, the feedback loops between them, and the tuning notes. Worlds persist server-side in `chronicle_worlds` (`/api/worlds`) with a localStorage fallback, and a scheduled server tick keeps them advancing while nobody is playing.

## Tech stack

- **SvelteKit 3** with **Svelte 5** runes, TypeScript
- **Bun** for install, scripts and the server runtime
- **PostgreSQL** through **Drizzle ORM** (`src/lib/server/schema.ts`)
- **Tailwind CSS v4** with a custom token set (`src/app.css`)
- **Paraglide** for i18n, **unplugin-icons** (Fluent, MDI, game-icons, logos)
- **Vercel** adapter for the production web app, **Node** adapter for the container deployment, PWA-ready

## Getting started

Prerequisites: Bun 1.x and a PostgreSQL database.

```bash
git clone https://github.com/pxnx/psyops-sv.git
cd psyops-sv
bun install
```

Create a `.env` in the root:

```dotenv
GOOGLE_CLIENT_ID="your_google_client_id"
GOOGLE_CLIENT_SECRET="your_google_client_secret"
DATABASE_URL="postgresql://user:password@host:port/database_name"
CRON_SECRET="a_long_random_string"
```

Apply the schema and start the dev server:

```bash
bun --smol x drizzle-kit push   # or: bun --smol x drizzle-kit migrate
bun run dev                    # http://localhost:5180
```

The dev server is pinned to port **5180** (`strictPort` in `vite.config.ts`) so several projects can run side by side.

### Mock mode

```bash
bun run dev:mock
```

Boots an in-memory Postgres (PGlite), creates every table from `schema.ts`, seeds a demo world (`mock-seed.ts`) and signs you in as the seeded admin. Nothing persists; restart for a fresh world. Production builds ignore `USE_MOCK`.

## Project layout

```
src/routes/            pages; (authenticated) behind login, (dock) is the game shell
src/lib/component/     reusable Svelte components (ui/, forces/, civic/, ...)
src/lib/config/        game rules and pure helpers, one config file per system
src/lib/server/        server-only code: schema, db, services/, mock db and seed
src/lib/sim/           the Chronicle simulation (pure, deterministic)
src/lib/utils/         framework-free helpers shared by server and client
src/lib/docs/          in-app documentation (rendered at /docs)
docs/                  repo documentation: design specs, UI style guide, agent notes
bot/                   Telegram bot that shares the game database
packages/, tools/      workspace packages and maintenance tooling
migrations/            Drizzle migrations
```

## Testing

```bash
bun --bun x rstest run     # unit + integration tests (PGlite, no database needed)
bun --smol run check      # svelte-check
bun --smol run build      # production build (also prerenders the public pages)
bun run test:e2e          # end-to-end smoke against a mock server
```

On a fresh checkout run `bun x svelte-kit sync` before the tests so `$app` imports resolve; CI does this too (`.github/workflows/ci.yml`).

## Documentation

- [`deployment.md`](deployment.md) - production and test deployment setup.
- [`AGENTS.md`](AGENTS.md) - working rules for this repository (humans and AI agents alike).
- [`docs/`](docs/) - design specs per system and the UI style guide.
- [`docs/simulation.md`](docs/simulation.md) - the Chronicle simulation's systems and tuning.
- [`docs/agents/`](docs/agents/) - orientation notes for AI agents: architecture, conventions, testing.

## Deployment

The web app deploys to Vercel from `main` (production) and runs as an adapter-node container on the internal test host - see [`deployment.md`](deployment.md). Background ticks run as Vercel Schedules declared in `vercel.json` hitting the `/api/cron/*` routes with `CRON_SECRET`. The Telegram bot runs separately from `bot/` against the same database.

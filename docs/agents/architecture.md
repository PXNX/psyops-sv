# Architecture

PsyOps is one SvelteKit application (web game + API routes) plus a Telegram bot
and a few workspace packages. Everything below is about the web app under `src/`.

## Stack

- SvelteKit 3 with Svelte 5 runes, TypeScript
- Bun as package manager and runtime
- PostgreSQL via Drizzle ORM
- Tailwind CSS v4, Paraglide i18n, unplugin-icons
- `@sveltejs/adapter-vercel` for the production deployment and
  `@sveltejs/adapter-node` (`ADAPTER=node`) for the container test deployment -
  see `deployment.md`

## Request flow

1. `src/hooks.server.ts` resolves the session and puts the account on `locals`.
2. A route's `+page.server.ts` load function gathers data by calling services and
   returns plain serializable objects.
3. `+page.svelte` renders them; components receive data through `$props()` and
   derive state with `$derived` / `$derived.by`.
4. Form actions (`?/actionName` in the same `+page.server.ts`) validate input,
   call one service inside a transaction and return `{ success, message }` or
   `fail(...)`. The UI enhances forms with `use:enhance`.

Never send raw database rows with secrets to the browser; shape data in the load.

## Where code lives

| Path                                         | Role                                                                                                                                                                                                                 |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/`                                | Pages and API routes. `(authenticated)` needs a session, `(unauthenticated)` is public, `(dock)` is the game shell around the main pages, `api/cron/*` are the background ticks protected by `CRON_SECRET`.          |
| `src/lib/component/`                         | Reusable Svelte components, grouped by domain (`ui/`, `forces/`, `civic/`, `tactical/`, ...).                                                                                                                        |
| `src/lib/config/`                            | The rules: pure data and pure functions, one file per system (`game/*.config.ts`). No database, no `$app`, no Svelte. Unit-tested directly.                                                                          |
| `src/lib/server/services/`                   | Server-only logic grouped by domain (`military/`, `economy/`, `politics/`, `civilians/`, ...). Functions take a `Database` (or transaction) and a user/state id, enforce authority and mutate state in transactions. |
| `src/lib/server/schema.ts`                   | Single source of truth for the database schema (plus `schema-investments.ts` and friends).                                                                                                                           |
| `src/lib/utils/`                             | Framework-free helpers shared by server and client (formatting, forecasts, game time).                                                                                                                               |
| `src/lib/docs/`                              | Markdown rendered as the in-app documentation at `/docs`.                                                                                                                                                            |
| `src/lib/server/mock-db.ts` + `mock-seed.ts` | In-memory PGlite database and demo world for mock mode and integration tests.                                                                                                                                        |

## Rules that keep it testable

- Keep SvelteKit virtual imports (`$app/*`, `$env/*`) out of modules that tests
  import directly; several services note this at the top of the file for a reason.
- Split logic into a pure part in `config/` or `utils/` and a thin database part in
  `services/`. The pure part is where the interesting edge cases get unit tests.
- Database work goes through Drizzle; a multi-step change belongs in
  `db.transaction(async (tx) => ...)`.
- If you touch `schema.ts`, the repo rule in `AGENTS.md` requires
  `bun --smol x drizzle-kit push` against the database afterwards.

## Background work

Vercel Schedules in `vercel.json` call `/api/cron/*` routes (battles, elections,
fleet, population, wars, the Chronicle's `chronicle-tick`, ...). Each route checks the cron secret, runs one tick
service and returns a JSON summary. Long-running state is derived on read from
timestamps where possible, so a skipped tick self-heals.

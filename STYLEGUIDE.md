# PsyOps style guide

This is the working agreement for code in this repository. It describes the
patterns already in use; when in doubt, copy the nearest existing module rather
than inventing a new one. Product rules (costs, odds, durations) live in config,
not here. This document is about **how** we write the code.

## 1. Toolchain

- **Bun only.** Install and run everything with `bun`: `bun install`, `bun run dev`,
  `bun run check`, `bun run test`, `bun run smoke`, `bun run format`.
- `bun run check` runs `svelte-kit sync` then `svelte-check`. It may report
  pre-existing errors; always check whether **your** files added any.
- `bun run test` runs rstest with at most two workers. Integration tests boot a
  fresh in-memory Postgres per suite — do not raise the worker count.
- `bun run smoke` walks every page route in mock mode. Use it before calling a
  routing change done.
- Formatting is Bun's built-in formatter (`bun fmt`): tabs, no trailing commas, 120 columns, Svelte components included (see `bunfig.toml`).
  Run `bun run format` on files you touched, never on the whole tree.

## 2. Where code belongs

| Concern                                         | Location                                                                              | Rule                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Game numbers and pure rules                     | `src/lib/config/game/`                                                                | Pure data + pure functions. No database, no SvelteKit, no I/O.                     |
| Feature toggles, plans, presentation catalogues | `src/lib/config/features/`                                                            | Pure; re-exported from `src/lib/config/index.ts`.                                  |
| Database tables                                 | `src/lib/server/schema.ts`                                                            | Drizzle. One section per domain, snake_case table names, camelCase exports.        |
| Business logic                                  | `src/lib/server/services/` (domain tree) or `src/lib/server/service/` (cross-cutting) | Routes call services; services own the rules and the transactions.                 |
| Pages and actions                               | `src/routes/(authenticated)/(dock)/…`                                                 | Thin loads and actions: parse input, call a service, return a result.              |
| Cron endpoints                                  | `src/routes/api/cron/<name>/+server.ts`                                               | One `GET`, guarded in `hooks.server.ts`; report with `cronResponse` / `cronCrash`. |
| App components                                  | `src/lib/component/`                                                                  | Shared across pages; export UI primitives from `component/ui/index.ts`.            |
| Player documentation                            | `src/lib/docs/*.md`                                                                   | mdsvex with frontmatter (`title`, `description`, `order`, `category`).             |
| Telegram bot                                    | `bot/bot/`                                                                            | Python; mirrors web config values explicitly.                                      |

If a new config module is added, export it from `src/lib/config/index.ts`. If a
new table is added, apply it with `bun x drizzle-kit push` in the same change.

## 3. TypeScript and modules

- `strict` is on. No implicit `any`; no `@ts-ignore`. If a third-party type is
  wrong, narrow locally and leave a comment saying why.
- Internal imports use `#lib/...`. Server code imports sibling TS files with a
  `.js` suffix (`#lib/server/service/premium.js`); browser code imports
  components with their `.svelte` extension.
- Types are named after the thing, not the file: `PremiumStatus`, `AideBriefing`,
  `MarketOffer`. Use `type` for unions and shape types, `interface` only where
  extension is useful.
- Prefer pure functions with injected collaborators. A service that accepts
  `db: Database` as a parameter can be tested with `createMockDb()`; a service
  that imports the global `db` at module load cannot.
- Randomness is injected: `rollX(rng = Math.random)` or `seededRandom(hash32(…))`.
  Never call `Math.random()` deep inside a rule that has to be reproducible in a test.
- Format numbers with the existing helpers (`money`, `units`, `formatDate`,
  `dtgTime`, `getRegionName`). Do not hand-roll currency/date strings per page.

## 4. Config is the single source of truth

- One constant table per mechanic, exported as `UPPER_SNAKE_CASE` with a typed
  `Record<Id, …>` and `as const satisfies …`.
- Helpers next to the data answer questions (`seasonPoints`, `rollFieldEvent`,
  `priceBand`). UI and services call the same helper so they cannot drift.
- Never duplicate a cost, duration, odds cap or grade threshold in a Svelte file.
  If a page needs a value, export it from config and load it in the page load.
- Renaming a config key means updating the bot mirror in `bot/bot/private/premium.py`
  (or the relevant bot module) in the same commit.

## 5. Server rules

- Keep actions boring: validate, call one service, return `{ success, message }`
  or `fail(400, { error })`. Multi-step writes belong in `db.transaction`.
- Claim-before-credit: anything that can be collected twice (production, wages,
  payouts, deliveries) deletes or marks the row inside a transaction first.
- Notifications go through the shared helpers in `service/inbox.ts`; push
  notifications through `services/push-notification.service.ts`.
- Emit `trackEvent(name, { account_id, … })` for domain events. Only ids and
  counts — no emails, usernames, tokens or payment data.
- Scheduled jobs fire hourly. A job with a slower natural cadence checks its UTC
  slot with `cronSlot` / `cronEveryHours` from `lib/server/cron.ts` and answers
  `cronSkipped(...)` when it is not due. Keep that guard next to the schedule
  in `vercel.json`; `todo.md` records which schedules to restore off Vercel.

## 6. Schema changes

- Use Drizzle's table builders, `index(...)` / `uniqueIndex(...)` in the third
  callback, and `onDelete: "cascade"` for rows owned by an account.
- Add relations only where relational queries need them; use explicit
  `relationName` when a table has two FKs to the same table.
- After editing `schema.ts`, run `bun x drizzle-kit push`. New tables are picked
  up automatically by `createMockDb()` in tests.
- Store ids as numbers for game entities and as text account ids for accounts.

## 7. Svelte 5 and UI

- Components use runes: `let { data } = $props()`, `$state`, `$derived`,
  `$effect`. Use `$bindable()` only for a prop the parent must write back.
- Handlers are attributes (`onclick`, `onchange`), never `on:click`.
- Styles use Tailwind utilities plus the semantic tokens from `app.css`:
  `text-fg`, `text-fg-soft`, `text-fg-muted`, `text-heading`, `bg-surface-*`,
  `border-line/*`, `text-primary-fg`, `text-positive-fg`, `text-hostile-fg`.
  Never hard-code a hex colour in markup. A component `<style>` block starts
  with `@reference "../../../app.css"` when it uses `@apply`.
- Reuse the primitives in `component/ui/index.ts` (`Button`, `Badge`, `SearchSelect`,
  `OddsRing`, `IconButton`) and the shared surfaces (`panel`, `panel-muted`,
  `panel-interactive`, `press-spring`). If a piece of markup appears on two
  screens, extract a component instead of copying it.
- Global navigation lives in `src/lib/config/sections.ts` and the dock shell
  (`(authenticated)/(dock)/+layout.svelte`). Do not hand-roll top bars or nested
  `<main>` landmarks inside pages; use `PageContainer` and `PageHeader` for the
  page masthead, and follow `docs/UI_STYLE_GUIDE.md` for layout and tokens.
- **State and region ids are always chosen with `SearchSelect`**, showing
  `Name (#id)`. Never ask a user to type an id into a number field.
- Every cost must be shown in full before an action is committed, using
  `ResourceRequirements.svelte`. See the "Always show the full cost" rule in
  `README.md`.
- Long-running or delayed work shows **visible progress**: a percentage, a bar
  with `aria-valuenow`, and an ETA where one exists. A spinner alone is not
  progress.
- Tutorial-style explanations belong in `/docs` and interactive tours, not in
  tooltips on transactional screens. A screen may label a value or show a
  compact legend; it must not explain the game's rules inline.
- Mobile first: under 768 px the rail gives way to a top menu button and a five-destination bottom bar with a More navigation sheet, sheets become full width, and every target stays tappable. Test the narrow layout before calling a page done.
- Honour `prefers-reduced-motion` for every ambient animation, and keep labels
  on icon-only controls (`aria-label`).

## 8. Forms and feedback

- Forms are SvelteKit actions with `method="POST"`, `action="?/name"` and
  `use:enhance`. The Forces page's `act()` helper is the pattern for busy state,
  a glow target and a post-submit callback.
- `await update()` first, then `toastResult(result)`. Successes may add one short
  `toast.success` with the server message; failures always surface the error.
- Destructive actions use `use:confirmSubmit`. Bulk operations accept repeated
  hidden fields (`unitIds`) and report how many items succeeded and how many
  were skipped.
- After a successful write, rely on SvelteKit invalidation or `refreshAll()`.
  Do not keep a second copy of server state in component state.

## 9. Bot code

- Python modules are short and data-driven. Keep the plan table in
  `private/premium.py` in sync with `premium.config.ts` — a plan that exists in
  one and not the other is a bug.
- Emit the same telemetry names as the web app with `source: "telegram_bot"`.
- Never log payment data or personal identifiers beyond account/telegram ids.
- Deployment is handled outside this repo; describe it generically in code and
  commit messages.

## 10. Git and commits

- Other sessions may share this checkout. **Stage files explicitly** (`git add
<path>`), review `git diff --staged`, and never commit someone else's hunks.
  No `git add -A`, no `git checkout --`, no stashing other work.
- Commit one self-contained change at a time: a config module and its tests, a
  route and its UI, a bug and its regression test. Do not save everything for
  one final commit.
- Messages use `feat(<scope>)`, `fix(<scope>)`, `refactor(<scope>)`,
  `chore(<scope>)` or `docs(<scope>)`, with a short imperative description.
- Add one bullet to the `[Unreleased]` section of `CHANGELOG.md` per user-visible
  change. Do not push unless asked.
- This repository is public: no host names, SSH commands, tokens, internal
  paths, personal emails or telegram user ids in code, comments or commits.

## 11. Tests

- Unit tests live in `__tests__/` next to the code; service tests that need a
  database are `*.integration.test.ts` and use `createMockDb()`.
- Import rstest from `@rstest/core`.
- Test the rule, not the framework: pass a deterministic RNG, a fixed `now`, and
  a mock database. Assert the resulting row, balance or returned message.
- Keep tests independent and fast; a suite that boots PGlite should clean up in
  `afterAll`.
- Before finishing a feature, run its tests and a scoped `svelte-check` grep for
  the touched files. Full test/check runs are bounded and should not be started
  in parallel.

## 12. Review checklist

- [ ] Numbers come from config; no duplicated constants.
- [ ] Server rules live in a service; the route stays thin.
- [ ] Schema change pushed; relations and indexes in place.
- [ ] Shared components used instead of copied markup.
- [ ] Full cost shown; progress visible; no tutorial tooltips.
- [ ] `SearchSelect` for state/region ids; mobile layout checked.
- [ ] New cron job has a cadence guard and a `vercel.json` entry.
- [ ] Tests added or updated; `svelte-check` clean for touched files.
- [ ] CHANGELOG bullet, explicit staging, one feature per commit.

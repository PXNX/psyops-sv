# Chronicle workflow

Chronicle is a fork of psyops-sv's stack (SvelteKit + Tailwind/daisyUI +
Bun) rebuilt around a deterministic simulation in `src/lib/sim/`. The
simulation is the product; the page is its audit console.

## Determinism rules (non-negotiable)

- No `Math.random()`, no `Date.now()`, no locale- or time-dependent
  formatting inside `src/lib/sim/`. All randomness comes from the world's
  `SeededRng` state, consumed in a fixed phase order (daily environment →
  production/population → monthly systems → war → yearly turnover).
- Iterating `Object.values(world.relations)` etc. is fine only because
  insertion order is fixed at world creation; never iterate a `Map`/
  `Set` whose insertion order depends on runtime events without sorting.
- Every behaviour change must keep `bun test` green, including the
  same-seed-hash and save→resume hash tests. If you change tuning
  constants, re-run a long probe (several seeds × 3,600 days) and make
  sure wars/migrations still emerge in some seeds and no seed collapses
  to NaN, negative food, or an unbounded population spiral.
- State is plain JSON (`World.version = 3`; v1 saves migrate in place in
  `deserializeWorld`). Changing the shape means bumping the version and
  updating `deserializeWorld` validation and migration.

## Tooling & memory

- Run bun in smol mode; package scripts already do. Bound heavy runs with
  `timeout` (e.g. `timeout 240 bun --smol run check`). One heavy job at a
  time on this host.
- Dev server is pinned to port **3040** (strictPort, registered in
  homelab-quadlets' dev-ports.tsv). Reuse a running server; stop ones you
  start.
- Format with `bun --smol fmt <files>`; lint with `bun run lint`.

## Commits

- Commit feature by feature, each commit building on its own:
  `feat(sim): ...`, `feat(site): ...`, `fix(sim): ...`, `docs(site): ...`
  — capitalised summary, no trailing period.
- Commit directly onto `main`. Stage explicitly (`git add <file>`), never
  `git add -A` — other sessions may share this checkout.
- Do **not** push on your own. Pushing is manual/batch (and, once a remote
  exists, deploys). Leave commits local and say they are ready to push.
- Commit as PXNX <48032272+PXNX@users.noreply.github.com> (repo-local
  identity is already configured).

## UI conventions

- Fluent icons (`~icons/fluent/<name>`) must exist in
  `@iconify-json/fluent` — a wrong name passes dev but fails the build.
- After layout changes, verify in the browser preview at ~1280px and
  ~390px (and 320px if panels overflow): zero horizontal overflow,
  click-through for settlement/person/history selection.
- Imports use `#lib/...` (Kit 3 removed `$lib`); the mapping lives in
  package.json `imports` and tsconfig `paths`.
- The world lives in `$state`; it persists server-side in Postgres keyed
  by seed (`src/lib/server/db.ts`, `/api/worlds`) with a localStorage
  fallback. Nothing under `src/lib/sim` may import Svelte or browser APIs.

## Changelog

User-visible changes get one entry under the current UTC day heading in
`CHANGELOG.md` (`## [YYYY-MM-DD]`, `### Added` / `### Fixed`), merged
into that day's entry. Skip internals.

## Tests

- `bun test` — bun's runner over `src/lib/sim/engine.test.ts`.
- When a test disagrees with tuned behaviour, fix the fixture or the
  threshold deliberately (and note why), never weaken the assertion to
  silence it.

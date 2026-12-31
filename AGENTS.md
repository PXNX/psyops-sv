# Workflow

- Whenever `src/lib/server/schema.ts` changes, apply it to the database with `bun --smol x drizzle-kit push` (non-interactive; only prompts/blocks on destructive/data-loss changes, which need manual review).
- Commit your own changes yourself, feature by feature: as soon as one self-contained piece of work is done (a new module, a route, a wired-up UI, a test), commit it before starting the next. Do not collect a whole task into one big commit at the end, and do not leave finished work uncommitted.
- Each commit should build on its own and have a message that says what that feature does, prefixed `feat(<mode>)`, `fix(<mode>)`, `chore(<mode>)`, `docs(<mode>)` or `refactor(<mode>)`.
- Commit directly onto `main`. Do not create feature branches or pull requests unless asked.
- Do **not** run `git push` on your own — publishing is handled manually outside this repo, and a push to `main` deploys the web app on Vercel. Push only when the user explicitly asks for it in the conversation.
- Push in batches, not after every commit: frequent pushes can trip Vercel rate limits and fail CI/deployment. Accumulate a few commits (or one bigger feature) and push once.
- Never ask a user to type a state or region ID into a free-text/number field. Always pick these from a searchable dropdown (`SearchSelect`) whose options show the name followed by `(#id)`, e.g. `Lower Austria (#4)`. This applies to new forms and when replacing existing numeric ID inputs.

## Concurrent sessions

Other agent sessions may be working in this same checkout at the same time and may edit the same files you are editing.

- Only commit your own changes. Stage files (or hunks) explicitly, e.g. `git add <file>` or `git add -p`, never `git add -A` / `git add .` / `git commit -a`.
- Before committing, review `git diff --staged` and make sure every staged line is yours. If a file contains both your edits and someone else's, stage only your hunks.
- Do not revert, reformat, stash, or "clean up" changes you did not make (no `git stash`, `git checkout -- <file>`, `git restore`, or `git reset --hard` on files touched by others).
- If an unexpected change blocks your work (e.g. breaks the build), mention it to the user instead of fixing or discarding it yourself.

# Tooling & memory

- Run bun in smol mode (`bun --smol x <tool>`); the package scripts already do. This host is memory-tight and several projects run at once.
- The dev server is pinned to port **5180** (`strictPort` in `vite.config.ts`) so parallel projects don't collide; keep it fixed. `vite preview` uses 4173.
- Never run several full checks, builds or test runs at once. Bound every heavy run with `timeout` (e.g. `timeout 300 bun --smol run check`).
- `bun run check` is incremental: about 8 s and 2 GB with a warm cache, but the first run in a fresh checkout takes about a minute and peaks above 5 GB. High memory on that first run is normal; do not kill it for that. If it hits its `timeout`, kill the whole process tree (shell, bun wrapper, child) and report it instead of retrying blindly. The cache is in `.svelte-kit`; delete that folder if a result looks wrong.

# Testing

- Unit and integration tests: `bun --bun x rstest run` (config `rstest.config.ts`; `pool.maxWorkers` is 2 on purpose — do not raise it).
- Integration tests use an in-memory Postgres via `src/lib/server/mock-db.ts` (PGlite); no database service is needed.
- A fresh checkout needs `bun x svelte-kit sync` before tests can resolve `$app` imports (CI does this in `.github/workflows/ci.yml`).
- When a test disagrees with real behaviour, fix the stale fixture rather than weakening the production code.

# Chronicle determinism rules (non-negotiable)

- No `Math.random()`, no `Date.now()`, no locale- or time-dependent formatting inside `src/lib/sim/`. All randomness comes from the world's `SeededRng` state, consumed in a fixed phase order (daily environment → production/population → monthly systems → war → yearly turnover).
- Iterating `Object.values(world.relations)` etc. is fine only because insertion order is fixed at world creation; never iterate a `Map`/`Set` whose insertion order depends on runtime events without sorting.
- Every behaviour change must keep the test suite green, including the same-seed-hash and save→resume hash tests. If you change tuning constants, re-run a long probe (several seeds × 3,600 days) and make sure wars/migrations still emerge in some seeds and no seed collapses to NaN, negative food, or an unbounded population spiral.
- State is plain JSON (`World.version = 5`; older saves migrate in place in `deserializeWorld`). Changing the shape means bumping the version and updating `deserializeWorld` validation and migration.
- Nothing under `src/lib/sim` may import Svelte or browser APIs.

# UI conventions

- Fluent icon imports (`~icons/fluent/<name>`) must exist in `@iconify-json/fluent`: a wrong name passes dev but fails the production build, so verify the icon set when adding one.
- Do a visual check after changing a page's layout or adding a screen - the smoke test only proves it renders, not that it looks right. Start the mock dev server (`bun run dev:mock`, port 5180), open the route in the browser preview, and inspect it at desktop (~1280px) and narrow (~390px) widths. Look for horizontal overflow, collapsed or overlapping cards, empty states, broken links and console errors. Fix what you find and re-check before committing.
- Pages under `about/` are prerendered (`prerender = true` in its layout): never render a relative or non-http(s) link there (normalize external URLs to absolute), or the build fails.
- Format changed files with `bun --smol fmt <files>` (Bun's built-in formatter, configured in `bunfig.toml`).

# Releases and deployment

- Changelog entries are grouped by UTC day (`## [YYYY-MM-DD]`, `### Added` / `### Fixed`), merged across everything that shipped that day. No SemVer or build-numbered release sections, and no `package.json` version bumps for releases.
- Production runs on Vercel (adapter-vercel); the internal test deployment runs as a container with adapter-node (`ADAPTER=node`). See `deployment.md` before touching adapters, `vercel.json`, the `Containerfile` or `server.js`.

# Further reading

- `deployment.md` - how the app is built and run in production and on the test host.
- `docs/agents/` - orientation for AI agents: architecture, conventions and testing.
- `docs/simulation.md` - the Chronicle simulation's design.
- `docs/` - design specs per system and the UI style guide.

# Workflow

- Whenever `src/lib/server/schema.ts` changes, apply it to the database with `bun --smol x drizzle-kit push` (non-interactive; only prompts/blocks on destructive/data-loss changes, which need manual review).
- When a task is finished, commit the changes with `git commit`. Do **not** run `git push` on your own — publishing is handled manually outside this repo, and a push to `main` deploys the web app on Vercel. Push only when the user explicitly asks for it in the conversation.
- Never ask a user to type a state or region ID into a free-text/number field. Always pick these from a searchable dropdown (`SearchSelect`) whose options show the name followed by `(#id)`, e.g. `Lower Austria (#4)`. This applies to new forms and when replacing existing numeric ID inputs.

# Tooling & memory

- Run bun in smol mode (`bun --smol x <tool>`); the package scripts already do. This host is memory-tight and several projects run at once.
- The dev server is pinned to port **5180** (`strictPort` in `vite.config.ts`) so parallel projects don't collide; keep it fixed. `vite preview` uses 4173.
- Never run several full checks, builds or test runs at once. Bound every heavy run with `timeout` (e.g. `timeout 300 bun --smol run check`).
- `svelte-check` can grow past ~1 Gi and hang: that means stuck, not slow. Kill the whole process tree (shell, bun wrapper, child) and report it instead of retrying blindly.

# Testing

- Unit and integration tests: `bun --bun x rstest run` (config `rstest.config.ts`; `pool.maxWorkers` is 2 on purpose — do not raise it).
- Integration tests use an in-memory Postgres via `src/lib/server/mock-db.ts` (PGlite); no database service is needed.
- A fresh checkout needs `bun x svelte-kit sync` before tests can resolve `$app` imports (CI does this in `.github/workflows/ci.yml`).
- When a test disagrees with real behaviour, fix the stale fixture rather than weakening the production code.

# UI conventions

- Fluent icon imports (`~icons/fluent/<name>`) must exist in `@iconify-json/fluent`: a wrong name passes dev but fails the production build, so verify the icon set when adding one.
- Pages under `about/` are prerendered (`prerender = true` in its layout): never render a relative or non-http(s) link there (normalize external URLs to absolute), or the build fails.
- Format changed files with `bun --smol x prettier --write <files>`.

# Releases

- Changelog entries are grouped by UTC day (`## [YYYY-MM-DD]`, `### Added` / `### Fixed`), merged across everything that shipped that day. No SemVer or build-numbered release sections, and no `package.json` version bumps for releases.

# Further reading

- `docs/agents/` - orientation for AI agents: architecture, conventions and testing.
- `docs/` - design specs per system and the UI style guide.

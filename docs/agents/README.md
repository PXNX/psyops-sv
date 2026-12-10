# Notes for AI agents

Orientation material for AI coding agents working on PsyOps. Read this index
first, then the file that matches your task. The repository rules in
[`AGENTS.md`](../../AGENTS.md) always win over anything written here.

| File                                 | When to read it                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| [`architecture.md`](architecture.md) | Before changing anything: how routes, services, config and the DB fit together    |
| [`conventions.md`](conventions.md)   | Before writing UI or Svelte code: runes, tokens, Icons, dropdowns, formatting     |
| [`testing.md`](testing.md)           | Before running or writing tests: rstest, PGlite mock DB, CI and memory limits     |
| [`route-map.md`](route-map.md)       | When changing navigation or adding a page: every route and the links between them |

## Good habits on this codebase

- Read the matching `*.config.ts` and `services/` file before changing a mechanic:
  rules live in config, persistence in services, rendering in routes/components.
- Keep pure rules pure (no SvelteKit virtual imports, no `$app`, no DB) so they stay
  unit-testable; put anything that touches the database in `src/lib/server/services/`.
- Prefer extending an existing pattern over inventing a parallel one.
- Run the narrowest test file that covers your change first, then the full suite.
- The working tree may already contain someone else's changes: inspect `git status`
  and `git diff` before deleting or overwriting anything.

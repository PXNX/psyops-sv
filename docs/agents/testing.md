# Testing

## Commands

```bash
bun --bun x rstest run                     # everything
bun --bun x rstest run src/lib/utils/battle-forecast.test.ts   # one file
bun --bun x rstest run <file> --testNamePattern '<test name>'   # one test
bun --smol run check                      # svelte-check (typecheck)
bun --smol run build                      # production build + prerender
```

`rstest.config.ts` includes `src/**/*.test.ts`, `packages/**/*.test.ts` and
`tools/**/*.test.ts`. `pool.maxWorkers` is 2 on purpose (the seeded PGlite world
is heavy) - do not raise it. Timeouts are 30 s per test and 60 s per hook.

## Two kinds of tests

- **Pure unit tests** next to the code they test (e.g.
  `src/lib/config/game/__tests__/*.test.ts`, `src/lib/utils/*.test.ts`). They
  test config rules and helpers with no database and no SvelteKit.
- **Integration tests** in `src/lib/server/__tests__/*.integration.test.ts`.
  They run against a real in-memory Postgres:

  ```ts
  import { createMockDb } from "../mock-db";

  let handle: MockDbHandle;
  beforeAll(async () => {
  	handle = await createMockDb(); // pushes schema.ts, seeds the demo world
  }, 900_000);
  afterAll(async () => {
  	await handle?.close();
  });
  ```

  Always close the handle. The seeded world is shared by every test in the
  file, so clean up rows in `beforeEach` when a test inserts units, missions, etc.
  No database service is needed - PGlite runs in-process.
  The first file of a run builds the database and saves a snapshot, all later files restore
  it (about 0.25 s instead of 3 s). `rstest.global-setup.ts` gives every run its own snapshot
  folder, so parallel runs do not share anything and the seed's relative dates stay current.

## Svelte rune modules

`*.svelte.ts` modules (stores like `toast.svelte.ts`) are compiled by the
custom plugin in `rstest.config.ts`: TypeScript is transpiled first, then the
Svelte compiler turns `$state` into code. Import them with the explicit `.ts`
extension from tests.

## CI

`.github/workflows/ci.yml` runs two jobs on every push and PR. Both restore
Bun's package cache (`~/.bun/install/cache`) keyed on `bun.lock` before
installing, so dependencies only have to be downloaded once.

1. `tests`: install, `bun x svelte-kit sync` (needed so `$app` imports resolve
   on a fresh checkout), then `bun --bun x rstest run --shard <n>/2` in two
   shards (`fail-fast` off). Each shard keeps `pool.maxWorkers` at 2.
2. `quality`: install, then the production build.
3. `rust`: one matrix entry per crate (`bot/psyops-bot-rs`,
   `services/psyops-utils-rs`) with `rust-cache` for Cargo and `target/`,
   then `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` and
   `cargo test --locked`.

Match CI locally by running the full suite and the build before you push.

## Memory on a shared host

- Always use `bun --smol` (the package scripts already do).
- Run one heavy job at a time and bound it: `timeout 300 bun --smol run check`.
- `bun run check` is incremental: about 8 s and 2 GB with a warm cache. The first run in
  a fresh checkout takes about a minute and peaks above 5 GB, which is normal. Only a run
  that hits its `timeout` is stuck: kill the whole process tree and report it.

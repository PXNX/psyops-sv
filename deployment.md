# Deployment

PsyOps + Chronicle is one SvelteKit app deployed two ways from this repository:

| Target     | Where                     | Adapter          | Purpose                           |
| ---------- | ------------------------- | ---------------- | --------------------------------- |
| Production | Vercel                    | `adapter-vercel` | The live game, pushed from `main` |
| Test       | Internal development host | `adapter-node`   | Staging / smoke testing           |

The adapter is chosen at build time in `vite.config.ts`:

- default (no variable): `@sveltejs/adapter-vercel` - what Vercel runs.
- `ADAPTER=node`: `@sveltejs/adapter-node` - what the container image runs.

A Vercel build must therefore never set `ADAPTER=node`, and the container build
must always set it (the `Containerfile` already does).

## Production - Vercel

Vercel builds this repository with `bun install` / `bun run build` (declared in
`vercel.json`) and serves the output on the Bun runtime
(`adapter({ runtime: "bun1.x" })`). Pushing to `origin/main` deploys; nothing
else is needed.

`vercel.json` pins the Bun used for the build inside `buildCommand` (Bun 1.5
from the official installer, because Vercel's build image still runs an older
Bun that aborts this app's build) and sets `bunVersion` to `1.4.x` for the
Functions - the newest Bun Vercel offers at runtime (`1.5.x` is not available
there yet). Drop either pin once Vercel supports the same Bun version as
`package.json`. The project also sets `VERCEL_SUPPORT_LARGE_FUNCTIONS=1` in its
Production environment: the function bundling the Bun runtime is larger than
Vercel's default 150 MB function limit, and the beta raises it.

`vercel.json` also declares the background ticks as Vercel Schedules: every
`/api/cron/*` route listed there is called hourly (the Chronicle tick hourly as
well, since worlds advance at most one game day per real hour). Each route is
guarded in `src/hooks.server.ts` and accepts only Vercel's scheduler (bearer
`CRON_SECRET`) or an admin session.

Required environment variables (set in the Vercel project, never committed):

- `DATABASE_URL` - the Postgres connection string.
- `CRON_SECRET` - shared secret for the scheduled routes.
- the object-storage and push credentials the app also uses in production.

`USE_MOCK` is ignored in production builds by design (`isMockMode` requires
`import.meta.env.DEV`), so a stray `USE_MOCK` cannot switch the live app to the
fake auth or the in-memory database.

## Test - internal host

The test deployment runs the same app as a container on the internal
development host, built from the `Containerfile`:

```bash
# from the repository root
podman build -t localhost/psyops:latest .
podman run -d --name psyops -p 3040:3000 \
    --env-file psyops.env localhost/psyops:latest
```

- The image is a two-stage build: `bun install`, `ADAPTER=node bun run build`,
  then a slim runtime with `build/`, the production dependencies and
  `server.js`.
- `server.js` wraps the adapter-node handler with response compression - the
  dynamic payloads (pages, and the Chronicle world JSON) are highly
  compressible.
- Inside the container the app listens on `PORT=3000`; the host maps it to
  `3040`.
- `psyops.env` carries `DATABASE_URL` (and the other runtime secrets) for the
  test database, alongside `NODE_ENV=production`.

The test deployment has no Vercel scheduler, so the background ticks are poked
manually or by the host's timer:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3040/api/cron/chronicle-tick
```

Every tick route is idempotent and self-heals from a skipped run, so an
irregular poke only delays background progress.

### Local development server

For UI work on the host, the dev server is pinned to port `5180`
(`strictPort` in `vite.config.ts`):

```bash
bun run dev        # real database from .env
bun run dev:mock   # in-memory database + demo world, no external services
```

## Database

Both deployments share the same schema, defined in `src/lib/server/schema.ts`
(game tables) plus `src/lib/server/schema-chronicle.ts` (the
`chronicle_worlds` table behind `/api/worlds`). After changing either file:

```bash
bun --smol x drizzle-kit push
```

The Chronicle also degrades gracefully without a database: worlds stay in the
browser's localStorage and the server store answers 503.

## Checks before deploying

```bash
bun --smol run check                     # svelte-check
bun --smol x rstest run                  # unit + integration tests
bun run build                           # Vercel adapter
ADAPTER=node bun run build              # node adapter (container)
bun run test:e2e                        # boots a mock server, walks the flows
```

# Chronicle

A deterministic civilization simulation, forked from the psyops-sv stack.
Three oligarchic polities, nine settlements, and a few dozen notable
inhabitants — farmers, merchants, artisans, soldiers, priests, scribes and
the oligarchs who own the land they stand on — carry on without a player
and without an AI storyteller. There is no script. There are only needs,
granaries, prices, beliefs, grudges and spears, interacting until history
happens.

The world runs on its own clock: a 360-day calendar of twelve named
months. Seasons move the harvest, harvests move prices, prices move
caravans and migrants, migrants move politics, and politics occasionally
moves armies. A bad year in one valley can starve a council across the
march in the next.

## Run it

```bash
bun install
bun run dev        # http://localhost:3040/
```

The world saves itself in the browser. Export a save before clearing site
data; importing it resumes the exact same history.

Pick a seed (the seed box above the map, or `?seed=...` in the URL) and a
civilization grows from it — different seed, different world. The header
shows a short state hash: same seed, same number of days, same hash, every
time, on any machine. That is the determinism contract, and it is tested.

## Audit anything

The dashboard is built for auditing a fictional civilization the way you
would audit a real one:

- **Map** — settlements sized by population; bronze dashes are last month's
  grain routes, red lines are war fronts. Click a settlement to inspect it.
- **Settlement ledger** — harvested, eaten, born, died, migrated, imported,
  exported, taxed, last month.
- **Why residents stay or look away** — per-person scores from their
  _beliefs_ about prices and safety elsewhere, weighted by their traits.
- **Polities & councils** — treasuries, tax rates, reserve granaries, the
  current edict and the reason the council chose it.
- **War tension audit** — for every pair of polities, the factors pushing
  toward war (grain stress, rivalry, distrust, opportunism, ambition,
  proximity) with their weights. War is declared when the total crosses a
  threshold; peace comes from exhaustion or empty granaries.
- **A mind, audited** — pick any notable inhabitant: needs, traits, skills,
  wealth, bonds and grudges, and a table of what they _believe_ other
  places cost versus what those places actually cost. Decisions act on
  beliefs, and beliefs lag behind hunger.
- **The oligarchs** — ranked by influence (land, coin, loyal spears,
  popularity), each with the decision they just took and why.
- **The chronicle** — the recorded history: disasters, grain fleets, tax
  revolts, migrations, council takeovers, battles, conquests and deaths,
  filterable by category and clickable through to people and places.

## How it works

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

See [docs/simulation.md](docs/simulation.md) for the systems, the feedback
loops between them, and the tuning notes.

## Develop

```bash
bun run check      # svelte-check (includes svelte-kit sync)
bun run lint       # bun lint
bun run fmt:check  # bun fmt
bun test           # engine tests: determinism, replay, invariants, feedback
bun run build
```

Dev port is fixed at 3040 (`devserve start chronicle-sv`).

## Status

First working version: calendar, economy (production, prices, trade,
taxes, reserves), politics (councils, edicts, unrest, revolts), migration
on imperfect beliefs, warfare with logistics and conquest, population
growth and death, oligarch succession, and a recorded history — all
deterministic from a seed. Known next frontiers are listed in
`docs/simulation.md`.

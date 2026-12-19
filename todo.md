# TODO

- [x] Make the state and bloc pages feel more powerful
- [x] Make population growth/shrinking work properly
- [ ] When PsyOps is no longer deployed on Vercel, restore the tight schedules in `vercel.json`: 15-minute runs for premium, proposals, travels and fleet; 6-hourly trade; daily bloc-elections, world-snapshot, diseases, energy, away, decorations, field-events and seasons; weekly earnings, population, migration, workforce, strikes and salaries. The `cronSlot` / `cronEveryHours` guards in those cron routes were only added to survive the hourly Vercel schedule and can then be removed.

## Performance pass follow-ups

Query counts are only comparable between fresh server processes (HMR module duplication skews them by exactly 2x). Measure with temporary PGlite query logging plus `scripts/smoke-routes.ts` against a freshly started dev server.

- [x] Request-scoped memo cache (`src/lib/server/request-cache.ts`, AsyncLocalStorage in `hooks.server.ts`) applied to the repeated bloc, effects, blockade, satellite, pressure and civic-completion lookups. Measured: crawl total 2951 -> 2907 queries (9 routes improved), region page warm request 184 -> 160.
- [ ] Further batching on state pages (`state/[id]/*`): the remaining repeats are the full region row (4x), state policy/production rows (3x) and direct civic updates outside `completeCivicProjects` (3x). Only worth it where the shared rows are read-only.
- [ ] Same on user/company pages (`user/**`, `company/**`).

Note: the 67 remaining svelte-check warnings are all Tailwind v4 `@apply`/`@reference` inside `<style>` blocks, which svelte-check's CSS parser does not understand - not real problems.

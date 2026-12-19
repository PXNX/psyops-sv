# TODO

- [x] Make the state and bloc pages feel more powerful
- [x] Make population growth/shrinking work properly
- [ ] When PsyOps is no longer deployed on Vercel, restore the tight schedules in `vercel.json`: 15-minute runs for premium, proposals, travels and fleet; 6-hourly trade; daily bloc-elections, world-snapshot, diseases, energy, away, decorations, field-events and seasons; weekly earnings, population, migration, workforce, strikes and salaries. The `cronSlot` / `cronEveryHours` guards in those cron routes were only added to survive the hourly Vercel schedule and can then be removed.

## Performance pass follow-ups

- [ ] Batch the remaining N+1 queries on state pages (`state/[id]/*`). The earlier measurement baseline per route was: region 288, state 206, training 160, population 144, civilians/domains 138, bloc 124, map 114, user 104, supply/stability 82 queries. Do it once the other sessions' uncommitted changes in `state/**` have landed (or in an isolated worktree), then re-run `scripts/smoke-routes.ts` with the temporary query-count instrumentation on a fresh server process and compare.
- [ ] Same for user/company pages (`user/**`, `company/**`) - blocked on uncommitted changes from other sessions in those files.
- [ ] Re-run the final query-count A/B for the whole app after those batches (counts are only comparable between fresh server processes; HMR module duplication skews them by exactly 2x).

## Modern web features

- [ ] Coat-SVG thumbnail pipeline: 135 MB of the 143 MB client output is `static/coats`. Generate smaller thumbnails for list views. Deferred: huge binary diff.
- [ ] Migrate the remaining custom progress bars to native `<progress>` when they lose their animated stripe / gradient / tick-mark styling: `ConstructionProgress`, `training/Meter`, `training/Roster` (training bar), `war/+page.svelte`, `war/[id]/+page.svelte`, `(dock)/+page.svelte`. Done so far: `ShipRankMeter`, `armaments/ShipmentProgress`, `civic`, `war/corps`, `docs/+layout`.
- [ ] `form-fields-automatically-fit-contents` finding in `chat/ChatRoom.svelte:188` - blocked on another session's uncommitted changes.

## UX leftovers (small)

- [ ] `tap-target` on the tiny submits in `forces/NavyConsole.svelte` and `press/ChatRoom.svelte` overlays - blocked on another session's uncommitted changes.
- [ ] Responsive collapse of the 3-col stat footer in `company/[id]/+page.svelte` - blocked on another session's uncommitted changes.
- [ ] Empty states in files another session holds: `market/+page.svelte`, `moderators/**`, `newspaper/**`, `party/**`, `region/[id]/+page.svelte`, `seasons/**`.
- [ ] `known noise`: the 67 remaining svelte-check warnings are all Tailwind v4 `@apply`/`@reference` inside `<style>` blocks, which svelte-check's CSS parser does not understand - not real problems.

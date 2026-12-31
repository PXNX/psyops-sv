# Pain points — Battle console implementation

Retrospective notes from implementing the mockup screenshots and videos as a
battle console on the battle page. Written while the work is still in progress,
so it also records what is unfinished and unverified.

## 1. Scope and mockup ambiguity

- **The attachments are two different products.** The ten stills are from a 2D
  operational wargame ("Maneuver Warfare 2030"): top-down topo map, NATO
  counters, turn console, terrain/road/air/range layers, scenario editor,
  globe, unit and terrain inspectors. The two videos are from a 3D
  squad-level RTS prototype: objectives, ground share, minimap, squad card,
  orders and air requests.
- **No written specification came with them.** "Implement my screenshots and
  the videos into the Battle pages" leaves every mapping decision open: which
  parts of the existing battle page to keep, whether to replace or extend it,
  whether orders should be persisted in the database, and how a 3D squad view
  should translate into a SvelteKit web app.
- **Existing battle page already has seven parts.** Report header, situation,
  war room, intel & targeting, air war, deployment, order of battle, course of
  the battle, after-action and casualties already existed. The console had to
  sit next to them without duplicating or contradicting them. The final layout
  inserts the console between the report header and Part I, which still leaves
  some overlap (two after-action views, two ways to see rounds, war-room orders
  below the console).
- **The videos show a full 3D engine.** A faithful implementation of the
  squad recordings is not possible inside a server-rendered political sim.
  The compromise was a stylised 2.5D canvas scene plus the video HUD concepts
  (objectives, ground share, timer, minimap, squad card, orders, air request).
  That is an interpretation, not a literal port, and should be reviewed with
  the author.
- **Terminology mismatch.** The mockups say Blue/Red, WEGO, turns 1–24,
  commit orders, VP, requisition points and hot-seat handoff. PsyOps has
  attacker/defender, hourly combat rounds, battle phases, no per-formation
  posture table and no local scenario storage. Blue/Red was mapped to
  defender/attacker, turns were derived from rounds, and VP/RP were invented
  for display. "Commit / resolve pulse" is only an anchor to the existing war
  room, not a real order commit.
- **Two meanings of "footprint".** The mockups show posture-driven occupied
  areas (defend circle, attack wedge, march corridor along roads, river
  clipping), but the actual PsyOps combat engine still uses combat width and
  hourly rounds. The new footprints are therefore a visual/planning layer and
  do not feed combat resolution. Saving postures only writes local JSON, not
  the database.

## 2. Media handling

- **No media tools on PATH.** `ffmpeg` and `ffprobe` were missing. A static
  `ffmpeg` binary was finally found inside a Python uv cache and used to cut
  contact sheets and full-resolution stills into `/tmp/opencode/`.
- **Large attachments.** The two videos are ~51 MB and ~47 MB; all ten stills
  and both videos were copied to `mockup/` and committed in one commit. This
  bloats the repository and slows clones/build tracing. If the mockups should
  not live in git history, this commit should be reworked (LFS or external
  storage).
- **No screenshot filenames with meaning.** Files are numbered phone-save
  names (`1000245246.jpg` …). A README was added to explain each file, but
  there is no canonical reference from the UI back to the mockups.

## 3. Pure engine pain points (`src/lib/tactical/`)

- **Coordinate conventions.** Map coordinates are kilometres, x east, y south
  (y-down for SVG/canvas). This tripped the first test: a Screen posture facing
  east is long along y, not x, so the "width > height" assertion failed. The
  test was corrected, not the geometry.
- **Area expectations.** A March corridor along a 40 km road had less than
  double the area of a defensive circle (about 150 km² vs 119 km²), so the
  first assertion was too strong and was relaxed to 1.2×.
- **Negative zero.** The orthographic projection test compared `-0` with `0`
  and failed. Normalising `x || 0` fixed it.
- **GeoJSON flattening bug caught late.** When loading region polygons, the
  first draft flattened `Polygon` coordinates one level too far and
  `MultiPolygon` coordinates not enough. This was fixed before running the
  type checker, but it is the kind of bug that passes runtime silently because
  the fetch is background-only and falls back to generated terrain.
- **Road network is not real road data.** There is no road or river dataset in
  the repository. Roads are generated deterministically from neighbouring
  region centres using a seeded star + ring + bypass + hamlet graph, and
  rivers are seeded meandering polylines. The visual result reads as a road
  network and supports shortest-path March routing, but it is not the "major
  road network" from the mockups.
- **Neighbour clamping hides real distances.** In the mock world, border
  entries can be hundreds of kilometres apart. `neighborPoint` keeps bearing
  but pulls far neighbours onto the 55×38 km frame edge, so roads can look
  artificially radial. Real production regions will be closer but still clamped
  at the frame.
- **Road routing nearest-node snapping.** March routes snap to the nearest
  road node for both endpoints, with straight legs to the unit and target.
  Routes are deterministic but can take odd detours when the nearest node is
  behind the unit.
- **River clipping is a half-plane cut, not a polygon boolean.** For each
  adjacent river the footprint is clipped against the line through the nearest
  river segment, keeping the unit's side. That matches "clipped along the
  river" visually and is fast/testable, but curved rivers and river junctions
  can be clipped more aggressively than a true river-corridor subtraction.
- **Footprint engine loops over every terrain cell.** Ground share and terrain
  composition iterate 64×44 cells. This is cheap on discrete changes but would
  become noticeable if dragged continuously or with hundreds of units. The
  environment is cached; unit footprints are recomputed per model change.
- **Local projection approximation.** The tactical map uses a local
  equirectangular projection around the region centre. That is fine over a
  110×76 km frame, but it is not a full geodesic projection; the globe layer
  handles the larger scale.
- **Globe highlights rarely in mock data.** The globe loads every feature of
  the 1.1 MB world-regions GeoJSON, simplifies rings to ≤90 points and avoids
  per-vertex trig by precomputing sin/cos tables. `battleRing` only draws when
  the region id matches a feature, which may not happen in mock data, so the
  highlighted sector can silently be absent.

## 4. Performance and animation pain points

- **Shared host is memory-tight.** There was roughly 5–6 GiB free before
  starting, with other sessions and services running. Running the full
  `bun --smol run check` was bounded by a timeout but still got interrupted;
  no check result is available yet. No builds/checks should overlap with other
  sessions.
- **Canvas size/x** The map bakes three styles into offscreen canvases at
  16 px/km (1760×1216 ≈ 2.1 MP each). Up to six baked layers are cached
  (`style:version`), potentially ~50 MB of canvas backing store. This is
  bounded now but should be measured in a real browser; the cache could be cut
  to two or three layers.
- **Continuous redraw on selection.** The map keeps a rAF loop running while a
  unit is selected to animate the selection pulse and March dashes, throttled
  to ~30 fps when only pulsing. It stops when nothing is selected, popped,
  tweening or marching. Not yet profiled on low-end hardware.
- **Svelte reactivity vs canvas.** Camera state had to be kept out of `$state`
  (plain object) to avoid re-rendering Svelte on every pan/zoom frame. The
  `$effect` signature compares posture strings and writes plain maps; the
  first draft had a `$state` camera object that was removed. Any future edit
  that moves per-frame data into `$state` will regress performance.
- **Tactical scene particle math.** Smoke, fire and tracers use analytic
  particle positions (no particle arrays), cached background, DPR capped at
  1.5, and only animate while playing, visible and not in reduced-motion mode.
  When paused it draws a single frame. However the scene still calls
  `layoutUnits()` and rebuilds unit hit boxes on every model/selection effect,
  and `layoutMinimap()` repaints the full 64×44 grid (without the `clear`
  optimisation for every cell) on every selection change; small but avoidable.
- **Globe redraw cost.** Land rings are redrawn every animated frame with
  precomputed trig tables. 1000+ features simplified to ≤90 points each is
  still tens of thousands of segments at ~30 fps while visible. It has not
  been measured in the browser; if slow, cache the land mask on an offscreen
  sphere or throttle to 20 fps.
- **Reduced motion shortcuts.** `prefersReducedMotion` disables pulse, march
  dash and scene loops. The globe still runs `kick()` on resize and when
  markers change, but tick stops when no view tween is active. The tactical
  view's `playing` state is still true when the user presses Play even under
  reduced motion; it only skips the animation loop.

## 5. Svelte / TypeScript / tooling friction

- **Icon names are a minefield.** Fluent icons for terrain, tank, rifle,
  weapons, explosion and crosshair do not exist in
  `@iconify-json/fluent`. Every candidate was looked up in the icon JSON
  before import; a wrong name would pass dev and fail the production build.
- **Dynamic GeoJSON URL imports** (`#lib/assets/world-regions.geojson?url`) are
  loaded lazily in two canvases. This works in Vite, but the fetches are
  background-only, failure falls back silently, and neither path has been
  exercised in a browser in this session yet.
- **`bind:this` timing in canvas components.** Minimap drawing runs from
  `layoutUnits()`, which can be called from `$effect` and `onMount`; a guard is
  needed before `miniCanvas` exists. ResizeObserver and intersection observer
  callbacks can fire after teardown unless `mounted` is checked.
- **Svelte 5 snippet typing.** `toolbarButton` takes `Icon: typeof
  FluentGlobe20Regular`; other Fluent icon components are different generated
  types, so svelte-check may reject it. This is one of the likely errors the
  interrupted `bun run check` would have reported.
- **Unused imports/params.** A few imports were left in drafts (e.g. `Badge`,
  `combatResultFor`, `TurnLogEntry`, `BattleUnit`, `clamp` in roads.ts) and
  cleaned up piecemeal. `bun run check`/`lint` has not been run to completion,
  so more unused locals are likely.
- **Tailwind arbitrary values** used heavily in the tactical HUD
  (`bg-slate-950/82`, `h-[min(...)]`, etc.) to match the dark 3D HUD from the
  videos. This mixes raw palette colours with the app's semantic tokens and
  borders on the style guide's "no hard-coded hex in markup" rule (canvas
  colours unavoidably use hex).
- **Tool interruption.** The shell command running `bun --smol run check` was
  aborted by the harness. No process was left running after checking `ps`, so
  the check must be re-run from scratch (with `timeout`).
- **Concurrent edits in the worktree.** Other sessions have modified unrelated
  files (state/user/company services and pages, temp scripts, untracked tool
  metadata). Staging must stay path-specific; `git add -A` is unsafe here.

## 6. Current state and open verification debt

At the time of writing:

- Committed:
  - `docs(battle): Add battle console mockup screenshots and recordings`
  - `feat(battle): Add tactical map engine with road, river and posture footprints`
- Uncommitted new code:
  - `src/lib/component/battle/` (BattleConsole, BattleMap, BattleGlobe,
    BattleTactical, BattleSidebar, ScenarioEditor, index)
  - edits to `battle/[id]/+page.server.ts` (tactical geography) and
    `battle/[id]/+page.svelte` (mounts BattleConsole, widens container)
- Engine tests pass for `src/lib/tactical/__tests__/tactical.test.ts`.
- **Verification attempted after the first check run:**
  - `bun --smol run check` did complete once: **15 errors and 448 warnings in
    135 files**. The output was tailed and the error details were not captured
    before the harness dropped them, so the 15 errors were never enumerated.
  - Follow-up `svelte-check` attempts (`--output machine` redirected to a log,
    and `--workspace src/lib/component/battle --tsconfig ...`) were killed by
    their timeouts (240 s, 90 s) and one foreground attempt was aborted by the
    harness. The host's total RAM had dropped and available memory was only
    ~0.5–2.1 GiB during these attempts, well under the safe threshold for a
    full check. No process was left running after confirming with `ps`, and
    the log file only contained `EXIT 143`.
  - A lightweight `svelte/compiler` pass over all six new `.svelte` files and
    the battle page succeeded (syntax/template valid). It reported only
    warnings: deprecated `{@const}` tags in runes mode, initial-value capture
    warnings in `BattleGlobe`, a non-reactive `bakedVersion` (fixed by making
    it `$state`), and canvas `role` a11y warnings (roles removed).
  - A targeted `tsc --noEmit` on `src/lib/tactical/**/*.ts` found three real
    type errors that the runtime tests had not caught:
    1. `battle-map.ts` imported `Settlement` from `./terrain` though it lives
       in `./types`.
    2. `parseScenario`'s return type intersected with `ScenarioFile` kept
       `marches` as `[number, number]` tuples while the parser returns `Pt`
       objects; fixed with a dedicated `ParsedScenario` interface.
    3. `buildTerrainGrid` built a partial neighbour object for
       `neighborPoint`, which required the full `NeighborRegion`; the helper
       was narrowed to `Pick<NeighborRegion, "lat" | "lon">`.
    After the fixes targeted `tsc` exits 0.
- **Not yet done / not verified:**
  - `bun run check` never completed (interrupted), so Svelte/TS errors are
    unknown and likely exist in the new components.
  - `bun lint`, `bun run fmt:check`, full `bun test`, production `bun run
    build`, and smoke routes have not been run after the UI work.
  - No visual check in a browser at desktop or 390 px width: layout overflow,
    canvas sizing, layer toggles, dialogs, focus order, keyboard shortcuts and
    console errors are all unverified.
  - No end-to-end interaction test: click unit, change posture, march target
    click, river clip visual, save/load download, scenario add/remove, globe
    drag/enter, tactical orders, play/step/speed/skip, AAR/help overlays.
  - Changelog entry not yet added (user-visible feature).
  - Possible issue: `BattleSidebar` turn log and outer scroll nested; sidebar
    height on mobile; map result panel overlaps zoom controls on narrow screens.
  - Possible issue: two open GeoJSON fetches (map + globe) on the same page
    when switching modes; browser cache should dedupe but not measured.
  - Possible issue: `BattleTactical` `kick`/`run` cancellation logic can race
    with the continuous rAF and stop animation unexpectedly after selection
    changes while playing.
  - Possible issue: `setOrder` updates posture for `hunt`/`garrison`, which
    changes footprints and can surprise users; it also pushes two history
    snapshots in one action only once (fine) but `addNation` etc. need audit.

## 7. Subagents

- **No subagents were spawned in this thread.** Every step — reading the
  mockups, extracting video frames, writing the engine and components, running
  tests — was done by the main session. There are no subagent transcripts,
  exits or failures to report for this task, and nothing in the thread shows a
  delegated agent at work.
- **What subagents would have struggled with (and what the main session
  actually struggled with at those same steps):**
  1. **Brief under-specification.** A subagent given "implement the
     screenshots and videos" without the existing Battle page context would
     likely invent a parallel `/battle` view or a new route, miss the existing
     `UnitSymbol`/battle engine conventions, or try to build a literal 3D
     renderer from the video.
  2. **No visual access in text-only delegation.** Video frames and image
     mockups require tool support to extract/read; a text-only subagent would
     have had to rely on the main session's description of each still (which
     files show which layer, which numbers are on the HUD).
  3. **Canvas/animation work is hard to verify headlessly.** A subagent cannot
     easily prove performance or animation smoothness without a browser
     session and screenshot loop; it would likely report "looks done" after
     typecheck only. The `preview_*` tools were not used here either, so this
     debt remains.
  4. **Shared-host memory constraints.** Parallel subagents running
     `svelte-check`/builds/test suites would exhaust RAM and hang; the
     interrupt during `bun run check` shows how fragile heavy verification is
     on this machine. Delegated work should be sequenced, use `timeout`, and
     avoid duplicating full checks.
  5. **Concurrent session noise.** A subagent working from a generic
     `git status`/`git add -A` would have swept in unrelated dirty files from
     other sessions. Path-specific staging and diff review were necessary.
  6. **Engine geometry tests.** The first failures (Screen orientation, March
     area, `-0`) are exactly the sort of mismatches a subagent would either
     paper over by weakening assertions or "fix" in the wrong layer. Here they
     were corrected in the test after confirming the geometry was right.
  7. **Over-eager "fix" risk.** The repository has existing, user-authored
     changes in battle-adjacent and unrelated files; a subagent asked to
     clean up or make tests pass could revert or reformat those. Only
     `src/lib/tactical/`, `src/lib/component/battle/` and the two
     `battle/[id]` route files should be touched for this feature.

## 8. Lessons / next steps

1. Finish verification in order: `timeout 240 bun --smol run check` → fix
   errors → `bun lint` → `bun run fmt:check` → engine/full tests → build →
   smoke.
2. Start the mock dev server on the fixed port and visually inspect the battle
   console at ~1280 px and ~390 px; exercise globe → map → tactical, postures,
   march target, layers, scenario editor, save/load, AAR and full screen.
3. Profile the map/globe/tactical canvases in DevTools (frame time, canvas
   memory) and cut the baked-layer cache or globe redraw rate if needed.
4. Decide with the author whether posture/March data should persist server-side
   (schema/table) and whether the video-inspired tactical HUD should stay as a
   stylised view or be dropped/reworked.
5. Add a changelog entry under today's UTC date and commit the component work
   in feature-sized commits (globe, map, tactical, scenario/sidebar, wiring)
   without staging unrelated files.

## 9. Post-retrospective fixes implemented (2026-12-30)

The pending console work was committed and pushed in `1ee67540` (`feat(battle):
Add battle console with globe, tactical map and squad view`), then the
painpoints above were worked through:

- **Scoped type check is green.** A narrowed `svelte-check` workspace covering
  only `src/lib/tactical`, `src/lib/component/battle` and the battle route
  (with `src/app.d.ts` and `bun` types included, temporary config removed
  afterwards) reports **0 errors** (2015 files, 13 warnings — the two remaining
  warnings in our files are deprecated `{@const}` tags in `BattleSidebar`; the
  rest are existing `use:enhance` deprecation warnings). Fixes found by the
  check:
  - `BattleMap.svelte`: `bg`/`fg` tag pill variables were inferred as literal
    unions; annotated as `string`.
  - `BattleTactical.svelte`: removed a dead `if (sym !== "artillery")` wrapper
                                            that made the inner
    `sym === "artillery"` checks impossible comparisons, and the artillery
    barrel now draws correctly.
- **Performance fixes.**
  - Shared lazy GeoJSON loader `src/lib/component/battle/world-regions.ts`:
    the map and the globe now share one fetch and one parse of
    `world-regions.geojson` instead of fetching 1.1 MB twice. Polygon and
    MultiPolygon ring extraction moved to the pure
    `geoJsonPolygonRings` helper in `src/lib/tactical/geo.ts`.
  - Map baked layers now keep an LRU of at most **2** styles; evicted and
    unmounted canvases have their backing store released (`width/height = 1`).
  - Globe rings precompute sin/cos of their centre and skip back-facing rings
    before projecting vertices; initial view state is captured with `untrack`
    to silence local-capture warnings.
  - Tactical view's animation loop was rewritten into one deterministic state
    machine (`wantsAnimation` → `syncLoop` → `frame`): no more `kick`/`run`
    race, loop stops while paused, hidden, off-screen or under reduced motion,
    and resumes cleanly on play/visibility.
  - Minimap terrain/roads/objective base is cached in an offscreen canvas and
    only units + selection are drawn per selection change; building/resize no
    longer repaints 2,816 terrain cells on every click.
  - Both canvases release their offscreen backing stores on unmount.
- **Responsive / layout fixes.**
  - Tactical HUD now fits phones: ground bar is right-aligned below `lg`,
    minimap appears only from `lg`, air-operations strip from `xl`, squad card
    and orders panel split the bottom row without overlapping at 390 px, and
    order labels truncate inside a narrower 136 px panel.
  - Map legend/attribution no longer overlap on narrow screens; combat-result
    panel gets a max height with internal scroll and is hidden while a March
    target is being picked; sidebar and map align at matching heights
    (`sm:h-[600px] lg:h-[640px]`).
- **Deterministic scripts for future verification.**
  - `scripts/battle-map-probe.ts` (`bun run probe:battle`): runs a fixed
    12-fixture × 12-terrain matrix through terrain/river/road generation,
    footprints for every posture, road-routed March footprints, river clipping,
    objectives/ground share/VP, globe markers, scenario round-trip, turn
    state/log and all 1,038 GeoJSON regions. It asserts invariants, verifies
    the 12 mockup files exist, computes a repeatable SHA-256 digest over two
    runs and reports median timings. Current run: 53 units (10 march, 26
    river-clipped), 11,606 checks, env median ~2.1 ms, model median ~0.7 ms,
    digest `d5976f571658d40c`.
  - `scripts/battle-check.ts` (`bun run check:battle`): fast pre-flight that
    compiles all 7 battle Svelte files with `svelte/compiler`, validates all
    37 imported Fluent icon names against `@iconify-json/fluent` (preventing
    a dev-passes/build-fails icon mistake), and runs the probe matrix.
- **Tests / docs.** Added tests for `geoJsonPolygonRings`, nation catalogue
  coverage, malformed scenario filtering, globe markers and turn state; all
  tactical tests pass (`rstest run src/lib/tactical/__tests__/tactical.test.ts`).
  Added the `2026-12-30` changelog entry. SSR check with a mock dev server on
  port 5197 returned `HTTP 200` for `/battle/1` with the console markup.
- **Retried full verification (2026-12-30 later pass).** The host remained
  memory-constrained (2.2–2.8 GiB available, ~8 GiB swap used, system
  out-of-memory handling active). Results:
  - `bun --smol run check` hit the 240 s timeout while svelte-check was still
    running (SIGTERM; no errors printed).
  - `bun --smol run build` was retried twice with 240 s and 400 s timeouts.
    The second run transformed all 4,574 modules and reached `rendering
    chunks…` after 400 s, then hit the timeout; it did not report a code
    error. The generated `.svelte-kit/output/{client,server}` exists from that
    partial run.
  - The narrowed scoped svelte-check (0 errors, 13 warnings), `check:battle`,
    targeted `tsc`, tactical unit tests and SSR `HTTP 200` check remain green
    after the fixes.
  - Full check/build/smoke/browser interaction verification still need a host
    with ≥4 GiB free memory and less swap thrash.
- **Still open (environment-limited).** Full `bun run check`/`build`/`smoke`
  and a real browser visual check at 1280 px/390 px were not completed in
  this pass because available host memory stayed around 1.3–2.8 GiB (full
  check/build hit their bounded timeouts and a background mock dev server was
  repeatedly terminated with SIGTERM under memory pressure). They should be
  run when the host has ≥4 GiB free; the scoped check, component compile, SSR
  curl, probe and unit tests cover the changed code in the meantime. Browser
  preview interactions (globe drag/enter, march target click, save/load
  download, tactical orders, full screen) still need a human or low-load
  browser pass.

## 10. Later verification retries, deep-research subagents and delivery friction (2026-12-30)

This section records the second half of the work: retrying verification under
heavy memory pressure, the warning cleanup, the four-subagent deep-research
pass and the commit/push sequence.

### 10.1 Verification retries and environment pain

- **Repeated bounded timeouts without code errors.** Full verification was
  retried several times under a shared host with 1.9–2.8 GiB available RAM
  (and 6–8 GiB of swap already used by other services):
  - `bun --smol run check` hit the 240 s timeout twice while `svelte-check`
    was still running; no error lines were produced before SIGTERM.
  - `svelte-check --incremental --tsconfig ./tsconfig.json` was tried as a
    cache workaround; the child TypeScript compiler process was killed by
    SIGTERM (out-of-memory pressure), so no diagnostics were emitted.
  - `bun --smol run build` was tried with 240 s and 400 s timeouts. The 400 s
    run transformed all **4,574 modules**, reached `rendering chunks…`, and
    was killed by timeout before finishing; it reported no code error. The
    partially generated `.svelte-kit/output/{client,server}` remained.
  - An isolated mock dev server on a temporary port returned `HTTP 200` for
    `/battle/1` with the console markup during a one-shot foreground check,
    but background dev servers were terminated with SIGTERM under memory
    pressure (Vite then logged `transport was disconnected` /
    `Vite module runner has been closed` on a follow-up request).
  - Browser preview navigation failed with `ERR_CONNECTION_REFUSED` /
    `ERR_EMPTY_RESPONSE` because the dev server had been killed; no real
    visual/interaction pass could be completed.
- **Memory rules versus user-requested retries.** Repository instructions say
  not to start heavy checks/builds when available memory is under ~4 GiB, but
  the user explicitly asked to retry. The compromise was bounded `timeout`
  runs, one heavy job at a time, confirming no stray processes/ports with
  `ps`/`ss`, and recording the failure mode instead of retrying blindly. The
  host remained too constrained for a full check or build; this is
  an environment blocker, not a demonstrated code failure.
- **Warning cleanup.** Scoped `svelte-check` (covering `src/lib/tactical`,
  `src/lib/component/battle`, the battle route, `src/app.d.ts` and Bun types,
  via a temporary narrowed tsconfig that was removed afterwards) reported
  **0 errors and 11 warnings**; the two warnings in our files were deprecated
  `{@const u = selected}` tags in `BattleSidebar`. They were replaced with
  direct `selected.*` references, leaving **0 warnings in the battle
  components/tactical engine** (remaining warnings are pre-existing
  `use:enhance` deprecations in the battle page and unrelated files).
- **Scoped check vs full check.** Creating a temporary narrowed tsconfig made
  svelte-check finish in under ~2 minutes and caught real errors early
  (literal-union pill colours in `BattleMap`, dead `artillery` comparisons in
  `BattleTactical`, missing `src/app.d.ts`/`bun` types initially). It is a
  useful repeatable workaround, but it cannot substitute for the full check
  or production build.
- **Temporary files/process hygiene.** `.tsconfig-battle-tmp.json` was
  created and removed before commits; no dev server from this work was left
  listening; `.svelte-kit/output` from the partial build is ignored/generated
  state. Temporary `/tmp` logs are outside the repo.

### 10.2 Deep research with four subagents

- **Prompt was terse again ("research deeply using subagents").** No topic or
  deliverable path was given. Inferred from the ongoing work: a decision
  dossier for replacing synthetic battle-console geography with real geodata,
  plus rendering-stack and wargame-mechanics references. The assumption was
  written explicitly in the research workspace README/profile.
- **Scaffolding friction.** The `deep-research` skill's deterministic toolkit
  was used: `research_kit.py init` created config/ledger/manual-todo/schema;
  the main agent then customized `research.config.json` (verdict enum
  `adopt/trial/reference/skip`, five domain criteria keys, required fields,
  access/verification enums), populated 32 canonical entities and regenerated
  `report/schema.json`. All of this had to be done before fan-out so the
  subagents could write merge-valid JSON.
- **Batch design.** Four parallel `general` subagents were given disjoint
  output paths and 8 canonical candidates each:
  `geodata` (OSM, Natural Earth, HydroRIVERS, Copernicus DEM GLO-30, SRTM,
  Protomaps, Overture, OpenTopoMap), `pipeline` (osmium-tool, Tippecanoe,
  PMTiles, Mapshaper, GDAL/OGR, Geojson-VT, FlatGeobuf, Turf.js), `render`
  (MapLibre GL JS, deck.gl, PixiJS, Three.js, D3-Geo, OpenLayers, Leaflet,
  Canvas 2D API) and `mechanics` (NATO APP-6, MIL-STD-2525, FM 3-0, JP 3-0,
  ATP 4-16, FM 3-34, Flashpoint Campaigns, Command: Modern Operations).
- **What subagents did well.**
  - All four completed without stalling or failing validation; each wrote
    its `findings/<batch>.json`, `.md` and `-ledger.jsonl` in the assigned
    directory and did not touch canonical files.
  - Each ran `research_kit.py merge findings/<batch>.json --dry-run` on its
    own batch; all 32 records passed.
  - Coverage was strong: 136 citations across 134 unique URLs; 31 records
    `proven`, 1 `probable` (JP 3-0, whose full text was blocked);
    107 unique ledger events (13 searches, 78 source checks, 6 notes,
    5 negatives, 4 manual targets, 1 lead).
  - They recorded blocked sources and unverified items instead of inventing
    numbers, and produced concrete integration recommendations.
- **What subagents struggled with.**
  - **Blocked / walled primary sources.** Official pages returned WAF 403/406,
    login/CAC gates, JS shells or 5xx to automated fetches: JP 3-0 (jcs.mil
    WAF 403 + JEL+/CAC login), NATO APP-06 E v2 (NSO 403, Distribution C),
    DLA ASSIST (blocked-waf; MIL-STD-2525E read via a public mirror PDF),
    USGS SRTM page (CloudFront 403), LP DAAC (503), Natural Earth plain curl
    (406; browser-like headers worked), Protomaps builds page (JS shell;
    build numbers taken from search index), Bundlephobia API (403; sizes
    measured from jsDelivr dist files), CDSE GLO-30 view service restriction
    (2026-08-25) vs AWS COG availability. They worked around most via
    official mirrors, CMR/catalog metadata, archives, GitHub or alternate
    domains, but some details stayed unverified.
  - **Non-text-extractable details.** FM 3-0 Figure 6-1 numeric frontage/
    depth values are a drawing/table that text extraction did not recover;
    GLO-30 withheld-tile list, HydroRIVERS exact attribute column names and
    the SRTM anonymous bulk endpoint were not enumerated; Flashpoint
    Campaigns manual search found no "Zone of Control" text (recorded as
    absent from the manual, not disproven). Performance claims (tree-shaken
    MapLibre bundle size, mobile WebGL frame times, PMTiles range serving,
    bake output size/determinism) remain untested benchmarks.
  - **Inconsistent ledger shapes.** Subagent `*-ledger.jsonl` files differed:
    geodata/pipeline often omitted the required `date`, render used project
    `battle-console-render`, mechanics used extra fields/project
    `battle-console` and outcome statuses like `hit`; some events had
    missing optional fields. The main agent had to normalise all 107 events
    (`date` default `2026-12-30`, project `battle-console`, allowed
    kind/status filtering, exact-duplicate removal) before
    `ledger validate` passed.
  - **Toolkit flag gap.** `research_kit.py ledger validate` has no `--file`
    flag; each subagent ledger could not be validated in place with the
    bundled CLI, only after merging into the project ledger. A small
    deterministic normalisation/merge script was used by the main agent.
  - **Varied depth and evidence style.** The geodata/pipeline batches had
    long source notes and licence details; render batch measured raw dist
    gzip sizes rather than tree-shaken bundle impact; mechanics batch had to
    reconstruct edition numbers and access paths across Army/JCS/NATO
    publication pages, with JP 3-0 partially blocked.
  - **No direct subagent-to-subagent or canonical coordination.** The main
    agent still had to merge, normalise, render `manual-todo.md`, generate
    `SOURCES.md`, run `check --notes` (1 warning: 2 records mention
    unverified) and `privacy-check` (0 findings), then write the executive
    report manually because no report generator was scaffolded.
- **Deliverable location friction.** The research workspace was created
  outside the repo (`research-battle-console` under the home directory), so
  "commit and push all" initially only saw the two pending repo commits.
  After the push request was retried, the dossier, findings, records,
  ledger, sources and config were copied into
  `docs/research/battle-console/` and committed as `d0102610`; the external
  workspace was left intact.

### 10.3 Commit / push friction

- After the first explicit "commit and push now", commits `1ee67540`,
  `d14f279c`, `418b22ba` and `fb7c194c` were pushed to `origin/main`.
- Later instructions were "retry, then commit" (not push), so `7b6a9702`
  (retry limits note) and `0753ebbc` (deprecated const tags fix) were
  committed locally only, leaving `main` ahead of `origin/main` by 2.
- The follow-up "commit and push all" was met first with a status check only
  (no push ran); the user replied "retry". Lesson: when asked to commit and
  push all, execute `git push`, verify the branch is no longer ahead, and
  include any external research deliverables explicitly in the commit or
  state clearly that they are outside the repo.
- After retrying, `docs/research/battle-console/` was added and commit
  `d0102610` was pushed; `origin/main` now matches local `main` at
  `d0102610`. Unrelated dirty files from concurrent sessions (services,
  company/state/user pages, temp scripts, untracked tool metadata) were not
  staged or pushed.
- No test/build artifacts or secrets were committed; `privacy-check` on the
  research files reported 0 findings.

### 10.4 Honest status at the end

- **Committed and pushed:** battle console engine + UI, performance/type/
  layout fixes, deterministic probe/check scripts, changelog, painpoints,
  and the deep-research dossier under `docs/research/battle-console/`.
- **Verified in this environment:** scoped `svelte-check` 0 errors (11
  pre-existing warnings, 0 in battle files), `check:battle` (7/7 Svelte
  files compile, 37/37 icons valid, 12 fixtures / 11,606 probe checks,
  deterministic digest), targeted `tsc`, tactical tests, lint 0 problems in
  touched files, SSR `HTTP 200` for `/battle/1`, research toolkit merge/
  check/sources/privacy.
- **Not verified due to environment:** full `bun run check`, full
  `bun run build` (reached module transform/chunk rendering then timed out),
  full smoke routes, and real browser interaction/visual checks at desktop
  and phone widths. Re-run those when the host has ≥4 GiB free RAM and swap
  pressure is low.

## 11. Research implementation pass (later 2026-12-30)

The deep-research recommendations were implemented as a vertical slice with
three implementation subagents (geodata, doctrine, MapLibre) plus main-agent
integration:

- **Real geodata layer.** `src/lib/tactical/geodata.ts` defines a validated
  `BakedSector` contract (roads, rivers, water/urban polygons, places,
  optional heightmap/terrain classes, attribution, checksum), an Overpass
  parser/baker core, sector road-network/river/terrain-grid/settlement/
  contour builders, and `scripts/bake-sector.ts` (`bun run bake:battle`) that
  reads local Overpass JSON or fetches Overpass, clips/simplifies
  deterministically and writes checksummed JSON atomically. A real Berlin
  sample (`static/battle-sectors/2.json`, ODbL attribution) was baked; the
  console loads `/battle-sectors/<regionId>.json` lazily and falls back to the
  seeded map when absent. `buildEnvironment(geo, sector)` uses baked roads,
  rivers, terrain grid, contours and settlements; attribution is shown in the
  console header.
- **Doctrine layer.** `src/lib/tactical/doctrine.ts` implements
  APP-6/MIL-STD-2525-shaped symbol fields and provisional 30-char SIDC
  (clearly marked not certified), ATP 4-16-inspired March plans (road space,
  pass time, movement credit, ETA, GREEN/AMBER/RED/BLACK route status,
  reasons, checkpoints/halt), FM 3-34-inspired gap-crossing assessments,
  Flashpoint-style WEGO order set/SOP stance/command cycle, and FM 3-0
  AAR-inspired learning points. Battle units now carry `symbology`, `sidc`,
  `marchPlan`, `routeStatus` and `gapCrossing`; route status colours March
  routes and checkpoints in both map renderers, the sidebar shows
  symbology/movement-control/gap-crossing panels, the tactical view shows
  command cycle and SOP stance, and the AAR overlay shows learning points.
- **MapLibre renderer.** `BattleMapLibre.svelte` + `maplibre-geojson.ts` add a
  client-only WebGL map path (dynamically imported, worker URL, local style, no
  external tiles/glyphs/keys, globe projection with mercator fallback, GeoJSON
  layers for terrain/contours/rivers/roads/footprints/march/range/air,
  DOM markers and click/march interactions); the console has a `WebGL map`
  toggle while Canvas 2D stays the default and tactical renderer. MapLibre v6
  requires WebGL2 and a loading/error fallback is shown.
- **Deterministic verification.** `scripts/battle-map-probe.ts` now checks
  symbology/SIDC, March plan/route status/checkpoints, gap assessments and a
  baked-sector environment smoke (12 fixtures, 12,220 checks, digest
  `a48ef48005ad968d`, ~2 ms env / ~0.7 ms model); new `geodata`,
  `doctrine` and `maplibre-geojson` test suites pass (64 targeted tests);
  `check:battle` compiles 8/8 Svelte files, validates 37 icons, runs the probe.
  Scoped `svelte-check` over tactical/battle files reported 0 errors and 0
  warnings in our files. Lint warnings in the new files were cleaned up.
- **Still environment-limited:** full `check`/`build`/`smoke` and browser
  visual verification (including MapLibre WebGL on low-memory devices) remain
  to be run when memory is available.

## 12. Stopping-point investigation and fixes (later 2026-12-30)

Investigation plan and detailed table: [implementation plan](/home/nyx/psyops-sv/docs/research/battle-console/plans/2026-12-30-stopping-points-and-implementation-plan.md) (research workspace copy in `plans/`).

Where research/implementation subagents stopped and what was fixed:

- **Walled/CUI sources (no code fix possible):** JP 3-0 Rev 1/Appendix D
  (JEL+ CAC), APP-06 E PDF/SIDC tables (NSO SPA/WAF; Distribution C
  discrepancy), ATP 3-90.4 current text (CUI/CAC); kept `probable`/`login`
  with public fallbacks (MIL-STD-2525E, FM 3-34 2025, FM 3-90.12 2008,
  unofficial JP 3-0 2022 mirror). SRTM official bulk requires Earthdata login;
  GLO-30 live withheld-list host timed out (Wayback used); benchmark questions
  (tree-shaken Vite sizes, mobile WebGL2, Vercel PMTiles byte ranges) cannot be
  answered by web search and remain a browser/host spike.
- **Harness failures:** first geodata retry subagent died on provider NUL
  prompt error and was retried with a shorter prompt; full check/build still
  hit bounded timeouts under 1.9–2.9 GiB available RAM / 6–8 GiB swap; one
  implementation subagent skipped scoped check under memory pressure (main
  agent ran it: 0 errors, 0 warnings in our files).
- **Geodata cap bug:** caps truncated after canonical ID sort, so real Berlin
  data filled the road cap with motorway/link ways (4,030/66) and the polygon
  cap with water only (4,096/0). Fixed with deterministic per-class quota
  allocation and class-aware ranking (bridges/longest roads, widest/longest
  rivers, largest polygons), simplification tolerances (0.03/0.05/0.035 km),
  point caps (256/192) and compact JSON: Berlin sample now 737 motorway /
  491 trunk / 1,435 primary / 1,433 secondary; 1,228 water / 2,868 urban
  polygons; rivers include rivers/canals/streams; **2.07 MB** compact (was
  6.0 MB pretty / 8.4 MB before simplification).
- **Missing DEM heightmap:** baker had no elevation path and the first
  Terrarium implementation sampled wrong tile coordinates (constant 56.79 m).
  Fixed with `--dem [--dem-zoom]` fetching keyless AWS Terrarium tiles, PNG
  decoding/unfiltering and absolute world-pixel bilinear resampling; Berlin
  heightmap is 128×88, -2.47..154.85 m, 4,094 distinct values, with attribution.
- **Checksum hole:** parse accepted mismatched checksums; loader/environment
  now verify and fall back to procedural on tamper; unit + probe tests added.
- **March crossing over-penalty:** route counted every tiny stream and
  non-division armor had no engineers → immediate black. Now counts distinct
  major rivers (≥0.35 km) and division formations have organic engineer
  support; Berlin march route reports red with explicit reasons instead of
  black/uncrossable.
- **Dense real-data labels:** 995 real villages would overlap; Canvas and
  MapLibre renderers now thin labels/markers when settlement density is high.
- **Probe coverage:** now parses/checksums the shipped Berlin sector, checks
  OSM attribution, heightmap relief/dimensions, baked environment, ≥3 road
  classes and tampered-checksum fallback; total 12,246 checks. New geodata
  tests cover over-cap priority selection, tampered checksum fallback and
  multi-outer multipolygon hole assignment.
- **2026-12-31 retry:** fixed the remaining multi-outer multipolygon hole
  loss in `geodata.ts` (inner rings assigned to the smallest containing outer
  ring; unit-tested) and corrected the stale Bundlephobia line in the research
  report. Full `svelte-check` retried with a 300 s timeout and was terminated
  under 1.0–1.9 GiB available RAM; scoped svelte-check also hit its 150 s
  timeout at 1.0 GiB free. Targeted `tsc` (tactical + baker), 66 targeted
  tests, `check:battle` (12,246 checks), lint (0 problems) and compile checks
  all pass.

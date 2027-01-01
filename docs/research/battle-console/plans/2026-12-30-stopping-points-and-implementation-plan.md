# Subagent stopping points, pain investigation and implementation plan

Date: 2026-12-30 · Scope: PsyOps battle-console research and implementation
(`psyops-sv`, `/home/nyx/research-battle-console`, subagent runs for geodata,
pipeline, render, mechanics and the three implementation agents).

Status: investigation complete; **P0/P1 fixes implemented in this pass**
(code + tests + regenerated Berlin sample); P2 items remain
environment/walled-source limited and are listed with exact next steps.

## 1. Method

Reviewed:

- `painpoints.md` (battle console, research workspace and main repo),
  `manual-todo.md`, `data/research-ledger.jsonl`, `SOURCES.md`,
  `findings/*.md`, `findings/retry-*.md`, `findings/retry-*-ledger.jsonl`.
- Subagent completion summaries and failure messages (one geodata retry failed
  with provider `NUL (U+0000)` prompt rejection; render/mechanics/geodata retries
  completed; three implementation agents completed new files only).
- `src/lib/tactical/geodata.ts`, `doctrine.ts`, `battle-map.ts`,
  `scripts/bake-sector.ts`, `scripts/battle-map-probe.ts`,
  `src/lib/component/battle/*`, `static/battle-sectors/2.json`.
- Actual live local runs: repeated Berlin bakes, probe, targeted tests,
  scoped `svelte-check`, SSR `/battle/2`, and memory/build attempts.

## 2. Pain points and where subagents stopped finding results

| ID  | Severity | Pain point / stopping point                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Evidence and root cause                                                                                                                              | State / fix                                                                                                                                                                                                                                                                                                                                                                  |
| --- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | High     | Official doctrine texts blocked: JP 3-0 Rev 1/Appendix D (JCS WAF + JEL+ CAC), APP-06 Edition E PDF (NSO Angular SPA/WAF; DLA says v2 Distribution C while NSO API says non-classified), ATP 3-90.4 (CUI, Army SSO/CAC).                                                                                                                                                                                                                                                      | Retry notes `retry-mechanics.md`; WAF 403/406, 404 guesses, BIG-IP logout, login redirects. Not missing search effort — hard access walls.           | Verified metadata/public 2022 mirror/MIL-STD-2525E/FM 3-34/FM 3-90.12 instead; records downgraded to `probable`/`login` where needed; manual targets recorded.                                                                                                                                                                                                               |
| P2  | Medium   | Geodata live services blocked or login-bound: SRTM official bulk needs Earthdata Login (Data Pool 404, OpenTopography 401), CDSE GLO-30 view service restricted, `spacedata.copernicus.eu` timed out (used Wayback XLSX), Protomaps builds page is a JS shell, Overture/S3 benchmarks unrun.                                                                                                                                                                                  | `retry-geodata.md`; curl probes and access classes.                                                                                                  | Keyless alternatives documented (AWS GLO-30 COG bucket; AWS Terrarium terrain tiles); baker uses Overpass vectors + keyless Terrarium heightmap now.                                                                                                                                                                                                                         |
| P3  | Medium   | Web-search/API/benchmark friction: native websearch returned 402/429 in subagent runs; Bundlephobia 403/queue timeout; Packagephobia 429; tree-shaken Vite sizes, mobile WebGL2 timings, Vercel PMTiles byte-range serving and bake determinism/size cannot be answered by web search.                                                                                                                                                                                        | `retry-render.md`, `retry-geodata.md`, ledger events.                                                                                                | Fallback local `websearch` CLI + direct curl; sizes measured from jsDelivr dist files; **bake determinism/size now measured locally**; remaining browser/WebGL/Vercel benchmark is P2 follow-up.                                                                                                                                                                             |
| P4  | Medium   | Provider/harness failures: first geodata retry subagent died on `Prompt text cannot contain a NUL (U+0000)`; full `svelte-check`/`vite build` killed by timeout/OOM under 1.9–2.9 GiB available RAM and high swap; one implementation subagent skipped scoped check under memory pressure.                                                                                                                                                                                    | Background-result error text; build logs (all 4,574 modules transformed then timeout); `free -h` 9 GiB total with ~7 GiB used and swap 6–8 GiB used. | Retried with shorter prompt; scoped `svelte-check` run by main agent (0 errors); full check/build deferred until ≥4 GiB free; no code failure shown.                                                                                                                                                                                                                         |
| P5  | Medium   | Research ledger/contract drift: subagent ledgers lacked required `date`, used kind `quote`/status `note`, non-URL file refs, semicolon-joined URLs and duplicate manual targets; toolkit `ledger validate` has no `--file` flag.                                                                                                                                                                                                                                              | `findings/retry-*-ledger.jsonl`; validation errors during merge.                                                                                     | Main agent normalised/deduped 222 events; `ledger validate`, `render`, `check --notes`, `sources`, `privacy-check` pass. Future: add batch ledger validation/import wrapper or document `research ledger import`.                                                                                                                                                            |
| P6  | High     | Geodata cap bug: sector caps truncated after canonical ID sort, so random IDs won — with real Berlin Overpass data (2,489 motorway ways incl. links; 40,858 secondary/tertiary ways; 7,356 water ways; 27,579 urban polygons), the raw 4,096 road cap filled with motorway/link ways and the 4,096 polygon cap filled with water only, dropping nearly all urban/other classes.                                                                                               | Inspected `finalizeSector`/`buildSectorFromOverpass`; live Berlin bake showed `motorway 4030 / trunk 66` and `water 4096 / urban 0`.                 | **Fixed:** capped selectors now allocate deterministic per-class quotas and sort within class (bridges/longest roads, widest/longest rivers, largest polygons), balancing Berlin to motorway 737 / trunk 491 / primary 1,435 / secondary 1,433; rivers 313 river / 462 canal / 1,273 stream; polygons 1,228 water / 2,868 urban.                                             |
| P7  | Medium   | No heightmap/DEM path in the baker despite `BakedSector.heightmap` contract and research recommendation; initial Berlin sample only had vector data.                                                                                                                                                                                                                                                                                                                          | `scripts/bake-sector.ts` only fetched Overpass; `geodata.ts` supported heightmap but nothing produced one.                                           | **Fixed:** `--dem [--dem-zoom]` fetches keyless AWS Terrarium tiles, decodes PNG + unfilters + bilinear-resamples to a 128×88 normalized heightmap with min/max meters and attribution; fixed sampling coordinate bug (absolute world pixels vs relative tile indices) that had produced a constant 56.79 m grid; Berlin now 128×88, -2.47..154.85 m, 4,094 distinct values. |
| P8  | Medium   | Sample payload bloat and label clutter: Berlin asset was 3.8 MB pretty JSON then 8.4 MB after balanced selection with 10 m road simplification; 1,035 real places would draw 995 village labels on top of each other.                                                                                                                                                                                                                                                         | `ls -la static/battle-sectors/2.json`; original bake log; code inspection.                                                                           | **Fixed:** simplified roads/rivers/rings (0.03/0.05/0.035 km), capped line/ring points (256/192), write compact JSON one-line; Berlin now **2,066,627 bytes** (~2.07 MB); dense-settlement label thinning added to Canvas and MapLibre renderers (>80 labels hides village labels / strides dense markers).                                                                  |
| P9  | Medium   | Integrity hole: `parseBakedSector` accepted a mismatched checksum; loader and `buildEnvironment` trusted sector data without verifying; a corrupt/edited asset would render silently.                                                                                                                                                                                                                                                                                         | `geodata.ts` parse note; `battle-sector.ts`/`battle-map.ts` code.                                                                                    | **Fixed:** `loadBakedSector` rejects checksum mismatch; `buildEnvironment` ignores tampered sectors and falls back to procedural; unit test + probe tampered-sector check added.                                                                                                                                                                                             |
| P10 | Medium   | Real-data March/river model over-penalised: route crossed every tiny stream and non-engineer armor divisions got `black` status immediately (e.g. 40.3 km Berlin route counted many stream intersections, no engineer support).                                                                                                                                                                                                                                               | Berlin integration run printed `black` status/reasons.                                                                                               | **Fixed:** river crossing count now counts distinct major rivers (width ≥0.35 km) not streams; division formations count as having organic engineer support; Berlin sample march now reports `red` with explicit reasons (7 major river/canal crossings + medium threat) instead of uncrossable black.                                                                       |
| P11 | Low      | Subagent limitations: sector road graph merges endpoints only (interior crossings are not nodes — intentional for OSM bridge/tunnel topology); multipolygon holes originally dropped for multi-outer relations; heightmap/terrainClasses fixed 64×44 canonical grid; MapLibre has no glyph layers (DOM markers), globe falls back to mercator and requires WebGL2; doctrine SIDC/gap/AAR formulas are explicitly provisional internal rules, not certified APP-6E/ATP tables. | Subagent summaries; code comments.                                                                                                                   | **Fixed:** multipolygon inner rings are now assigned to the containing outer ring by point-in-polygon (smallest containing outer) with per-polygon ring cap, unit-tested with a two-outer/hole relation. Remaining items documented as intentional/limitations; browser/WebGL remains P2.                                                                                    |
| P12 | Low      | Verification gap for shipped real asset: probe previously only tested a synthetic Overpass fixture, not `static/battle-sectors/2.json` or terrain heightmap/selection balance.                                                                                                                                                                                                                                                                                                | `scripts/battle-map-probe.ts` before this pass.                                                                                                      | **Fixed:** probe now parses/checksums the shipped Berlin asset, verifies OSM attribution, heightmap dimensions/relief/non-constant values, baked environment road/river counts/grid size, balanced road classes (≥3), and tampered-checksum fallback; checks rose 12,220 → 12,246.                                                                                           |

## 3. Implementation plan (prioritised)

### P0 — correctness and deterministic data (implemented this pass)

1. **Balanced cap selection** in `geodata.ts` for roads/rivers/polygons with
   deterministic quota allocation and class-aware ranking; canonical sort kept
   for checksums. Acceptance: Berlin sample has ≥3 road classes, both water and
   urban polygons, river/canal/stream mix; unit test with over-cap arrays keeps
   motorway/bridge/wide river/water/large urban polygons.
2. **Checksum integrity** in loader and environment builder; tampered sectors
   fall back to generated map. Acceptance: unit + probe tamper checks.
3. **Heightmap/DEM baking** (`--dem`) using keyless Terrarium tiles with
   attribution and deterministic resampling; fix PNG sampling bug.
   Acceptance: Berlin heightmap 128×88 with real relief min/max; probe checks.
4. **Payload and label sanity**: simplification tolerances, line/ring caps,
   compact JSON, dense settlement label thinning. Acceptance: Berlin asset
   ≤2.5 MB; probe and compile checks pass.
5. **Major-river March crossing logic**: distinct major rivers (≥0.35 km) and
   division organic engineers; real route status no longer automatically black.
6. **Probe/check coverage** for shipped sector asset, checksum fallback,
   heightmap and class balance; keep build/check script deterministic.

### P1 — verification and documentation (implemented this pass)

7. Re-run targeted suites (`geodata`, `doctrine`, `maplibre-geojson`,
   `tactical`), `check:battle`, lint on touched files, scoped `svelte-check`,
   and SSR `/battle/2` + sector asset HTTP 200.
8. Update `CHANGELOG.md`, `painpoints.md`, research report/painpoints (retry
   wave results, corrected FM 3-0 Fig 6-1/APP-06/JP 3-0/ATP 3-90.4, geodata
   specifics, Berlin size) and sync `docs/research/battle-console/`.

### P2 — remaining environment/walled-source items (not fixable by code alone)

9. **CAC/CUI doctrine access**: JP 3-0 Rev 1 + Appendix D (JEL+), APP-06 E
   PDF/symbol code tables (national standardisation authority/NSO), ATP 3-90.4
   current CUI text (CAC/ATIS). Until then keep `probable`/`login` labels and
   public fallbacks (MIL-STD-2525E, FM 3-34 2025, FM 3-90.12 2008 historical).
10. **Browser/WebGL benchmark**: run a client-only SvelteKit spike for MapLibre
    v6 globe + local sector (chunk sizes, WebGL2 fallback, FPS/memory on
    laptop/mobile), verify PMTiles byte-range serving on Vercel, and compare
    against Canvas 2D. Requires a host with ≥4 GiB free RAM and a browser.
11. **Full repo verification**: run `bun run check`, `bun run build`,
    `bun run smoke` once memory/swap pressure allows; current scoped check is
    0 errors / 0 warnings in battle/tactical files.
12. **Geodata graph upgrade**: optional interior-intersection node splitting
    (note OSM crossings without shared nodes are usually bridges/tunnels, so
    endpoint merging is deliberate); multi-outer multipolygon holes are now
    fixed and tested; consider Protomaps/Geofabrik production pipeline
    instead of public Overpass for larger/global coverage (Overpass Berlin
    response was ~139 MB raw).
13. **Ledger tooling**: add per-batch ledger validation/import to the
    deep-research toolkit (or document `research ledger import` usage) to avoid
    ad-hoc normalisation next time.

## 4. Fix log (this pass)

- `src/lib/tactical/geodata.ts`: deterministic quota allocation
  (`allocateQuotas`, `selectRoads`, `selectRivers`, `selectPolygons`,
  `selectPlaces`), radar/area/length priority, simplification tolerances
  (road 0.03 km, river 0.05 km, ring 0.035 km) and point caps (256/192).
- `scripts/bake-sector.ts`: `--dem`/`--dem-zoom`, PNG decoder, Terrarium tile
  fetch + bilinear resampling, heightmap attribution, compact JSON output,
  corrected world-pixel sampling.
- `src/lib/component/battle/battle-sector.ts` + `battle-map.ts`: checksum
  verification and fallback; `countRiverCrossings` counts distinct major rivers;
  division-level organic engineer support.
- `src/lib/component/battle/BattleMap.svelte` + `maplibre-geojson.ts`: sparse
  village/marker labels for dense real sectors.
- `static/battle-sectors/2.json` + `README.md`: Berlin rebaked with balanced
  classes + 128×88 Terrarium heightmap (2,066,627 bytes, checksum
  `06304b79e56102b9`, elevation -2.47..154.85 m, OSM ODbL + terrain-tiles
  attribution).
- `src/lib/tactical/geodata.ts`: multipolygon inner rings are assigned to the
  containing outer ring (point-in-polygon, smallest containing area) with
  per-polygon ring cap.
- `src/lib/tactical/__tests__/geodata.test.ts`: over-cap priority test,
  tampered-checksum fallback test and two-outer/hole multipolygon test.
- `scripts/battle-map-probe.ts`: shipped Berlin sector checks (parse/checksum/
  attribution/heightmap/baked env/balanced classes/tampered fallback).
- Docs: research retries applied (mechanics/geodata/pipeline/render), report
  and painpoints updated, this plan added.

## 5. Acceptance checks (results)

- `bun --smol x rstest run src/lib/tactical/__tests__/{tactical,geodata,doctrine}.test.ts src/lib/component/battle/__tests__/maplibre-geojson.test.ts` → all pass (see final log).
- `bun --smol run check:battle` → 8/8 Svelte files compile, 37/37 icons valid,
  probe 12 fixtures / 12,246 checks, digest `8c85c25d970b2e85`.
- `bun --smol lint --no-script --all` on touched files → 0 problems.
- Scoped `svelte-check` → 0 errors, 0 warnings in battle/tactical files.
- Mock SSR `/battle/2` → HTTP 200; `/battle-sectors/2.json` → HTTP 200.
- Full check/build/smoke + real WebGL browser pass remain open due host memory
  (see P2).

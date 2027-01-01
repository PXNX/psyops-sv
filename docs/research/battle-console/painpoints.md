# Pain points — battle console research (2026-12-30)

Retrospective for the deep-research pass on geodata, baking tools, rendering
stack and wargame mechanics. One research pass with four parallel subagents;
all four completed and wrote their assigned batches.

## Top pain points

| ID  | Severity   | Pain point                                                                                                                                                                                     | Consequence / state                                                                                                                                                  |
| --- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Medium     | Research prompt was terse ("research deeply using subagents") with no explicit topic; topic had to be inferred from the battle console work and painpoints.                                    | Assumed topic recorded in README/profile; could differ from user intent.                                                                                             |
| R2  | Low-medium | Subagent ledger files had different optional field sets (geodata/pipeline omitted `date` on many rows; render used project `battle-console-render`; mechanics used status `hit`/extra fields). | Had to normalise dates/projects and validate all 107 events before merging. Fixed in `data/research-ledger.jsonl`.                                                   |
| R3  | Medium     | Several official sources are WAF/CAC/JS-shell blocked (JP 3-0, APP-06 E v2, DLA ASSIST, USGS/LP DAAC SRTM, Protomaps builds page) or return 403/406/503 to curl.                               | Subagents used mirrors, CMR/catalog metadata, search index and archives; verification states recorded (`probable` for JP 3-0; 2 records mention unverified details). |
| R4  | Low-medium | Live public data services cannot be runtime dependencies (OSMF tile policy forbids bulk prefetch; OpenTopoMap discourages mass downloads; public Overpass rate-limited).                       | Recommendation explicitly bakes pinned snapshots into local per-sector assets.                                                                                       |
| R5  | Medium     | Candidate performance claims remain unverified until a spike: MapLibre worker/tree-shaken size, mobile WebGL frame times, PMTiles range serving, bake determinism/size.                        | Phase 2/4 integration plan includes explicit benchmarks; Bundlephobia 403 forced raw jsDelivr gzip measurement.                                                      |
| R6  | Low        | Exact numeric data not extracted: FM 3-0 Fig 6-1 frontage/depth values (drawing), GLO-30 withheld-tile list, HydroRIVERS attribute column names, SRTM anonymous bulk endpoint.                 | Marked unverified/manual targets; do not treat as proven.                                                                                                            |
| R7  | Low        | Deep-research toolkit expected fixed schema/criteria before fan-out; profiles/criteria/entities had to be written first.                                                                       | Done before launch; all 32 records merged/validated with 0 errors, 1 warning (2 records mention unverified).                                                         |
| R8  | Low        | Subagent reports varied in length; render batch estimated bundle sizes from dist files while geodata/pipeline were text-light.                                                                 | Main agent normalised into one report; details live in `findings/*.md` and `data/records.json`.                                                                      |

## Subagents

- Four `general` subagents ran in parallel with disjoint output paths
  (`findings/geodata.*`, `pipeline.*`, `render.*`, `mechanics.*`); none stalled
  or failed validation after their own dry-runs. All used native websearch +
  curl/primary pages; no subagent touched canonical data files.
- Ledger events were collected from their `*-ledger.jsonl` files (107 unique
  events) and validated with `research_kit.py ledger validate` (OK).
- One earlier observation from the main agent's retry work carried into this
  pass: the host was memory-constrained (~1.9–2.8 GiB available, ~6–8 GiB swap
  used), so full `svelte-check`/build runs in `psyops-sv` timed out; the
  research itself is lightweight and unaffected.

## Retry wave (2026-12-30, follow-up subagents)

- **Failed subagent retry:** the first geodata retry subagent failed immediately with the provider error `Prompt text cannot contain a NUL (U+0000) character` (same provider bug seen in the genealogy workspace); a fresh shorter prompt succeeded. This is a harness/provider failure, not a research failure.
- **Retry results:** three retry subagents completed (render, mechanics, geodata); all wrote `findings/retry-*.md` + `retry-*-ledger.jsonl`. They resolved 25 withheld GLO-30 tiles, HydroRIVERS 14-column schema, SRTM login reality, Protomaps 20261226 verification/rolling-week retention, Overture S3/DuckDB details, Natural Earth GeoJSON sizes, Tippecanoe direct `.pmtiles`, FlatGeobuf ESM reader/licence discrepancy, GDAL vector PMTiles doc, FM 3-0 Fig 6-1 operational-only values, JP 3-0 2022 mirror read, APP-06 NSO API metadata/MIL-STD-2525E hex SIDC layout, ATP 3-90.4 CUI status/FM 3-90.12 fallback, MapLibre v6 ESM/WebGL2 SSR/CSP/PMTiles range, deck.gl core/layers entries, PixiJS tree-shaking, D3-Geo API names, Leaflet 2.0 beta status.
- **Remaining blocks:** JP 3-0 Rev 1/Appendix D primary text (JEL+ CAC), APP-06 E PDF/SIDC text (NSO SPA/WAF; Distribution C discrepancy), ATP 3-90.4 current CUI text (Army SSO), tree-shaken Vite/mobile WebGL2/Vercel PMTiles range benchmarks.
- **Ledger cleanup:** retry ledgers used kinds/statuses outside the schema (`quote`, status `note`), non-URL file refs and semicolon-separated URLs, plus a duplicate manual target; main agent normalised/deduped all events (222 total) before `ledger validate`/`render` passed.
- **Data merge:** added ATP 3-90.4 entity/record (now 33 records); patched geodata/pipeline/mechanics/render fields per retry suggestions; re-merged records/derived, regenerated `SOURCES.md` (33 records, 160 unique URLs) and `manual-todo.md`; `check --notes` has 1 warning (5 records mention unverified), privacy-check 0 findings.
- **Stopping-point investigation and fixes:** documented in `plans/2026-12-30-stopping-points-and-implementation-plan.md`. Deep code/data investigation found and fixed: arbitrary ID-order cap truncation (now balanced class quotas: Berlin 737 motorway / 491 trunk / 1435 primary / 1433 secondary; 1228 water / 2868 urban polygons); missing DEM heightmap (added `--dem` Terrarium 128×88 resampling; fixed world-pixel sampling bug); checksum acceptance hole (loader/environment now reject tampered sectors); 6.0→2.07 MB compact JSON + simplification/point caps + dense-label thinning; March crossings count distinct major rivers and division organic engineers (Berlin route red instead of black); probe checks shipped asset (12,246 checks). Remaining walls: JP 3-0 Rev1/Appendix D, APP-06 E text, ATP 3-90.4 CUI, browser WebGL/Vercel benchmarks, full check/build memory limits.
- **Implementation subagents:** three parallel implementation agents (geodata contract/baker, doctrine rules, MapLibre component) produced new files without edit conflicts; the main agent integrated them into the engine/UI and wrote tests/probe updates. One subagent skipped scoped svelte-check under low memory; main agent ran it afterwards (0 errors).

## Fixes / follow-ups

- Deterministic pipeline already implemented: `merge`, `ledger validate`,
  `ledger render`, `check --notes`, `sources`, `privacy-check`.
- Next manual/benchmark targets: prototype one sector bake (OSM extract ->
  Mapshaper -> GeoJSON/PMTiles + GLO-30 heightmap) and measure size/determinism;
  MapLibre vs Canvas spike on laptop/mobile; read FM 3-0 Fig 6-1 visually;
  fetch ATP 3-90.4 for river-crossing phases; inspect GLO-30 tile availability
  shapefile; test HydroRIVERS attributes.

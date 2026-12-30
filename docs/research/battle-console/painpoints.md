# Pain points — battle console research (2026-12-30)

Retrospective for the deep-research pass on geodata, baking tools, rendering
stack and wargame mechanics. One research pass with four parallel subagents;
all four completed and wrote their assigned batches.

## Top pain points

| ID | Severity | Pain point | Consequence / state |
| --- | --- | --- | --- |
| R1 | Medium | Research prompt was terse ("research deeply using subagents") with no explicit topic; topic had to be inferred from the battle console work and painpoints. | Assumed topic recorded in README/profile; could differ from user intent. |
| R2 | Low-medium | Subagent ledger files had different optional field sets (geodata/pipeline omitted `date` on many rows; render used project `battle-console-render`; mechanics used status `hit`/extra fields). | Had to normalise dates/projects and validate all 107 events before merging. Fixed in `data/research-ledger.jsonl`. |
| R3 | Medium | Several official sources are WAF/CAC/JS-shell blocked (JP 3-0, APP-06 E v2, DLA ASSIST, USGS/LP DAAC SRTM, Protomaps builds page) or return 403/406/503 to curl. | Subagents used mirrors, CMR/catalog metadata, search index and archives; verification states recorded (`probable` for JP 3-0; 2 records mention unverified details). |
| R4 | Low-medium | Live public data services cannot be runtime dependencies (OSMF tile policy forbids bulk prefetch; OpenTopoMap discourages mass downloads; public Overpass rate-limited). | Recommendation explicitly bakes pinned snapshots into local per-sector assets. |
| R5 | Medium | Candidate performance claims remain unverified until a spike: MapLibre worker/tree-shaken size, mobile WebGL frame times, PMTiles range serving, bake determinism/size. | Phase 2/4 integration plan includes explicit benchmarks; Bundlephobia 403 forced raw jsDelivr gzip measurement. |
| R6 | Low | Exact numeric data not extracted: FM 3-0 Fig 6-1 frontage/depth values (drawing), GLO-30 withheld-tile list, HydroRIVERS attribute column names, SRTM anonymous bulk endpoint. | Marked unverified/manual targets; do not treat as proven. |
| R7 | Low | Deep-research toolkit expected fixed schema/criteria before fan-out; profiles/criteria/entities had to be written first. | Done before launch; all 32 records merged/validated with 0 errors, 1 warning (2 records mention unverified). |
| R8 | Low | Subagent reports varied in length; render batch estimated bundle sizes from dist files while geodata/pipeline were text-light. | Main agent normalised into one report; details live in `findings/*.md` and `data/records.json`. |

## Subagents

- Four `general` subagents ran in parallel with disjoint output paths
  (`findings/geodata.*`, `pipeline.*`, `render.*`, `mechanics.*`); none
  stalled or failed validation after their own dry-runs. All used native
  websearch + curl/primary pages; no subagent touched canonical data files.
- What they struggled with (detailed):
  - **Walled/blocked official sources:** JP 3-0 (jcs.mil WAF 403, JEL+/CAC
    login), NATO APP-06 E v2 (NSO 403, Distribution C), DLA ASSIST (WAF;
    MIL-STD-2525E read via public mirror), USGS SRTM (CloudFront 403),
    LP DAAC (503), Natural Earth plain curl (406; browser headers worked),
    Protomaps builds page (JS shell; build values from search index),
    Bundlephobia API (403; sizes measured from jsDelivr dist files) and
    CDSE GLO-30 view service restrictions (AWS COG bucket remained open).
    Most were worked around via mirrors, metadata catalogs, archives or
    alternate domains; some details stayed unverified.
  - **Non-extractable/unverified details:** FM 3-0 Figure 6-1 numeric
    frontage values are a drawing not recovered by text extraction; GLO-30
    withheld-tile list, HydroRIVERS column names, SRTM anonymous bulk
    endpoint, Flashpoint manual ZOC rule (absent from the manual text, not
    disproven), plus all performance sizes/frame times/bake determinism
    needing prototypes.
  - **Different ledger formats:** geodata/pipeline ledgers often omitted the
    required `date`; render used project `battle-console-render`; mechanics
    used extra fields and outcome statuses (`hit`). Main agent normalised
    dates/project/statuses and deduplicated all 107 events before
    `research_kit.py ledger validate` passed. The toolkit's `ledger validate`
    has no `--file` flag, so per-batch ledgers could only be validated after
    merging.
  - **Evidence depth varied:** geodata/pipeline produced long licence/source
    notes; render sizes were raw dist gzip (not tree-shaken app impact);
    mechanics reconstructed publication editions/access paths across
    Army/JCS/NATO sites.
- Ledger events were collected from their `*-ledger.jsonl` files (107 unique
  events) and validated with `research_kit.py ledger validate` (OK).
- One earlier observation from the main agent's retry work carried into this
  pass: the host was memory-constrained (1.9–2.8 GiB available, 6–8 GiB swap
  used), so full `svelte-check`/build runs timed out or were killed; the
  research itself is lightweight and unaffected.
- The research workspace originally lived outside the repo; it was later
  copied into `docs/research/battle-console/` so "commit and push all" could
  include the dossier in the project history.

## Fixes / follow-ups

- Deterministic pipeline already implemented: `merge`, `ledger validate`,
  `ledger render`, `check --notes`, `sources`, `privacy-check`.
- Next manual/benchmark targets: prototype one sector bake (OSM extract ->
  Mapshaper -> GeoJSON/PMTiles + GLO-30 heightmap) and measure size/determinism;
  MapLibre vs Canvas spike on laptop/mobile; read FM 3-0 Fig 6-1 visually;
  fetch ATP 3-90.4 for river-crossing phases; inspect GLO-30 tile availability
  shapefile; test HydroRIVERS attributes.

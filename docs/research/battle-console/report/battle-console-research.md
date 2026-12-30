# Battle console research: real geodata, rendering stack and wargame mechanics

Research date: **2026-12-30** · Project: `/home/nyx/research-battle-console`

## Scope and method

This dossier answers one question: **which sources, tools and references should the next iteration of the PsyOps battle console adopt, trial or skip to replace synthetic terrain with real geography while keeping the console fast, animated and grounded in wargame practice?**

- 32 canonical candidates across four batches (8 each), each researched by a dedicated read-only subagent against primary/official sources: geodata sources, baking pipeline tools, browser rendering stack, and wargame standards/doctrine/game UX.
- 136 cited sources (134 unique URLs), 107 ledger events (searches, source checks, blocks, negatives, manual targets), 31 `proven` + 1 `probable` records; 2 records carry unverified details. Full source list: [`SOURCES.md`](../SOURCES.md). Raw findings: [`findings/`](../findings/). Canonical data: [`data/records.json`](../data/records.json); ledger: [`data/research-ledger.jsonl`](../data/research-ledger.jsonl); manual queue: [`manual-todo.md`](../manual-todo.md).
- Hard constraints assumed: browser/SvelteKit app, no mandatory paid live API, open licences, public-repo safe, deterministic offline bake where possible. Preferences: global coverage, small payload, fast canvas/WebGL frames, clear attribution, low integration effort.
- This pass changes no psyops-sv code; it outputs decisions and an integration plan.

## Executive recommendations

1. **Real geography: OpenStreetMap + Copernicus DEM GLO-30 + Natural Earth.**
   - **OpenStreetMap** (ODbL 1.0) is the only current global source with usable sector-scale roads, rivers/water, urban landuse and buildings. Bake from pinned Geofabrik extracts with `osmium-tool` rather than querying public Overpass/tiles at runtime.
   - **Protomaps** (OSM-derived ODbL tilesets; BSD-3-Clause code) is the fastest shortcut: pin a dated daily build and `pmtiles extract --bbox ... --maxzoom=14` a sector cutout, either rendered with MapLibre or decoded at build time into typed arrays for the current canvas renderer.
   - **Copernicus DEM GLO-30** is the primary elevation source: 30 m COGs are openly served keyless from the AWS Open Data bucket, bakeable into a 512×512/1024×1024 height grid for hillshade, slope, terrain classes and LOS/movement costs. Keep **SRTM** as a public-domain fallback for GLO-30 withheld tiles/gaps (60°N–56°S only).
   - **Natural Earth** (public domain) covers globe/theatre context: coastlines, borders, populated places, major rivers and urban areas; 1:10m is too coarse for the 55×38 km sector.
   - **HydroRIVERS** (trial) adds global river order/discharge/topology if crossing costs and river-clipped footprints need more consistency than OSM rivers. **Overture Maps** (trial) can enrich buildings/transportation via GeoParquet bbox downloads but adds mixed licences and a DuckDB/Python workflow. **OpenTopoMap: skip** (raster-only, CC-BY-SA, volunteer server forbids mass downloads).
   - Mandatory attribution kit: “© OpenStreetMap contributors” (link to openstreetmap.org/copyright), Protomaps credit if used, Copernicus WorldDEM-30 notice, HydroSHEDS Exhibit B if HydroRIVERS is used, optional “Made with Natural Earth”.

2. **Baking pipeline: a deterministic, pinned CI bake using `osmium-tool → Mapshaper → GDAL/OGR → Tippecanoe/PMTiles`, plus `Turf.js` at runtime.**
   - Pin tool versions, source snapshot dates and checksums; run offline after downloading the pinned sources.
   - Extract/filter OSM PBF per sector with `osmium-tool` (`extract`, `tags-filter` for `highway=*`, `waterway=*`, `natural=water`, `landuse=*`, `place=*`), clip/simplify/normalise with `Mapshaper` in Node/CI, crop/resample DEM with `GDAL/OGR`, and emit either small per-sector GeoJSON/FlatGeobuf or a PMTiles cutout with `Tippecanoe`/`PMTiles`.
   - For a single 55×38 km tactical zoom, shipping simplified sector GeoJSON (or compact typed arrays) is likely smaller and simpler than a tile pyramid; reserve PMTiles/vector tiles for multi-zoom/theatre views. Benchmark before deciding.
   - Use `Turf.js` (or the existing pure geometry engine) for point-in-polygon, line slicing, buffering and footprint/river clipping; trial `Geojson-VT` for runtime tiling and `FlatGeobuf` for compact indexed vectors.
   - `osmium-tool` is GPL-3.0 as a **build-time CLI** (outputs are data; do not bundle a modified binary); `Mapshaper` MPL-2.0, `GDAL/OGR` MIT-style, `Tippecanoe` BSD-2-Clause, `PMTiles` spec CC0/BSD-3-Clause, `Turf.js` MIT.

3. **Rendering stack: adopt MapLibre GL JS for globe + theatre map, keep Canvas 2D for the tactical view and fallback, add D3-Geo for spherical helpers; trial deck.gl/PixiJS only if benchmarks demand; skip Three.js/OpenLayers/Leaflet.**
   - **MapLibre GL JS** (BSD-3-Clause; measured ~270 KB gzip main + 144 KB worker from latest dist) is the only candidate with built-in **globe projection** and self-hosted vector-tile/PMTiles/topo map support with no key; official SvelteKit/Vite SSR guidance exists. Load it client-only/dynamic in SvelteKit, point it at a baked local style and self-hosted tiles/PMTiles (range requests from static/CDN, not serverless functions).
   - **Canvas 2D** stays for the 2.5D tactical squad view, lightweight overlays and no-WebGL fallback; it is already proven with offscreen baking, reduced-motion gating and idle loops.
   - **D3-Geo** (ISC, ~13 KB gzip) replaces/augments hand-rolled spherical math for range rings, graticules, clipping and any retained Canvas globe.
   - **deck.gl** (MIT, ~1.28 MB gzip umbrella) is a trial escape hatch for thousands of GPU-animated footprints via MapLibreOverlay/GlobeView; **PixiJS** (MIT, ~257 KB gzip) is a trial upgrade for the tactical particle view. **Three.js**, **OpenLayers** (no built-in globe) and **Leaflet** (no globe/vector tiles) are skipped.
   - Do not run two geo renderers long-term: if MapLibre is adopted, use its globe for globe+map and keep Canvas strictly for the tactical view/fallback. Verify mobile WebGL frame times, tree-shaken Vite chunk sizes and PMTiles range serving in a spike before cutover.

4. **Mechanics and UX: adopt APP-6/MIL-STD-2525 symbol data model and ATP 4-16 march concepts; reference FM 3-0/FM 3-34 and trial the Flashpoint Campaigns WEGO loop.**
   - **NATO APP-6 / MIL-STD-2525E w/Change 1 (2 Mar 2025)**: encode SIDC/symbol-set/frame/echelon/status/control-measure fields in data and draw your own counter artwork (do not copy restricted NATO PDFs/artwork; MIL-STD-2525E is Distribution A). Current APP-06 E v2 is Distribution C; use the field model, not redistribution.
   - **ATP 4-16 Movement Control (25 Apr 2022)**: turn March orders into movement requests with road space/pass time, movement credits, march graphs, checkpoints/halt points and GREEN/AMBER/RED/BLACK route status; this directly upgrades the March footprint and road-network logic.
   - **FM 3-34 Engineer Operations (16 Dec 2025)**: gap-crossing fundamentals (surprise, preparation, flexible planning, traffic management, speed, bridgehead security, bypass preference) inform river-clipping/crossing rules; detailed crossing phases live in ATP 3-90.4 (follow-up research).
   - **FM 3-0 (21 Mar 2025)**: MDO framing and frontage/depth/mutual-support vocabulary (numeric Figure 6-1 values are not text-extracted — treat as unverified until read visually); **JP 3-0 Joint Campaigns and Operations (2022, Rev 1 2024 + Appendix D JADO Sep 2024)** gives joint-function layer taxonomy (full text was WAF/CAC-blocked; verification probable).
   - **Flashpoint Campaigns (Cold War, Nov 2025) — trial**: asynchronous WEGO loop with side-specific command cycles, orders set (Assault/Move Deliberate/Move Hasty/Screen/Hold/Rest and Resupply), SOP presets, orders-on-arrival and SITREP/AAR; note its manual documents no explicit Zone of Control rule. **Command: Modern Operations — reference**: scenario/unit database, mission/reference-zone editor, exportable message/losses/scoring AAR.
   - After-action reports: FM 3-0 para 8-41 frames AAR as a leadership learning method; use it to structure the console's AAR beyond raw round damage.

## Candidate comparison (all 32)

| Category | Candidate | Verdict | Access | Verification | Licence | Note |
|---|---|---|---|---|---|---|
| Geodata | **Copernicus DEM GLO-30** | adopt | open | proven | Free & Open Licence for Copernicus WorldDEM-30 (COP-DEM-GLO-30-F / GLO | Adopt as the primary elevation source: global 30 m COGs download keylessly from the AWS Open Data bucket and bake into tiny sector heightmaps; keep SR |
| Geodata | **Natural Earth** | adopt | open | proven | Public domain: all Natural Earth raster and vector map data are in the | Adopt as the globe/theatre-scale basemap and political-physical context layer (public domain, tiny, no attribution burden), not as the sector-level ro |
| Geodata | **OpenStreetMap** | adopt | open | proven | ODbL 1.0 (Open Database License): free to copy, distribute, transmit a | Adopt as the primary vector backbone: it is the only candidate supplying current, global, sector-scale roads, rivers/water, buildings and urban land u |
| Geodata | **Protomaps** | adopt | open | proven | Tilesets: ODbL (Produced Work of OpenStreetMap; attribution '© OpenStr | Adopt as the fastest production path to real OSM roads, water, landcover and urban areas: pin a daily build and extract a compact sector PMTiles cutou |
| Geodata | **HydroRIVERS** | trial | open | proven | HydroSHEDS License Agreement: free for scientific, educational and com | Trial as a globally consistent hydrology layer with river order, discharge and upstream/downstream topology for crossing and river-clipped footprint r |
| Geodata | **Overture Maps** | trial | open | proven | Mixed/varied per theme and source: Base, Buildings, Divisions and Tran | Trial as a cloud-native alternative and enrichment source (especially buildings and fused roads/land) via bbox extraction; Protomaps/OSM is lighter fo |
| Geodata | **SRTM** | trial | open | proven | Public domain (US Government work; USGS Science Data Catalog lists the | Trial as a public-domain fallback and benchmark DEM for GLO-30 coverage gaps; it covers only 60 degrees N to 56 degrees S, dates from 2000, and offici |
| Geodata | **OpenTopoMap** | skip | open | proven | Map tiles and style CC-BY-SA 3.0 (required credit 'Kartendaten: © Open | Skip as a data source: it is a rendered raster view of OSM+SRTM with CC-BY-SA share-alike and a no-mass-download volunteer server, while the needed ve |
| Baking pipeline | **GDAL/OGR** | adopt | open | proven | MIT-style (GDAL/OGR general licence; bundled third-party components ha | Indispensable for DEM/GeoTIFF terrain baking and a reliable format-conversion fallback; MIT-style licence is public-repo friendly. |
| Baking pipeline | **Mapshaper** | adopt | open | proven | MPL-2.0 (JavaScript CLI/library and web UI) | Low-friction Node-based clipping/simplification step that runs in CI without native deps and outputs directly usable GeoJSON/TopoJSON. |
| Baking pipeline | **PMTiles** | adopt | open | proven | Specification: public domain / CC0; reference implementations: BSD-3-C | Best static hosting target for baked vector/raster tiles on Vercel or offline bundles; zero tile backend and a maintained JS reader. |
| Baking pipeline | **Tippecanoe** | adopt | open | proven | BSD-2-Clause (CLI and library) | Standard deterministic build-time vector-tile baker and, in v2, writes PMTiles directly; ideal for compact per-sector multi-zoom assets. |
| Baking pipeline | **Turf.js** | adopt | open | proven | MIT (modular JavaScript/TypeScript packages) | Directly enables road-following March orders and river-clipped footprint rules with small MIT modules at runtime in SvelteKit. |
| Baking pipeline | **osmium-tool** | adopt | open | proven | GPL-3.0 (CLI tool; library libosmium is separate) | Fastest reliable way to cut reference-complete OSM road/river/urban extracts per battle sector in a pinned Linux CI bake; GPL is unproblematic for a b |
| Baking pipeline | **FlatGeobuf** | trial | open | proven | BSD-2-Clause (format and reference implementations) | Compact indexed alternative to GeoJSON for sector vectors, but trial its browser reader and bundle size before adopting; GeoJSON+Mapshaper or PMTiles  |
| Baking pipeline | **Geojson-VT** | trial | open | proven | ISC (JavaScript library) | Good zero-build runtime tiling fallback for small sector GeoJSON, but benchmark memory/frame cost against prebaked PMTiles before committing. |
| Rendering stack | **Canvas 2D API** | adopt | open | proven | WHATWG HTML Living Standard (CC BY 4.0; code samples BSD-3-Clause); no | Keep Canvas 2D for the 2.5D tactical view, small overlays and no-WebGL fallback; do not extend it to global vector-tile geodata where MapLibre is a be |
| Rendering stack | **D3-Geo** | adopt | open | proven | ISC | Adopt as a tiny projection/clipping utility for range rings, graticules and any retained Canvas globe or tactical geometry; not a replacement for MapL |
| Rendering stack | **MapLibre GL JS** | adopt | open | proven | BSD-3-Clause | Adopt as the primary globe and theatre-map renderer with a self-hosted/baked style and tiles; spike the worker chunk, bundle budget and mobile WebGL f |
| Rendering stack | **PixiJS** | trial | open | proven | MIT | Trial for the tactical 2.5D view only if current Canvas 2D smoke/tracer frames miss budget on mobile; not needed for the geo map or globe. |
| Rendering stack | **deck.gl** | trial | open | proven | MIT | Trial only if MapLibre + Canvas 2D misses the frame budget for thousands of animated footprints/counters; benchmark a tree-shaken @deck.gl/core + @dec |
| Rendering stack | **Leaflet** | skip | open | proven | BSD-2-Clause | Skip: small and reliable for raster tiles, but lacks globe, vector tiles and GPU animation; MapLibre + Canvas 2D covers the console's needs. |
| Rendering stack | **OpenLayers** | skip | open | proven | BSD-2-Clause | Skip for this console: capable 2D GIS, but no globe and a second stack alongside MapLibre; revisit only if advanced 2D GIS (WMS/WFS, proj4 editing) be |
| Rendering stack | **Three.js** | skip | open | proven | MIT | Skip for the core console; revisit only if a future requirement needs true 3D terrain or models, and then host it as a MapLibre custom layer or a smal |
| Wargame mechanics | **ATP 4-16 Movement Control** | adopt | open | proven | US Government work (US Army techniques publication), Distribution Rest | Adopt ATP 4-16 (25 Apr 2022) route-synchronization and road-movement-planning model for March orders: route status colours, movement credits/checkpoin |
| Wargame mechanics | **MIL-STD-2525** | adopt | blocked-waf | proven | US Government work (Department of Defense Interface Standard), Distrib | Adopt MIL-STD-2525E Change 1 (2 Mar 2025, Distribution A) as the machine-readable symbology schema for counters, echelon pips and status tags; prototy |
| Wargame mechanics | **NATO APP-6** | adopt | blocked-waf | proven | NATO Allied Procedural Publication (NSO copyright). STANAG 2019 Ed. 8  | Adopt the APP-06 field model (affiliation frame, echelon, status/HQ modifiers, control measures) for the battle console's NATO counters and overlays,  |
| Wargame mechanics | **Flashpoint Campaigns** | trial | open | proven | Proprietary commercial game series by On Target Simulations / Matrix G | Trial the asynchronous WEGO loop (commit orders + SOP -> variable command-cycle pulse -> SITREP/AAR) and the FP order set/orders-on-arrival pattern in |
| Wargame mechanics | **Command: Modern Operations** | reference | open | proven | Proprietary commercial game by Matrix Games / WarfareSims (commercial  | Use Command: Modern Operations as a UX reference for the scenario editor/unit database, mission/reference-point geometry, message/losses/scoring AAR e |
| Wargame mechanics | **FM 3-0 Operations (US Army)** | reference | open | proven | US Government work (US Army field manual), Distribution Restriction: A | Use FM 3-0 (21 Mar 2025) as the doctrinal reference for MDO framing, echelon frontage/depth scaling of footprints, mutual support, transitions and AAR |
| Wargame mechanics | **FM 3-34 Engineer Operations** | reference | open | proven | US Government work (US Army field manual), Distribution Restriction: A | Use FM 3-34 (16 Dec 2025) as the reference for gap-crossing phases, bridge/route engineer tasks and traffic management behind river-clipped footprints |
| Wargame mechanics | **JP 3-0 Joint Operations** | reference | blocked-waf | probable | US Government work (Chairman of the Joint Chiefs of Staff joint public | Use JP 3-0 (Joint Campaigns and Operations, 18 Jun 2022 / Rev 1 10 Sep 2024, plus Appendix D JADO Sep 2024) as the reference for the multi-domain laye |

## Domain details and console mapping

### Geodata (`findings/geodata.md`)

- **OSM** (ODbL): real roads (`highway=motorway|trunk|primary|secondary|tertiary` + links), rivers/water, landuse, places, buildings; raw planet/regional PBFs are huge (Geofabrik Europe 33.4 GB) so must be baked; OSMF tile servers forbid bulk prefetch.
- **Protomaps**: verified layers include roads (`kind`, `kind_detail`), water/waterway, landcover/`urban_area`, landuse, buildings, places; pin dated build (search-indexed example `20261226.pmtiles`, 130.93 GiB) and cut a small bbox with `pmtiles extract`.
- **Copernicus DEM GLO-30**: 1°×1° COGs, 3600×3600 px, 1 arc-second; DSM not bare-earth DTM; 30 m resolution; CDSE 30 m view service restricted since 2026-08-25 but AWS Open Data COG bucket remains keyless; mandatory attribution text verified from licence PDF.
- **SRTM**: 30 m HGT, Feb 2000 epoch, N60–S56, public domain, official bulk needs Earthdata login; USGS/LP DAAC pages returned 403/503 to curl (metadata via CMR/USGS catalog).
- **HydroRIVERS**: 8.5M reaches (~4.2 km avg), river order, discharge, distance from outlet/headwaters, basin id; 544 MB shapefile / 618 MB GDB global, regional Europe ~68 MB; 500 m geometry, no lakes, static v1 (2013), long Exhibit B attribution.
- **Natural Earth**: 1:10m roads (8.66 MB), urban areas (12.49 MB), rivers/lake centerlines (1.98 MB), lakes (2.24 MB), populated places (2.68 MB); public domain; good for globe/theatre, too coarse for sector.
- **Overture**: release 2026-12-16.0, GeoParquet bbox via `overturemaps` Python/DuckDB; mixed ODbL/per-source licences; no planet file; more workflow overhead.
- **OpenTopoMap**: CC-BY-SA raster tiles, volunteer server, vector tiles planned; skip for data, keep as style reference.

### Baking pipeline (`findings/pipeline.md`)

- **Adopt:** `osmium-tool` (GPL-3.0, C++ CLI), `Mapshaper` (MPL-2.0, Node clip/simplify/dissolve), `GDAL/OGR` (MIT-style, DEM warp/hillshade + format conversion), `Tippecanoe` (BSD-2-Clause, GeoJSON/FlatGeobuf -> MBTiles/PMTiles), `PMTiles` (spec CC0/PD, impl BSD-3-Clause), `Turf.js` (MIT runtime geometry).
- **Trial:** `Geojson-VT` (ISC, runtime tiling) and `FlatGeobuf` (BSD-2-Clause, compact indexed vectors/browser TS reader).
- **All 8 reachable/open**; only a GDAL raster-PMTiles docs URL 404'd (non-essential). Output size, mobile frame times and byte-identical bake determinism are unverified until a prototype sector bake runs.

### Rendering stack (`findings/render.md`)

- **MapLibre GL JS v6.23.1** (BSD-3-Clause) — adopt: globe projection + vector tiles/custom GeoJSON layers + PMTiles/self-hosting; client-only dynamic import, worker URL via Vite, `ssr.noExternal: ['maplibre-gl']`, CSS; ~270 KB gzip main + ~144 KB gzip worker (dist measurement, not tree-shaken).
- **Canvas 2D API** — adopt: current globe/map/tactical renderer; best for overlays, 2.5D scene, no-WebGL fallback; CPU-bound redraws on mobile and bespoke feature code are its limits.
- **D3-Geo 3.1.2** (ISC, ~13 KB) — adopt for spherical projection/clipping/path helpers.
- **deck.gl 10.0.0** (MIT, ~1.28 MB umbrella) — trial for large GPU-animated footprint sets (MapLibreOverlay/GlobeView; WebGPU default with WebGL2 fallback); React bindings irrelevant; interleaved globe depth caveats.
- **PixiJS 8.24.0** (MIT, ~257 KB) — trial for tactical 2.5D particles/sprites; not geo-aware.
- **Three.js 0.188.0** (MIT, ~92 KB core), **OpenLayers 10.11.0** (BSD-2-Clause, ~298 KB full), **Leaflet 1.9.4** (BSD-2-Clause, ~42 KB) — skip for this app (overkill/no globe/weak vector tiles).
- Bundlephobia returned 403; sizes measured from jsDelivr dist gzip -9; tree-shaken app impact and mobile WebGL frame times unverified (manual benchmark target).

### Wargame mechanics (`findings/mechanics.md`)

- **APP-6 / MIL-STD-2525** — adopt field model; own drawing; APP-6 E v2 restricted Distrib C, MIL-STD-2525E w/Change 1 (2 Mar 2025) Distribution A; SIDC lengths differ (30 alphanumeric chars in APP-6 E).
- **ATP 4-16** — adopt march mechanics: road space = column length + safety factor; pass time; movement credits; route status table (bridge capacity MLC >100 green, 25–99 amber, 4–24 red, etc.); checkpoints, halt points, MSR/ASR.
- **FM 3-34** — reference gap crossing principles/bridgehead/bypass; detailed phases in ATP 3-90.4 (not yet researched).
- **FM 3-0** — reference MDO/AAR/frontage/depth/mutual support; Figure 6-1 numeric values unverified (drawing).
- **JP 3-0** — reference JADO/joint functions; full text blocked (WAF/CAC), verification probable.
- **Flashpoint Campaigns** — trial WEGO command cycles, order set, SOP presets, orders on arrival, SITREP/AAR; no documented ZOC rule.
- **Command: Modern Operations** — reference scenario/unit DB, mission/reference-zone editor, exportable AAR.

## Recommended integration plan for `psyops-sv`

1. **Phase 0 — data contract and attribution (low risk, no new runtime dependency).**
   - Keep seeded geography as fallback and add a per-sector `BattleGeography` asset contract: `roads` (class + geometry + bridge/tunnel), `rivers/water` (lines/polygons + order/width), `terrain` (height grid + hillshade + classes), `urban` polygons, `places`, plus provenance/licence/attribution metadata.
   - Show OSM/Copernicus/Protomaps/Natural Earth attribution in the map footer/help; store pinned source dates/checksums in the bake manifest.
2. **Phase 1 — deterministic sector baker (script/CI, no API key at runtime).**
   - Add a small bake script/README around the recommended chain: fetch pinned Geofabrik/Protomaps/COG inputs (cache outside git or in release artifacts), `osmium extract/tags-filter`, `mapshaper -clip -simplify weighted -filter`, `gdalwarp/gdaldem` DEM crop/hillshade/height grid, optional `tippecanoe -> .pmtiles`, emit compact per-sector assets + manifest + SHA-256; add a fixture sector bake test asserting deterministic hashes and budget caps.
   - Prefer per-sector baked GeoJSON/typed arrays for the 55×38 km view; trial PMTiles cutouts for globe/theatre zoom and data volume.
3. **Phase 2 — renderer spike and cutover.**
   - Prototype MapLibre GL JS client-only with a local style + baked PMTiles/GeoJSON; compare load/frame/memory against the current Canvas map on desktop and mobile, then decide cutover; retain Canvas 2D for tactical view/fallback and migrate spherical globe math to D3-Geo if Canvas globe remains.
   - Use MapLibre GeoJSON sources/custom layers for footprints and March corridors; animate dashes/pulses with reduced-motion gating; use D3-Geo for orbital/range rings.
4. **Phase 3 — rule depth from doctrine and game UX.**
   - Counter data: add APP-6/MIL-STD-2525-friendly fields (symbol set, frame, echelon, status, modifiers) and own vector symbols; keep accessibility labels.
   - March orders: road-space/pass-time estimates, movement credit, route checkpoints/halt points and GREEN/AMBER/RED/BLACK route status; show ETA/route length and river-crossing warnings.
   - River/gap crossing: FM 3-34 gap-crossing phases and bridgehead security; compute crossing cost/width from baked water layers and terrain slope; clip footprints along river geometry (real polylines).
   - WEGO/AAR: trial Flashpoint-style side command cycles, order set (Assault/Move/Screen/Hold/Rest), SOP presets and orders-on-arrival; structure AAR around FM 3-0 learning points, VP/objectives and contribution timeline.
5. **Phase 4 — verification and follow-ups.**
   - Add deterministic bake/probe scripts and CI checks; benchmark MapLibre vs Canvas frame times/memory on target devices; run a follow-up research batch for ATP 3-90.4 (river-crossing phases), FM 3-0 Figure 6-1 visual values and APP-6/MIL-STD-2525 renderer options (e.g. milsymbol licensing/coverage).

## Unverified, blocked and negative evidence

- **Blocked official sources:** JP 3-0 full text (jcs.mil WAF 403 / JEL+ login), NATO APP-06 E v2 (NSO 403; Distribution C), MIL-STD-2525 DLA ASSIST portal (WAF; public mirror PDF read), USGS/LP DAAC SRTM pages (403/503; metadata via CMR/catalog), Protomaps builds page (JS shell; build table via search index), Natural Earth plain curl (406; browser headers worked), OpenTopoMap mass download (discouraged).
- **Unverified details (2 records flagged):** Flashpoint Campaigns manual does not document ZOC (absent, not disproven); FM 3-0 Figure 6-1 numeric frontage/depth values not extracted; CDSE GLO-30 view-service restriction vs AWS COG availability documented; exact GLO-30 withheld-tile list and HydroRIVERS column names not enumerated; tree-shaken bundle sizes/mobile WebGL frame times and bake output sizes need prototypes.
- **Manual/open items:** see [`manual-todo.md`](../manual-todo.md) rendered from the ledger.
- **Negative evidence:** OpenTopoMap unsuitable as data source (raster/CC-BY-SA/volunteer limits); OpenLayers/Leaflet/Three.js skipped for globe+map role; live OSMF/Overpass/tile services not suitable as runtime dependencies.

## Provenance and reproducibility

- Raw batches: `findings/geodata.json`, `findings/pipeline.json`, `findings/render.json`, `findings/mechanics.json` (+ `.md`, `-ledger.jsonl`).
- Canonical records: `data/records.json` (32), derived metrics: `data/derived.json`; ledger: 107 events; sources: `SOURCES.md` (136 citations, 134 unique URLs); manual queue: `manual-todo.md`.
- Deterministic toolkit checks pass: `merge --dry-run`, `merge`, `ledger validate`, `ledger render`, `check --notes` (1 warning: 2 records mention unverified), `sources`, `privacy-check` (0 findings).
- Research retrospective and subagent friction notes: [`painpoints.md`](../painpoints.md).

# Geodata baking / processing tools — findings

Research date: 2026-12-30. Scope: deterministic, offline-friendly bake pipeline for the PsyOps battle console (55 × 38 km sector, SvelteKit/Vite, canvas map + orthographic globe). All eight canonical candidates were verified against primary repos, licence files and official docs; all were reachable (`open`) on the research date.

## Ranking

| Rank | Tool            | Verdict | Licence                        | Role in pipeline                                                                                                     |
| ---- | --------------- | ------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| 1    | **osmium-tool** | adopt   | GPL-3.0 (CLI)                  | Extract/filter OSM PBF per sector; fastest path from Geofabrik extract to reference-complete roads/rivers/urban data |
| 2    | **Mapshaper**   | adopt   | MPL-2.0                        | Clip/simplify/dissolve vectors to the 55 × 38 km sector in Node CI, output small GeoJSON                             |
| 3    | **GDAL/OGR**    | adopt   | MIT-style                      | DEM/GeoTIFF crop/resample/hillshade/contours; vector format conversion (OSM PBF, GeoJSON, FlatGeobuf)                |
| 4    | **Tippecanoe**  | adopt   | BSD-2-Clause                   | Build-time vector tiles (GeoJSON/FlatGeobuf/CSV → MBTiles or `.pmtiles` in v2)                                       |
| 5    | **PMTiles**     | adopt   | spec CC0/PD, impl BSD-3-Clause | Single-file static tile archive + JS reader; zero backend on Vercel/offline                                          |
| 6    | **Turf.js**     | adopt   | MIT                            | Runtime geometry for March orders and footprint rules (point-in-polygon, line-slice-along, intersect, buffer)        |
| 7    | **Geojson-VT**  | trial   | ISC                            | Zero-build on-the-fly tiling of sector GeoJSON; benchmark memory vs prebaked tiles                                   |
| 8    | **FlatGeobuf**  | trial   | BSD-2-Clause                   | Compact indexed vector container; trial TS browser reader before adopting                                            |

## Recommended bake pipeline

1. **Pin and cache inputs (CI).** Pin tool versions (apt packages or a small container image with `osmium-tool`, `gdal-bin`, Node with `mapshaper`), pin source snapshot dates and store source URLs + checksums. All steps run offline after fetch.
2. **OSM vector extraction (osmium-tool).**
   - Download a regional Geofabrik `.osm.pbf` (or cached copy).
   - `osmium extract` with the sector polygon/bbox plus a buffer (use `complete_ways` so intersecting ways stay reference-complete).
   - `osmium tags-filter` for `highway=*`, `waterway=*`, `natural=water`, `landuse=*`, `place=*` (tune class list for the console).
   - Export to GeoJSON (`osmium export` or `ogr2ogr`) or GeoPackage/FlatGeobuf for clipping.
3. **Clip + simplify + normalise (Mapshaper).** Run `mapshaper` in CI against the sector boundary: `-clip`, `-simplify weighted <pct> keep-shapes`, optional `-dissolve`/`-filter` to drop minor classes, `-o precision=...`. Emit separate `roads.geojson`, `rivers.geojson`, `water.geojson`, `urban.geojson` layers. Fix method/percentage/precision, sort features by stable id, and drop tiny polygons deterministically so repeated runs hash identically.
4. **Vector tile output (Tippecanoe → PMTiles).** For multi-zoom rendering, feed clipped GeoJSON/FlatGeobuf to `tippecanoe -o sector.pmtiles` with fixed zoom range (Tippecanoe v2 writes `.pmtiles` directly; otherwise MBTiles + `pmtiles convert`). Ship one small archive per battle region. If the canvas renders a single tactical zoom, shipping the simplified sector GeoJSON directly (no tile pyramid) is simpler and smaller — decide by benchmark.
5. **Terrain/DEM (GDAL/OGR).** Fetch Copernicus DEM GLO-30 or SRTM tiles for the sector; `gdalwarp -te <bbox> -tr <res> -t_srs EPSG:4326` to crop/resample; use `gdaldem` for hillshade/slope or contours and `gdal_translate` to a compact quantised PNG/WebP or height grid per sector. GDAL also serves as the fallback converter for FlatGeobuf/GeoJSON/OSM.
6. **Runtime (SvelteKit/Vite).** Serve baked GeoJSON/PMTiles/raster from static assets (no runtime network calls). Use **Turf.js** modules (`boolean-point-in-polygon`, `intersect`, `line-slice-along`, `length`, `nearest-point-on-line`, `buffer`) to clip posture footprints along rivers and snap/measure March orders along road geometry. Trial **Geojson-VT** if on-the-fly tiling of GeoJSON outperforms baked tiles; trial **FlatGeobuf** for compact indexed vectors.
7. **Attribution/licence hygiene.** OSM data is ODbL (attribution required); DEM sources have their own attribution. GPL-3.0 osmium-tool is used as an external build-time CLI (outputs are data), so it does not infect the app; do not redistribute a modified osmium binary without GPL compliance.

## Key verified facts

- **osmium-tool**: GPL-3.0; C++17 CLI requiring libosmium, protozero, Boost program_options, zlib, bzip2, expat, nlohmann-json; extract strategies include `simple`, `complete_ways`, `smart`; active repo (last push 2026-12-13).
- **Tippecanoe**: BSD-2-Clause; v2.0.0 = Mapbox 1.36.0 lineage, maintained by Felt; reads GeoJSON, FlatGeobuf and CSV; README's `-o` option accepts `.mbtiles` or `.pmtiles`; built with `make`; active (2026-12-09).
- **PMTiles**: spec v3; specification public domain/CC0, reference implementations BSD-3-Clause; `pmtiles` npm ES module with MapLibre/Leaflet examples; `go-pmtiles` CLI (`pmtiles convert INPUT.mbtiles OUTPUT.pmtiles`); active (2026-12-21).
- **Mapshaper**: MPL-2.0; Node CLI (`mapshaper`, `mapshaper-xl`, `mapshaper-gui`); supports weighted Visvalingam (default), unweighted Visvalingam and Douglas-Peucker simplification, clipping, dissolving, filtering; runnable via `npx`/`bunx mapshaper`; active (2026-12-30).
- **GDAL/OGR**: MIT-style general licence (LICENSE.TXT lists bundled components); OSM driver reads OpenStreetMap XML and PBF; FlatGeobuf vector driver exists; standard DEM tooling; active (2026-12-30).
- **Geojson-VT**: ISC; pure JS library slicing GeoJSON into vector tiles on the fly in browser/Node; `getTile` allocates per call, `getTileRaw` returns flat typed arrays; active (2026-12-18).
- **FlatGeobuf**: BSD-2-Clause; FlatBuffers-based binary encoding with optional packed Hilbert R-tree for bbox filtering/streaming; TypeScript implementation present (`http-reader.ts`, `geojson.ts`); Tippecanoe and GDAL both support it; active (2026-12-30).
- **Turf.js**: MIT; modular JS/TS geospatial engine; verified packages include boolean-point-in-polygon, intersect, length, nearest-point-on-line, line-slice, line-slice-along, buffer, boolean-within; active (2026-12-28).

## Blocked / unverified items

- No candidate source was blocked; all primary repos, licences and docs fetched successfully.
- **Not benchmarked locally**: actual output sizes and frame times for a 55 × 38 km sector (osmium extract + Mapshaper simplify percentages, Tippecanoe tile count, Geojson-VT index memory) — settle with a prototype bake on one real sector.
- **Determinism nuance**: Tippecanoe/Mapshaper/GDAL reproducibility with fixed versions and options is expected but not yet tested byte-for-byte; verify by re-running the bake and comparing hashes (watch parallel flags and feature ordering).
- **GDAL PMTiles driver**: the raster PMTiles doc URL returned 404; not needed for the recommended Tippecanoe/PMTiles route, and no claim is made about GDAL PMTiles support.
- **FlatGeobuf browser ergonomics / bundle size in SvelteKit** not tested; trial before adopting.

## Sources

- https://github.com/osmcode/osmium-tool — README, LICENSE.txt; https://osmcode.org/osmium-tool/manual.html
- https://github.com/felt/tippecanoe — README, LICENSE.md
- https://github.com/protomaps/PMTiles — README, LICENSE, js/README.md; https://github.com/protomaps/go-pmtiles
- https://github.com/mbloch/mapshaper — README, LICENSE; https://mapshaper.org/docs/essentials/command-line.html; https://mapshaper.org/docs/reference.html
- https://github.com/OSGeo/gdal — LICENSE.TXT; https://gdal.org/en/stable/drivers/vector/osm.html; https://gdal.org/en/stable/drivers/vector/flatgeobuf.html
- https://github.com/mapbox/geojson-vt — README, LICENSE
- https://github.com/flatgeobuf/flatgeobuf — README, src/ts listing
- https://github.com/Turfjs/turf — README, LICENSE, packages listing

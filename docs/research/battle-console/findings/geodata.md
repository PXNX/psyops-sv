# Geodata findings — battle console (as_of 2026-12-30)

All 8 canonical candidates researched and written to `findings/geodata.json` (validated with `research_kit.py merge --dry-run`: 8 records, 0 errors). Every record was checked against the primary licence/product/download pages on 2026-12-30.

## Ranking and verdicts

| Rank | Candidate             | Verdict | Access | Verification | Role for the battle console                                                                                                     |
| ---- | --------------------- | ------- | ------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| 1    | OpenStreetMap         | adopt   | open   | proven       | Primary vector backbone: real roads, rivers/water, urban landuse, buildings (baked from pinned Geofabrik extract).              |
| 2    | Protomaps             | adopt   | open   | proven       | Fastest prebuilt OSM vector basemap: pin a daily build, `pmtiles extract` a sector cutout (roads/water/landcover/buildings).    |
| 3    | Copernicus DEM GLO-30 | adopt   | open   | proven       | Primary elevation: 30 m COG tiles keyless from AWS Open Data, baked into a compact sector heightmap.                            |
| 4    | Natural Earth         | adopt   | open   | proven       | Public-domain globe/theatre context (borders, coastlines, coarse roads/rivers/urban areas); too coarse for the 55×38 km sector. |
| 5    | HydroRIVERS           | trial   | open   | proven       | Globally consistent river network with order, discharge and topology for crossing costs / river-clipped footprints.             |
| 6    | Overture Maps         | trial   | open   | proven       | Cloud-native GeoParquet enrichment (buildings/transportation/base) via bbox extraction; mixed per-theme licences.               |
| 7    | SRTM                  | trial   | open   | proven       | Public-domain fallback/benchmark DEM for GLO-30 gaps; 60°N–56°S, 2000 epoch, official tiles need free login.                    |
| 8    | OpenTopoMap           | skip    | open   | proven       | Raster-only rendered OSM+SRTM map, CC-BY-SA and no-mass-download volunteer server; style reference only.                        |

## Candidate notes

### 1. OpenStreetMap — adopt

- URL: https://www.openstreetmap.org/ · Licence: ODbL 1.0, attribution “© OpenStreetMap contributors” linking to https://www.openstreetmap.org/copyright; share-alike on derivative databases.
- Access: open. Verified https://www.openstreetmap.org/copyright, https://planet.openstreetmap.org/ (weekly PBF 90 GB, XML 169 GB), https://download.geofabrik.de/ (daily regional `.osm.pbf`: Europe 33.4 GB, North America 18.3 GB, Asia 15.5 GB), https://operations.osmfoundation.org/policies/tiles/ (no bulk download/prefetch, valid UA/Referer, 7-day caching, no SLA).
- Integration: Geofabrik extract → `osmium tags-filter` (roads `highway=motorway|trunk|primary|secondary|tertiary` + links; `waterway=river|canal|stream`; `natural=water`; `landuse=residential|commercial|industrial`; `place`) → GeoJSON/FlatGeobuf or regional PMTiles → canvas/MapLibre.
- Limitations: raw data huge and not browser-ready; needs offline deterministic bake; tag quality varies; OSMF tiles not for prefetch/bulk.

### 2. Protomaps — adopt

- URL: https://protomaps.com/ · Docs: https://docs.protomaps.com/basemaps/downloads · Licence: tilesets ODbL (OSM attribution + Protomaps); code BSD-3-Clause; styles CC0; PMTiles spec public domain/CC0.
- Access: open (docs/GitHub); https://maps.protomaps.com/builds is a JS shell, build rows visible via search index: latest `20261226.pmtiles`, tileset version 4.15.2, 130.93 GiB.
- Integration: pin a dated daily build → `pmtiles extract <build> sector.pmtiles --bbox=... --maxzoom=14` (or `--region` GeoJSON) → ship the small cutout; render via pmtiles.js + MapLibre/Leaflet or decode MVT layers at build time for the canvas. Layers verified: roads (`kind`, `kind_detail` motorway…tertiary/residential/etc.), water (polygons/lines, water/lake/river/stream/canal/reservoir), landcover (`urban_area`), landuse, buildings, places, boundaries.
- Limitations: planet ~130 GiB; pin and copy a build (bucket keeps ~1 week of dailies + latest patch versions); curated schema omits many raw OSM tags; MVT decode or MapLibre needed; ODbL attribution mandatory.

### 3. Copernicus DEM GLO-30 — adopt

- URL: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM · Licence: Free & Open Licence for Copernicus WorldDEM-30 (COP-DEM-GLO-30-F), free of charge worldwide, reproduction/distribution/adaptation allowed.
- Required attribution (verified in licence PDF, Article 6): “© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.” Modified products: “produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved”.
- Access: open overall. AWS Open Data bucket `s3://copernicus-dem-30m` (eu-central-1) lists and serves COG tiles without credentials (verified 2026-12-30); readme at https://copernicus-dem-30m.s3.amazonaws.com/readme.html. Important 2026 change: CDSE restricted the 30 m View Service (and CCM download eligibility) to authorized Copernicus Contributing Missions user categories on 2026-08-25 (https://dataspace.copernicus.eu/news/2026-8-25-copernicus-dem-30m-view-service-update); GLO-90 is the default free view layer.
- Integration: 1°×1° COG tiles (3600×3600 px at 0–50° lat, 1 arc-second) → GDAL crop/resample to 512×512 or 1024×1024 16-bit heightmap/PNG → hillshade, slope, terrain classes, LOS/movement costs.
- Limitations: DSM (buildings/vegetation included), not bare-earth DTM; 30 m posting; oceans absent; small subset of country tiles not publicly released (exact list unverified); static 2021 release on AWS. Note: product handbook mentions DGED/DTED/INSPIRE variants; AWS copy is Cloud Optimized GeoTIFF.

### 4. Natural Earth — adopt (globe/theatre only)

- URL: https://www.naturalearthdata.com/ · Licence: public domain, no permission or attribution needed (“Made with Natural Earth” optional).
- Access: open (browser-like headers; plain curl initially hit Mod_Security 406). GitHub mirror: https://github.com/nvkelso/natural-earth-vector (shapefiles + `geojson/`), LICENSE.md public domain, VERSION 5.2.0-pre on master.
- Verified 1:10m layers/sizes: roads 8.66 MB (v5.0.0; NA supplement 45.57 MB), urban areas 12.49 MB (v4.0.0), rivers + lake centerlines 1.98 MB (v5.0.0), lakes 2.24 MB (v5.0.0), populated places 2.68 MB (v5.1.2); all 10m cultural themes bundle 372.69 MB (v5.1.1).
- Integration: simplify GitHub GeoJSON with mapshaper for globe/theatre overlays and attribution-free fallback. Limitation: 1:10m (~1 cm = 100 km) is far too coarse for a 55×38 km sector; generalized, no navigable topology.

### 5. HydroRIVERS — trial

- URL: https://www.hydrosheds.org/products/hydrorivers · Licence: HydroSHEDS License Agreement — free for scientific, educational and commercial use; Exhibit B mandatory attribution statement (© World Wildlife Fund, Inc. 2006-2022 plus USGS/NASA/ESRI/CIAT/UNEP-WCMC/Commonwealth of Australia/British Crown notices) in product docs/metadata; cite Lehner & Grill (2013).
- Access: open. Verified product page, TechDoc v1.0, HydroSHEDS TechDoc v1.4 (Appendix A/Exhibit B), FAQ.
- Content: 8.5 million reaches, avg 4.2 km, 35.9 million km total; catchment ≥10 km² or mean flow ≥0.1 m³/s; derived from 15 arc-second (~500 m) HydroSHEDS/SRTM; attributes include reach length, distance from headwaters/outlet, river order, long-term average discharge, HydroBASINS ID. Downloads: global 544 MB Shapefile / 618 MB File Geodatabase; regional slices 9–116 MB (Europe & Middle East 68/71 MB).
- Integration: clip regional slice to sector, filter by order/discharge, simplify to GeoJSON; use order/discharge for width/crossing cost and upstream/downstream topology for river-clipped footprints. Pair with HydroLAKES for lakes.
- Limitations: coarse ~500 m geometry vs OSM/30 m DEM, static v1 (2013), no lakes, shapefile/GDB only, lengthy mandatory attribution, coverage ~56°S–84°N.

### 6. Overture Maps — trial

- URL: https://overturemaps.org/ · Licence: mixed/varied — Base, Buildings, Divisions, Transportation are ODbL (OSM + TomTom etc.); Places per-source (CDLA Permissive 2.0, Apache-2.0, CC0-1.0, …); Addresses many permissive open sources with source-specific attribution.
- Access: open. Docs: https://docs.overturemaps.org/attribution/, https://docs.overturemaps.org/getting-data/, https://docs.overturemaps.org/release-calendar, https://github.com/OvertureMaps/data. Current release 2026-12-16.0 (schema v2.1.0); next 2027-01-20.0.
- Integration: GeoParquet on S3/Azure; `pip install overturemaps` then `overturemaps download --bbox=... -f geojson --type=building` (or `--type=segment` for transportation); or DuckDB `read_parquet('s3://overturemaps-us-west-2/release/<release>/theme=.../type=.../*')`; bake to GeoJSON/PMTiles.
- Limitations: no planet file; bbox cloud queries + Python/DuckDB required; schema and bbox field order changed in v2.0/v2.1 (pin release); mixed licences (ODbL share-alike + source attribution); heavier workflow than Protomaps/OSM.

### 7. SRTM — trial

- URL: https://www.earthdata.nasa.gov/data/catalog/lpcloud-srtmgl1-003 · Licence: public domain (US Government; USGS Science Data Catalog lists USA.gov public domain label 1.0); cite DOI 10.5067/MEaSUREs/SRTM/SRTMGL1.003.
- Access: open. CMR metadata confirmed SRTMGL1 V003 (30 m, HGT, extent N60 S-56 E180 W-180, temporal 2000-02-11 to 2000-02-21, LP DAAC); USGS Science Data Catalog confirms public-domain licence. USGS product page returned CloudFront 403 to curl; LP DAAC product page returned 503 (used CMR API + catalog instead).
- Integration: 1°×1° `.hgt` tiles → GDAL heightmap; or keyless Mapzen/AWS Terrain Tiles (`s3://elevation-tiles-prod`, https://registry.opendata.aws/terrain-tiles/) as derivative (check mixed-source attribution).
- Limitations: single Feb 2000 epoch, coverage 60°N–56°S only (~80% of land), residual voids/steep-terrain error, free Earthdata/EarthExplorer account needed for official bulk download (anonymous bulk endpoint unverified), older/lower quality than Copernicus DEM.

### 8. OpenTopoMap — skip

- URL: https://opentopomap.org/ · Licence: tiles/style CC-BY-SA 3.0; required credit “Kartendaten: © OpenStreetMap-Mitwirkende, SRTM | Kartendarstellung: © OpenTopoMap (CC-BY-SA)”; underlying OSM ODbL + SRTM; Garmin maps CC-BY-NC-SA 4.0.
- Access: open; `https://a.tile.opentopomap.org/5/17/10.png` returned HTTP 200 image/png (cache-control max-age=604800) on 2026-12-30.
- Verified: about page says render server moved to smaller vServer on 05.01.2026, vector tiles planned, old raster tiles deprecated; FAQ says apps welcome if server not strained by mass downloads, no availability guarantee, bigger projects should contact them.
- Why skip: rendered PNG raster only (no geometry/elevation), CC-BY-SA share-alike on adapted maps, volunteer server with no bulk-download permission or SLA; underlying OSM/SRTM are separately available. Keep only as a cartographic style reference.

## Concrete recommendations for the battle console

1. **Sector vector bake (Phase 1, adopt):** choose the 55×38 km bbox; pin a Geofabrik regional `.osm.pbf` snapshot (record date + MD5) and filter with `osmium tags-filter` for major roads (`motorway`/`trunk`/`primary`/`secondary`/`tertiary` + links), waterways/water polygons, residential/commercial/industrial landuse and place nodes. Export compact GeoJSON/FlatGeobuf or a regional PMTiles and replace the seeded road/river generator with deterministic real geometry. Keep road class + bridge/tunnel tags for movement/crossing rules.
2. **Alternative/faster path (adopt):** if the team wants prebuilt cartography immediately, pin a dated Protomaps daily build (currently `20261226.pmtiles`) and run `pmtiles extract ... --bbox=<sector> --maxzoom=14` to ship a small PMTiles cutout. Render with MapLibre/PMTiles, or decode the roads/water/landcover/landuse/building layers at build time into typed arrays for the existing canvas renderer.
3. **Terrain (Phase 1, adopt):** fetch needed Copernicus DEM GLO-30 COG tile(s) from the keyless AWS bucket (`https://copernicus-dem-30m.s3.amazonaws.com/`), crop/resample to a 512×512 or 1024×1024 sector heightmap and derive hillshade/slope/terrain classes. Keep SRTM as public-domain fallback for any GLO-30 withheld tile (60°N–56°S). Show the mandatory Copernicus notice in the map/about UI.
4. **Rivers with order/discharge (trial):** OSM rivers/water cover the sector first; if crossing logic needs consistent Strahler order/discharge/topology, clip the HydroRIVERS regional slice to the sector, simplify to a small GeoJSON, and ship the Exhibit B attribution line in docs/UI.
5. **Globe/theatre (Phase 1, adopt):** use Natural Earth 1:10m public-domain layers (GitHub GeoJSON, simplified with mapshaper) for globe borders/coastlines/urban areas/major rivers and as a fallback where OSM is missing; it needs no attribution and is tiny.
6. **Overture (optional trial):** prototype a DuckDB/overturemaps bbox download of buildings/transportation/base for the same sector and compare density/licence overhead against OSM/Protomaps before adopting; pin release 2026-12-16.0.
7. **Do not rely on live public tile/API services at runtime:** OSMF tiles forbid bulk download/prefetch; OpenTopoMap discourages mass downloads; public Overpass is rate-limited. Bake everything into repo/static assets with pinned snapshots and a documented rebuild script.
8. **Attribution kit:** OSM ODbL “© OpenStreetMap contributors” (link to openstreetmap.org/copyright) wherever OSM-derived data is shown; Protomaps credit; Copernicus WorldDEM-30 notice; HydroSHEDS Exhibit B if HydroRIVERS used; Natural Earth optional “Made with Natural Earth”.

## Unverified / open items

- Exact GLO-30 Public withheld-tile/country list (linked from AWS readme; not enumerated here). Resolve by inspecting the tile-availability shapefile/KMZ linked from the Copernicus readme.
- SRTM anonymous bulk-download endpoint beyond USGS Science Data Catalog/CMR metadata (EarthExplorer/Earthdata login flow not tested). Resolve by testing Earthdata Search download without login or using AWS Terrain Tiles derivatives.
- Protomaps builds page is JS-rendered; build rows (20261226.pmtiles, 130.93 GiB, tileset 4.15.2) come from the search index rather than a raw HTML table. Resolve with a browser or `pmtiles show` on a known build URL.
- Exact Overture S3/Azure direct access mechanics and any egress costs beyond the documented Python client/DuckDB path were not benchmarked.
- HydroRIVERS exact attribute column names were not extracted from the TechDoc (attributes summarized from the official product page).

## Access failures encountered (for ledger)

- `www.naturalearthdata.com/downloads/10m-cultural-vectors/` and root returned HTTP 406 Mod_Security with plain curl; browser-like `User-Agent`/`Accept`/`Accept-Language` headers succeeded.
- `www.usgs.gov/centers/eros/science/usgs-eros-archive-digital-elevation-shuttle-radar-topography-mission-srtm-1` returned CloudFront 403 to curl; used https://data.usgs.gov/datacatalog/data/USGS:EROS5e83a3ee1af480c5 and https://www.earthdata.nasa.gov/data/catalog/lpcloud-srtmgl1-003 (plus CMR API) instead.
- `lpdaac.usgs.gov/products/srtmgl1v003/` returned 503 Service Unavailable.
- `maps.protomaps.com/builds` returns a JS shell to curl; docs and search-indexed build table used.
- First native websearch query for OSM failed with a tool error; retried and read OSM copyright/attribution/tile policy pages directly.

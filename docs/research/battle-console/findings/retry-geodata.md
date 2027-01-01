# Retry — geodata & pipeline verification (battle console)

As of 2026-12-30 (follow-up retry; resolves the open items in `geodata.md` / `pipeline.md`).
All checks below were made on 2026-12-30 with websearch first, then curl with browser-like headers unless noted. Machine-readable log: `retry-geodata-ledger.jsonl`.

## Summary of resolved items

| #   | Item                             | Result                                                                                                                                                                                                                                                       | Primary evidence                                                                                                       |
| --- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| 1   | Copernicus GLO-30 withheld tiles | **Verified:** 25 unique 1° GeoCell IDs (Armenia/Azerbaijan), absent from AWS `tileList.txt`; CDSE 2023_1 release later opened Armenia/Azerbaijan/Moldova                                                                                                     | AWS `tileList.txt` (26,450 tiles), Wayback copy of official XLSX (update 21/12/2020), S3 HEAD 404s, CDSE release table |
| 2   | HydroRIVERS attribute schema     | **Verified:** 14 columns extracted from TechDoc v1.0 §3.2 with units                                                                                                                                                                                         | `HydroRIVERS_TechDoc_v10.pdf` (7 pp., 534,461 B)                                                                       |
| 3   | SRTM anonymous bulk access       | **Verified negative for official data:** Earthdata Login required (LP DAAC cloud + Data Pool + OpenTopography key); keyless AWS Terrain Tiles is a mixed-source derivative                                                                                   | LP DAAC 303→302→EDL login, OpenTopography 401, AWS `elevation-tiles-prod` keyless list/HEAD, Mapzen `attribution.md`   |
| 4   | Protomaps build verification     | **Verified:** `20261226.pmtiles` HEAD 200, 140,586,520,943 B (130.93 GiB), Range 206, PMTiles v3/MVT z0–15, metadata v4.15.2; latest on 2026-12-30 is `20261230.pmtiles` (131.01 GiB); retention is rolling week (`20261223` 404, `20261224`–`20261230` 200) | curl HEAD/Range, decoded PMTiles header + metadata JSON, `docs.protomaps.com/pmtiles/cli`                              |
| 5   | Overture cloud access            | **Verified:** S3/Azure paths, anonymous list/HEAD/Range, 60-day retention, STAC `latest`, `overturemaps` CLI flags, DuckDB SQL, PMTiles extras paths (warning: do not use Overture PMTiles in production)                                                    | `docs.overturemaps.org` quickstart/cloud-sources/duckdb/overturemaps-py, S3/Azure probes, STAC catalog                 |
| 6   | Pipeline details                 | **Verified:** Tippecanoe README documents direct `.pmtiles` output; FlatGeobuf npm 4.8.0 ESM with TS/HTTP reader; GDAL PMTiles **vector** driver (GDAL 3.8+, read/write) at `/drivers/vector/pmtiles.html`; raster PMTiles doc still 404                     | GitHub README, npm registry, GDAL docs                                                                                 |
| 7   | Natural Earth GitHub GeoJSON     | **Verified exact paths/sizes:** 10m roads 50,474,096 B; urban areas 27,943,663 B; rivers+centerlines 7,307,743 B; lakes 5,043,554 B; populated places 19,359,003 B (simple 4,932,147 B); no 50m roads GeoJSON                                                | GitHub contents API + raw HEAD checks; 206 GeoJSON entries                                                             |

---

## 1. Copernicus DEM GLO-30 — withheld tiles

- **AWS readme** `https://copernicus-dem-30m.s3.amazonaws.com/readme.html` HTTP 200 (8,536 B). It states GLO-30 Public has limited worldwide coverage because a small subset of tiles covering specific countries is not released publicly; oceans have no tiles. Links `grid.zip` (now HTTP 404) and says the tile list is `tileList.txt` in each bucket.
- **`https://copernicus-dem-30m.s3.amazonaws.com/tileList.txt`** HTTP 200, 1,110,900 B, **26,450 tile names** (one per line, e.g. `Copernicus_DSM_COG_10_N00_00_E006_00_DEM`). This is the authoritative list of tiles actually present in the AWS GLO-30 Public bucket (2021 release, static).
- **Official withheld-list link** (from `awslabs/open-data-registry` `datasets/copernicus-dem.yaml`, and repeated on the AWS Marketplace/registry entry):
  `https://spacedata.copernicus.eu/documents/20123/121239/Non-released-tiles_GLO-30_PUBLIC_Dec+%282%29.xlsx`
  - Live host `spacedata.copernicus.eu` **timed out** on 2026-12-30 (60 s request timeout; root also timed out at 15 s). `sentinel.esa.int` (older link) does not resolve (`Could not resolve host`).
  - Wayback snapshot `https://web.archive.org/web/20230629173946id_/https://spacedata.copernicus.eu/documents/20123/121239/Non-released-tiles_GLO-30_PUBLIC_Dec+(2).xlsx` HTTP 200, 11,703 B, valid XLSX.
- **XLSX contents** (sheet A1="Update: 21/12/2020", header "Country identifier" / "GeoCell ID"): 40 data rows (10 Armenia, 30 Azerbaijan with duplicates/shared cells), **25 unique GeoCell IDs**:
  - Armenia (10): `N38E046, N39E044, N39E045, N39E046, N40E043, N40E044, N40E045, N41E043, N41E044, N41E045`
  - Azerbaijan-only (15 additional): `N38E045, N38E048, N38E049, N39E047, N39E048, N39E049, N40E046, N40E047, N40E048, N40E049, N40E050, N41E046, N41E047, N41E048, N41E049`
  - Full sorted union (25):
    `N38E045, N38E046, N38E048, N38E049,`
    `N39E044, N39E045, N39E046, N39E047, N39E048, N39E049,`
    `N40E043, N40E044, N40E045, N40E046, N40E047, N40E048, N40E049, N40E050,`
    `N41E043, N41E044, N41E045, N41E046, N41E047, N41E048, N41E049`
- **Cross-check against AWS `tileList.txt`:** scanning the N38–N41 × E43–E50 window, the bucket is missing **exactly the same 25 GeoCell IDs** (no extras, no overlaps left out). HEAD checks:
  - `.../Copernicus_DSM_COG_10_N40_00_E044_00_DEM/...tif` → HTTP 404; `N41_00_E044_00_DEM` → 404.
  - `.../Copernicus_DSM_COG_10_N47_00_E008_00_DEM/...tif` → HTTP 200, `Content-Length: 41746914`.
- **Later CDSE release:** the CDSE COP-DEM collection page (`https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM`, HTTP 200) release table says **2023_1 (Dec 2023): "GLO-30: Free & Open release of the restricted countries: Armenia, Azerbaijan and Moldova"**. The AWS bucket is a static 2021 snapshot, so these 25 tiles remain absent there even though newer CDSE releases include them (and Moldova, which is not in the Dec-2020 XLSX at all). The 2026-08-25 CDSE 30 m view-service restriction (authorized CCM categories only) is separate from tile availability.

## 2. HydroRIVERS Technical Documentation v1.0 — exact attribute schema

Source PDF: `https://data.hydrosheds.org/file/technical-documentation/HydroRIVERS_TechDoc_v10.pdf` HTTP 200, 534,461 B, 7 pages; text extracted on 2026-12-30. Section 3.2 "Attribute table" lists exactly **14 columns**:

| Column       | Meaning / unit                                                                                                                                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HYRIV_ID`   | Unique identifier per river reach; 8 digits, first digit = region (1 Africa, 2 Europe, 3 Siberia, 4 Asia, 5 Australia, 6 South America, 7 North America, 8 Arctic, 9 Greenland), remaining 7 = unique ID within network |
| `NEXT_DOWN`  | `HYRIV_ID` of next downstream segment (navigation); `0` = no downstream connection (ocean or inland sink)                                                                                                               |
| `MAIN_RIV`   | `HYRIV_ID` of the most downstream reach of the connected river basin                                                                                                                                                    |
| `LENGTH_KM`  | Reach length, **km**                                                                                                                                                                                                    |
| `DIST_DN_KM` | Distance from reach outlet to final downstream location (ocean pour point or endorheic sink), **km**                                                                                                                    |
| `DIST_UP_KM` | Distance from reach outlet to most upstream location on the watershed divide, **km**                                                                                                                                    |
| `CATCH_SKM`  | Direct catchment area contributing to this reach only, **km²**                                                                                                                                                          |
| `UPLAND_SKM` | Total upstream area from headwaters to reach pour point, **km²** (excludes nested endorheic regions)                                                                                                                    |
| `ENDORHEIC`  | Indicator for endorheic basin: `0` = no, `1` = yes                                                                                                                                                                      |
| `DIS_AV_CMS` | Average long-term discharge estimate, **m³/s**                                                                                                                                                                          |
| `ORD_STRA`   | Strahler stream order (1 = headwater streams; 2 when two 1st-order streams meet, etc.)                                                                                                                                  |
| `ORD_CLAS`   | Classical river order (1 = main stem from sink to source; 2+ = tributaries)                                                                                                                                             |
| `ORD_FLOW`   | Log discharge classes: 1 ≥ 100,000 m³/s; 2 ≥ 10,000 and < 100,000 m³/s; … 9 ≥ 0.001 and < 0.01 m³/s; 10 < 0.001 m³/s (stored as 0 due to 3-digit rounding)                                                              |
| `HYBAS_L12`  | `HYBAS_ID` of the HydroBASINS Pfafstetter level 12 (without lakes) sub-basin containing the reach                                                                                                                       |

Section 3.3: distributed as ESRI geodatabase and shapefile (.dbf/.sbn/.sbx/.shp/.shx + .prj), geographic WGS84 (GCS_WGS_1984 / D_WGS_1984).

## 3. SRTM anonymous bulk access

- **Official SRTMGL1 V003 is not anonymously downloadable.** CMR granule JSON (HTTP 200) gives data link `https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/SRTMGL1.003/N00E013.SRTMGL1.hgt/N00E013.SRTMGL1.hgt.zip` (and `s3://lp-prod-protected/...`). Following the HTTPS link without credentials: 303 → CloudFront → 302 to `https://urs.earthdata.nasa.gov/oauth/authorize?...` → Earthdata Login HTML page (10,922 B) — **Earthdata Login (EDL) required**. Only the `lp-prod-public` browse JPEG (`N00E013.SRTMGL1.2.jpg`, 734,569 B, 3601×3601) is keyless.
- **LP DAAC Data Pool retired for SRTM:** `https://e4ftl01.cr.usgs.gov/MEASURES/SRTMGL1.003/2000.02.11/` → HTTP 404. NASA Earthdata forum (LP DAAC staff, Feb 2026) states MEASURES/SRTM was removed from the Data Pool after cloud migration and "data do still require EDL credentials"; LP DAAC Data Pool page says it requires an Earthdata Login account. EarthExplorer/USGS M2M also requires a login; no anonymous bulk endpoint discovered.
- **OpenTopography:** `https://portal.opentopography.org/API/globaldem?demtype=SRTMGL1&...` without key → **HTTP 401** `Error: API Key required for access. Please register for an API key at www.opentopography.org`; bogus key → 401 `Not a valid format API Key`. Bulk download links redirect to login. Dataset metadata page lists SRTM GL1 `opentopoID=OTSRTM.082015.4326.1`, SRTM GL3 `OTSRTM.042013.4326.1`.
- **Keyless derivative that does exist:** AWS Open Data Terrain Tiles bucket `s3://elevation-tiles-prod` (Mapzen/joerd), listable/readable with no credentials:
  - `https://elevation-tiles-prod.s3.amazonaws.com/?list-type=2&max-keys=10` → 200.
  - `terrarium/0/0/0.png` → 200; `geotiff/0/0/0.tif` → 200; `skadi/N47/N47E008.hgt.gz` → 200; `skadi/N47/` lists 1° `N47Exxx.hgt.gz` SRTMHGT-format tiles (~5.5–8 MB each).
  - **Caveat:** mixed-source posterior, not pure SRTM. `tilezen/joerd` `docs/attribution.md` requires attribution for ArcticDEM, Australia GA, Austria DGM, Canada OGL, EU-DEM/Copernicus, ETOPO1, INEGI, LINZ, Kartverket, UK Environment Agency, and US 3DEP/GMTED2010/SRTM; the `skadi` output format is SRTMHGT but values may come from multiple DEMs. Joerd code is MIT. For pure SRTM or a keyless official tile, no anonymous bulk endpoint exists; use GLO-90/AWS Copernicus where needed.

## 4. Protomaps build URL and `pmtiles extract` syntax

- **`https://build.protomaps.com/20261226.pmtiles`**:
  - `HEAD` → HTTP 200, `content-type: application/octet-stream`, `content-length: 140586520943` (**130.93 GiB**), `last-modified: Sat, 26 Dec 2026 09:04:27 GMT`, `accept-ranges: bytes`, `etag: "e13ed153f7b52fe7cf057aa3fbc04c8c-524"`.
  - `Range: bytes=0-126` → HTTP 206, 127 bytes, `content-range: bytes 0-126/140586520943`; first 7 bytes `PMTiles`, version byte `3`.
  - Decoded v3 header: tile type 1 = MVT, internal compression 2 = gzip, tile compression 2 = gzip, clustered 1, minzoom 0, maxzoom 15, bounds -180,-85.0511287,180,85.0511287, center zoom 0. Root dir offset 127 / len 15,544; metadata offset 140,231,603,972 / len 1,179; leaf dirs offset 140,231,605,151 / len 354,915,792; tile data offset 16,384 / len 140,231,587,588.
  - Fetched metadata range (`bytes=140231603972-140231605150`), gunzipped JSON: `name: "Protomaps Basemap"`, `version: "4.15.2"`, description "Basemap layers derived from OpenStreetMap and Natural Earth", attribution link to openstreetmap.org/copyright; `vector_layers`: `boundaries, buildings, earth, landcover, landuse, places, pois, roads, water`. Fields verified in metadata: roads `kind`, `kind_detail`, `is_bridge`, `is_tunnel`, `is_link`, `access`, `min_zoom`, names; water `kind`, `kind_detail`, `bridge`, `layer`, names; landcover `kind`; landuse `kind`, `sort_rank`; buildings `kind`, `kind_detail`, `height`, `min_height`, `addr_housenumber`, `layer`.
- **Build retention / latest on 2026-12-30:** `20261230.pmtiles` HTTP 200, 140,666,840,119 B (**131.01 GiB**), last-modified 2026-12-30; `20261229`, `20261228`, `20261227`, `20261226`, `20261225`, `20261224` all 200; `20261223`, `20261222`, `20261221`, `20261220` all 404. Docs (`docs.protomaps.com/basemaps/downloads`, 200) confirm the daily bucket "retains all builds for the past week" plus latest build per patch version, provides BLAKE3 hashes (`b3sum`), warns hotlinking discouraged (copy to own storage), and notes an AWS us-west-2 Source Cooperative mirror (`protomaps/openstreetmap`) of an older build. **Correction to old finding:** 20261226 was latest on 2026-12-26, not on 2026-12-30; pin a dated copy.
- **`pmtiles extract` syntax** (docs `https://docs.protomaps.com/pmtiles/cli`, HTTP 200):
  ```
  pmtiles extract INPUT.pmtiles OUTPUT.pmtiles --bbox=MIN_LON,MIN_LAT,MAX_LON,MAX_LAT
  pmtiles extract INPUT.pmtiles OUTPUT.pmtiles --region=REGION.geojson
  pmtiles extract https://example.com/INPUT.pmtiles OUTPUT.pmtiles --maxzoom=MAXZOOM
  pmtiles extract INPUT.pmtiles OUTPUT.pmtiles --maxzoom=MAXZOOM --bucket=s3://BUCKET_NAME
  ```
  Source may be local or remote but must be clustered; `--maxzoom` (and `--minzoom`) supported; each extra zoom roughly doubles cutout size.

## 5. Overture Maps — cloud access mechanics

- **Current release:** `2026-12-16.0` (schema v2.1.0), next `2027-01-20.0` (release-calendar page 200; STAC root `https://stac.overturemaps.org/catalog.json` 200, `latest: "2026-12-16.0"`). Releases are retained **max 60 days (two monthly releases)** on AWS and Azure; S3 HEAD shows `x-amz-expiration: expiry-date="Mon, 15 Feb 2027 00:00:00 GMT", rule-id="release data 60 day retention"`. Old releases vanish from buckets.
- **Paths (official docs `docs.overturemaps.org/getting-data/cloud-sources`, updated Dec 30 2026):**
  - S3: `s3://overturemaps-us-west-2/release/<RELEASE>/theme=<theme>/type=<type>/*.parquet` (region `us-west-2`) and HTTPS `https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/...`.
  - Azure: `https://overturemapswestus2.blob.core.windows.net/release/<RELEASE>/theme=<theme>/type=<type>/`; AzCopy example uses `https://overturemapswestus2.dfs.core.windows.net/release/<RELEASE>/theme=places/type=place/`.
  - Six themes/types: addresses/address; base/bathymetry,infrastructure,land,land_cover,land_use,water; buildings/building,building_part; divisions/division,division_area,division_boundary; places/place; transportation/segment,connector.
- **Anonymous access verified 2026-12-30:**
  - S3 `ListObjects` `?list-type=2&prefix=release/2026-12-16.0/&delimiter=/` → 200, six theme prefixes. Sample segment parquet `release/2026-12-16.0/theme=transportation/type=segment/part-00000-0a992657-83c5-5416-8115-58f6b570abc2-c000.zstd.parquet` = 478,548,655 B: S3 HEAD 200, Azure HEAD 200, S3 Range `bytes=0-3` → 206 returning `PAR1` (Parquet magic).
  - Azure container listing `https://overturemapswestus2.blob.core.windows.net/release?restype=container&comp=list&prefix=2026-12-16.0/` → 200.
- **Python CLI** (docs `/getting-data/overturemaps-py/`, 200): `pip install overturemaps` (also conda-forge / `uvx overturemaps`). Command:
  `overturemaps download --bbox=-71.068,42.353,-71.058,42.363 -f geojson --type=building -o boston_buildings.geojson`
  Flags: `--bbox` west,south,east,north (omit for whole type); `-f` `geojson|geojsonseq|geoparquet`; `--type/-t` feature type (`building`, `place`, `segment`, `address`, …); `--output/-o` (stdout if omitted); `--stac/--no-stac` (default on; CLI uses STAC to target latest release). `overturemaps gers <ID>` looks up a GERS ID.
- **DuckDB** (docs `/getting-data/duckdb/`, 200): DuckDB ≥ 1.1.0; `LOAD spatial; LOAD httpfs;` (or `LOAD azure;`) `SET s3_region='us-west-2';` then e.g.
  `COPY (SELECT id, names.primary AS name, class, geometry FROM read_parquet('s3://overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment/*', filename=true, hive_partitioning=1) WHERE bbox.xmin < 2.314 AND bbox.ymin < 48.882 AND bbox.xmax > 2.276 AND bbox.ymax > 48.865) TO 'paris_roads_intersecting.geojson' WITH (FORMAT GDAL, DRIVER 'GeoJSON');`
  `bbox` is a struct with `xmin/ymin/xmax/ymax`; GeoParquet 1.1 field order in 2026-12-16.0. STAC alternative: `SET VARIABLE latest = (SELECT latest FROM 'https://stac.overturemaps.org/catalog.json');` or attach `https://stac.overturemaps.org/latest.ddb` (built with DuckDB 1.2.0, requires `LOAD spatial` first, one view per feature type).
- **Bulk copy:** `aws s3 cp --no-sign-request --recursive s3://overturemaps-us-west-2/release/<RELEASE>/theme=base/type=infrastructure/ .`; AzCopy recursive for Azure.
- **Overture PMTiles (extras):** `s3://overturemaps-extras-us-west-2/tiles/<RELEASE>/<THEME>.pmtiles` / `https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/<RELEASE>/<THEME>.pmtiles`; listing 2026-12-16.0 shows `addresses.pmtiles` 32,957,597,687 B, `base.pmtiles` 192,754,132,710 B, `buildings.pmtiles` 181,484,085,565 B, `divisions.pmtiles` 20,296,367,785 B, `places.pmtiles` 21,670,102,807 B, `transportation.pmtiles` 135,100,428,834 B (e.g. `transportation.pmtiles` HEAD 200). **Docs warning:** built for data inspection/Explorer only, not for production; layers/properties/zooms may change without notice; build own tiles for a stable basemap.
- Mirrors (community): BigQuery/CARTO, Databricks/CARTO, Fused, Snowflake/CARTO, Wherobots; official S3/Azure remain source of record. Egress/performance from a CI runner was not benchmarked.

## 6. Pipeline details

### Tippecanoe direct `.pmtiles` output — verified

- README `https://raw.githubusercontent.com/felt/tippecanoe/main/README.md` HTTP 200 (71,383 B):
  - `-o file.mbtiles`, `file.pmtiles` or `--output=file.mbtiles`: "Name the output file." (output tileset section)
  - Inputs: GeoJSON, FlatGeobuf (`.fgb`), CSV; FlatGeobuf inputs also enable automatic parallel processing.
  - `tile-join` accepts/produces `.pmtiles`; `tippecanoe-decode` reads `.pmtiles`.
  - README: "Version 2.0.0 is equivalent to 1.36.0 in the original repository." GitHub releases: latest `2.79.0` published 2025-07-24 (plus `2.78.0`, test tags); repo active. So direct `.pmtiles` output asserted by README; pin a release and verify in CI since latest release is 2.79.0.

### FlatGeobuf TypeScript/browser reader — verified

- Repo `src/ts/` (GitHub API 200): `http-reader.ts` (21,243 B), `geojson.ts`, `ol.ts`, `array-reader.ts`, `packedrtree.ts`, `seekable-zstd.ts`, `header.ts`, `generic.ts`, plus specs.
- npm `flatgeobuf@4.8.0` (registry 200): `type: module`, `main`/`module`: `dist/esm/flatgeobuf.js`, types `lib/mjs/flatgeobuf.d.ts`; exports `.`, `./geojson`, `./ol`, `./generic`, `./lib/*`, `./dist/*`; deps `flatbuffers 25.9.23`, `slice-source 0.4.1`, `@bokuweb/zstd-wasm 0.0.27`, `@repeaterjs/repeater 3.1.0`.
- `src/ts/README.md` usage:
  ```ts
  import { geojson } from "flatgeobuf";
  const features = geojson.deserialize("https://example.com/data.fgb", {
  	rect: { minX, minY, maxX, maxY }
  });
  ```
  Supports `seekableZstd: true` for `.fgb.zst`; optional experimental `.fgx` attribute-index sidecar (`where`, `limit` default 100, `truncatedFn`); indexed reads require HTTP byte ranges and `Content-Range` exposed cross-origin; prebuilt browser bundle must serve `zstd.wasm` next to the bundle. Still a trial: bundle size/SvelteKit ergonomics not benchmarked.
- **Licence nuance:** repo `LICENSE` and README say **BSD-2-Clause** (2 clauses, no endorsement clause), while the npm package metadata `license` field reports `BSD-3-Clause`. Cite BSD-2-Clause per repo LICENSE; note npm field discrepancy when generating notices.

### GDAL PMTiles docs URL — corrected

- `https://gdal.org/en/stable/drivers/raster/pmtiles.html` → **HTTP 404** (still dead).
- **Vector** PMTiles driver exists: `https://gdal.org/en/stable/drivers/vector/pmtiles.html` → HTTP 200, "PMTiles — Added in version 3.8", built-in by default, supports **reading and writing** PMTiles datasets containing vector tiles encoded as MVT; SRS always EPSG:3857; requires JSON metadata following MBTiles spec with at least `vector_layers`; open options `CLIP`, `ZOOM_LEVEL`, `ZOOM_LEVEL_AUTO`, `JSON_FIELD`; creation options include `MINZOOM` (default 0), `MAXZOOM` (default 5, max 22); direct translation mode `ogr2ogr out.pmtiles in.mbtiles`; `/vsipmtiles/` VFS. Raster driver index (`/drivers/raster/index.html`, 200) lists no PMTiles raster driver. So correct the pipeline wording: GDAL can read/write vector PMTiles (since 3.8), not raster PMTiles; the raster doc URL remains 404.

## 7. Natural Earth GitHub GeoJSON — exact paths and sizes

GitHub API `contents/geojson` of `nvkelso/natural-earth-vector` (master): 206 entries. Base URL `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/`.

| Layer (1:10m)                          | Exact path                                                                                                 | Bytes                           | MiB                |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------ |
| Roads (all)                            | `ne_10m_roads.geojson`                                                                                     | 50,474,096                      | 48.14              |
| Urban areas                            | `ne_10m_urban_areas.geojson`                                                                               | 27,943,663                      | 26.65              |
| Urban areas (LandScan)                 | `ne_10m_urban_areas_landscan.geojson`                                                                      | 57,682,292                      | 55.01              |
| Rivers + lake centerlines              | `ne_10m_rivers_lake_centerlines.geojson`                                                                   | 7,307,743                       | 6.97               |
| Rivers + lake centerlines (scale rank) | `ne_10m_rivers_lake_centerlines_scale_rank.geojson`                                                        | 9,993,096                       | 9.53               |
| Rivers Europe / N. America / Australia | `ne_10m_rivers_europe.geojson` / `ne_10m_rivers_north_america.geojson` / `ne_10m_rivers_australia.geojson` | 2,534,505 / 8,734,704 / 910,565 | 2.42 / 8.33 / 0.87 |
| Lakes                                  | `ne_10m_lakes.geojson`                                                                                     | 5,043,554                       | 4.81               |
| Lakes Europe / N. America / Australia  | `ne_10m_lakes_europe.geojson` / `ne_10m_lakes_north_america.geojson` / `ne_10m_lakes_australia.geojson`    | 1,008,063 / 1,810,283 / 204,675 | 0.96 / 1.73 / 0.20 |
| Populated places                       | `ne_10m_populated_places.geojson`                                                                          | 19,359,003                      | 18.46              |
| Populated places (simple)              | `ne_10m_populated_places_simple.geojson`                                                                   | 4,932,147                       | 4.70               |
| Railroads                              | `ne_10m_railroads.geojson`                                                                                 | 39,598,080                      | 37.76              |

- Raw HEAD checks returned HTTP 200 with matching `Content-Length` for `ne_10m_roads`, `ne_10m_urban_areas`, `ne_10m_rivers_lake_centerlines`, `ne_10m_lakes`, `ne_10m_populated_places`, `ne_10m_populated_places_simple`.
- Coarser scales in same folder: 50m — `ne_50m_urban_areas.geojson` 1,232,325 B, `ne_50m_rivers_lake_centerlines.geojson` 827,318 B, `ne_50m_rivers_lake_centerlines_scale_rank.geojson` 2,211,195 B, `ne_50m_lakes.geojson` 876,018 B, `ne_50m_populated_places.geojson` 3,350,885 B, `ne_50m_populated_places_simple.geojson` 850,767 B. **There is no `ne_50m_roads.geojson`** (HTTP 404). 110m — `ne_110m_lakes.geojson` 36,648 B, `ne_110m_rivers_lake_centerlines.geojson` 38,087 B, `ne_110m_populated_places.geojson` 654,324 B, `ne_110m_populated_places_simple.geojson` 166,071 B.
- **Size caveat / correction:** the old finding's 8.66 MB roads / 12.49 MB urban / 1.98 MB rivers / 2.24 MB lakes / 2.68 MB places are the naturalearthdata.com **shapefile ZIP** sizes. The raw GitHub **GeoJSON** files are 3–5× larger (50.5 MB, 27.9 MB, 7.3 MB, 5.0 MB, 19.4 MB; simple places 4.9 MB). Budget accordingly and simplify with mapshaper (e.g. 110m/50m or simplified 10m) before shipping to the globe/theatre UI.

## Suggested updates to existing findings

- `geodata.md` / `.json`:
  - Protomaps: latest daily build on 2026-12-30 is `20261230.pmtiles` (131.01 GiB); `20261226.pmtiles` is still live (130.93 GiB, metadata v4.15.2). Bucket retains a rolling week (`20261224`–`20261230` live, `20261223` and older 404). Update "latest" wording and note Range/metadata verified.
  - Copernicus: replace "exact list unverified" with 25 withheld 1° tiles over Armenia/Azerbaijan in the static 2021 AWS snapshot (list above; `tileList.txt` 26,450 tiles is authoritative); CDSE 2023_1 opened Armenia/Azerbaijan/Moldova; live spacedata XLSX link times out, Wayback copy available.
  - HydroRIVERS: add the 14 exact column names and units from TechDoc §3.2 (replace generic attribute summary).
  - SRTM: no anonymous official bulk endpoint — Earthdata Login is mandatory (LP DAAC cloud + retired Data Pool), OpenTopography API needs a key; AWS Terrain Tiles is keyless but mixed-source with a long mandatory attribution list (including SRTM among many).
  - Overture: add exact S3/Azure paths, anonymous access verified, 60-day retention, STAC `latest` + `latest.ddb`, CLI flags, DuckDB bbox struct syntax, and the extras PMTiles paths with the "not for production" warning.
  - Natural Earth: distinguish shapefile ZIP sizes from GitHub GeoJSON sizes (table above); note no 50m roads GeoJSON.
- `pipeline.md` / `.json`:
  - Tippecanoe: direct `.pmtiles` output confirmed in README (`-o file.pmtiles`, `tile-join`, `tippecanoe-decode`); latest GitHub release 2.79.0 (2.0.0 = Mapbox 1.36.0 lineage).
  - FlatGeobuf: cite npm `flatgeobuf@4.8.0` ESM exports and `geojson.deserialize()` browser usage; note repo LICENSE/README BSD-2-Clause vs npm field BSD-3-Clause; zstd.wasm / Range/Content-Range caveats.
  - GDAL: correct the blocked item — raster PMTiles doc remains 404, but the **vector** PMTiles driver doc is `https://gdal.org/en/stable/drivers/vector/pmtiles.html` (GDAL 3.8+, read/write vector MVT PMTiles).

## Remaining blocks / unverified

- Live `spacedata.copernicus.eu` host (withheld XLSX + collection page) timed out on 2026-12-30; used Wayback copy of the official XLSX (snapshot 2023-06-29, file updated 21/12/2020) plus AWS tileList cross-check. A fresher CDSE-hosted withheld list was not retrievable.
- AWS `readme.html` links `grid.zip` (GLO-30/GLO-90) which returns 404 now; `tileList.txt` works.
- Overture egress costs/speed from CI and DuckDB/overturemaps actual downloads were not benchmarked (only anonymous listing/HEAD/Range and docs verified).
- FlatGeobuf bundle size in SvelteKit/Vite still unmeasured.
- Tippecanoe/Mapshaper/GDAL byte-for-byte determinism still not tested (unchanged).

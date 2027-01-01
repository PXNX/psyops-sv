# Retry: MapLibre / SvelteKit docs, entry points, Leaflet 2.0, D3-Geo (as_of 2026-12-30)

Follow-up verification pass for the battle-console render stack. Every URL below was fetched with `curl` or a browser-compatible User-Agent on 2026-12-30; HTTP status and source type are recorded. No package was installed or built, and no performance measurement was invented.

## Access and method notes

- Native `websearch` failed in this session with HTTP 402 (payment required) or HTTP 429 (rate limited). Fallback: `~/.local/bin/websearch` (SearxNG returned HTTP 200; DuckDuckGo timed out) plus direct `curl -sL`.
- Sizes marked **stream gzip -9** were measured by piping the jsDelivr file through `gzip -9 -c | wc -c` (no filename stored in gzip header). Sizes marked **Python gzip** were measured with Python `gzip.compress(..., compresslevel=9, mtime=0)`.
- Raw byte counts match the earlier `findings/render.md` exactly; streamed gzip values differ from that file by ~11-21 bytes because the earlier method stored a filename in the gzip header. Both are valid gzip-9 sizes; use one method consistently in the report.
- All sizes are **raw / gzip of a published dist file**, not measured tree-shaken Vite/Rollup app chunks. Tree-shaken app impact remains **unverified** for every library.
- Entry-point reality checks used npm registry metadata (`registry.npmjs.org/<pkg>/latest` or pinned version), jsDelivr data API (`data.jsdelivr.com/v1/packages/npm/<pkg>@<version>`, HTTP 200 for all queried packages), and direct curl of published entry files.

## 1. MapLibre GL JS v6 + SvelteKit/Vite SSR, breaking changes, PMTiles

### Official docs verified (HTTP 200)

- Main docs + ESM/installation/CSP: **https://maplibre.org/maplibre-gl-js/docs/** (open, HTTP 200). Page quickstart pins `maplibre-gl@^6.23.1`.
- v5→v6 migration guide: **https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/** (open, HTTP 200).
- PMTiles example: **https://maplibre.org/maplibre-gl-js/docs/examples/pmtiles-source-and-protocol/** (open, HTTP 200; uses `maplibre-gl@6.23.1`, `pmtiles@3.2.0`).
- Protomaps MapLibre guide: **https://docs.protomaps.com/pmtiles/maplibre** (open, HTTP 200).
- Protomaps concepts: **https://docs.protomaps.com/pmtiles/** (open, HTTP 200).
- Protomaps cloud storage: **https://docs.protomaps.com/pmtiles/cloud-storage** (open, HTTP 200).

### SSR / Vite / SvelteKit guidance (quoted)

From the main docs Installation → ESM → Vite tab:

- “MapLibre GL JS v6 ships as ES modules only (`maplibre-gl.mjs`). The `"module"` field in `package.json` points at the ESM bundle, so bundlers pick it up automatically.”
- “Use Vite's `?worker&url` query to get a bundled, self-contained worker URL:”
  ```js
  import { Map, setWorkerUrl } from "maplibre-gl";
  import "maplibre-gl/dist/maplibre-gl.css";
  import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
  setWorkerUrl(workerUrl);
  ```
- “If your build uses SSR (TanStack Start, Astro, etc.) and Vite resolves the CommonJS entry on the server, also add:”
  ```ts
  export default defineConfig({
  	ssr: { noExternal: ["maplibre-gl"] }
  });
  ```
- “Nuxt, SvelteKit, Astro and other Vite-based frameworks can use the same snippet; just create the map on the client only (in the browser).”
- SSR/framework alternative worker setup shown in the docs:
  ```js
  setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
  ```
- CSS is required for DOM controls/markers/popups: “Without the CSS, elements like Popups and Markers won't work.” Docs show `import 'maplibre-gl/dist/maplibre-gl.css'` with a bundler.
- CSP directives in docs:
  - Self-hosted worker: `worker-src 'self';`
  - `img-src data: blob: 'self';`
  - CDN cross-origin worker uses a same-origin Blob URL; migration guide: “your CSP needs to allow `blob:` in `worker-src`: `worker-src 'self' blob:;`”. Opaque-origin pages (`file:`, sandboxed iframe) additionally need `data:` in `worker-src` and the worker host in `connect-src` (or `blob:` for a blob worker URL).
- Trusted Types: `setTrustedTypesPolicy` exists for pages enforcing Trusted Types.

### v6 breaking changes confirmed (migration guide, HTTP 200)

- **ESM-only**: UMD, separate CSP build, and CommonJS `require('maplibre-gl')` are gone; bundles are `maplibre-gl.mjs` and `maplibre-gl-worker.mjs`. Default `import maplibregl from 'maplibre-gl'` removed — use named or namespace imports (`import * as maplibregl`).
- **WebGL2 is now required**: “WebGL1 support has been removed; WebGL2 is now required. A browser or device that does not support WebGL2 will fail to render a map under v6. When WebGL2 is unavailable, the Map constructor throws a `GPUInitializationError` (check with `instanceof GPUInitializationError`, exported from `maplibre-gl`) instead of returning a map.” Official example: https://maplibre.org/maplibre-gl-js/docs/examples/check-if-webgl-is-supported/ (HTTP 200).
- `setWorkerUrl()` needed for bundlers; direct CDN ESM auto-detects worker from `import.meta.url`.
- `map.transform` removed; events are classes (check `.type` instead of `instanceof`); `styleimagemissing` replacement via `setMissingStyleImageResolver`; nested GeoJSON properties preserved as objects; `zoomLevelsToOverscale` changes; `#pragma maplibre`.
- npm metadata confirms v6.0.0 published **2026-07-22**; v6.23.1 published **2026-12-21** (npm time; GitHub release tag `v6.23.1` 2026-12-21T21:29:20Z). `type: module`, `main: null`, `module: dist/maplibre-gl.mjs`, `exports` only `.` (import → `./dist/maplibre-gl.mjs`) and `./dist/*` and `./package.json`.

### PMTiles + protocol + static hosting

- MapLibre official example uses:
  ```js
  const protocol = new pmtiles.Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile);
  const p = new pmtiles.PMTiles(PMTILES_URL);
  protocol.add(p);
  // style source:
  { type: 'vector', url: `pmtiles://${PMTILES_URL}` }
  ```
  It also calls `p.getHeader()` to read `maxZoom`/center. `addProtocol` is a documented MapLibre global function (https://maplibre.org/maplibre-gl-js/docs/API/functions/addProtocol/, HTTP 200).
- Protomaps MapLibre guide: `npm install pmtiles`; `import { Protocol } from "pmtiles"; let protocol = new Protocol(); maplibregl.addProtocol("pmtiles", protocol.tile);`; vector source `url: "pmtiles://https://example.com/example.pmtiles"`; `pmtiles://` automatically derives minzoom/maxzoom; `addProtocol` “works best if it is only called once in the lifecycle of your application” (guide gives a React cleanup example using `removeProtocol`). Raster and `raster-dem` PMTiles source variants are documented.
- Caveat found: the Protomaps MapLibre page snippet still shows `import maplibregl from 'maplibre-gl'`, which is the default import removed in v6 per MapLibre's migration guide. Follow MapLibre v6 named/namespace imports.
- Static hosting range requirement (Protomaps docs, HTTP 200):
  - Concepts: “PMTiles readers use HTTP Range Requests to fetch only the relevant tile or metadata inside a PMTiles archive on-demand.” “You can use any local HTTP server that supports Range Requests to serve files locally.”
  - Cloud Storage: “PMTiles is designed to work on any S3-compatible cloud storage platform that supports HTTP Range Requests. Proper support for Cross-Origin Resource Sharing is required if your map frontend is hosted on a different domain than your storage platform.”
  - CORS examples allow headers `range`, `if-match` and expose `etag` (R2/S3/GCS/Azure examples). No Vercel-specific PMTiles statement was found in the reviewed Protomaps docs; whether the Vercel static/CDN path reliably answers byte-range requests without extra configuration remains **unverified** and belongs in the SvelteKit spike.

## 2. Globe projection, custom layers, GeoJSON and layer types

### Official examples/docs verified (HTTP 200)

- Globe with vector map: **https://maplibre.org/maplibre-gl-js/docs/examples/display-a-globe-with-a-vector-map/** — creates `new maplibregl.Map({...})`, then on `style.load` calls `map.setProjection({type: 'globe'})`.
- API `Map.setProjection(projection: ProjectionSpecification)` documented at **https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/** (HTTP 200). `ProjectionData` docs at **https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/ProjectionData/** describe globe/mercator matrices and `projectionTransition` (range 0..1 “interpolation between mercator (0) and globe (1) ... Used by globe projection to hide projection transition at high zooms”), plus `fallbackMatrix` for animated fallback to Mercator.
- Source reality check: `https://raw.githubusercontent.com/maplibre/maplibre-gl-js/main/src/geo/projection/projection_factory.ts` (HTTP 200) maps `'globe'` to a `GlobeProjection` with default zoom interpolation `[11, 'vertical-perspective', 12, 'mercator']`, i.e. globe transitions toward Mercator around zoom 11→12. Supported projection names in that switch: `mercator`, `globe`, `vertical-perspective` (plus registered CRS projections).
- Custom WebGL layer on globe: **https://maplibre.org/maplibre-gl-js/docs/examples/add-a-simple-custom-layer-on-a-globe/** — style layer `{type: 'custom', ...}`, `#version 300 es` shaders, injects `shaderDescription.vertexShaderPrelude` / `define`, uses `projectTile(a_pos)`; comments document `u_projection_tile_mercator_coords`, `shaderDescription.variantName`, and that globe switches shader variants/mercator when conditions are met.
- Custom layer with tiles on globe: **https://maplibre.org/maplibre-gl-js/docs/examples/add-a-custom-layer-with-tiles-to-a-globe/** — arbitrary Web Mercator tiles with custom shader, tile subdivision/curvature and pole/seam handling notes.
- Style spec layer types at **https://maplibre.org/maplibre-style-spec/layers/** (HTTP 200): Background, Fill, Line, Symbol, Raster, Circle, Heatmap, Fill-extrusion, Hillshade, plus `*-layer-blend`, fill-rounded corners etc. Confirmed `circle-radius/color/stroke-*`, `symbol-*`, `line-*`, `fill-*` paint/layout properties.
- Style spec GeoJSON source at **https://maplibre.org/maplibre-style-spec/sources/** (HTTP 200): `type: "geojson"` with `data` (URL or inline GeoJSON), `maxzoom`, `cluster*`, `filter`, `tolerance`, `buffer`, `promoteId`, `generateId`; vector/raster/raster-dem sources also listed.
- Projection style spec page **https://maplibre.org/maplibre-style-spec/projection/** (HTTP 200) documents `projection.type` as a projectionDefinition defaulting to `"mercator"` and supports interpolate expressions; its visible example lists `vertical-perspective`/`mercator` rather than `globe`. The official GL JS examples/docs above still verify `setProjection({type: 'globe'})`; treat the style-spec page text as incomplete rather than a contradiction.
- Browser/WebGL requirement: **WebGL2 required** in v6 (migration guide quote above); `GPUInitializationError` and “Check if WebGL is supported” example verified. No separate minimum browser-version list was found in the reviewed MapLibre docs.

## 3. Entry-point and tree-shaking reality check

### MapLibre GL JS 6.23.1

- npm metadata: `type: module`, `module: dist/maplibre-gl.mjs`, `exports` only `"."` → `./dist/maplibre-gl.mjs`, `"./dist/*"`, `"./package.json"`; `sideEffects: ["*.css", "src/**/*.ts"]`; 18 runtime dependencies.
- jsDelivr file list (HTTP 200): 810 files. Dist entry files include `dist/maplibre-gl.mjs` (**1,040,808 raw / 270,279 stream gzip -9**), `dist/maplibre-gl-worker.mjs` (**506,836 raw / 143,954 stream gzip -9**), `dist/maplibre-gl.css` (**71,325 raw**; Python gzip 10,135), `dist/maplibre-gl-dev.mjs` 2,350,041, worker-dev 1,231,188, `.d.ts` 734,565.
- Reality: v6 exposes a single monolithic ESM bundle as the package entry (no per-module public entry point); the worker chunk name is confirmed as **`maplibre-gl-worker.mjs`** as also used in official docs. `sideEffects` is not `false` (it names CSS/TS sources). Tree-shaken Vite chunk size is still **unverified**; do not assume the 270 KB gzip bundle shrinks substantially by named imports.

### deck.gl 10.0.0 (`@deck.gl/core` + `@deck.gl/layers`)

- Umbrella `deck.gl@10.0.0`: `type: module`, `sideEffects: false`; dependencies include all subpackages (`@deck.gl/core`, `@deck.gl/layers`, `@deck.gl/react`, `@deck.gl/maplibre`, `@deck.gl/geo-layers`, etc.) and `peerDependencies: { react: "^19.0.0", react-dom: "^19.0.0", "maplibre-gl": "^4.5.1 || ^5.0.0 || ^6.0.0", "@arcgis/core": "^4.0.0 || ^5.2.12" }`. Umbrella dist `dist.min.js` **4,656,111 raw / 1,280,803 stream gzip -9**.
- `@deck.gl/core@10.0.0` and `@deck.gl/layers@10.0.0` are **separately published and importable without the umbrella**; both `type: module`, `sideEffects: false`, `exports` `"."` → `./dist/index.js` (plus `./sql`/`./arrow` for core and `visgl:webgl-only` conditions). Neither declares a React peer dependency.
  - core: 14 dependencies (`@luma.gl/*`, `@loaders.gl/*`, `@math.gl/*`, `probe.gl`, `gl-matrix`, `mjolnir.js`, etc.), peer `apache-arrow >=17.0.0`.
  - layers: 9 dependencies (`earcut`, `@math.gl/*`, `@luma.gl/graph`, `@luma.gl/shaders`, `@loaders.gl/*`, `@types/geojson`), peers `@deck.gl/core ~10.0.0`, `@luma.gl/core ~10.0.7`, `@luma.gl/engine ~10.0.7`, `@loaders.gl/core ~5.0.10`.
- Entry-point caveat: `dist/index.js` is a **re-export barrel**, not a bundle: core entry is only **6,087 raw / 1,527 Python gzip**; layers entry **1,370 raw / 433 Python gzip**. jsDelivr file list shows core has 157 `dist/*.js` files totalling 5,529,966 raw bytes (plus 156 webgl-only JS files) and layers has 85 `dist/*.js` files totalling 3,025,053 raw bytes. Measuring the barrel alone understates the dependency tree; a tree-shaken app chunk remains **unverified**.

### PixiJS 8.24.0

- npm metadata: `main: lib/index.js`, `module: lib/index.mjs`, 28 `exports` subpaths (`.`, `./app`, `./graphics`, `./text`, `./filters`, `./particle-container`, `./events`, etc.); `sideEffects` is an array listing many `init.*` and `lib/index.*` modules (not `false`); 10 dependencies.
- jsDelivr: full `dist/pixi.min.mjs` **920,524 raw / 257,360 stream gzip -9**; `dist/pixi.min.js` 919,821 raw; `dist/webworker.min.mjs` 947,249 raw. `dist/packages/*` per-plugin bundles exist (e.g. `advanced-blend-modes.min.js` 31,682; `gif.min.js` 14,930).
- Official tree-shaking claims (HTTP 200):
  - **https://pixijs.com/blog/pixi-v8-launches**: “PixiJS is now just one package with one import root: `import {stuff} from 'pixi.js'`. This change means we now have much better tree shaking during app compilation, reducing bundle size if not imported.” Same post says renderer initialisation loads only the backend in use.
  - **https://pixijs.com/8.x/guides/migrations/v8**: “for full control over features and bundle size, you can manually import specific PixiJS components” and lists default vs optional extension imports; `await app.init({ manageImports: false })` disables auto-imports. So a custom slim build is plausible, but tree-shaken app impact is **unverified** here.

### D3-Geo 3.1.2

- npm metadata: `type: module`, `main`/`module: dist/d3-geo.mjs`, `exports: { umd: ./dist/d3-geo.min.js, default: ./dist/d3-geo.mjs }`, `sideEffects: false`, dependency `d3-array`.
- jsDelivr: 7 files total; `dist/d3-geo.min.js` **36,381 raw / 13,114 stream gzip -9**; `dist/d3-geo.mjs` **88,957 raw / 21,106 Python gzip** (unminified ESM entry); `dist/d3-geo.js` 89,829; `.min.mjs` 36,192. Tree-shaken impact of importing only needed functions is unmeasured.

### Leaflet

- `leaflet@1.9.4` (npm `latest`): `main: dist/leaflet-src.js`, `type: null`, no `exports`; `dist/leaflet.js` **147,552 raw / 42,345 stream gzip -9**.
- `leaflet@2.0.0-beta.6` (npm `beta`): `type: module`, `main: null`, `module: null`, `exports: { ".": { default: "./src/Leaflet.js" }, "./styles.css": "./dist/leaflet.css", "./dist/leaflet.css": "./dist/leaflet.css" }`, `sideEffects: ["*.css"]`; `dist/leaflet.js` **148,620 raw / 42,737 stream gzip -9**; `dist/leaflet-global.js` 148,771; `dist/leaflet.css` 10,175 raw / 2,650 Python gzip.
- Changelog beta.1 claims a map with a tile layer is **25.6 kB gzipped, down from 38 kB** after making Leaflet fully tree-shakeable; that is an upstream claim, not independently measured here.

## 4. Leaflet 2.0 beta status / ESM changes

- **https://leafletjs.com/** (HTTP 200): banner “Dec 3, 2026 — Leaflet 2.0 beta 6 is out! See what’s new in the 2.0 betas and how to migrate from 1.x.” Homepage example imports `{ LeafletMap, TileLayer, Marker } from 'leaflet'` (ESM).
- **https://leafletjs.com/examples/quick-start/** (HTTP 200): imports `leaflet@2.0.0-beta.6/dist/leaflet.css` and ESM `leaflet@2.0.0-beta.6/dist/leaflet.js` via import map; `import { LeafletMap, TileLayer } from 'leaflet'`.
- **https://raw.githubusercontent.com/Leaflet/Leaflet/main/CHANGELOG.md** (HTTP 200):
  - `2.0.0-beta.6 (2026-12-03)`: tile flicker/iOS/vector zoom performance fixes, breaking CSS overlay wrapper changes.
  - `2.0.0-beta.5 (2026-11-19)`: adds `ProjectedCRS` (replacement for Proj4Leaflet for national grids/projected CRS; tree-shakeable unless imported), ~20 fixes.
  - `2.0.0-beta.1 (2026-11-02)`: “fully tree-shakeable (a map with a tile layer is 25.6 kB gzipped, down from 38 kB)”, TypeScript types, ES classes, marker rotation, respects `prefers-reduced-motion` (instant zooms/pans, shorter inertia), Baseline 2022 targets (Safari 15.4+), removes default export, flat class names, minified ESM/global builds only, removes deep imports except CSS.
  - `2.0.0-alpha (2025-05-18)`: ES modules, classes instead of factories, Pointer Events, IE dropped, SSR import support added.
- npm registry (HTTP 200): `latest: 1.9.4`, `beta: 2.0.0-beta.6` (published 2026-12-03T19:29:04Z), `alpha: 2.0.0-alpha.1`.
- Relevance to globe/vector tiles: official site feature list and API reference contain no globe or vector-tile layer; reference.html (HTTP 200) grep counts: `globe` 0, `vector tile`/`vector-tile` 0, `PMTiles` 0, `WebGL` 0; features remain raster tile layers/WMS, GeoJSON, SVG/Canvas vectors. Verdict remains **skip** for the console; the beta's ESM/tree-shaking/ProjectedCRS/reduced-motion/SSR improvements are real but do not add globe or native vector tiles.

## 5. D3-Geo + Canvas integration (official docs)

Verified pages (HTTP 200):

- **https://d3js.org/d3-geo** (module overview; geodesic interpolation; projections/streams/shapes).
- **https://d3js.org/d3-geo/azimuthal** — `geoOrthographic()` is documented here (“The orthographic projection”), along with azimuthal equal-area/equidistant, gnomonic, stereographic. (Note: old `/d3-geo/projection` page does not list geoOrthographic.)
- **https://d3js.org/d3-geo/path** — “The geographic path generator, `geoPath`, takes a given GeoJSON geometry or feature object and generates SVG path data string or renders to a Canvas.” Code examples: `geoPath(projection)` for SVG; `geoPath(projection, context)` for canvas. Context must implement `beginPath`, `moveTo`, `lineTo`, `arc`, `closePath`; Canvas rendering is “typically faster than SVG”. `path.area`/`path.bounds` observe projection clipping.
- **https://d3js.org/d3-geo/shape** — `geoGraticule()`: “Constructs a geometry generator for creating graticules: a uniform grid of meridians and parallels for showing projection distortion. The default graticule has meridians and parallels every 10° between ±80° latitude; for the polar regions, there are meridians every 90°.” `geoCircle()`: returns a GeoJSON Polygon approximating a circle on the sphere with center/radius/precision; `center([longitude, latitude])` in degrees; `geoGraticule10()` convenience. Great arcs: pass a GeoJSON LineString to `geoPath` (projections use geodesic interpolation).
- **https://d3js.org/d3-geo/projection** — `projection.clipAngle(angle)`: sets small-circle clipping radius in degrees; `null` switches to antimeridian cutting; defaults to `null`; independent of `clipExtent`. `projection.clipExtent(extent)`: sets viewport clip bounds in pixels or `null`. `projection.preclip`/`postclip`; `geoClipAntimeridian`, `geoClipCircle`, `geoClipRectangle` documented. `geoClipExtent` exists in source (`d3-geo/src/clip/extent.js`) as a deprecated export (“DEPRECATED! Use d3.geoIdentity().clipExtent(…).”); there is **no `geoClipAngle` export** in d3-geo v3 `src/index.js` — use `projection.clipAngle(...)` or `geoClipCircle(angle)`. There is no `/d3-geo/clipping` docs page (HTTP 404).
- **https://raw.githubusercontent.com/d3/d3-geo/main/src/index.js** (HTTP 200) confirms exports `geoCircle`, `geoClipAntimeridian`, `geoClipCircle`, `geoClipExtent` (deprecated), `geoClipRectangle`, `geoGraticule`, `geoGraticule10`, `geoPath`, `geoOrthographic`.

Can D3-Geo replace hand-rolled globe/range-ring math? **Partially.** It replaces orthographic projection/rotation/clipping, graticule generation, spherical circle/range-ring polygon generation (radius in degrees; convert km to angular radius), and Canvas path emission via `geoPath(proj, ctx)`. It does not provide a renderer, camera controls/tiling/labels, or planar road-stretched/river-clipped footprint geometry, and its GeoJSON paths still need Canvas styling/fill/stroke handling. So yes for `src/lib/tactical/globe.ts` style math and geodesic range rings; no for a full globe interaction stack.

## 6. Bundle-size API alternatives

- **Bundlephobia API**: `https://bundlephobia.com/api/size?package=maplibre-gl` returned **HTTP 200** on 2026-12-30:
  - `{"name":"maplibre-gl","version":"6.23.0","size":1038054,"gzip":271905,"assets":[{"gzip":271905,"name":"main","size":1038054,"type":"js"}],"dependencyCount":18,"hasJSModule":"dist/maplibre-gl.mjs","hasJSNext":false,"hasSideEffects":["*.css","src/**/*.ts"],"isModuleType":true,...}`
  - Caveat: reports **6.23.0** (one patch behind npm 6.23.1). A second request with `package=maplibre-gl@6.23.1` returned HTTP 200 containing `{"error":{"code":"QueueTimeoutError","message":"The build queue is currently full..."}}`. Earlier batch saw HTTP 403. Treat Bundlephobia as intermittent/cross-check only, not a reliable current source.
- **Packagephobia**: `https://packagephobia.com/v2/api.json?p=maplibre-gl` (and `pixi.js`) returned **HTTP 429** with Vercel challenge headers (`x-vercel-mitigated: challenge`). Not usable without a browser challenge; no sizes recorded.
- **jsDelivr data API**: `https://data.jsdelivr.com/v1/packages/npm/maplibre-gl@6.23.1` (and pinned versions of all reviewed packages) returned **HTTP 200**, full file lists + raw byte sizes. Reliable raw-size alternative; does not report gzip or tree-shaking.
- **bundlejs.com**: `https://bundlejs.com/api?q=maplibre-gl` → **HTTP 404**; not used.
- **pkg-size.dev**: `https://pkg-size.dev/api/package/maplibre-gl` → **HTTP 200 HTML page** (no JSON API); not used.
- Conclusion: only jsDelivr data API was reliable for raw dist sizes; gzip was measured directly from fetched dist files; app-level/tree-shaken size still requires the SvelteKit build spike.

## 7. Suggested updates per candidate

- **MapLibre GL JS (adopt)**
  - Add explicit v6 breaking facts: ESM-only (v6.0.0 2026-07-22), **WebGL2 required**, `Map` throws `GPUInitializationError` without WebGL2 (use official check example/fallback UI), default import removed.
  - Correct/replace loose SSR phrasing with exact official snippet: client-only map creation, `import 'maplibre-gl/dist/maplibre-gl.css'`, `setWorkerUrl(workerUrl)` via Vite `?worker&url` (or `new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString()`), optional `ssr.noExternal: ['maplibre-gl']` per MapLibre docs.
  - CSP: self-hosted worker `worker-src 'self'; img-src data: blob: 'self';`; add `blob:` in worker-src only for cross-origin CDN/blob workers; opaque origins also need `data:`/connect-src.
  - Sizes: main 1,040,808 raw / 270,279 gzip-9 streamed; worker chunk `maplibre-gl-worker.mjs` 506,836 / 143,954; CSS 71,325 raw. Note single ESM bundle entry (`exports` only `.`/`dist/*`), tree-shaken Vite chunk still unmeasured.
  - PMTiles: cite `addProtocol('pmtiles', protocol.tile)` + `protocol.add(p)` and `pmtiles://` source; note HTTP Range Requests + CORS `range` headers required; Vercel-specific range serving unverified. Use MapLibre v6 named/namespace imports, not the Protomaps page's stale default import.
  - Add official source URLs: docs intro, migration guide, PMTiles example, check-WebGL example, `API/classes/Map`, `API/type-aliases/ProjectionData`, `src/geo/projection/projection_factory.ts`.
  - Note globe→Mercator behaviour: built-in `'globe'` uses default zoom interpolation 11→vertical-perspective, 12→mercator (source `projection_factory.ts`, plus `ProjectionData` docs); useful for the globe→theatre zoom plan.
- **deck.gl (trial)**
  - Update integration: import `@deck.gl/core` + `@deck.gl/layers` directly to avoid umbrella React 19 peer requirement (umbrella `deck.gl` depends on `@deck.gl/react`); keep React out of Svelte.
  - Add entry-point caveat: `dist/index.js` barrels are tiny (6,087 / 1,370 raw) and not representative; core/layers `sideEffects: false`, separately importable, but pull luma/loaders/math peers and have 14 + 9 dependencies. Full published JS trees total ~5.53 MB raw (core dist) and ~3.03 MB raw (layers dist) before tree shaking; tree-shaken app size unverified.
  - Keep 1,280,803 gzip-9 streamed for umbrella `dist.min.js`; label as umbrella only.
- **PixiJS (trial)**
  - Add official tree-shaking evidence (v8 launch blog; v8 migration custom builds/`manageImports: false`, 28 export subpaths) alongside caveat that `sideEffects` lists init/index modules and full `pixi.min.mjs` is 920,524 raw / 257,360 gzip-9 streamed; actual slim app chunk unverified.
- **Three.js / OpenLayers**: unchanged (not in scope of retry).
- **D3-Geo (adopt)**
  - Update integration/limitations with verified API names/URLs: `geoOrthographic` docs under `/d3-geo/azimuthal`; `geoPath(projection, context)` renders to Canvas 2D; `geoGraticule`/`geoGraticule10`; `geoCircle` (Polygon on sphere, center/radius in degrees) for geodesic range rings; `projection.clipAngle`/`projection.clipExtent` and `geoClipCircle`/`geoClipRectangle`/`geoClipAntimeridian`; `geoClipExtent` deprecated export, no `geoClipAngle` (correct any implementation note).
  - Sizes: min dist 36,381 raw / 13,114 gzip-9 streamed; ESM entry `dist/d3-geo.mjs` 88,957 raw; `sideEffects: false`; tree-shaken impact unverified.
  - Verdict stays adopt as projection/path/clipping helper; does not replace MapLibre globe controls/tiles or planar footprint clipping.
- **Leaflet (skip)**
  - Update version/status text: npm `latest` still 1.9.4; `beta` 2.0.0-beta.6 published 2026-12-03; official site banner beta 6; quickstart imports ESM beta.6. Add ESM-only (`type: module`), default export removed, flat class names, TypeScript types, tree-shakable claim (25.6 kB gz map+tile layer vendor claim), `ProjectedCRS` added beta.5, `prefers-reduced-motion` support beta.1, Baseline 2022.
  - Sizes: 1.9.4 dist/leaflet.js 147,552 / 42,345 gzip-9 streamed; 2.0.0-beta.6 dist/leaflet.js 148,620 / 42,737; CSS 10,175 raw.
  - Still no globe, native vector tiles or WebGL in core (reference counts 0 for globe/vector-tile/PMTiles/WebGL); skip unchanged.
- **Canvas 2D**: unchanged.

## 8. Remaining unverified / open benchmark

- Tree-shaken Vite/SvelteKit production chunk sizes for MapLibre (main + worker + CSS + style/tiles), deck.gl core+layers, PixiJS custom build and D3-Geo imports.
- Whether Vercel's static asset/CDN path serves PMTiles byte-range requests (206 + `Content-Range`/`Accept-Ranges`) and CORS headers reliably without a proxy/function.
- Actual mobile/laptop WebGL frame times, memory and startup cost for MapLibre globe + 55×38 km sector with baked local style/tiles (still the open manual benchmark target).
- WebGL2 availability/fallback UX on target low-end mobile devices (v6 throws `GPUInitializationError`).

## Exact URLs and access log

| URL                                                                                                     | HTTP | Note                                                                |
| ------------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------- |
| https://maplibre.org/maplibre-gl-js/docs/                                                               | 200  | Main docs; ESM/Vite/SvelteKit/worker/CSP/CSS                        |
| https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/                               | 200  | ESM-only, WebGL2 required, CSP, breaking changes                    |
| https://maplibre.org/maplibre-gl-js/docs/examples/display-a-globe-with-a-vector-map/                    | 200  | `setProjection({type:'globe'})`                                     |
| https://maplibre.org/maplibre-gl-js/docs/examples/add-a-simple-custom-layer-on-a-globe/                 | 200  | Custom WebGL layer on globe                                         |
| https://maplibre.org/maplibre-gl-js/docs/examples/add-a-custom-layer-with-tiles-to-a-globe/             | 200  | Custom tiled WebGL layer on globe                                   |
| https://maplibre.org/maplibre-gl-js/docs/examples/pmtiles-source-and-protocol/                          | 200  | `addProtocol('pmtiles', protocol.tile)`, pmtiles 3.2.0              |
| https://maplibre.org/maplibre-gl-js/docs/examples/check-if-webgl-is-supported/                          | 200  | `GPUInitializationError` check                                      |
| https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/                                               | 200  | `setProjection(projection: ProjectionSpecification)`                |
| https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/ProjectionData/                               | 200  | Globe/mercator matrix fields, `projectionTransition`                |
| https://maplibre.org/maplibre-gl-js/docs/API/functions/addProtocol/                                     | 200  | `addProtocol` docs                                                  |
| https://maplibre.org/maplibre-style-spec/layers/                                                        | 200  | Layer types/properties                                              |
| https://maplibre.org/maplibre-style-spec/sources/                                                       | 200  | GeoJSON and other sources                                           |
| https://maplibre.org/maplibre-style-spec/projection/                                                    | 200  | Projection style spec (example lists vertical-perspective/mercator) |
| https://raw.githubusercontent.com/maplibre/maplibre-gl-js/main/CHANGELOG.md                             | 200  | Releases through 6.23.1                                             |
| https://raw.githubusercontent.com/maplibre/maplibre-gl-js/main/src/geo/projection/projection_factory.ts | 200  | Globe default zoom transition 11→12; projection names               |
| https://api.github.com/repos/maplibre/maplibre-gl-js/releases?per_page=15                               | 200  | v6.23.1 published 2026-12-21                                        |
| https://registry.npmjs.org/maplibre-gl/latest                                                           | 200  | 6.23.1 metadata                                                     |
| https://registry.npmjs.org/maplibre-gl                                                                  | 200  | Dist-tags/times: 6.0.0 2026-07-22, 6.23.1 2026-12-21                |
| https://docs.protomaps.com/pmtiles/                                                                     | 200  | HTTP Range Requests requirement; local server                       |
| https://docs.protomaps.com/pmtiles/maplibre                                                             | 200  | pmtiles npm + addProtocol/removeProtocol                            |
| https://docs.protomaps.com/pmtiles/cloud-storage                                                        | 200  | HTTP Range + CORS, range/if-match headers                           |
| https://registry.npmjs.org/deck.gl/latest, /@deck.gl/core/latest, /@deck.gl/layers/latest               | 200  | 10.0.0 metadata, deps/peers/exports                                 |
| https://registry.npmjs.org/pixi.js/latest                                                               | 200  | 8.24.0 metadata, 28 subpaths, sideEffects                           |
| https://registry.npmjs.org/d3-geo/latest                                                                | 200  | 3.1.2 metadata, sideEffects false, d3-array                         |
| https://registry.npmjs.org/leaflet/latest and /leaflet                                                  | 200  | latest 1.9.4; beta 2.0.0-beta.6 2026-12-03                          |
| https://registry.npmjs.org/leaflet/2.0.0-beta.6                                                         | 200  | ESM type module, exports, dist                                      |
| https://data.jsdelivr.com/v1/packages/npm/<pkg>@<ver>                                                   | 200  | File lists/raw sizes for all queried packages                       |
| https://cdn.jsdelivr.net/npm/<pkg>@<ver>/<distfile>                                                     | 200  | Raw/gzip-9 measured dist files                                      |
| https://d3js.org/d3-geo                                                                                 | 200  | Module overview                                                     |
| https://d3js.org/d3-geo/azimuthal                                                                       | 200  | `geoOrthographic()` docs                                            |
| https://d3js.org/d3-geo/path                                                                            | 200  | `geoPath`, Canvas context subset                                    |
| https://d3js.org/d3-geo/shape                                                                           | 200  | `geoGraticule`, `geoCircle`, `geoGraticule10`                       |
| https://d3js.org/d3-geo/projection                                                                      | 200  | `clipAngle`, `clipExtent`, preclip/postclip, geoClip*               |
| https://d3js.org/d3-geo/clipping                                                                        | 404  | No such docs page; use projection page                              |
| https://raw.githubusercontent.com/d3/d3-geo/main/src/index.js                                           | 200  | Exports: geoClipExtent deprecated, no geoClipAngle                  |
| https://leafletjs.com/                                                                                  | 200  | Beta 6 banner; ESM homepage example                                 |
| https://leafletjs.com/examples/quick-start/                                                             | 200  | Imports 2.0.0-beta.6 ESM/CSS                                        |
| https://leafletjs.com/reference.html                                                                    | 200  | No globe/vector-tile/PMTiles/WebGL; Canvas/SVG renderers            |
| https://raw.githubusercontent.com/Leaflet/Leaflet/main/CHANGELOG.md                                     | 200  | 2.0.0-beta.1/.5/.6 changes                                          |
| https://pixijs.com/blog/pixi-v8-launches                                                                | 200  | Single import root + tree-shaking claim                             |
| https://pixijs.com/8.x/guides/migrations/v8                                                             | 200  | Custom builds / `manageImports: false`                              |
| https://bundlephobia.com/api/size?package=maplibre-gl                                                   | 200  | maplibre-gl 6.23.0 1,038,054 raw / 271,905 gzip; one-shot           |
| https://bundlephobia.com/api/size?package=maplibre-gl@6.23.1                                            | 200  | JSON QueueTimeoutError (not usable)                                 |
| https://packagephobia.com/v2/api.json?p=maplibre-gl                                                     | 429  | Vercel challenge; blocked                                           |
| https://bundlejs.com/api?q=maplibre-gl                                                                  | 404  | Not available                                                       |
| https://pkg-size.dev/api/package/maplibre-gl                                                            | 200  | HTML app shell, no JSON                                             |
| https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist/maplibre-gl.mjs                                    | 200  | 1,040,808 raw / 270,279 gzip-9 stream                               |
| https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist/maplibre-gl-worker.mjs                             | 200  | 506,836 raw / 143,954 gzip-9 stream                                 |
| https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist/maplibre-gl.css                                    | 200  | 71,325 raw / 10,135 Python gzip                                     |
| https://cdn.jsdelivr.net/npm/deck.gl@10.0.0/dist.min.js                                                 | 200  | 4,656,111 raw / 1,280,803 gzip-9 stream                             |
| https://cdn.jsdelivr.net/npm/@deck.gl/core@10.0.0/dist/index.js                                         | 200  | 6,087 raw / 1,527 Python gzip (barrel)                              |
| https://cdn.jsdelivr.net/npm/@deck.gl/layers@10.0.0/dist/index.js                                       | 200  | 1,370 raw / 433 Python gzip (barrel)                                |
| https://cdn.jsdelivr.net/npm/pixi.js@8.24.0/dist/pixi.min.mjs                                           | 200  | 920,524 raw / 257,360 gzip-9 stream                                 |
| https://cdn.jsdelivr.net/npm/d3-geo@3.1.2/dist/d3-geo.mjs                                               | 200  | 88,957 raw / 21,106 Python gzip                                     |
| https://cdn.jsdelivr.net/npm/d3-geo@3.1.2/dist/d3-geo.min.js                                            | 200  | 36,381 raw / 13,114 gzip-9 stream                                   |
| https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js                                              | 200  | 147,552 raw / 42,345 gzip-9 stream                                  |
| https://cdn.jsdelivr.net/npm/leaflet@2.0.0-beta.6/dist/leaflet.js                                       | 200  | 148,620 raw / 42,737 gzip-9 stream                                  |
| https://cdn.jsdelivr.net/npm/leaflet@2.0.0-beta.6/dist/leaflet.css                                      | 200  | 10,175 raw / 2,650 Python gzip                                      |

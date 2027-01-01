# Render stack findings (as_of 2026-12-30)

Scope: browser mapping/rendering libraries for the PsyOps battle console (SvelteKit + Svelte 5). Verified on primary docs/repos, npm registry metadata and jsDelivr dist files; bundle sizes are measured as gzip -9 of the cited dist file (not tree-shaken app impact).

## Ranking and verdicts

| Rank | Candidate                | Licence      | Verdict | Gzip size (latest dist) | Why                                                                                                                                                               |
| ---- | ------------------------ | ------------ | ------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | MapLibre GL JS v6.23.1   | BSD-3-Clause | adopt   | 270 KB + 144 KB worker  | Only candidate with built-in globe projection AND vector-tile/topo map, custom layers, GeoJSON, self-hosted PMTiles; official SvelteKit/Vite SSR guidance.        |
| 2    | Canvas 2D API            | web standard | adopt   | 0 KB                    | Current renderer for globe/map/tactical; proven, free, works on every browser; keep for tactical 2.5D and fallback.                                               |
| 3    | D3-Geo 3.1.2             | ISC          | adopt   | 13 KB                   | Tiny spherical projection/clipping/path helper (geoOrthographic, geoPath to Canvas); complements either Canvas 2D or MapLibre.                                    |
| 4    | deck.gl 10.0.0           | MIT          | trial   | 1.28 MB umbrella        | GPU layer framework (WebGPU default, WebGL2 fallback) with MapLibreOverlay and GlobeView; only if Canvas/MapLibre cannot handle thousands of animated footprints. |
| 5    | PixiJS 8.24.0            | MIT          | trial   | 257 KB                  | GPU 2D scene graph with particles/filters; good tactical 2.5D upgrade path, but not geo-aware.                                                                    |
| 6    | Three.js 0.188.0         | MIT          | skip    | 92 KB core              | Full 3D engine with no map/tile/projection stack; overkill for 2.5D and already covered as a MapLibre custom layer if ever needed.                                |
| 7    | OpenLayers 10.11.0       | BSD-2-Clause | skip    | 298 KB full             | Strong 2D GIS/WebGLVectorLayer, but no 3D globe; would add a second map stack.                                                                                    |
| 8    | Leaflet 1.9.4 (2.0 beta) | BSD-2-Clause | skip    | 42 KB                   | Simple raster-tile map with Canvas/SVG overlays; no globe, no built-in vector tiles, weak for animated footprints.                                                |

## Trade-offs vs current Canvas 2D

- **What Canvas 2D already does well:** `BattleGlobe.svelte` (745 lines) precomputes sin/cos tables and idles when hidden; `BattleMap.svelte` (1,262 lines) bakes topo/terrain/road layers into offscreen canvases per style and draws 55 x 38 km footprints, NATO counters, range rings and pulsing/dashed march routes; `BattleTactical.svelte` (1,451 lines) renders the stylised 2.5D squad view with smoke/tracers. All three gate motion on `prefersReducedMotion` from `svelte/motion`.
- **Where Canvas 2D falls short:** synthetic seeded geography (no real roads/rivers/terrain), no native tiling/CRS, manual hit-testing, CPU-bound redraws on mobile, and every map feature is bespoke. It cannot cheaply ingest real vector tiles or self-hosted topo basemaps.
- **MapLibre replaces the geo half, not the tactical half:** live vector tiles + globe projection + GeoJSON/custom layers cover globe and theatre map; Canvas 2D remains leaner and already proven for the 55 x 38 km tactical overlay and 2.5D view. Don't run two geo renderers: use MapLibre's globe for globe and map, and keep Canvas 2D strictly for the tactical view and no-WebGL fallback.
- **Cost of MapLibre:** ~270 KB gzip main + ~144 KB gzip worker, WebGL required, ESM-only v6, bundler worker URL and CSP (`worker-src 'self'`), plus baked tiles/PMTiles served by the app. On Vercel/serverless, keep MapLibre in client-only dynamic chunks so SSR bundles stay small; serve PMTiles/tiles as static assets/CDN with range requests, not through functions.
- **deck.gl / PixiJS are escape hatches, not defaults:** deck.gl's umbrella build is ~1.28 MB gzip and its React bindings need React 19 (irrelevant in Svelte); interleaved MapLibre globe mode has depth-test caveats and aggregation layers don't work in GlobeView. PixiJS shines for particles/sprites in the tactical view but duplicates Canvas 2D concepts and needs a rewrite.

## Recommended stack

1. **Globe + theatre map:** **MapLibre GL JS** with a baked local style JSON and self-hosted tiles (PMTiles or static vector tiles) — no API key. Client-only dynamic import in SvelteKit, worker URL via Vite, `ssr.noExternal: ['maplibre-gl']`, CSS imported. Draw posture footprints/march corridors as GeoJSON sources with feature-state/line-dasharray animation, NATO counters as symbol layers or DOM markers, pausing animation on `prefers-reduced-motion`.
2. **Tactical 2.5D view + fallback:** keep **Canvas 2D API**, enhanced with **D3-Geo** for geodesic range rings/graticules/clipping and any retained Canvas globe math (replacing hand-rolled `src/lib/tactical/globe.ts` helpers where useful).
3. **Trial only if benchmarks demand:** **deck.gl** (tree-shaken `@deck.gl/core` + `@deck.gl/layers`, MapLibreOverlay) for large GPU-animated footprint sets; **PixiJS** for the tactical view if Canvas 2D misses mobile frame budget.
4. **Do not adopt now:** Three.js, OpenLayers, Leaflet.

## Verification notes / access

- All 8 licences verified from upstream LICENSE files (except Canvas 2D: WHATWG IPR policy CC BY 4.0 for Living Standard text, BSD-3-Clause for incorporated code; no library licence).
- Versions from `registry.npmjs.org/<pkg>/latest` on 2026-12-30: maplibre-gl 6.23.1, deck.gl 10.0.0, @deck.gl/core 10.0.0, pixi.js 8.24.0, three 0.188.0, d3-geo 3.1.2, ol 10.11.0, leaflet 1.9.4 (beta 2.0.0-beta.6). Leaflet docs quick-start already imports 2.0.0-beta.6 ESM.
- Bundlephobia API returned HTTP 403 (Cloudflare), so sizes were measured directly from jsDelivr dist files (`gzip -9 -c`). Tree-shaken app bundle impact is unverified and should be measured in the SvelteKit build.
- Stale/404 URLs encountered: old MapLibre `/docs/examples/globe-custom-simple` and `/globe-fill-extrusion` paths (404; current paths use long slugs like `display-a-globe-with-a-vector-map`), deck.gl `/docs/api-reference/geo-layers/globe-view` (404; current path is `/core/globe-view`), OpenLayers `/apidoc/` and old WebGLPointsLayer apidoc path (404; used `/doc/` and official releases).
- OpenLayers has no built-in 3D globe projection found in official docs/site/releases; its globe-like examples are 2D projections (Equal Earth). Treat as strong negative for globe use.
- Unverified for the console: actual mobile WebGL frame times with MapLibre + baked tiles, MapLibre worker chunk size after minification in Vite production build, and deck.gl tree-shaken size. These would settle via a SvelteKit spike benchmark.

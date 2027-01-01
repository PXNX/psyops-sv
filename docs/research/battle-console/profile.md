# Profile and criteria

## Subject profile

- **Project:** PsyOps (`psyops-sv`), a global political/military simulation web
  app built with SvelteKit + Svelte 5, Svelte 5 runes, Tailwind CSS and canvas
  components; deployed on Vercel with an adapter-node container variant.
- **Current battle console:** starts on an orthographic globe, then a
  canvas-rendered topo/terrain/road map of a 55 × 38 km sector, then a
  stylised 2.5D tactical squad view. Roads, rivers and terrain are currently
  generated deterministically from seeded noise and region centres; real
  `world-regions.geojson` polygons are used for borders only.
- **Needed next:** real major road network, rivers/water bodies, terrain
  classes/elevation, urban/settlement footprints, compact offline-friendly
  data baking, performant animated canvas/WebGL rendering, posture footprint
  rules that clip along rivers and stretch along roads for March orders, WEGO
  turn/after-action semantics, scenario editor/unit database and squad orders.
- **Hard requirements:** works in browser; no paid API required for the core
  loop; open licences/data; fits public repo/CI (Vite/SvelteKit); can be baked
  deterministically and tested without network at runtime; no private
  infrastructure references.
- **Preferences (ranked):** global coverage if feasible, small shipped
  payload, fast frame times on laptop/mobile, clear attribution, low
  integration effort, maintained primary documentation.
- **Scope boundary:** research date 2026-12-30; English sources acceptable;
  open-source/open-data and public doctrine only; no implementation in this
  pass.
- **Research date (`as_of`):** 2026-12-30

## Criteria

All records use the same five criteria keys with bare values `yes`, `partial`,
`no`, `unknown`:

| Key                   | Question                                                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `open_access`         | Openly readable/usable under a clear open licence or public domain/doctrine?                                                                 |
| `offline_friendly`    | Can it be baked/self-hosted/shipped offline with no mandatory paid live service at runtime?                                                  |
| `web_integration`     | Practical to integrate into the SvelteKit browser app and build pipeline?                                                                    |
| `battle_console_need` | Directly addresses a gap for the battle console (real roads/rivers/terrain/urban, animation/performance, footprint/WEGO/scenario mechanics)? |
| `stable_primary`      | Authoritative/primary/mature source, confirmed on 2026-12-30?                                                                                |

Verdicts: `adopt`, `trial`, `reference`, `skip`.

# Baked battle sectors

Optional real-geodata sectors loaded by the battle console from
`/battle-sectors/<regionId>.json`; when a sector is missing the console falls
back to its deterministic generated terrain.

`2.json` is a 110 x 76 km sector around Berlin (center 52.52, 13.405) baked on
2026-12-30 from the OpenStreetMap Overpass API plus a 128x88 Terrarium
elevation heightmap from keyless AWS Terrain Tiles:

```sh
bun --smol scripts/bake-sector.ts --region 2 --center 52.52,13.405 --name Berlin \
  --out static/battle-sectors/2.json --source overpass --dem
```

Vector data © OpenStreetMap contributors, licensed under ODbL 1.0
(https://www.openstreetmap.org/copyright). Elevation from AWS Terrain Tiles /
Mapzen joerd (mixed open sources; see
https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Rebuild or
replace sectors with the `bake:battle` script; attribution is embedded in each
sector file. The JSON is written compact to keep static payloads small.

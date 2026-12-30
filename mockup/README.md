# Battle page mockups

Reference screenshots and recordings of the tactical wargame concept that the
battle console is built from.

## Stills

| File             | What it shows                                                                                                  |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| `1000245246.jpg` | Full battle console: top bar, layer buttons, unit counters and footprints, combat result, inspector and turn log |
| `1000245247.jpg` | Close-up combat result with meeting engagement text, unit tags and strength pips                                |
| `1000245248.jpg` | Scenario editor: unit database by nation, add to either side, map behind                                             |
| `1000245249.jpg` | Full-screen map with unit inspector and terrain inspector (footprint area, terrain mix, stack, crowded)        |
| `1000245250.jpg` | Globe view with operational markers and range rings                                                             |
| `1000245251.jpg` | Road network overlay: motorways, trunk, primary and secondary roads                                             |
| `1000245252.jpg` | Terrain overlay on satellite base with terrain and road legend                                                  |
| `1000245253.jpg` | Pixel terrain overlay with rivers, settlements and a terrain tooltip                                            |
| `1000245254.png` | Close-up counters, footprint circles, range circles and status tags                                             |
| `1000245255.png` | March order footprint stretched along a road, with MAR / NO-FIRE tags and river clipping                        |

## Recordings

| File             | What it shows                                                                                                  |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| `1000245258.mp4` | Squad-level tactical view: objectives, ground share, timer, minimap, squad card, orders and request panel       |
| `1000245259.mp4` | Same tactical view during a fight: air support, weapon status, fire and smoke, squad orders                     |

The implementation lives in the battle console on the battle page
(`src/lib/component/battle/`) and its pure engine in `src/lib/tactical/`.

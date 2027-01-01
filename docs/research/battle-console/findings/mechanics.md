# Wargame mechanics, standards and doctrine — findings

Research date: 2026-12-30. Scope: primary source references for NATO symbology,
multi-domain operations, road march/movement control, river/water-obstacle
operations, WEGO/pulse turn design, footprint/frontage/stacking mechanics,
after-action review and tactical squad/order UI.

Canonical records: `findings/mechanics.json` (8 records, passes
`research_kit.py merge findings/mechanics.json --dry-run`).

## Summary table

| Source                      | Edition verified                                                                    | Access (primary)                             | Verdict   | Main use                                                           |
| --------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------- | --------- | ------------------------------------------------------------------ |
| NATO APP-6                  | APP-06 Ed. E (2023) / E Ver. 2 (2025); STANAG 2019 Ed. 8                            | blocked-waf (archived 2017 D copy open)      | adopt     | Counter/symbol field model, echelon, status, control measures      |
| MIL-STD-2525                | 2525E w/Change 1, 2 Mar 2025                                                        | blocked-waf official portal; mirror PDF open | adopt     | SIDC schema, frames, icons, echelon/status modifiers               |
| FM 3-0 Operations (US Army) | 21 Mar 2025 (supersedes 1 Oct 2022)                                                 | open                                         | reference | MDO frame, frontage/depth template, mutual support, AAR            |
| JP 3-0 Joint Operations     | Joint Campaigns and Operations, 18 Jun 2022 (Rev 1 10 Sep 2024) + App. D (Sep 2024) | blocked-waf / login (JEL+)                   | reference | JADO multi-domain framing, joint functions                         |
| ATP 4-16 Movement Control   | 25 Apr 2022 (supersedes 5 Apr 2013)                                                 | open                                         | adopt     | March routes, movement credits, road space/pass time, route status |
| FM 3-34 Engineer Operations | 16 Dec 2025 (supersedes 18 Dec 2020)                                                | open                                         | reference | Gap crossing, bridging, bridgehead, traffic management             |
| Flashpoint Campaigns        | Cold War, 20 Nov 2025 (FM01 5 Nov 2025)                                             | open                                         | trial     | Asynchronous WEGO loop, orders/SOP, SITREP, VP                     |
| Command: Modern Operations  | v1.x, manual 425 pp. (released 14 Nov 2019)                                         | open                                         | reference | Scenario/unit DB, mission editor, AAR exports, globe layers        |

## Source notes

### NATO APP-6 — adopt (symbol semantics)

- Current NATO standard is **APP-06 Edition E**, promulgated by NSO on
  11 Oct 2023 (Version 1) under **STANAG 2019 Edition 8**; DLA ASSIST records
  Version 2 / Rev E Amendment 2 dated 16 Oct 2025 as **Distribution C
  (restricted)** while Version 1 (2023) and Edition D (2017) are Distribution A.
  NSO says it charges no fee and standards are not intended to be sold, but
  NSO pages/PDFs returned **HTTP 403** to automated fetches.
- Verified content: symbol sets across air, land, dismounted individual,
  maritime, space, stability/civil support and cyberspace plus control
  measures; SIDC is 20 digits in D and 30 alphanumeric characters in E
  (secondary comparison via Cosmos Studio; milsymbol README example uses a
  30-character code). Archived APP-6(D)(1) (2017) PDF is readable via Wayback.
- Caveat: do **not** redistribute the NATO PDF or copy artwork blindly; encode
  the field model and draw original counters.

### MIL-STD-2525 — adopt (machine-readable schema)

- Current edition verified in the PDF: **MIL-STD-2525E w/Change 1,
  2 March 2025**, 749 pp., superseding 2525E (31 Dec 2022), Distribution A
  (public release unlimited). DLA ASSIST QuickSearch page rejects automated
  fetches (blocked-waf); the same ASSIST-watermarked PDF was fetched from the
  public `mildb.net` mirror.
- Harmonised version table in the standard: 13 = 2525E (31 Dec 2022),
  14 = APP-06(E)(1) (Oct 2023), 15 = 2525E(1) (2 Mar 2025), 16 = APP-06(E)(2)
  (14 Oct 2025). Open-source renderers: milsymbol (MIT), mil-sym-java
  (Apache-2.0, supports 2525D ch1, 2525E ch1, APP-6D, partial APP-6E icons).

### FM 3-0 Operations (US Army) — reference

- Official PDF fetched: **21 March 2025**, 296 pp., Distribution A; supersedes
  1 October 2022. Foreword: 2022 established multidomain operations as the
  Army's operational concept; 2025 keeps LSCO focus and "all operations are
  multidomain operations".
- Key hooks: Figure 6-1 (p. 129) "Doctrinal template of depths and frontages"
  (drawing; numerical table cells are not text-extractable — treat values as
  **unverified**, cite the figure caption and the qualification that AO size
  depends on mission, terrain, enemy, forces); para 6-48–6-51 mutual support
  and supporting distance; para 3-94 transitions including wet gap crossings
  as friction/decision points; para 8-41 after-action review as a leadership
  learning method.

### JP 3-0 Joint Operations — reference (partly blocked)

- Canonical name is the 2017 title. Current: **JP 3-0, Joint Campaigns and
  Operations, 18 June 2022 (Rev 1, 10 September 2024)**, superseding JP 3-0,
  Joint Operations (17 Jan 2017 w/ Change 1, 22 Oct 2018). Added **Appendix D,
  Fundamentals of Joint All-Domain Operations (September 2024)**.
- Access: jcs.mil returns HTTP 403 (WAF); JEL+/JDEIS links require CAC/DoD
  account; jcs.mil Pages and jdeis direct PDFs failed (403/connection error).
  Content confirmed through the official JCS series page (search index), USMC
  University library guide (open) and MARADMIN 463/25 citing Appendix D.
  Full text not read → verification **probable**; section quotes unverified.
- Use: JADO framing (converge/synchronise effects across all domains instead
  of deconflicting), and joint functions (C2, information, intelligence,
  fires, movement and manoeuvre, protection, sustainment) as layer taxonomy.

### ATP 4-16 Movement Control — adopt (March/route mechanics)

- Official PDF fetched: **25 April 2022**, 110 pp., Distribution A; supersedes
  5 April 2013. Functions (para 1-11): planning, allocating, routing,
  coordinating, in-transit visibility.
- Concrete rules verified:
  - **Movement credit** (para 2-29): allocation to move over a controlled
    route in a fixed time per movement instructions.
  - **Road space / pass time** (Appendix C): column length (front bumper to
    rear bumper incl. internal gaps) + safety factor = road space; pass time =
    time for a column to pass a point; march units/serials have time gaps
    (example: 126 vehicles, 12 vehicles/km, 24 km/h, 2-min gaps between six
    march units; 14.5 km road space); march graph (time vs distance).
  - **Route status table** (Appendix E, Table E-1): GREEN / AMBER / RED / BLACK
    across weather impact, enemy security, threats, communications status,
    bridge capacity (MLC >100 green; 25–99 amber; 4–24 red), overhead
    restrictions, etc.
  - Distribution network design: MSR/ASR, direction of traffic, checkpoints,
    halt points, barriers; movement request data elements (Table 3-1), route
    synchronization plans (Appendix D).

### FM 3-34 Engineer Operations — reference (river/gap crossing)

- Official PDF fetched: **16 December 2025**, 160 pp., Distribution A;
  supersedes 18 December 2020 (APD detail page says 15 Dec 2025, PDF cover
  16 Dec 2025).
- Verified: para 2-111 defines a gap crossing as projection of combat power
  across a linear obstacle (wet or dry gap) referencing ATP 3-90.4; requires
  specialized crossing resources and a force dedicated to bridgehead security.
  Para 2-112 fundamentals: **surprise, extensive preparation (less for a hasty
  crossing), flexible planning, traffic management, organization, speed**.
  Bypasses preferred; line-of-communication bridging replaces assault bridging
  so assault assets stay available; engineers repair/clear roads and support
  traffic management (para 2-115); engineer reconnaissance verifies obstacles,
  fords and bypasses.
- Limitation: detailed river-crossing phases/tables live in ATP 3-90.4 and
  engineer TTPs, not in this capstone manual.

### Flashpoint Campaigns — trial (WEGO UX and order model)

- Current entry: **Flashpoint Campaigns: Cold War** (release 20 Nov 2025;
  product page lists Turn-Based WEGO, Game Editor Yes, Unit Scale Platoon,
  Players 1–2, PBEM++). Predecessor Southern Storm was **retired from sale
  17 Nov 2026**. Manual verified: Field Manual FCCW-01/R0, Game Operations,
  5 Nov 2025, 159 pp. (copyright On Target Simulations, all rights reserved).
- Verified mechanics:
  - Asynchronous **WEGO turns**: issue orders then watch a variable amount of
    time unfold; battles 4–24 h; 500 m hexes; platoon/company units.
  - **Command cycles** are side-specific, graphed in the Staff Report (own
    exact, enemy estimated) and shown as minutes to next orders input cycle;
    Start/Pause turn resolution; optional autosave after each orders phase;
    friendly movement paths displayed during resolution.
  - **Orders**: Assault, Move Deliberate, Move Hasty, Screen, Hold, Rest and
    Resupply; indirect fire (Barrage, Suppression, Neutralizing, Saturation);
    engineering, fallback/scoot, withdraw, hunt, on call; waypoint plotting
    with an **Orders on Arrival** dialog selecting the post-move state.
  - **SOP** presets: Stance (acceptable losses: Do or Die/Substantial/
    Moderate/Minimal; preferred standoff range in 500 m hexes), Combat (fire
    discipline ranges, relocate-when triggers), Movement (minefield contact;
    preferences: direct path, concealment, roads, avoid NBC).
  - HUD: unit order letter + spotted indicator on counters; VP locations and
    fixed VP values; Staff Report SITREP with enemy estimate; scenario editor
    and AAR guide; "Bring to Top" for stacked units in a hex. The manual text
    search found **no "Zone of Control" term** (0 matches); stacking exists
    in a hex but explicit ZOC rules are not documented in this manual.

### Command: Modern Operations — reference (scenario/AAR UX)

- Official Matrix Games product page (Play Style: Real-Time Pausable, Game
  Editor: Yes, Unit Scale Individual, release 14 Nov 2019) and 425-page game
  manual fetched (11.6 MB). Manual: "COMMAND is a pause-able, real-time joint
  operations wargame"; Time Compression menu; not WEGO.
- Verified features: Scenario Editor (Section 5) incl. add unit, import/export
  units, database viewer/edit; Mission Editor (Ferry, Support, Patrol, Strike,
  Mining, Mine-Clearing, Cargo) with reference points, **exclusion zones** and
  no-navigation zones; event editor where every event has triggers and actions;
  Message Log with print-to-file `AALog.Txt` "for after action analysis";
  Losses and Expenditures dialog; Scoring dialog; globe display with layers;
  Lua scripting.
- Limitation: proprietary Windows-only; no data/code reuse; ground-tactical
  footprint logic is not its strength.

## Concrete rule recommendations for the battle console

### 1. Counter and NATO symbol model

- Store each formation's symbol as a **2525E/APP-06 field record** (affiliation,
  dimension/symbol set, function/entity, echelon, status, HQ/leader,
  modifiers) and compose a renderer that draws our own vector counters on
  canvas. Keep SIDC as an optional derived key for import/export.
- Echelon drives pips above the counter (squad •, platoon ••, company •••,
  battalion •••• / |, brigade X, division XX...); status drives the tag row
  (present/reduced/reinforced/planning/dug-in/moving); order state adds a
  single order letter or icon (see Flashpoint pattern) rather than extra text.
- Do not bundle NATO/DoD PDFs or copied symbol art in the repo. If an
  open-source renderer is trialled, prefer MIT milsymbol (JS) or Apache-2.0
  mil-sym-java as a reference oracle, not necessarily as the runtime path.

### 2. Posture footprints and crowding

- Keep footprint geometry as a **visual/planning layer** (per painpoints.md it
  does not feed combat resolution yet). Source the _proportions_ from FM 3-0
  Figure 6-1's echelon depth/frontage template (doctrinal baseline, qualified
  by terrain/mission) and use explicit constants in one rules module:
  - Defend: compact circle/oval whose area scales with echelon frontage/depth;
  - Attack: wedge along the axis of advance, base width ~frontage, depth
    ~2–3× the defend radius;
  - Screen: thin line perpendicular to the threat axis, width ~2–3× frontage,
    depth small;
  - Reserve: small compact area, low footprint cost.
- Mutual support (FM 3-0 paras 6-49–6-51): show a subtle link/overlap cue when
  two friendly footprints are within supporting distance; do not hard-block
  movement, warn in the inspector.
- Crowding/stacking: per-hex/hard-area stacking from Flashpoint/CMO practice —
  cap visible counters per cell, draw a stack with "bring to top" selection and
  an overstack warning (two formations in the same cell at Defend posture).
  Since neither FM 3-0 nor the Flashpoint manual gives numeric stacking/ZOC
  limits, keep crowding thresholds as **tunable scenario parameters** and label
  them as design choices, not doctrine. For ZOC-like effects, use the footprint
  footprint itself as the influence area and document it as an original rule.

### 3. March orders along the road network

- Model a March order as a **movement request** with: unit, route (MSR/ASR or
  auto-routed shortest path), start/clear times, priority, road space, pass
  time, and movement credit (ATP 4-16 paras 2-29, App. C).
- Compute the March corridor footprint from **road space** (column length +
  safety factor) and show pass time in the order card; corridor length along
  the road = road space, stylised buffer width along the road centreline.
  Snap endpoints to road nodes but validate detours (painpoints §3) by
  comparing route distance to straight-line distance.
- Route concurrency: two March orders overlapping the same road edge in the
  same time window produce a conflict badge; resolve by priority queue
  (movement credit) or reroute; show checkpoints/halt points as optional
  markers (ATP 4-16 distribution network design).
- Route status colours GREEN/AMBER/RED/BLACK driven by enemy contact, weather/
  ground state, bridge capacity/overhead, and recon (Table E-1). Use them on
  the road overlay and as March feasibility warnings.
- Use Flashpoint-style movement preferences (prefer roads / concealment /
  direct path; avoid contaminated areas) as toggles on the March order rather
  than separate postures.

### 4. River clipping and water obstacles

- Keep the fast half-plane clip for visual display (painpoints §3), but treat
  the river as an **operational obstacle**: a footprint intersecting a river
  gets clipped to the near bank and tagged `river-blocked`; crossing requires
  an explicit gap-crossing action (recon crossing site → assault crossing/
  bridging → bridgehead) using FM 3-34 fundamentals (surprise, preparation,
  flexible planning, traffic management, organization, speed) as prerequisites
  or risk modifiers.
- Bridges/fords are map features with capacity (MLC) and status; engineers can
  repair/clear a route (changing route status) or emplace assault bridging;
  LOC bridging replaces assault bridging over time (FM 3-34).
- For curved rivers and junctions, replace the single half-plane cut with a
  segment-by-segment side test or corridor subtraction only where it is cheap
  (few river segments near the footprint), and cache the result; annotate that
  this is our geometric approximation, not doctrine.

### 5. WEGO pulse and orders

- Adopt the Flashpoint loop in a web-friendly form: **Planning phase** (orders
  - SOP) → **Commit** → **Resolve pulse** (animated variable-duration slice
    with pause, shown as a timeline/command-cycle bar) → **SITREP/AAR panel**.
- Variable pulse length: make the next orders cycle depend on a per-side
  readiness/command metric (as in Flashpoint's command cycle graph) instead of
  fixed 24 equal turns; display "next orders cycle in N min" and an estimated
  enemy cycle (fog of war). If PsyOps hourly rounds stay authoritative, map
  each pulse to one or more combat rounds and record the mapping in the AAR.
- Order set for ground formations: Assault, Move Hasty, Move Deliberate,
  Screen, Hold/Defend, Rest & Resupply, Fallback/Scoot, Withdraw, plus
  Barrage/Suppression for fires, Engineering tasks, and an **Orders on Arrival**
  fallback state. Show order letters/icons on counters. Support waypoint
  editing and route preview before commit.
- SOP presets per formation: acceptable losses, fire discipline/engagement
  range, relocate-when trigger, movement preference, minefield/obstacle
  contact — reduces micromanagement and gives the scenario editor meaningful
  defaults.
- After-action report: combine a Flashpoint-style SITREP (spotted list with
  coordinates, cycle timeline) with FM 3-0's AAR learning framing (highlight
  decisions, mistakes, transitions and missed mutual support) and CMO's
  exportable message log + losses/expenditures + scoring breakdown. One AAR
  view should replace the duplicate after-action views noted in painpoints.

### 6. Scenario editor and unit database

- Borrow CMO's split: **unit/platform database** (searchable entries with
  import/export, side briefings, doctrine/ROE/EMCON-style defaults) and
  **scenario editor** with trigger→action events, reference points, exclusion/
  no-go zones, side briefings, scoring/VP locations (Flashpoint's fixed VP
  values), and validation checks (every event has trigger and action; every
  route/objective is reachable).
- Add MDO tabs/layers using the joint functions (C2, information, intelligence,
  fires, movement & manoeuvre, protection, sustainment) and JADO framing so
  ground, air, maritime, space, cyber and information effects are planned in
  one view (JP 3-0 App. D; FM 3-0).
- Squad/tactical view (the 2.5D scene): the sources reviewed are operational
  (Flashpoint, CMO) or capstone doctrine; they do not specify squad-level
  orders/UI. Use the same order vocabulary (Move/Assault/Screen/Hold/Fallback)
  and SOP badges for consistency; a dedicated tactical squad UI reference was
  not among the eight canonical candidates and remains an open item.

## Open items / unverified

- **JP 3-0 full text** (current Rev 1 and Appendix D) not retrieved: jcs.mil
  WAF 403 and JEL+ CAC/login. Obtain via official library/DoD account or an
  authenticated browser session to verify page-level citations.
- **APP-06 Edition E Version 2** full text not retrieved (NSO 403; DLA marks
  Amendment 2 Distribution C). Current symbol-code widths (30-char in E) come
  from secondary sources and milsymbol README; verify against E text via a
  national standardisation authority.
- **FM 3-0 Figure 6-1** numeric frontage/depth values are embedded in a
  drawing and were not text-extracted; read the figure in a browser/PDF viewer
  before hard-coding footprint sizes.
- **FM 3-34** detailed river-crossing phases reference ATP 3-90.4, which is not
  in the canonical list; add it if explicit assault/follow-on crossing phases
  are needed.
- **Flashpoint manual** had no "Zone of Control" term; explicit ZOC/stacking
  limits are our own design parameters, not doctrinal.
- Flashpoint Southern Storm is delisted (17 Nov 2026); use Cold War edition as
  the live series reference.

## Citation list (fetched and/or officially indexed on 2026-12-30)

1. NATO Standardization Office, STANAG 2019 Ed. 8 / APP-06 Ed. E record —
   https://nso.nato.int/nso/nsdd/main/standards/stanag-details/9441/EN
   (blocked-waf)
2. DLA ASSIST QuickSearch, APP-6 record —
   https://quicksearch.dla.mil/qsDocDetails.aspx?ident_number=275338
   (blocked-waf); STANAG 2019 record — ident_number=97629
3. APP-6(D) Joint Military Symbology, 16 Oct 2017 (archived PDF) —
   https://web.archive.org/web/20210621224739/https://litpolukrbrig.wp.mil.pl/u/APP-6D_JOINT_MILITARY_SYMBOLOGY._16_October_2017.pdf
   (archived)
4. milsymbol README/LICENSE — https://github.com/spatialillusions/milsymbol (open, MIT)
5. DLA ASSIST QuickSearch, MIL-STD-2525E Change 1 record —
   https://quicksearch.dla.mil/qsDocDetails.aspx?ident_number=114934
   (blocked-waf)
6. MIL-STD-2525E w/Change 1, 2 Mar 2025 (public PDF copy) —
   https://mildb.net/files/downloads/mil-std-2525-e.pdf (open)
7. mil-sym-java — https://github.com/missioncommand/mil-sym-java (open, Apache-2.0)
8. FM 3-0 Operations, 21 Mar 2025 —
   https://armypubs.army.mil/epubs/DR_pubs/DR_a/ARN43326-FM_3-0-000-WEB-1.pdf
   and https://armypubs.army.mil/ProductMaps/PubForm/Details.aspx?PUB_ID=1030750 (open)
9. JCS JP 3-0 Operations Series —
   https://www.jcs.mil/Doctrine/Joint-Doctrine-Pubs/3-0-Operations-Series/
   (blocked-waf); JEL+ record https://jdeis.js.mil/jdeis/index.jsp?pindex=27&pubId=932
   (login); USMC University library guide
   https://grc-usmcu.libguides.com/JADO/doctrine (open)
10. ATP 4-16 Movement Control, 25 Apr 2022 —
    https://armypubs.army.mil/epubs/DR_pubs/DR_a/ARN35225-ATP_4-16-000-WEB-1.pdf
    and https://armypubs.army.mil/ProductMaps/PubForm/Details.aspx?PUB_ID=1024777 (open)
11. FM 3-34 Engineer Operations, 16 Dec 2025 —
    https://armypubs.army.mil/epubs/DR_pubs/DR_a/ARN45471-FM_3-34-000-WEB-1.pdf
    and https://armypubs.army.mil/ProductMaps/PubForm/Details.aspx?PUB_ID=1032275 (open)
12. Flashpoint Campaigns: Cold War product page —
    https://www.matrixgames.com/game/flashpoint-campaigns-cold-war (open);
    Field Manual FCCW-01/R0, Game Operations, 5 Nov 2025 —
    https://ftp.matrixgames.com/pub/FlashpointCampaignsColdWar/FM01%20Game%20Operations.pdf (open);
    Southern Storm delisting notice —
    https://www.matrixgames.com/news/important-notice-flashpoint-campaigns-southern-storm-delisting (open)
13. Command: Modern Operations product page —
    https://www.matrixgames.com/game/command-modern-operations (open);
    game manual —
    https://ftp.matrixgames.com/pub/CommandModernOperations/CMO%20manual%20EBOOK.pdf (open);
    manual HTML — https://command.matrixgames.com/manual/03-introduction (open)

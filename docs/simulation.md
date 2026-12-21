# Chronicle simulation design

## Principles

1. **Deterministic or it didn't happen.** The engine contains no
   `Math.random()` and no clocks. Every draw comes from the world's own
   seeded RNG state, consumed in a fixed phase order. A seed plus a day
   count reproduces a world bit-for-bit — the test suite proves it with
   state hashes, including save→load→continue resumes.
2. **No storyteller.** Nobody decides "something interesting should
   happen". Events are recorded when thresholds cross: a granary falls
   below a month of food, tension crosses the war line, an oligarch's
   influence beats the incumbent's by 12%, a person believes another
   town is cheaper by enough to walk there.
3. **Act on beliefs, not truth.** People decide from what they believe
   grain costs and how safe a place is. Beliefs start wrong (distance
   adds error), update slowly through trade contact and shared polity,
   and go stale. Migration can therefore chase a rumour into a famine.
4. **Consequences feed back.** Every action lands in state that other
   systems read next tick. The interesting stories are the loops.
5. **Explainable scores.** Decisions are argmax over published weights
   (person traits, polity tension factors, edict scores). The UI shows
   its working; the engine keeps each notable's last decision in words.

## Time

One tick is one day. The calendar is 12 months × 30 days = 360 days:
Thawmoon, Seedmoon, Longday (Thaw), Highsun, Goldmoon, Stormmoon
(Highsun), Harvestmoon, Reapmoon, Ambermoon (Harvest), Frostmoon,
Darkmoon, Deepfrost (Deepfrost).

Social systems run monthly (tick % 30 == 0); ageing, death and new
notables yearly. Monthly aggregates are snapshotted into per-settlement
ledgers (`lastFlow`) and a world time series for the charts.

### Seasons

Four seasons of three months each, and they reach almost every system:

- **Harvest.** Daily grain production is multiplied by the season yield:
  Thaw 0.95, Highsun 1.55, Harvest 1.25, Deepfrost 0.30. Artisan goods
  get a small bonus in Highsun/Harvest (+5%) and a small penalty outside
  them (-5%). Oligarchs' private estate granaries fill with the same
  multiplier.
- **Disaster odds.** The daily disaster roll is 1.6× likelier in Highsun
  and 1.3× in Deepfrost, and the kind of disaster is season-weighted:
  drought (×2.2 Highsun, ×1.4 Harvest), flood (×2.0 Thaw, ×1.3 Highsun),
  blight (×1.6 Highsun, ×1.5 Harvest), epidemic (×1.4 Harvest, ×1.2
  Deepfrost), harsh winter (×2.5 Deepfrost), wildfire (×3.0 Highsun,
  ×1.8 Harvest). Earthquakes ignore the season.
- **Everything downstream follows the harvest.** Food stocks decide
  months of food, which set the grain price and trade; hunger drives
  migration, unrest and stability; and war planning reads months of food
  on hand. So Deepfrost is the season of empty granaries, dear grain,
  restless towns and exhausted armies, and Highsun the season of full
  barns and cheap bread.

## The world at founding

A seed grows: 3 polities (named oligarchic leagues/marches/charters),
9 settlements (3 per polity, biome-bent: plains/river forests grow food,
hills hold stone and ore), ~54 notable people (6 per settlement, one of
them an oligarch with land, a private granary, guild shares and loyal
militia), and per-polity relations (trade, trust, rivalry). Population,
food stocks, prices and beliefs are all derived from the same seed.

## Systems

### Environment

A slow climate index random-walks (mean-reverting) and loads the dice:
positive drift raises disaster odds and severity. Daily per-settlement
rolls can start droughts, floods, blights, epidemics or harsh winters
(biome-weighted, season-weighted), lasting 25–95+ days. Disasters cut
production by severity and, for epidemics, multiply deaths.

### Production, hunger, population

Daily: each settlement grows `pop × 0.92 × fertility × season × disaster
× labour` grain (war levies shave labour). Granaries cap at ~6 months;
the rest spoils. People eat 0.85 units/day; shortfall is starvation.
Births and deaths follow food security, with famine, epidemic and war
multipliers. Timber/stone/ore accumulate by endowment; artisan goods
sell into coin via infrastructure.

### Prices and trade

Grain price is a scarcity function of months-of-food on hand:
`3 / (0.15 + months)`, clamped 0.4–18 coin. Monthly, pairs of settlements
with a price ratio above 1.25 trade: the seller ships up to 30% (scaled by
distance logistics and inter-polity trust) of the smaller of surplus and
deficit. War blocks trade completely — blockades are a weapon. Merchants
earn commissions; cross-polity payments move treasuries; trade raises
the relation's trade intensity and teaches beliefs (below).

### Knowledge

Every notable carries a belief per settlement: believed grain price,
believed safety, confidence, last-updated tick. Home beliefs track
reality. Elsewhere, beliefs move toward truth only with contact: grain
caravans (45%/month), shared polity (18%), otherwise 5% drift toward the
polity average plus confidence decay. People act on beliefs — a town
famous for cheap grain keeps attracting migrants after its granaries fail.

### People: needs, traits, goals, bonds

Notables have skills (farming/trade/warfare/craft/admin), stable traits
(ambition/greed/compassion/caution, 0–1), wealth, health, popularity,
and sparse relationships (trust −1..1) seeded as kin at home and
allies/rivals among oligarchs. Monthly, needs (food/safety/income/status)
recompute from home conditions; the goal is derived from the worst need
or the best believed elsewhere.

The decision core (`explainPersonDecision`) scores every settlement:
food score from believed price, safety belief, income fit by role,
status, kin pull, minus distance and leaving costs — weights bent by
traits (caution raises safety weight and distance cost; greed raises
income; ambition raises status). Migration happens when the best place
beats home by a trait-scaled margin, with a monthly probability; each
moving notable drags a household cohort (capped at 4% of origin
population per month). The UI shows the same scores per resident.

### Oligarchs and councils

Oligarchs monthly pick their best-scoring act: **hoard** (buy grain into
the estate granary — popular in shortages, hated locally), **release**
(open the granary in a shortage — popularity and trust up), **fund
militia** (loyal spears; more likely in war or when a rival is stronger),
**speculate** (grain-route profits/losses), or **build** (infrastructure
or fortifications). Influence = land + wealth + loyal spears + popularity

- administrative skill. The council head is the most influential oligarch
  of the polity; challengers must beat the incumbent by 12% (hysteresis),
  and takeovers, deaths and estate break-ups are chronicled. On an
  oligarch's death the estate granary partly goes to the town, spears to
  the militia, land to surviving local oligarchs.

### Polities: taxes, reserves, edicts

Monthly: population taxes fill the treasury (goods sales add coin), and
the polity buys ~1.5% of a month's consumption from its own settlements'
granaries into a reserve. The council then picks an edict by score —
release_grain, raise_taxes, cut_taxes, levy_militia, fortify, invest,
amnesty, balanced — with hysteresis (the incumbent edict needs a 25% margin to
change). Scores read granaries, unrest, treasury, war and the ruler's
traits; the chosen edict's reason is stored and shown in the UI.

### Stability and unrest

Stability chases a target from food security, unrest, war, taxes and
infrastructure. Unrest chases hunger, **land concentration** (oligarch
estates breed resentment even in fat years), high taxes, war and
disasters. Above 78% unrest (with a 180-day cooldown) comes revolt: tax
cuts, legitimacy loss, ruler popularity crash, and the crowd seizes part
of the ruler's hoarded grain if he lives in that town.

### Warfare

Monthly, each peaceful pair's tension is scored: grain stress in both,
a fed polity eyeing a hungry neighbour, rivalry, distrust, military
opportunism (power ratio > 1.35), council-head ambition, border
proximity. Past 0.60 (with a monthly chance) the stronger side declares
war, citing the top factor. Battles compare military power —
militia × (skill) × **food logistics** × (defender fortification) — so
hungry armies lose. Each battle costs population and militia on both
sides, adds exhaustion, occasionally kills notable soldiers, and can
capture the border settlement outright (flipping its polity, wrecking
its stability, spiking rivalry). Wars end by exhaustion (>18%), by a
side dropping under ~2 weeks of food, by six years, or by total
conquest; the loser pays reparations and a year-long truce binds both.

### Players: the court

The simulation is bot-played, and a human can take a seat inside it without
changing that: a player is one more oligarch, seated through an account
(`world.players`). Joining either founds a new house (a generated notable with
an estate, granary, loyal spears and beliefs) or adopts a living magnate,
keeping their history. Bots keep scoring and acting for every other house and
every office the player does not hold.

Every oligarch holds a seat: a human's seat is `kind: "player"` and carries an
account; the rest are `kind: "bot"` seats (`accountId: "bot:<personId>"`) the
simulation drives. A person can take over any bot's magnate - the bot seat is
handed over, not duplicated - and leaving hands the house back as a bot seat.
Only human seats make a world shared or give a ruler's orders; bot seats are
part of the world itself.

- A seated oligarch replaces exactly one bot decision: their own monthly
  estate action (hoard, release, fund militia, speculate, build), chosen from
  the same menu the bot scores, through the same `applyOligarchAction` code.
- If their oligarch holds a council seal, they may give one council order a
  month: set an edict, enact or repeal a law, set tax, requisition grain,
  declare war or broker peace. Bots defer to a seated ruler's edicts and laws
  for a season (`playerHoldsReins`), and a newly enthroned player is not
  outbid for 180 days.
- Influence, popularity, purse, militia, succession, death and war apply to
  the player exactly as to the bots. A dead seat is retired; the account may
  take up an heir.
- Worlds with human seats are shared: the server owns the row, every action
  goes through an optimistic revision check (`mutateWorld`), and several
  players can hold seats in the same world while the background tick keeps it
  moving.

### Serving the real world: the bridge

The Chronicle is not only its own world - a real state can be linked to one of
its polities, and the simulation then speaks for that state's civilians:

- `chronicle_links` maps a state to `(worldSeed, polityId)`: one source per
  state, one state per polity. Links are written by
  `scripts/link-chronicle-state.ts`, never by the browser.
- `polityMood` (`sim/mood.ts`) turns the polity's observable state into a
  0-100 civilian mood with its influence factors: council legitimacy, street
  unrest, granaries, war, taxes and the ruler's standing.
- The `chronicle-tick` cron advances stored worlds and then refreshes one
  `state_moods` snapshot per linked state, so pages read a small row instead of
  deserializing a world.
- Regime stability counts that mood as one capped factor
  (`CHRONICLE_WEIGHT`, `CHRONICLE_CAP`), next to opinion, war crimes, wages and
  the rest.
- The state page shows the linked polity's mood breakdown and its seated
  council - bot seats and human seats - with each oligarch's company, court
  party and temperament.

### Recorded history

Threshold crossings are chronicled with date, category, actors and a
human-readable summary: disasters, grain fleets, edict changes, council
takeovers, revolts, migration waves, deaths, estate break-ups, war
declarations, battles, captures, treaties. History is capped at 5,000
entries in-world; the UI shows the latest 80, filterable.

## Feedback loops (the part that makes stories)

| Loop                    | Path                                                                                                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drought → war           | Drought cuts harvests → prices spike → trade drains surplus neighbours → fed polity eyes hungry one (+tension) → war → trade blocked, labour diverted → deeper hunger → exhaustion peace or conquest.                                           |
| Rumour migration        | Trader visits a cheap town → beliefs update → migrants walk there → origin loses labour (and tax base), destination gains mouths before granaries adjust → destination prices rise, but beliefs lag → overshoot.                                |
| Hoard → revolt          | Oligarch hoards in shortage (greed) → town food falls, unrest rises (land concentration compounds) → revolt seizes his grain, popularity and council influence collapse → rival releases grain to rise.                                         |
| War economy             | War → militia levies drain farm labour + oligarchs fund loyal spears → food falls → logistics factor cuts military power → battles turn → captures flip granaries to the winner → loser starves into peace.                                     |
| Councils rut, then snap | Edict hysteresis keeps policy stable for months → one bad ledger flips the edict (release grain / cut taxes) → legitimacy recovers or collapses → challenger oligarch crosses the 12% line → new ruler, new trait weights on every edict score. |
| Climate creep           | Positive climate drift loads disaster rolls → more drought years → reserves, migration and war all fire more often → the chronicle's later years read harsher than its first.                                                                   |

## Tuning notes (from probes)

These were measured, not guessed — long-run probes over several seeds:

- Production at 1.02× made every town permanently glutted (stocks pinned
  at cap, zero wars in 10 years). 0.92× with 6-month granaries and
  genuinely-paid reserve purchases gives seasonal hunger without
  guaranteed collapse.
- War tension threshold 0.72 never fired; 0.60 with the fed-vs-hungry
  factor produces wars in roughly a third of seeds within 10 years,
  others stay merchantile — variance is the point.
- Stability saturated at 92–96% until land concentration fed unrest;
  now fat years sit near 75–85% and hungry ones break.
- Total conquest is possible and handled (war ends, polity has no
  territory, and the monthly reckoning clears its council seal so no
  president outlives the state).

Probe harness: `bun` script importing `src/lib/sim`, stepping seeds
3,600 days and reporting wars/events/population — keep it in `/tmp`, it
is not part of the repo.

## Known limitations / next frontiers

- Notables are the decision layer; the mass population is aggregated
  into settlement flows (births/deaths/migration cohorts). A household
  layer would let inequality inside a town bite harder.
- Beliefs cover price and safety only; wage beliefs are proxied by
  infrastructure.
- Alliances/marriages between oligarch houses are relationships only —
  formalising dynasties (heirs, claims) is the natural next system.
- Trade is grain-only; timber/stone/ore/goods are stocks and coin
  sinks, not yet caravan cargo with their own prices.
- Memory is in-browser (localStorage) plus export/import; worlds with human seats live in the server database (shared, revision-locked), while solo worlds keep the browser copy as the fast path.

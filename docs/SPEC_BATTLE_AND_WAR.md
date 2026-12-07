# Spec: Battle & War System

> HoI4-inspired combat system with wars between states, tactical battles over regions, and unit management.

---

## Overview

Wars are declared between **states** (or their **blocs**). Within a war, individual **battles** take place in specific **regions**. Players deploy their **military units** into battles. Combat is resolved in automated **rounds** based on unit stats, terrain, and fortifications.

---

## Domain Model

### War

A war is a conflict between two states (and optionally their blocs).

| Field            | Type          | Notes                                                  |
| ---------------- | ------------- | ------------------------------------------------------ |
| `id`             | int PK        |                                                        |
| `attackerId`     | FK → states   | The state that declared war                            |
| `defenderId`     | FK → states   | The target state                                       |
| `attackerBlocId` | FK → blocs    | Optional — if attacker is in a bloc                    |
| `defenderBlocId` | FK → blocs    | Optional — if defender is in a bloc                    |
| `declaredBy`     | FK → accounts | The president who declared it                          |
| `status`         | enum          | `active`, `ended`                                      |
| `surrenderedBy`  | FK → states   | Which state surrendered (if any)                       |
| `exhaustion`     | int           | 0–100 war weariness, accrued hourly                    |
| `endedReason`    | enum          | `exhaustion`, `stalemate`, `capitulation`, `surrender` |
| `declaredAt`     | timestamp     |                                                        |
| `endedAt`        | timestamp     | Null while active                                      |

**Rules:**

- Only a **president** can declare war.
- Cannot declare war on your own state.
- Cannot declare war on a state in the **same bloc**.
- Only one active war between any two states at a time.
- Wars end via **surrender** (full or conditional), when all battles are resolved,
  or via the **war-resolution cron** (see below).

### War Resolution (cron)

Wars do not drag on forever. The hourly `/api/cron/wars` schedule runs
`resolveWars()` (`src/lib/server/services/military/war-resolution.service.ts`),
which looks for a way to end every active war, in this order:

1. **Surrender** — any `war_surrenders` row recorded for the war.
2. **Capitulation** — a side (or, in a bloc war, every state of its bloc) holds
   no regions left.
3. **Stalemate** — no battle activity for `WAR_CONFIG.STALEMATE_DAYS` (7) days.
4. **Exhaustion** — `wars.exhaustion` reached `WAR_CONFIG.EXHAUSTION_LIMIT`
   (100); the war ends in a white peace, borders unchanged.

Exhaustion accrues at `WAR_CONFIG.EXHAUSTION_PER_HOUR` (0.5) per hour of active
war and is shown as a bar on the war page. Ended wars record `endedReason` and
notify the citizens of both states.

| Field         | Type | Notes                                                  |
| ------------- | ---- | ------------------------------------------------------ |
| `exhaustion`  | int  | 0–100, accrued hourly                                  |
| `endedReason` | enum | `exhaustion`, `stalemate`, `capitulation`, `surrender` |

### Battle

A battle is a fight over a specific region within a war.

| Field               | Type          | Notes                                                                                                           |
| ------------------- | ------------- | --------------------------------------------------------------------------------------------------------------- |
| `id`                | int PK        |                                                                                                                 |
| `warId`             | FK → wars     | Parent war                                                                                                      |
| `regionId`          | FK → regions  | The contested region                                                                                            |
| `attackerStateId`   | FK → states   |                                                                                                                 |
| `defenderStateId`   | FK → states   | Owner of the region                                                                                             |
| `phase`             | enum          | `preparation` → `planning` → `active` → `ended`                                                                 |
| `terrain`           | enum          | `plains`, `forest`, `hills`, `mountain`, `urban`, `desert`, `jungle`, `lake`, `shore`, `city`, `town`, `fields` |
| `status`            | enum          | `ongoing`, `attacker_won`, `defender_won`                                                                       |
| `startedBy`         | FK → accounts |                                                                                                                 |
| `preparationEndsAt` | timestamp     | 24h after battle start                                                                                          |
| `startedAt`         | timestamp     |                                                                                                                 |
| `endedAt`           | timestamp     |                                                                                                                 |

### Battle Phases

```
┌─────────────┐    24h     ┌──────────┐    auto     ┌────────┐    victory   ┌───────┐
│ Preparation ├───────────→│ Planning ├────────────→│ Active ├────────────→│ Ended │
│  (join)     │            │ (bonus)  │             │(combat)│             │       │
└─────────────┘            └──────────┘             └────────┘             └───────┘
```

1. **Preparation** (24h) — Players assign units to the battle. No combat.
2. **Planning** — Planning bonus accumulates (+1% per hour, max 50%). Combat begins.
3. **Active** — Full combat with planning bonuses applied.
4. **Ended** — One side has no units with strength > 0.

### Battle Participant

Links a military unit to a battle.

| Field                 | Type               | Notes                        |
| --------------------- | ------------------ | ---------------------------- |
| `id`                  | int PK             |                              |
| `battleId`            | FK → battles       |                              |
| `unitId`              | FK → militaryUnits | Unique per battle            |
| `side`                | enum               | `attacker` or `defender`     |
| `currentStrength`     | int                | 0–100, starts at unit health |
| `currentOrganization` | int                | 0–100, starts at unit org    |
| `maxStrength`         | int                | 100                          |
| `damageTaken`         | int                | Cumulative                   |
| `damageDealt`         | int                | Cumulative                   |
| `isEngaged`           | bool               | True if within combat width  |
| `isExhausted`         | bool               | True if org < 20             |
| `destroyedAt`         | timestamp          | Set when strength = 0        |

### Battle Round

One tick of combat resolution.

| Field                  | Type | Notes                         |
| ---------------------- | ---- | ----------------------------- |
| `roundNumber`          | int  | Sequential per battle         |
| `attackerUnitsEngaged` | int  | Count                         |
| `defenderUnitsEngaged` | int  | Count                         |
| `attackerTotalDamage`  | int  | Raw damage dealt by attackers |
| `defenderTotalDamage`  | int  | Raw damage dealt by defenders |

### War Surrender

| Field           | Type          | Notes                  |
| --------------- | ------------- | ---------------------- |
| `warId`         | FK → wars     |                        |
| `stateId`       | FK → states   | The surrendering state |
| `surrenderType` | enum          | `full`, `conditional`  |
| `surrenderedBy` | FK → accounts |                        |
| `reason`        | text          |                        |

---

## Military Units

Units are trained by individual players and belong to them.

| Field                 | Type          | Notes                                          |
| --------------------- | ------------- | ---------------------------------------------- |
| `id`                  | int PK        |                                                |
| `name`                | text          | Auto-generated (e.g. "1st Infantry Battalion") |
| `ownerId`             | FK → accounts |                                                |
| `stateId`             | FK → states   | State at creation                              |
| `regionId`            | FK → regions  | Current location                               |
| `unitType`            | enum          | See unit types below                           |
| `organization`        | int           | 0–100                                          |
| `health`              | int           | 0–100 (= strength)                             |
| `supplyLevel`         | int           | 0–100                                          |
| `experience`          | int           | 0–100 (HoI4-style level, see below)            |
| `isTraining`          | bool          | Cannot fight while training                    |
| `trainingCompletesAt` | timestamp     |                                                |
| `isExercising`        | bool          | Cannot fight or train while exercising         |
| `exerciseCompletesAt` | timestamp     |                                                |

### Unit Types

| Type               | Attack | Defense | Combat Width | Training (h) | Currency Cost |
| ------------------ | ------ | ------- | ------------ | ------------ | ------------- |
| `infantry`         | 15     | 20      | 2            | 6            | 50,000        |
| `armor`            | 50     | 40      | 4            | 12           | 200,000       |
| `mechanized`       | 30     | 30      | 3            | 10           | 150,000       |
| `artillery`        | 40     | 15      | 3            | 8            | 100,000       |
| `air_defence`      | 25     | 25      | 2            | 10           | 175,000       |
| `marine`           | 28     | 24      | 2            | 10           | 90,000        |
| `paratrooper`      | 30     | 24      | 2            | 12           | 130,000       |
| `mountaineer`      | 24     | 30      | 2            | 10           | 110,000       |
| `commando`         | 54     | 26      | 1            | 16           | 260,000       |
| `fighter_squadron` | 60     | 35      | 4            | 16           | 300,000       |
| `bomber_squadron`  | 70     | 20      | 5            | 18           | 350,000       |

Each type also requires **resources** (iron, steel, gunpowder) and **products** (rifles, ammunition, vehicles, etc.) — see `military.config.ts` for exact costs.

### Special forces

Three elite land types share the division rules but each has a niche (`SPECIAL_FORCES` in `military.config.ts`):

- **Paratroopers** are air-inserted. On the attack side they may deploy from **any region of their state**, not only regions bordering the battle, when the state has air presence over the battle's Luftraum sector: an airgroup stationed in that sector with a ready aircraft, or an airbase in it. Without that, they deploy like ordinary land units. The rule lives in `battleSide`/`airdropClearance` and is enforced by `deployToBattle`.
- **Mountaineers** fight at ×1.35 in mountains, ×1.2 in hills, ×1.15 in jungle and ×1.1 in forest (×1 elsewhere).
- **Kommandoeinheit** (Kraken-inspired) has the highest attack in the game, the lowest combat width and expensive equipment. It may only be raised while the state is at war, and a state may field at most 8% of its land army as commandos (minimum 1, maximum 10). It also ignores half of an enemy's fortification protection.

**Marines** stay the amphibious assault infantry: they are land units that can be landed from the sea (naval amphibious assault) and fight at ×1.25 on shore terrain. There is no second marine type.

### Unit Name Generation

Auto-names use ordinal pattern: `1st Infantry Battalion`, `2nd Armored Battalion`, etc. If a number is already taken, it increments.

### Experience & Exercises

Units accumulate combat **experience** (0–100), inspired by HoI4 veterancy. Experience maps to a level that grants a combat effectiveness bonus:

| Level   | Experience | Combat Bonus |
| ------- | ---------- | ------------ |
| Recruit | 0–19       | +0%          |
| Trained | 20–39      | +5%          |
| Regular | 40–59      | +10%         |
| Veteran | 60–79      | +15%         |
| Elite   | 80–100     | +20%         |

**Gaining experience — Exercises.** A player can send an active (non-training, non-deployed) unit on an **exercise** from the `/training` page:

- The unit needs at least `MIN_ORG_TO_START` (30%) organization to begin.
- Starting an exercise charges an **equipment replacement cost** (a fraction — `EQUIPMENT_COST_FACTOR`, 15% — of the unit's build cost in currency + products) from the owner's inventory, representing gear worn out during drills.
- The exercise runs for `DURATION_HOURS` (8h). While exercising the unit cannot join battles or train.
- On completion the unit gains `EXPERIENCE_GAIN` (10) experience, and loses `ORG_COST` (25) organization and `SUPPLY_COST` (20) supply.
- Exercising alone cannot raise experience above `MAX_EXPERIENCE` (50, i.e. "Regular"). Reaching **Veteran**/**Elite** requires real combat.
- An exercise in progress can be cancelled, forfeiting the experience (equipment already spent is not refunded).

**Losing experience — Casualties.** When a unit takes casualties in a real battle, veterans are lost and replaced by green reinforcements, diluting experience. Each round, experience is reduced proportionally to the fraction of the unit destroyed:
`loss = floor(experience × (strengthLost / 100) × COMBAT_EXPERIENCE_LOSS_FACTOR)` (factor 0.8).

See `src/lib/config/game/exercise.config.ts` for constants and pure helpers.

---

## Combat Mechanics

### Combat Width

Each terrain type has a **max combat width**. Only units whose combined width fits within this limit are **engaged** in a round. Excess units wait in reserve.

| Terrain    | Combat Width |
| ---------- | ------------ |
| `plains`   | 90           |
| `forest`   | 84           |
| `hills`    | 80           |
| `mountain` | 75           |
| `urban`    | 96           |
| `desert`   | 90           |
| `jungle`   | 84           |
| `lake`     | 30           |
| `shore`    | 60           |
| `city`     | 40           |
| `town`     | 55           |
| `fields`   | 95           |

Units are selected for engagement by **earliest join time** (FIFO).

### Damage Resolution (per round)

1. **Attackers** deal damage = sum of `baseAttack` of engaged units, each scaled by the unit's experience combat modifier.
2. **Defenders** deal damage = sum of `baseDefense` of engaged units, each scaled by the unit's experience combat modifier.
3. **Fortification** reduces attacker damage by `min(50%, fortLevel × 2%)`; a Kommandoeinheit ignores half of that protection.
4. Damage is applied **sequentially** to engaged units (earliest first).
5. **Organization** loss = `damageTaken / 2`.
6. **Experience** loss = casualties dilute veterancy (see Experience & Exercises).
7. A unit with **strength = 0** is destroyed.

### Victory Conditions

- **Attacker wins**: All defender units at strength 0 → region ownership transfers to attacker state.
- **Defender wins**: All attacker units at strength 0 → region stays with defender.

### Joining a Battle

- **Defenders**: Must have residence **in the battle region** and be a citizen of the defending state.
- **Attackers**: Must have residence in a region that **borders the battle region** and be a citizen of the attacking state.
  Paratroopers may additionally be inserted from any region of the attacking state when it has air presence over the battle's Luftraum sector (see Special forces above).
- Units must: not be training, not exercising, health > 0, organization > 5, be in the correct region, not already in this battle.

---

## Routes

| Route                               | Purpose                                |
| ----------------------------------- | -------------------------------------- |
| `/battle/[id]`                      | Battle detail, join, execute rounds    |
| `/war/[id]`                         | War overview, battles list, surrenders |
| `/training`                         | Train new units, manage existing units |
| `/state/[id]` → `declareWar` action | Declare war (president only)           |

---

## Key Files

| File                                                            | Purpose                                                        |
| --------------------------------------------------------------- | -------------------------------------------------------------- |
| `src/lib/config/game/military.config.ts`                        | Unit templates (stats, costs)                                  |
| `src/lib/config/game/combat.config.ts`                          | Combat constants (widths, bonuses, thresholds)                 |
| `src/lib/config/game/exercise.config.ts`                        | Exercise & experience constants + pure helpers                 |
| `src/routes/(authenticated)/(dock)/battle/[id]/+page.server.ts` | Battle load + actions (join, combat rounds)                    |
| `src/routes/(authenticated)/(dock)/war/[id]/+page.server.ts`    | War detail loader                                              |
| `src/routes/(authenticated)/(dock)/training/+page.server.ts`    | Unit training + exercises (train, complete, disband, exercise) |

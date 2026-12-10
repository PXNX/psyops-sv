// src/lib/config/game/seasons.config.ts
// Rotating, fictional scenarios. They used to be a scoreboard layered on the
// persistent world; each one now also has its own small hex map that is played
// singleplayer after picking a side. Nothing here touches the main world.
//
// Pure data and pure functions only: the page imports this to draw the map,
// the server imports it to resolve turns.

import { hexDistance, hexKey, type Hex } from "./fleet.config";

export interface ScenarioSeason {
	id: string;
	name: string;
	tagline: string;
	blurb: string;
	/** Fictional framing — no real-world claim is made about any participant. */
	briefing: string;
	icon: string;
	featured?: boolean;
}

export const SCENARIO_SEASONS: ScenarioSeason[] = [
	{
		id: "putin_vs_west",
		name: "Putin vs. the West",
		tagline: "A fictional standoff across a divided continent",
		blurb:
			"Pick a side in an alternate-history confrontation between Moscow and the Western capitals. Diplomacy, sanctions and covert action count as much as tanks.",
		briefing:
			"A fictional scenario, not a claim about real events or people. The map is the game's world; the outcome is written entirely by the players.",
		icon: "🌍",
		featured: true
	},
	{
		id: "arctic_corridor",
		name: "Arctic Corridor",
		tagline: "The northern shipping race",
		blurb: "Ice, ports and rare earths. Keep the sea lanes open while rivals try to box you in from the north.",
		briefing: "An invented race for influence in a frozen frontier. No real-world route or territory is represented.",
		icon: "🧊"
	},
	{
		id: "silent_week",
		name: "The Silent Week",
		tagline: "A contest fought in the cables",
		blurb: "Seven days of darkness. Recon, intrusion and influence win more ground here than a battalion ever could.",
		briefing: "A fictional exercise in signal and deception, scored from the same operations you already run.",
		icon: "🕸️"
	}
];

export function isScenarioSeasonId(value: string): boolean {
	return SCENARIO_SEASONS.some((season) => season.id === value);
}

/** Points awarded for activity log kinds during a season. */
export const SEASON_SCORING: Record<string, number> = {
	production: 1,
	factory: 1,
	wage: 1,
	training: 2,
	event: 2,
	decoration: 3,
	spy: 4,
	cyber: 4,
	battle: 6
};

export function seasonPoints(kind: string): number {
	return SEASON_SCORING[kind] ?? 0;
}

// ── Scenario battle maps ────────────────────────────────────────────────────
// A scenario is a small, self-contained hex skirmish: two sides, a handful of
// units each, cities that change hands. It is singleplayer - the other side is
// run by the simple AI in `scenarioAiTurn` - and completely separate from the
// main world's states and regions.

export interface ScenarioSide {
	id: string;
	name: string;
	/** CSS colour used for the side's tiles, units and badges. */
	color: string;
	brief: string;
}

export type ScenarioTerrain = "plain" | "forest" | "hills" | "city" | "sea";

export interface ScenarioTile {
	q: number;
	r: number;
	terrain: ScenarioTerrain;
	/** City name, for city tiles. */
	name?: string;
	/** Starting owner of a city. */
	owner?: string;
}

export interface ScenarioUnitSpec {
	id: string;
	label: string;
	icon: string;
	attack: number;
	defence: number;
	/** Hexes per action. */
	move: number;
	hp: number;
}

export const SCENARIO_UNIT_SPECS: ScenarioUnitSpec[] = [
	{ id: "infantry", label: "Infantry", icon: "🪖", attack: 4, defence: 3, move: 2, hp: 10 },
	{ id: "armour", label: "Armour", icon: "🛡️", attack: 6, defence: 4, move: 3, hp: 12 },
	{ id: "artillery", label: "Artillery", icon: "💥", attack: 5, defence: 1, move: 1, hp: 8 }
];

export function scenarioUnitSpec(kind: string): ScenarioUnitSpec {
	return SCENARIO_UNIT_SPECS.find((unit) => unit.id === kind) ?? SCENARIO_UNIT_SPECS[0]!;
}

export interface ScenarioUnitStart {
	side: string;
	kind: string;
	q: number;
	r: number;
}

export interface ScenarioBattle {
	id: string;
	sides: ScenarioSide[];
	tiles: ScenarioTile[];
	units: ScenarioUnitStart[];
	objective: string;
}

/** Defence bonus of the terrain a unit stands on. */
export const SCENARIO_TERRAIN_DEFENCE: Record<ScenarioTerrain, number> = {
	plain: 0,
	forest: 1,
	hills: 2,
	city: 3,
	sea: 0
};

/** A rectangular axial map, all plains, with terrain and cities applied. */
function scenarioMap(
	cols: number,
	rows: number,
	options: {
		terrain?: Record<string, ScenarioTerrain>;
		cities?: { q: number; r: number; name: string; owner?: string }[];
	} = {}
): ScenarioTile[] {
	const tiles: ScenarioTile[] = [];
	const cities = new Map((options.cities ?? []).map((city) => [`${city.q},${city.r}`, city]));
	for (let r = 0; r < rows; r++) {
		for (let q = 0; q < cols; q++) {
			const key = `${q},${r}`;
			const city = cities.get(key);
			const terrain = city ? "city" : (options.terrain?.[key] ?? "plain");
			tiles.push({ q, r, terrain, ...(city ? { name: city.name, owner: city.owner } : {}) });
		}
	}
	return tiles;
}

const SIDE = (id: string, name: string, color: string, brief: string): ScenarioSide => ({ id, name, color, brief });

export const SCENARIO_BATTLES: Record<string, ScenarioBattle> = {
	putin_vs_west: {
		id: "putin_vs_west",
		objective: "Break the other coalition: the last side with units on the board wins.",
		sides: [
			SIDE("moscow", "Moscow Pact", "#e05252", "Short lines and heavy armour. Push west before the allies dig in."),
			SIDE("west", "Western Alliance", "#4f8ef7", "Longer supply lines, but more guns in reserve. Hold the cities.")
		],
		tiles: scenarioMap(8, 5, {
			terrain: {
				"0,0": "forest",
				"1,0": "forest",
				"3,2": "forest",
				"4,2": "forest",
				"5,1": "hills",
				"6,1": "hills",
				"2,3": "hills",
				"7,0": "sea",
				"7,1": "sea",
				"0,4": "sea",
				"1,4": "sea"
			},
			cities: [
				{ q: 1, r: 1, name: "Moskau", owner: "moscow" },
				{ q: 6, r: 3, name: "Brussels", owner: "west" },
				{ q: 4, r: 2, name: "Warsaw" }
			]
		}),
		units: [
			{ side: "moscow", kind: "armour", q: 2, r: 1 },
			{ side: "moscow", kind: "infantry", q: 2, r: 2 },
			{ side: "moscow", kind: "infantry", q: 1, r: 3 },
			{ side: "moscow", kind: "artillery", q: 3, r: 1 },
			{ side: "west", kind: "armour", q: 5, r: 3 },
			{ side: "west", kind: "infantry", q: 5, r: 2 },
			{ side: "west", kind: "infantry", q: 6, r: 2 },
			{ side: "west", kind: "artillery", q: 4, r: 4 }
		]
	},
	arctic_corridor: {
		id: "arctic_corridor",
		objective: "Control the corridor: the last side with units on the board wins.",
		sides: [
			SIDE("league", "Polar League", "#63c7d6", "Ice-hardened ports and the shortest route. Keep the corridor open."),
			SIDE("ports", "Free Ports", "#f2a93b", "Hired hulls and deep pockets. Cut the northern route.")
		],
		tiles: scenarioMap(7, 5, {
			terrain: {
				"0,0": "sea",
				"1,0": "sea",
				"2,0": "sea",
				"3,0": "sea",
				"4,0": "sea",
				"5,0": "sea",
				"6,0": "sea",
				"6,1": "sea",
				"6,4": "sea",
				"5,4": "sea",
				"1,1": "hills",
				"2,1": "hills",
				"3,3": "forest",
				"4,2": "forest",
				"3,2": "hills"
			},
			cities: [
				{ q: 1, r: 2, name: "Murmansk", owner: "league" },
				{ q: 5, r: 3, name: "Nuuk", owner: "ports" },
				{ q: 3, r: 2, name: "Svalbard" }
			]
		}),
		units: [
			{ side: "league", kind: "infantry", q: 1, r: 1 },
			{ side: "league", kind: "armour", q: 2, r: 2 },
			{ side: "league", kind: "infantry", q: 2, r: 3 },
			{ side: "league", kind: "artillery", q: 0, r: 2 },
			{ side: "ports", kind: "infantry", q: 5, r: 2 },
			{ side: "ports", kind: "armour", q: 4, r: 3 },
			{ side: "ports", kind: "infantry", q: 4, r: 4 },
			{ side: "ports", kind: "artillery", q: 6, r: 2 }
		]
	},
	silent_week: {
		id: "silent_week",
		objective: "Burn the other network: the last side with units on the board wins.",
		sides: [
			SIDE("agency", "Agency", "#8b7cf6", "Paid analysts and a paper trail. Move quietly, strike together."),
			SIDE("syndicate", "Syndicate", "#e05252", "Informants everywhere. Hit first and vanish.")
		],
		tiles: scenarioMap(6, 5, {
			terrain: {
				"0,0": "sea",
				"0,1": "sea",
				"5,4": "sea",
				"1,2": "forest",
				"2,1": "forest",
				"3,3": "hills",
				"2,4": "hills",
				"4,0": "hills"
			},
			cities: [
				{ q: 1, r: 2, name: "Lyon", owner: "agency" },
				{ q: 4, r: 2, name: "Zurich", owner: "syndicate" },
				{ q: 3, r: 4, name: "Prague" }
			]
		}),
		units: [
			{ side: "agency", kind: "infantry", q: 1, r: 1 },
			{ side: "agency", kind: "infantry", q: 2, r: 2 },
			{ side: "agency", kind: "armour", q: 0, r: 3 },
			{ side: "syndicate", kind: "infantry", q: 4, r: 1 },
			{ side: "syndicate", kind: "infantry", q: 3, r: 3 },
			{ side: "syndicate", kind: "armour", q: 5, r: 2 },
			{ side: "syndicate", kind: "artillery", q: 4, r: 3 }
		]
	}
};

export function scenarioBattleFor(seasonId: string): ScenarioBattle | undefined {
	return SCENARIO_BATTLES[seasonId];
}

// ── Difficulty ──────────────────────────────────────────────────────────────
// The difficulty gives the player or the AI a small combat edge; nothing else
// changes, so the same map stays fair.

export type ScenarioDifficultyId = "easy" | "normal" | "hard";

export interface ScenarioDifficulty {
	id: ScenarioDifficultyId;
	label: string;
	blurb: string;
	/** Combat modifiers for the side the player commands. */
	player: { attack: number; defence: number };
	/** Combat modifiers for the AI side. */
	ai: { attack: number; defence: number };
}

export const SCENARIO_DIFFICULTIES: ScenarioDifficulty[] = [
	{
		id: "easy",
		label: "Easy",
		blurb: "Your staff is sharper: +1 attack and defence for your side.",
		player: { attack: 1, defence: 1 },
		ai: { attack: 0, defence: 0 }
	},
	{
		id: "normal",
		label: "Normal",
		blurb: "Even terms on both sides.",
		player: { attack: 0, defence: 0 },
		ai: { attack: 0, defence: 0 }
	},
	{
		id: "hard",
		label: "Hard",
		blurb: "The scenario plays smarter: +1 attack and defence for the AI.",
		player: { attack: 0, defence: 0 },
		ai: { attack: 1, defence: 1 }
	}
];

export function scenarioDifficulty(id: string | undefined): ScenarioDifficulty {
	return SCENARIO_DIFFICULTIES.find((difficulty) => difficulty.id === id) ?? SCENARIO_DIFFICULTIES[1]!;
}

// ── Run state and rules ─────────────────────────────────────────────────────

export interface ScenarioUnitState {
	id: string;
	side: string;
	kind: string;
	q: number;
	r: number;
	hp: number;
	/** Has acted this turn. */
	acted: boolean;
}

export type ScenarioOutcome = "playing" | "won" | "lost";

export interface ScenarioRunState {
	/** The side the player commands. */
	side: string;
	difficulty: ScenarioDifficultyId;
	turn: number;
	outcome: ScenarioOutcome;
	/** City owners, hex key → side id. */
	owners: Record<string, string>;
	units: ScenarioUnitState[];
	log: string[];
}

const DIRECTIONS: readonly Hex[] = [
	{ q: 1, r: 0 },
	{ q: 1, r: -1 },
	{ q: 0, r: -1 },
	{ q: -1, r: 0 },
	{ q: -1, r: 1 },
	{ q: 0, r: 1 }
];

const clone = (state: ScenarioRunState): ScenarioRunState => ({
	...state,
	owners: { ...state.owners },
	units: state.units.map((unit) => ({ ...unit })),
	log: [...state.log]
});

export function scenarioSide(battle: ScenarioBattle, sideId: string): ScenarioSide | undefined {
	return battle.sides.find((side) => side.id === sideId);
}

export function scenarioTileAt(battle: ScenarioBattle, q: number, r: number): ScenarioTile | undefined {
	return battle.tiles.find((tile) => tile.q === q && tile.r === r);
}

export function scenarioUnitAt(state: ScenarioRunState, q: number, r: number): ScenarioUnitState | undefined {
	return state.units.find((unit) => unit.q === q && unit.r === r);
}

export function startScenarioRun(
	battle: ScenarioBattle,
	side: string,
	difficulty: ScenarioDifficultyId = "normal"
): ScenarioRunState {
	const units = battle.units.map((unit, i) => ({
		id: `${unit.side}-${i + 1}`,
		side: unit.side,
		kind: unit.kind,
		q: unit.q,
		r: unit.r,
		hp: scenarioUnitSpec(unit.kind).hp,
		acted: false
	}));
	const owners: Record<string, string> = {};
	for (const tile of battle.tiles) if (tile.owner) owners[hexKey(tile)] = tile.owner;
	const playerSide = scenarioSide(battle, side);
	return {
		side,
		difficulty,
		turn: 1,
		outcome: "playing",
		owners,
		units,
		log: [`Turn 1 · ${playerSide?.name ?? side} to move (${scenarioDifficulty(difficulty).label}).`]
	};
}

/** Tiles a unit can move to this turn (BFS over land, blocked by units). */
export function scenarioReachable(battle: ScenarioBattle, state: ScenarioRunState, unit: ScenarioUnitState): Hex[] {
	const spec = scenarioUnitSpec(unit.kind);
	const occupied = new Set(state.units.filter((u) => u.id !== unit.id).map((u) => hexKey(u)));
	const seen = new Set([hexKey(unit)]);
	const queue: (Hex & { d: number })[] = [{ q: unit.q, r: unit.r, d: 0 }];
	const out: Hex[] = [];
	while (queue.length) {
		const current = queue.shift()!;
		if (current.d >= spec.move) continue;
		for (const dir of DIRECTIONS) {
			const next = { q: current.q + dir.q, r: current.r + dir.r };
			const key = hexKey(next);
			if (seen.has(key)) continue;
			seen.add(key);
			const tile = scenarioTileAt(battle, next.q, next.r);
			if (!tile || tile.terrain === "sea" || occupied.has(key)) continue;
			out.push(next);
			queue.push({ ...next, d: current.d + 1 });
		}
	}
	return out;
}

export function scenarioTerrainDefence(battle: ScenarioBattle, q: number, r: number): number {
	const tile = scenarioTileAt(battle, q, r);
	return tile ? SCENARIO_TERRAIN_DEFENCE[tile.terrain] : 0;
}

export function scenarioAttackDamage(
	attacker: ScenarioUnitState,
	defender: ScenarioUnitState,
	terrainDefence: number,
	difficulty: ScenarioDifficultyId = "normal",
	playerSide?: string
): number {
	const a = scenarioUnitSpec(attacker.kind);
	const d = scenarioUnitSpec(defender.kind);
	const mods = scenarioDifficulty(difficulty);
	const attackerBonus = attacker.side === playerSide ? mods.player.attack : mods.ai.attack;
	const defenderBonus = defender.side === playerSide ? mods.player.defence : mods.ai.defence;
	return Math.max(1, a.attack + attackerBonus - Math.floor((d.defence + defenderBonus + terrainDefence) / 2));
}

/** Move a unit; returns the change as a log line, or an error string. */
export function applyScenarioMove(
	battle: ScenarioBattle,
	state: ScenarioRunState,
	unitId: string,
	q: number,
	r: number
): { state: ScenarioRunState; error?: string } {
	const next = clone(state);
	const unit = next.units.find((u) => u.id === unitId);
	if (!unit) return { state, error: "Unknown unit." };
	if (unit.acted) return { state, error: "That unit already acted this turn." };
	if (!scenarioReachable(battle, next, unit).some((hex) => hex.q === q && hex.r === r))
		return { state, error: "That hex is out of reach." };
	unit.q = q;
	unit.r = r;
	unit.acted = true;
	const tile = scenarioTileAt(battle, q, r);
	const key = hexKey({ q, r });
	if (tile?.terrain === "city" && next.owners[key] !== unit.side) {
		next.owners[key] = unit.side;
		next.log.push(`${scenarioSide(battle, unit.side)?.name ?? unit.side} took ${tile.name ?? "a city"}.`);
	}
	next.log.push(`${scenarioUnitSpec(unit.kind).label} moved to ${q},${r}.`);
	return { state: next };
}

export function applyScenarioAttack(
	battle: ScenarioBattle,
	state: ScenarioRunState,
	unitId: string,
	targetId: string
): { state: ScenarioRunState; error?: string } {
	const next = clone(state);
	const attacker = next.units.find((u) => u.id === unitId);
	const defender = next.units.find((u) => u.id === targetId);
	if (!attacker || !defender) return { state, error: "Unknown unit." };
	if (attacker.side === defender.side) return { state, error: "That is your own unit." };
	if (attacker.acted) return { state, error: "That unit already acted this turn." };
	if (hexDistance(attacker, defender) !== 1) return { state, error: "The target is not adjacent." };
	const damage = scenarioAttackDamage(
		attacker,
		defender,
		scenarioTerrainDefence(battle, defender.q, defender.r),
		next.difficulty,
		next.side
	);
	defender.hp -= damage;
	attacker.acted = true;
	const attackerName = scenarioSide(battle, attacker.side)?.name ?? attacker.side;
	const defenderName = scenarioSide(battle, defender.side)?.name ?? defender.side;
	if (defender.hp <= 0) {
		next.units = next.units.filter((u) => u.id !== defender.id);
		next.log.push(
			`${attackerName} destroyed a ${scenarioUnitSpec(defender.kind).label.toLowerCase()} (${defenderName}).`
		);
	} else {
		next.log.push(`${attackerName} hit a ${scenarioUnitSpec(defender.kind).label.toLowerCase()} for ${damage}.`);
	}
	next.outcome = scenarioOutcome(next);
	return { state: next };
}

export function scenarioOutcome(state: ScenarioRunState): ScenarioOutcome {
	const playerAlive = state.units.some((unit) => unit.side === state.side);
	const enemyAlive = state.units.some((unit) => unit.side !== state.side);
	if (!playerAlive) return "lost";
	if (!enemyAlive) return "won";
	return "playing";
}

/** One AI action per enemy unit: attack an adjacent enemy, else close in. */
export function scenarioAiTurn(battle: ScenarioBattle, state: ScenarioRunState): ScenarioRunState {
	let next = clone(state);
	const aiSide = next.units.find((unit) => unit.side !== next.side)?.side;
	if (aiSide) {
		for (let guard = 0; guard < 40; guard++) {
			const unit = next.units.find((u) => u.side === aiSide && !u.acted);
			if (!unit) break;
			const enemies = next.units.filter((u) => u.side !== aiSide);
			if (!enemies.length) break;
			const target = [...enemies].sort(
				(a, b) => hexDistance(unit, a) - hexDistance(unit, b) || a.id.localeCompare(b.id)
			)[0]!;
			if (hexDistance(unit, target) === 1) {
				next = applyScenarioAttack(battle, next, unit.id, target.id).state;
			} else {
				const reach = scenarioReachable(battle, next, unit);
				const best = reach.sort((a, b) => hexDistance(a, target) - hexDistance(b, target) || a.q - b.q || a.r - b.r)[0];
				if (best) next = applyScenarioMove(battle, next, unit.id, best.q, best.r).state;
				else next.units.find((u) => u.id === unit.id)!.acted = true;
			}
		}
	}
	next.units = next.units.map((unit) => ({ ...unit, acted: false }));
	next.turn += 1;
	next.outcome = scenarioOutcome(next);
	if (next.outcome === "playing") next.log.push(`Turn ${next.turn} · your move.`);
	return next;
}

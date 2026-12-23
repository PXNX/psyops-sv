// src/lib/config/game/duels.config.ts
// Head-to-head matches on the scenario maps. Movement and combat are the
// scenario rules; this adds what two people need: alternating turns, points
// for held cities, a clock, and a rating.
//
// Pure data and pure functions only, shared by the page and the server.
import { hexDistance } from "./fleet.config";
import {
	applyScenarioAttack,
	applyScenarioMove,
	SCENARIO_BATTLES,
	SCENARIO_SEASONS,
	scenarioAttackDamage,
	scenarioBattleFor,
	scenarioSide,
	scenarioTerrainDefence,
	type ScenarioBattle,
	type ScenarioRunState,
	type ScenarioUnitState,
	startScenarioRun
} from "./seasons.config";

export const DUEL = {
	/** Points that win the match at the end of a round. */
	POINTS_TO_WIN: 14,
	/** After this many rounds the points decide. */
	ROUNDS: 12,
	/** Turns in a row a player may miss before the match is lost. */
	MISSED_TURNS: 2,
	/** Seats one player can hold at once, open tables included. */
	SEATS: 6,
	/** An open table nobody joined is cleared away. */
	OPEN_HOURS: 48,
	/** Allowed for a command that was on its way when the clock ran out. */
	GRACE_MS: 1_500,
	RATING_START: 1_000,
	RATING_FLOOR: 100,
	RATING_K: 32,
	/** Rated matches a pair can play per day; more are for fun. */
	RATED_PER_PAIR: 3,
	LOG_LINES: 12,
	LADDER_SIZE: 10
} as const;

export interface DuelPace {
	seconds: number;
	label: string;
	hint: string;
}

export const DUEL_PACES: readonly DuelPace[] = [
	{ seconds: 90, label: "Blitz", hint: "90 seconds a turn" },
	{ seconds: 300, label: "Table", hint: "5 minutes a turn" },
	{ seconds: 86_400, label: "By post", hint: "A day per turn" }
];

export const duelPace = (seconds: number): DuelPace =>
	DUEL_PACES.find((pace) => pace.seconds === seconds) ?? DUEL_PACES[1]!;

export type DuelStatus = "open" | "active" | "finished" | "cancelled";
export type DuelEnd = "points" | "elimination" | "rounds" | "clock" | "resigned";

/** The last blow, so a page can show it land. */
export interface DuelBlow {
	unitId: string;
	targetId: string;
	/** Where the target stood; it may be gone from the board. */
	q: number;
	r: number;
	damage: number;
}

export interface DuelState extends ScenarioRunState {
	/** Points per side id. */
	points: Record<string, number>;
	/** Turns in a row each side let run out. */
	missed: Record<string, number>;
	blow: DuelBlow | null;
	/** Rating points that moved to the winner; null for an unrated match. */
	swing: number | null;
}

export type DuelCommand =
	| { do: "move"; unitId: string; q: number; r: number }
	| { do: "attack"; unitId: string; targetId: string }
	| { do: "end" };

/** What changes during a match. Sent whole with every live event. */
export interface DuelBoard {
	status: DuelStatus;
	state: DuelState;
	/** ISO time. */
	turnEndsAt: string | null;
	winnerId: string | null;
	endReason: DuelEnd | null;
	rematchId: number | null;
	revision: number;
}

export interface DuelSeat {
	id: string;
	name: string;
	logo: string | null;
	rating: number;
}

export interface DuelView extends DuelBoard {
	id: number;
	scenarioId: string;
	turnSeconds: number;
	hostSide: string;
	host: DuelSeat;
	guest: DuelSeat | null;
	invited: DuelSeat | null;
	createdAt: string;
}

export const DUEL_MAPS = SCENARIO_SEASONS.filter((season) => SCENARIO_BATTLES[season.id]).map((season) => ({
	id: season.id,
	name: season.name,
	battle: SCENARIO_BATTLES[season.id]!
}));

export const duelMapName = (scenarioId: string): string =>
	DUEL_MAPS.find((map) => map.id === scenarioId)?.name ?? "the skirmish table";

export const duelBattle = (scenarioId: string): ScenarioBattle | undefined => scenarioBattleFor(scenarioId);

export const otherSide = (battle: ScenarioBattle, side: string): string =>
	battle.sides.find((candidate) => candidate.id !== side)!.id;

const zero = (battle: ScenarioBattle) => Object.fromEntries(battle.sides.map((side) => [side.id, 0]));

export function startDuel(battle: ScenarioBattle): DuelState {
	const first = battle.sides[0]!;
	return {
		...startScenarioRun(battle, first.id),
		log: [`Round 1. ${first.name} to move.`],
		points: zero(battle),
		missed: zero(battle),
		blow: null,
		swing: null
	};
}

export const citiesHeld = (state: DuelState, side: string): number =>
	Object.values(state.owners).filter((owner) => owner === side).length;

const strength = (state: DuelState, side: string): number =>
	state.units.filter((unit) => unit.side === side).reduce((sum, unit) => sum + unit.hp, 0);

/** Enemies a unit can hit right now, with the damage it would do. */
export function duelTargets(
	battle: ScenarioBattle,
	state: ScenarioRunState,
	unit: ScenarioUnitState
): Map<string, number> {
	if (unit.acted) return new Map();
	return new Map(
		state.units
			.filter((enemy) => enemy.side !== unit.side && hexDistance(unit, enemy) === 1)
			.map((enemy) => [
				enemy.id,
				scenarioAttackDamage(
					unit,
					enemy,
					scenarioTerrainDefence(battle, enemy.q, enemy.r),
					state.difficulty,
					state.side
				)
			])
	);
}

export interface DuelVerdict {
	/** The winning side id, or null for a draw. */
	winner: string | null;
	reason: DuelEnd;
}

function ahead(state: DuelState, [a, b]: [string, string]): string | null {
	const lead = state.points[a]! - state.points[b]! || strength(state, a) - strength(state, b);
	return lead === 0 ? null : lead > 0 ? a : b;
}

/** Hand the board to the other side; a full round may decide the match. */
export function passTurn(battle: ScenarioBattle, state: DuelState): { state: DuelState; verdict: DuelVerdict | null } {
	const mover = state.side;
	const next = otherSide(battle, mover);
	const held = citiesHeld(state, mover);
	const roundOver = mover === battle.sides[1]!.id;
	const turn = state.turn + (roundOver ? 1 : 0);
	const points = { ...state.points, [mover]: state.points[mover]! + held };
	const passed: DuelState = {
		...state,
		side: next,
		turn,
		points,
		blow: null,
		units: state.units.map((unit) => ({ ...unit, acted: false })),
		log: [
			...state.log,
			`${scenarioSide(battle, mover)!.name} scores ${held} for held cities.`,
			...(turn <= DUEL.ROUNDS ? [`Round ${turn}. ${scenarioSide(battle, next)!.name} to move.`] : [])
		].slice(-DUEL.LOG_LINES)
	};
	const sides: [string, string] = [battle.sides[0]!.id, battle.sides[1]!.id];
	if (roundOver && sides.some((side) => points[side]! >= DUEL.POINTS_TO_WIN)) {
		return { state: passed, verdict: { winner: ahead(passed, sides), reason: "points" } };
	}
	if (turn > DUEL.ROUNDS) return { state: passed, verdict: { winner: ahead(passed, sides), reason: "rounds" } };
	return { state: passed, verdict: null };
}

/** Carry out one order for the side whose turn it is. */
export function playDuel(
	battle: ScenarioBattle,
	state: DuelState,
	command: DuelCommand
): { state: DuelState; verdict: DuelVerdict | null; error?: string } {
	const ready: DuelState = { ...state, missed: { ...state.missed, [state.side]: 0 }, blow: null };
	if (command.do === "end") return passTurn(battle, ready);

	const unit = state.units.find((candidate) => candidate.id === command.unitId);
	if (!unit || unit.side !== state.side) return { state, verdict: null, error: "That is not your unit." };
	const target = command.do === "attack" ? state.units.find((enemy) => enemy.id === command.targetId) : undefined;
	const result =
		command.do === "move"
			? applyScenarioMove(battle, ready, command.unitId, command.q, command.r)
			: applyScenarioAttack(battle, ready, command.unitId, command.targetId);
	if (result.error) return { state, verdict: null, error: result.error };

	// The scenario rules copy the state they are given, extra fields included.
	const next = result.state as DuelState;
	next.log = next.log.slice(-DUEL.LOG_LINES);
	next.outcome = "playing";
	if (target) {
		const left = next.units.find((enemy) => enemy.id === target.id)?.hp ?? 0;
		next.blow = { unitId: unit.id, targetId: target.id, q: target.q, r: target.r, damage: target.hp - left };
	}
	if (!next.units.some((candidate) => candidate.side !== state.side)) {
		return { state: next, verdict: { winner: state.side, reason: "elimination" } };
	}
	// Nothing left to order: the turn ends by itself.
	if (next.units.every((candidate) => candidate.side !== state.side || candidate.acted)) {
		const passed = passTurn(battle, next);
		return { ...passed, state: { ...passed.state, blow: next.blow } };
	}
	return { state: next, verdict: null };
}

/** The clock ran out: the turn is lost, and twice in a row loses the match. */
export function missTurn(battle: ScenarioBattle, state: DuelState): { state: DuelState; verdict: DuelVerdict | null } {
	const side = state.side;
	const missed = { ...state.missed, [side]: (state.missed[side] ?? 0) + 1 };
	const late: DuelState = {
		...state,
		missed,
		log: [...state.log, `${scenarioSide(battle, side)!.name} ran out of time.`]
	};
	if (missed[side]! >= DUEL.MISSED_TURNS) {
		return { state: late, verdict: { winner: otherSide(battle, side), reason: "clock" } };
	}
	return passTurn(battle, late);
}

/** Rating points the winner takes from the loser. */
export function ratingSwing(winner: number, loser: number): number {
	const expected = 1 / (1 + 10 ** ((loser - winner) / 400));
	return Math.max(1, Math.round(DUEL.RATING_K * (1 - expected)));
}

export function describeDuelEnd(reason: DuelEnd | null): string {
	switch (reason) {
		case "points":
			return "on points";
		case "elimination":
			return "by destroying every unit";
		case "rounds":
			return "on points after the last round";
		case "clock":
			return "on time";
		case "resigned":
			return "by resignation";
		default:
			return "";
	}
}

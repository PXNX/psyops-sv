// src/lib/utils/battle-replay.ts
//
// Deterministic model behind the battle replay animation. Given the stored
// per-round aggregates, it lays out every shot, its ballistic arc and its
// impact on a fixed timeline - so the replay looks the same on every render,
// scrubbing backwards is exact, and the canvas component only has to draw.
//
// Coordinates are normalized battlefield units: x runs 0 (attackers' side) to
// 1 (defenders' side), y runs 0 (top) to 1 (bottom), with the ground around
// GROUND_Y. Gravity is in normalized y per second squared.

export interface ReplayRound {
	number: number;
	attackerDamage: number;
	defenderDamage: number;
	attackersEngaged: number;
	defendersEngaged: number;
}

export type ReplaySide = "attacker" | "defender";

export interface Vec2 {
	x: number;
	y: number;
}

export interface ReplayShot {
	/** Firing side. The shell lands on the other side. */
	side: ReplaySide;
	round: number;
	/** Seconds from the start of the replay. */
	start: number;
	/** Seconds the shell is in the air. */
	flight: number;
	from: Vec2;
	to: Vec2;
	/** Share of the round's damage this shell carries, for the popup. */
	damage: number;
	/** 0..1; heavier volleys get thicker tracers and bigger impacts. */
	power: number;
}

export interface ReplayRoundSpan {
	round: number;
	start: number;
	end: number;
	attackerDamage: number;
	defenderDamage: number;
	attackersEngaged: number;
	defendersEngaged: number;
}

export interface ReplayScene {
	shots: ReplayShot[];
	spans: ReplayRoundSpan[];
	duration: number;
}

export const REPLAY_TIMING = {
	/** One round of the replay. */
	roundSeconds: 2.6,
	firstShotDelay: 0.3,
	shotWindow: 1.2,
	flight: 0.55,
	impactLife: 0.6,
	/** Quiet tail after the last round. */
	tail: 0.8,
	gravity: 1.4
} as const;

export const GROUND_Y = 0.68;
export const MAX_SHOTS_PER_SIDE = 8;

export interface ReplayTiming {
	roundSeconds: number;
	firstShotDelay: number;
	shotWindow: number;
	flight: number;
	impactLife: number;
	tail: number;
	gravity: number;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Small deterministic 32-bit hash (FNV-1a) over integers. */
export function hash32(...values: number[]): number {
	let h = 0x811c9dc5;
	for (const value of values) {
		h ^= value | 0;
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/** Seeded PRNG: the same seed always yields the same sequence in [0, 1). */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Shots drawn for a side: grows with the engaged units, hard-capped. */
export function shotsForSide(engaged: number): number {
	const n = Math.max(0, engaged);
	return Math.min(MAX_SHOTS_PER_SIDE, Math.max(1, Math.round(Math.sqrt(n) * 2)));
}

/**
 * Initial velocity that lands a projectile at `to` after `flight` seconds
 * under constant gravity: p(t) = from + v·t + ½·g·t².
 */
export function ballisticLaunch(from: Vec2, to: Vec2, flight: number, gravity: number): Vec2 {
	const t = Math.max(0.05, flight);
	return {
		x: (to.x - from.x) / t,
		y: (to.y - from.y) / t - 0.5 * gravity * t
	};
}

/** Position of a ballistic projectile at time `t` after launch. */
export function ballisticAt(from: Vec2, velocity: Vec2, t: number, gravity: number): Vec2 {
	return {
		x: from.x + velocity.x * t,
		y: from.y + velocity.y * t + 0.5 * gravity * t * t
	};
}

/** The enemy side of a firing side. */
export function opposingSide(side: ReplaySide): ReplaySide {
	return side === "attacker" ? "defender" : "attacker";
}

/** Build the whole replay up front: spans, shots, arcs and damage shares. */
export function buildReplayScene(
	rounds: readonly ReplayRound[],
	battleId: number,
	timing: ReplayTiming = REPLAY_TIMING
): ReplayScene {
	const ordered = [...rounds].sort((a, b) => a.number - b.number);
	const shots: ReplayShot[] = [];
	const spans: ReplayRoundSpan[] = [];

	ordered.forEach((round, index) => {
		const start = index * timing.roundSeconds;
		const end = start + timing.roundSeconds;
		spans.push({
			round: round.number,
			start,
			end,
			attackerDamage: round.attackerDamage,
			defenderDamage: round.defenderDamage,
			attackersEngaged: round.attackersEngaged,
			defendersEngaged: round.defendersEngaged
		});

		for (const side of ["attacker", "defender"] as const) {
			const rng = mulberry32(hash32(battleId, round.number, side === "attacker" ? 0x51ed : 0x7a11));
			const engaged = side === "attacker" ? round.attackersEngaged : round.defendersEngaged;
			const damage = side === "attacker" ? round.attackerDamage : round.defenderDamage;
			const count = shotsForSide(engaged);
			const power = clamp01(Math.sqrt(Math.max(0, engaged)) / 3);
			const home = side === "attacker" ? 0.16 : 0.84;
			const target = side === "attacker" ? 0.82 : 0.18;
			const whole = Math.max(0, Math.round(damage));
			const base = Math.floor(whole / count);
			const remainder = whole % count;

			for (let shot = 0; shot < count; shot++) {
				const fromY = GROUND_Y - 0.02 - rng() * 0.16;
				shots.push({
					side,
					round: round.number,
					start: start + timing.firstShotDelay + rng() * timing.shotWindow,
					flight: timing.flight * (0.82 + rng() * 0.36),
					from: { x: home + (rng() - 0.5) * 0.06, y: fromY },
					to: { x: target + (rng() - 0.5) * 0.12, y: GROUND_Y - 0.04 - rng() * 0.3 },
					// Remainder share so the popups sum to the round's total.
					damage: base + (shot < remainder ? 1 : 0),
					power
				});
			}
		}
	});

	const lastSpan = spans.at(-1);
	return {
		shots,
		spans,
		duration: lastSpan ? lastSpan.end + timing.tail : 0
	};
}

/** The round being played at time `t` (index into `scene.spans`), or -1. */
export function roundIndexAt(scene: ReplayScene, t: number): number {
	const spans = scene.spans;
	if (!spans.length || t < 0) return -1;
	for (let i = 0; i < spans.length; i++) {
		if (t < spans[i]!.end) return i;
	}
	return spans.length - 1;
}

/** Local progress 0..1 inside a round span. */
export function roundProgress(span: ReplayRoundSpan, t: number): number {
	const length = span.end - span.start;
	return length > 0 ? clamp01((t - span.start) / length) : 0;
}

/** Strength ratio per side at time `t` (1 = untouched). Damage drains in as
 *  each round plays, so the bars move with the shells rather than jumping. */
export function sideStrengthAt(scene: ReplayScene, t: number): { attacker: number; defender: number } {
	let takenByAttacker = 0;
	let takenByDefender = 0;
	for (const span of scene.spans) {
		if (span.start > t) break;
		const progress = roundProgress(span, t);
		takenByAttacker += span.defenderDamage * progress;
		takenByDefender += span.attackerDamage * progress;
	}
	const total = scene.spans.reduce((sum, span) => sum + span.attackerDamage + span.defenderDamage, 0);
	const baseline = Math.max(1, total);
	return {
		attacker: clamp01(1 - takenByAttacker / baseline),
		defender: clamp01(1 - takenByDefender / baseline)
	};
}

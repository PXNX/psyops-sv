// src/lib/utils/battle-replay.test.ts
// The replay is a pure function of the stored rounds plus the battle id: these
// checks pin determinism, the ballistic aim, the timeline and the damage split
// so the canvas can never disagree with the numbers in the round list.
import { describe, expect, it } from "@rstest/core";
import {
	MAX_SHOTS_PER_SIDE,
	REPLAY_TIMING,
	ballisticAt,
	ballisticLaunch,
	buildReplayScene,
	hash32,
	mulberry32,
	opposingSide,
	roundIndexAt,
	roundProgress,
	shotsForSide,
	sideStrengthAt,
	type ReplayRound
} from "./battle-replay.js";

const rounds: ReplayRound[] = [
	{ number: 1, attackerDamage: 15, defenderDamage: 10, attackersEngaged: 1, defendersEngaged: 1 },
	{ number: 2, attackerDamage: 20, defenderDamage: 5, attackersEngaged: 3, defendersEngaged: 2 },
	{ number: 3, attackerDamage: 7, defenderDamage: 12, attackersEngaged: 4, defendersEngaged: 2 }
];

describe("seeded randomness", () => {
	it("repeats the same sequence for the same seed", () => {
		const a = mulberry32(1234);
		const b = mulberry32(1234);
		const first = [a(), a(), a(), a()];
		expect([b(), b(), b(), b()]).toEqual(first);
	});

	it("stays inside [0, 1) and differs between seeds", () => {
		const a = mulberry32(1);
		const b = mulberry32(2);
		const values = Array.from({ length: 50 }, () => a());
		expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
		expect(values).not.toEqual(Array.from({ length: 50 }, () => b()));
	});

	it("hashes deterministically and separates inputs", () => {
		expect(hash32(1, 2, 3)).toBe(hash32(1, 2, 3));
		expect(hash32(1, 2, 3)).not.toBe(hash32(1, 2, 4));
	});
});

describe("shot budget", () => {
	it("draws at least one shot and caps heavy volleys", () => {
		expect(shotsForSide(0)).toBe(1);
		expect(shotsForSide(4)).toBe(4);
		expect(shotsForSide(10_000)).toBe(MAX_SHOTS_PER_SIDE);
	});

	it("never shrinks as more units engage", () => {
		for (let n = 0; n < 40; n++) expect(shotsForSide(n + 1)).toBeGreaterThanOrEqual(shotsForSide(n));
	});
});

describe("ballistics", () => {
	it("aims a shell so it lands on the target after the flight time", () => {
		const from = { x: 0.16, y: 0.6 };
		const to = { x: 0.82, y: 0.5 };
		const flight = 0.5;
		const velocity = ballisticLaunch(from, to, flight, REPLAY_TIMING.gravity);
		const landed = ballisticAt(from, velocity, flight, REPLAY_TIMING.gravity);
		expect(landed.x).toBeCloseTo(to.x, 10);
		expect(landed.y).toBeCloseTo(to.y, 10);
	});

	it("arcs above both ends halfway through", () => {
		const from = { x: 0, y: 0.6 };
		const to = { x: 1, y: 0.6 };
		const velocity = ballisticLaunch(from, to, 1, REPLAY_TIMING.gravity);
		const mid = ballisticAt(from, velocity, 0.5, REPLAY_TIMING.gravity);
		expect(mid.y).toBeLessThan(0.6);
		expect(mid.x).toBeCloseTo(0.5, 10);
	});
});

describe("replay scene", () => {
	it("is deterministic for the same battle and rounds", () => {
		expect(buildReplayScene(rounds, 7)).toEqual(buildReplayScene(rounds, 7));
	});

	it("changes with the battle id", () => {
		expect(buildReplayScene(rounds, 7).shots).not.toEqual(buildReplayScene(rounds, 8).shots);
	});

	it("lays rounds out in order and ends after the tail", () => {
		const scene = buildReplayScene(rounds, 7);
		expect(scene.spans.map((s) => s.round)).toEqual([1, 2, 3]);
		expect(scene.spans[0]!.start).toBe(0);
		expect(scene.spans[1]!.start).toBe(REPLAY_TIMING.roundSeconds);
		expect(scene.duration).toBeCloseTo(3 * REPLAY_TIMING.roundSeconds + REPLAY_TIMING.tail, 10);
	});

	it("splits each round's damage across its shells exactly", () => {
		const scene = buildReplayScene(rounds, 7);
		for (const span of scene.spans) {
			const round = rounds.find((r) => r.number === span.round)!;
			for (const side of ["attacker", "defender"] as const) {
				const total = scene.shots
					.filter((s) => s.round === span.round && s.side === side)
					.reduce((sum, s) => sum + s.damage, 0);
				expect(total).toBe(side === "attacker" ? round.attackerDamage : round.defenderDamage);
			}
		}
	});

	it("keeps every shot inside its round's window", () => {
		const scene = buildReplayScene(rounds, 7);
		for (const shot of scene.shots) {
			const span = scene.spans.find((s) => s.round === shot.round)!;
			expect(shot.start).toBeGreaterThanOrEqual(span.start);
			expect(shot.start + shot.flight).toBeLessThanOrEqual(span.end + REPLAY_TIMING.impactLife);
		}
	});

	it("handles an empty battle", () => {
		const scene = buildReplayScene([], 7);
		expect(scene.shots).toEqual([]);
		expect(scene.duration).toBe(0);
		expect(roundIndexAt(scene, 0)).toBe(-1);
	});
});

describe("timeline", () => {
	const scene = buildReplayScene(rounds, 7);

	it("finds the round at a time", () => {
		expect(roundIndexAt(scene, -1)).toBe(-1);
		expect(roundIndexAt(scene, 0)).toBe(0);
		expect(roundIndexAt(scene, REPLAY_TIMING.roundSeconds + 0.1)).toBe(1);
		expect(roundIndexAt(scene, scene.duration)).toBe(2);
	});

	it("clamps round progress", () => {
		const span = scene.spans[1]!;
		expect(roundProgress(span, span.start - 10)).toBe(0);
		expect(roundProgress(span, span.start + (span.end - span.start) / 2)).toBeCloseTo(0.5, 10);
		expect(roundProgress(span, span.end + 10)).toBe(1);
	});

	it("wears both sides down by the damage they took", () => {
		expect(sideStrengthAt(scene, 0)).toEqual({ attacker: 1, defender: 1 });
		const total = rounds.reduce((sum, r) => sum + r.attackerDamage + r.defenderDamage, 0);
		const takenByAttacker = rounds.reduce((sum, r) => sum + r.defenderDamage, 0);
		const takenByDefender = rounds.reduce((sum, r) => sum + r.attackerDamage, 0);
		const after = sideStrengthAt(scene, scene.duration);
		expect(after.attacker).toBeCloseTo(1 - takenByAttacker / total, 10);
		expect(after.defender).toBeCloseTo(1 - takenByDefender / total, 10);
	});
});

describe("sides", () => {
	it("faces each side against the other", () => {
		expect(opposingSide("attacker")).toBe("defender");
		expect(opposingSide("defender")).toBe("attacker");
	});
});

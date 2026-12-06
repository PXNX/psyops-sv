import { describe, expect, it } from "@rstest/core";
import { forecastBattle } from "./battle-forecast";

const rounds = (...pairs: [number, number][]) =>
	pairs.map(([attackerDamage, defenderDamage], i) => ({
		number: pairs.length - i,
		attackerDamage,
		defenderDamage
	}));

describe("battle forecast", () => {
	it("projects the attacker winning when they deal more damage", () => {
		const f = forecastBattle(rounds([100, 20], [110, 25], [90, 15]), 1000, 300);
		expect(f.projectedWinner).toBe("attacker");
		expect(f.roundsRemaining).toBe(3);
		expect(f.lead).toBe("attacker");
		expect(f.confidence).toBe("medium");
	});

	it("projects the defender winning when they deal more damage", () => {
		const f = forecastBattle(rounds([20, 100], [25, 110], [15, 90]), 300, 1000);
		expect(f.projectedWinner).toBe("defender");
		expect(f.lead).toBe("defender");
	});

	it("calls a near-even exchange a stalemate", () => {
		const f = forecastBattle(rounds([100, 100], [100, 100], [100, 100]), 1000, 1000);
		expect(f.projectedWinner).toBe("stalemate");
		expect(f.lead).toBe("even");
	});

	it("handles no rounds and one-sided damage without crashing", () => {
		const empty = forecastBattle([], 100, 100);
		expect(empty.projectedWinner).toBe("stalemate");
		expect(empty.roundsRemaining).toBeNull();
		expect(empty.confidence).toBe("low");
		const oneSided = forecastBattle(rounds([0, 50], [0, 50]), 100, 100);
		expect(oneSided.projectedWinner).toBe("defender");
		expect(oneSided.roundsToAttackerWin).toBeNull();
	});

	it("identifies the most lopsided recent round as the turning point", () => {
		const f = forecastBattle(rounds([20, 20], [200, 10], [30, 25]), 1000, 1000);
		expect(f.turningPoint?.number).toBe(2);
		expect(f.turningPoint?.side).toBe("attacker");
		expect(f.turningPoint?.swing).toBe(190);
	});

	it("uses at most the six newest rounds for the projection", () => {
		const f = forecastBattle(rounds([100, 100], [100, 100], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1]), 100, 100);
		expect(f.sampleSize).toBe(6);
		// 2 recent 100s + four older 1s, over the newest six rounds only.
		expect(f.avgAttackerDamage).toBe(34);
	});
});

import { describe, expect, it } from "@rstest/core";
import {
	COMMANDER_MAX_LEVEL,
	COMMANDER_XP_PER_LEVEL,
	commanderLevel,
	commanderModifiers,
	commanderProgress,
	corpsSummary,
	rollTraitCount,
	rollTraits
} from "../commander.config.js";

describe("commanders", () => {
	it("rolls between zero and three distinct traits", () => {
		for (let i = 0; i < 200; i++) {
			const traits = rollTraits();
			expect(traits.length).toBeGreaterThanOrEqual(0);
			expect(traits.length).toBeLessThanOrEqual(3);
			expect(new Set(traits).size).toBe(traits.length);
		}
		expect(rollTraitCount(() => 0)).toBe(0);
	});

	it("caps experience at ten levels and applies small bonuses", () => {
		expect(commanderLevel(0)).toBe(0);
		expect(commanderLevel(1000)).toBe(COMMANDER_MAX_LEVEL);
		const rookie = commanderModifiers([], 0);
		const veteran = commanderModifiers([], 1000);
		expect(veteran.attack).toBeGreaterThan(rookie.attack);
		expect(veteran.attack).toBeLessThan(1.2);
	});

	it("applies trait trade-offs, wounds and death", () => {
		const bold = commanderModifiers(["bold"]);
		expect(bold.attack).toBeGreaterThan(1);
		expect(bold.defense).toBeLessThan(1);
		const wounded = commanderModifiers(["bold"], 0, 30);
		expect(wounded.attack).toBeLessThan(bold.attack);
		const killed = commanderModifiers(["bold"], 0, 0, false);
		expect(killed).toEqual({ attack: 1, defense: 1, speed: 1, intel: 1 });
	});

	it("reports progress inside the current level", () => {
		expect(commanderProgress(0)).toEqual({ level: 0, into: 0, needed: COMMANDER_XP_PER_LEVEL, percent: 0 });
		expect(commanderProgress(250)).toEqual({
			level: 2,
			into: 50,
			needed: COMMANDER_XP_PER_LEVEL,
			percent: 50
		});
		expect(commanderProgress(COMMANDER_MAX_LEVEL * COMMANDER_XP_PER_LEVEL)).toEqual({
			level: COMMANDER_MAX_LEVEL,
			into: 0,
			needed: 0,
			percent: 100
		});
	});

	it("summarises the corps: living strength, average level and postings", () => {
		const summary = corpsSummary([
			{ experience: 0, health: 100, alive: true, assigned: true },
			{ experience: 250, health: 40, alive: true, assigned: false },
			{ experience: 500, health: 0, alive: false, assigned: false }
		]);
		expect(summary).toEqual({
			total: 3,
			alive: 2,
			averageLevel: 1,
			assigned: 1,
			unassigned: 1,
			wounded: 1,
			killed: 1
		});
		expect(corpsSummary([]).averageLevel).toBe(0);
	});
});

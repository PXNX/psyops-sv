import { describe, expect, it } from "@rstest/core";
import {
	COMMANDER_MAX_LEVEL,
	COMMANDER_MEDALS,
	COMMANDER_MEDAL_RULES,
	COMMANDER_RANKS,
	COMMANDER_XP_PER_LEVEL,
	commanderLevel,
	commanderMedalRibbon,
	commanderMedalsFor,
	commanderModifiers,
	commanderProgress,
	commanderPromotion,
	commanderRank,
	corpsSummary,
	nextCommanderRank,
	rollTraitCount,
	rollTraits,
	type CommanderMedalId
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

describe("commander ranks", () => {
	it("promotes exactly on the ladder thresholds and clamps outside them", () => {
		expect(commanderRank(0).id).toBe("lieutenant");
		expect(commanderRank(1).id).toBe("lieutenant");
		expect(commanderRank(2).id).toBe("captain");
		expect(commanderRank(3).id).toBe("captain");
		expect(commanderRank(4).id).toBe("major");
		expect(commanderRank(6).id).toBe("colonel");
		expect(commanderRank(8).id).toBe("brigadier");
		expect(commanderRank(10).id).toBe("general");
		expect(commanderRank(99).id).toBe("general");
		expect(commanderRank(-5).id).toBe("lieutenant");
	});

	it("is a gapless ladder from lieutenant to general", () => {
		for (let i = 1; i < COMMANDER_RANKS.length; i++) {
			expect(COMMANDER_RANKS[i]!.minLevel).toBeGreaterThan(COMMANDER_RANKS[i - 1]!.minLevel);
		}
		expect(nextCommanderRank(0)?.id).toBe("captain");
		expect(nextCommanderRank(9)?.id).toBe("general");
		expect(nextCommanderRank(10)).toBeNull();
	});

	it("measures promotion progress inside the current rank band", () => {
		expect(commanderPromotion(0)).toMatchObject({ rank: { id: "lieutenant" }, into: 0, needed: 200, percent: 0 });
		expect(commanderPromotion(150).percent).toBe(75);
		expect(commanderPromotion(200)).toMatchObject({ rank: { id: "captain" }, into: 0, needed: 200 });
		expect(commanderPromotion(COMMANDER_MAX_LEVEL * COMMANDER_XP_PER_LEVEL)).toMatchObject({
			percent: 100,
			next: null
		});
	});
});

describe("commander medals", () => {
	it("awards a cross for every victory and the laurel on the fifth", () => {
		expect(commanderMedalsFor({ outcome: "victory", victories: 1 })).toEqual(["victory"]);
		expect(commanderMedalsFor({ outcome: "victory", victories: 4 })).toEqual(["victory"]);
		expect(commanderMedalsFor({ outcome: "victory", victories: 5 })).toEqual(["victory", "laurel"]);
		expect(commanderMedalsFor({ outcome: "victory", victories: 6 })).toEqual(["victory"]);
	});

	it("honours a long defeat, a mission, a naval kill and a grave wound", () => {
		expect(commanderMedalsFor({ outcome: "defeat", rounds: 2 })).toEqual([]);
		expect(commanderMedalsFor({ outcome: "defeat", rounds: COMMANDER_MEDAL_RULES.steadfastRounds })).toEqual([
			"steadfast"
		]);
		expect(commanderMedalsFor({ missionSuccess: true })).toEqual(["covert"]);
		expect(commanderMedalsFor({ navalKill: true })).toEqual(["sea"]);
		expect(commanderMedalsFor({ healthAfterWound: 25 })).toEqual(["valor"]);
		expect(commanderMedalsFor({ healthAfterWound: 26 })).toEqual([]);
		expect(commanderMedalsFor({ healthAfterWound: 0 })).toEqual([]);
	});

	it("gives every decoration a ribbon gradient", () => {
		for (const id of Object.keys(COMMANDER_MEDALS) as CommanderMedalId[]) {
			expect(commanderMedalRibbon(id)).toContain("linear-gradient");
		}
	});
});

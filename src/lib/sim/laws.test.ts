import { describe, expect, test } from "@rstest/core";
import { LAW_DEFS, LAW_ORDER, type LawContext } from "./laws";

function context(overrides: Partial<LawContext> = {}): LawContext {
	return {
		avgMonths: 3,
		avgUnrest: 0.2,
		avgEducation: 0.5,
		avgBurden: 1,
		avgInfra: 0.5,
		avgFoodSecurity: 0.8,
		treasury: 3000,
		popTotal: 9000,
		atWar: false,
		threatened: false,
		rivalStronger: false,
		epidemicActive: false,
		wildfires: 0,
		deathShare: 0.001,
		hasNews: false,
		tradedRecently: false,
		printing: 0,
		manufacturing: 0,
		metallurgy: 0,
		greed: 0.5,
		compassion: 0.5,
		ambition: 0.5,
		caution: 0.5,
		...overrides
	};
}

describe("standing laws", () => {
	test("every ordered law has a definition that knows its own id", () => {
		for (const id of LAW_ORDER) expect(LAW_DEFS[id]?.id).toBe(id);
	});

	test("poor relief and road tolls are legislated", () => {
		expect(LAW_ORDER).toContain("poor_relief");
		expect(LAW_ORDER).toContain("road_tolls");
	});

	test("the fire brigade answers frequent wildfires and unrest", () => {
		expect(LAW_ORDER).toContain("fire_brigade");
		const calm = LAW_DEFS.fire_brigade.score(context());
		const burning = LAW_DEFS.fire_brigade.score(context({ wildfires: 5, avgUnrest: 0.5 }));
		expect(burning).toBeGreaterThan(calm);
		// A burning polity clears the ministry's enactment threshold...
		expect(burning).toBeGreaterThan(0.72);
		// ...while a quiet one never legislates it.
		expect(calm).toBeLessThan(0.72);
	});
});

import { describe, expect, it } from "@rstest/core";
import { orderWarsForSide, warInvolvesSide, warSideFor } from "../war.config.js";

const side = { stateId: 1, blocId: 9, stateIds: [1, 2, 3] };
const war = (overrides: Partial<Parameters<typeof warSideFor>[0]> = {}) => ({
	attackerId: 10,
	defenderId: 20,
	attackerBlocId: null,
	defenderBlocId: null,
	...overrides
});

describe("war list helpers", () => {
	it("recognises a viewer's state and bloc on either side", () => {
		expect(warSideFor(war({ attackerId: 1 }), side)).toBe("attacker");
		expect(warSideFor(war({ defenderId: 2 }), side)).toBe("defender");
		expect(warSideFor(war({ defenderBlocId: 9 }), side)).toBe("defender");
		expect(warSideFor(war(), side)).toBeNull();
		expect(warInvolvesSide(war({ attackerBlocId: 9 }), side)).toBe(true);
	});

	it("puts the viewer's wars first and keeps the rest newest first", () => {
		const wars = [
			{ id: 1, ...war(), declaredAt: "2026-01-03T00:00:00Z" },
			{ id: 2, ...war({ defenderId: 1 }), declaredAt: "2026-01-01T00:00:00Z" },
			{ id: 3, ...war({ attackerId: 30, defenderId: 40 }), declaredAt: "2026-01-05T00:00:00Z" },
			{ id: 4, ...war({ attackerBlocId: 9 }), declaredAt: "2026-01-02T00:00:00Z" }
		];
		expect(orderWarsForSide(wars, side).map((w) => w.id)).toEqual([4, 2, 3, 1]);
		expect(orderWarsForSide(wars, null).map((w) => w.id)).toEqual([1, 2, 3, 4]);
	});
});

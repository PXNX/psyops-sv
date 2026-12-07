// Rest recovery and reinforcement costs: the pure rules behind the
// sustainment loop (combat.config.ts SUSTAINMENT, military.config.ts REINFORCE).
import { describe, expect, it } from "@rstest/core";
import { SUSTAINMENT, recoveryGain, restedUnit } from "../combat.config";
import { REINFORCE, reinforceCost } from "../military.config";

const HEALTHY = { organization: 40, health: 50, supplyLevel: 100 };

describe("rest recovery", () => {
	it("recovers a slice of every meter per tick at home", () => {
		const gain = recoveryGain(HEALTHY);
		expect(gain.organization).toBe(3); // 10/day × 6h
		expect(gain.health).toBe(1); // 5/day × 6h
		expect(gain.supplyLevel).toBe(8); // 30/day × 6h
	});

	it("recovers a full day's worth over 24 hours", () => {
		const gain = recoveryGain(HEALTHY, { hours: 24 });
		expect(gain.organization).toBe(SUSTAINMENT.ORG_PER_DAY);
		expect(gain.health).toBe(SUSTAINMENT.STRENGTH_PER_DAY);
		expect(gain.supplyLevel).toBe(SUSTAINMENT.SUPPLY_PER_DAY);
	});

	it("is slower abroad and when supply runs low", () => {
		const abroad = recoveryGain(HEALTHY, { foreign: true });
		expect(abroad.organization).toBe(1);
		expect(abroad.supplyLevel).toBe(4);

		const starving = recoveryGain({ ...HEALTHY, supplyLevel: SUSTAINMENT.LOW_SUPPLY_THRESHOLD - 1 });
		expect(starving.organization).toBe(1);
	});

	it("cannot regain strength with an empty magazine", () => {
		expect(recoveryGain({ ...HEALTHY, supplyLevel: 0 }).health).toBe(0);
	});

	it("credits nothing for no elapsed time", () => {
		expect(recoveryGain(HEALTHY, { hours: 0 })).toEqual({ organization: 0, health: 0, supplyLevel: 0 });
	});

	it("caps every meter at 100", () => {
		const rested = restedUnit({ organization: 99, health: 99, supplyLevel: 99 });
		expect(rested).toEqual({ organization: 100, health: 100, supplyLevel: 100 });
	});
});

describe("reinforcement cost", () => {
	it("is free for a unit at full strength", () => {
		const cost = reinforceCost("infantry", REINFORCE.TARGET_HEALTH);
		expect(cost.health).toBe(0);
		expect(cost.currency).toBe(0);
		expect(cost.manpower).toBe(0);
	});

	it("scales with the strength missing", () => {
		const half = reinforceCost("infantry", 50);
		const full = reinforceCost("infantry", 0);
		expect(half.health).toBe(50);
		expect(half.currency).toBe(12_500); // 50% of 50 000 × half the build cost
		expect(half.manpower).toBe(2_000); // 8 000 recruits × 50% × half
		expect(half.products.rifles).toBe(125);
		expect(half.products.ammunition).toBe(250);
		expect(full.currency).toBe(25_000);
		expect(full.manpower).toBe(4_000);
	});

	it("costs more for heavier equipment", () => {
		expect(reinforceCost("armor", 0).currency).toBeGreaterThan(reinforceCost("infantry", 0).currency);
		expect(reinforceCost("armor", 0).products.vehicles).toBeGreaterThan(0);
	});

	it("has no template for an unknown unit", () => {
		expect(reinforceCost("unknown", 10)).toEqual({
			health: 0,
			manpower: 0,
			currency: 0,
			resources: { iron: 0, steel: 0, gunpowder: 0 },
			products: { rifles: 0, ammunition: 0, artillery: 0, vehicles: 0, explosives: 0 }
		});
	});
});

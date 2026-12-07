// Modernization rules (military.config.ts, UPGRADE): which templates a unit
// may become, what the conversion costs and how experience survives it.
import { describe, expect, it } from "@rstest/core";
import { MILITARY_UNIT_TEMPLATES } from "../military.config";
import { UPGRADE, canUpgrade, upgradeCost, upgradeTargets, upgradedExperience } from "../military.config";

describe("modernization paths", () => {
	it("follows the land line infantry → mechanized → armour", () => {
		expect(upgradeTargets("infantry")).toContain("mechanized");
		expect(upgradeTargets("mechanized")).toEqual(["armor"]);
		expect(canUpgrade("infantry", "mechanized")).toBe(true);
		expect(canUpgrade("mechanized", "armor")).toBe(true);
		expect(canUpgrade("armor", "mechanized")).toBe(false); // no downgrades
	});

	it("offers a support branch and marine training", () => {
		expect(upgradeTargets("infantry")).toContain("artillery");
		expect(upgradeTargets("infantry")).toContain("marine");
		expect(upgradeTargets("marine")).toContain("mechanized");
	});

	it("lets air squadrons re-role between aircraft", () => {
		expect(upgradeTargets("fighter_squadron")).toEqual(["fighterjet", "close_air_support"]);
		expect(upgradeTargets("bomber_squadron")).toEqual(["bomber", "naval_bomber"]);
		expect(upgradeTargets("helicopter")).toEqual(["close_air_support"]);
	});

	it("never modernizes ships", () => {
		for (const template of Object.values(MILITARY_UNIT_TEMPLATES)) {
			if (template.domain !== "sea") continue;
			expect(upgradeTargets(template.unitType)).toEqual([]);
		}
		expect(canUpgrade("frigate", "submarine")).toBe(false);
		expect(upgradeCost("frigate", "submarine", 100)).toBeNull();
	});

	it("rejects unknown, same and cross-domain targets", () => {
		expect(upgradeTargets("unknown")).toEqual([]);
		expect(canUpgrade("infantry", "infantry")).toBe(false);
		expect(canUpgrade("infantry", "fighterjet")).toBe(false);
		expect(upgradeCost("infantry", "infantry", 100)).toBeNull();
		expect(upgradeCost("unknown", "infantry", 100)).toBeNull();
	});
});

describe("modernization cost", () => {
	it("charges the template gap at full strength", () => {
		const cost = upgradeCost("infantry", "mechanized", 100)!;
		expect(cost).toMatchObject({
			from: "infantry",
			to: "mechanized",
			health: 100,
			retrainingHours: 5, // half of the 10h target training
			currency: 75_000, // (150 000 − 50 000) × 0.75
			resources: { iron: 75, steel: 188, gunpowder: 38 },
			products: { rifles: 0, ammunition: 375, artillery: 0, vehicles: 23, explosives: 19 }
		});
	});

	it("costs more for a battered unit: less old equipment to trade in", () => {
		const full = upgradeCost("infantry", "mechanized", 100)!;
		const half = upgradeCost("infantry", "mechanized", 50)!;
		expect(half.currency).toBe(93_750); // (150 000 − 25 000) × 0.75
		expect(half.currency).toBeGreaterThan(full.currency);
		expect(half.resources.steel).toBe(207); // (300 − 25) × 0.75
		expect(half.products.ammunition).toBe(750);
	});

	it("never asks for negative equipment when the old template had more", () => {
		// Infantry carries more rifles than mechanized infantry does.
		expect(upgradeCost("infantry", "mechanized", 100)!.products.rifles).toBe(0);
		// Marines carry more explosives than mechanized infantry.
		expect(upgradeCost("marine", "mechanized", 100)!.products.explosives).toBe(0);
	});

	it("scales the retraining with the target's training time", () => {
		expect(upgradeCost("mechanized", "armor", 100)!.retrainingHours).toBe(6); // 12h × 0.5
		expect(upgradeCost("fighter_squadron", "fighterjet", 100)!.retrainingHours).toBe(9); // 18h × 0.5
	});

	it("keeps every price non-negative, even at zero strength", () => {
		const cost = upgradeCost("infantry", "mechanized", 0)!;
		expect(cost.currency).toBe(112_500); // 150 000 × 0.75
		for (const amount of [cost.currency, ...Object.values(cost.resources), ...Object.values(cost.products)]) {
			expect(amount).toBeGreaterThanOrEqual(0);
		}
	});
});

describe("experience after modernization", () => {
	it("is diluted by retraining instead of kept whole", () => {
		expect(upgradedExperience(0)).toBe(0);
		expect(upgradedExperience(40)).toBe(28); // 40 × 0.7
		expect(upgradedExperience(40)).toBeLessThan(40);
		expect(upgradedExperience(100)).toBe(70);
	});

	it("rounds down and never passes the cap", () => {
		expect(upgradedExperience(41)).toBe(28); // 28.7 → 28
		expect(upgradedExperience(150)).toBe(UPGRADE.MAX_EXPERIENCE);
		expect(upgradedExperience(-10)).toBe(0);
	});
});

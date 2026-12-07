// Pure config tests for military industry: the plants, their bonus maths and
// the gates for the heaviest formations. No database.
import { describe, expect, it } from "@rstest/core";
import {
	EMPTY_MILITARY_INDUSTRY,
	MILITARY_INDUSTRY,
	MILITARY_INDUSTRY_BONUS,
	MILITARY_INDUSTRY_FACTORY_TYPES,
	MILITARY_INDUSTRY_SPECIAL,
	MILITARY_UNIT_TEMPLATES,
	adjustUnitIndustry,
	ammunitionSupplyFactor,
	equipmentForFactory,
	factoryCreationCost,
	militaryIndustryBonus,
	militaryIndustryBranchForUnit,
	militaryIndustryCounts,
	militaryIndustryGate,
	militaryIndustryPlant,
	missileDefenceBonus,
	radarCoverageBonus,
	shipIndustryGate,
	supplyDemand
} from "#lib/config/index.js";

const base = (...types: string[]) => militaryIndustryCounts(types);

describe("military industry plants", () => {
	it("maps each new factory type to a plant with an existing output", () => {
		for (const type of MILITARY_INDUSTRY_FACTORY_TYPES) {
			const plant = militaryIndustryPlant(type);
			expect(plant?.factoryType).toBe(type);
			expect(plant?.outputs.length).toBeGreaterThan(0);
			expect(plant?.energyDraw).toBeGreaterThan(0);
			expect(plant?.maxWorkers).toBeGreaterThan(0);
			expect(factoryCreationCost(type)).toBeGreaterThan(factoryCreationCost("mine"));
		}
		expect(militaryIndustryPlant("mine")).toBeNull();
	});

	it("asks the heavy works for more tools than a mine", () => {
		expect(equipmentForFactory("dockyard").machine_tools).toBeGreaterThan(equipmentForFactory("mine").machine_tools);
		expect(equipmentForFactory("aviation_plant").fab_equipment).toBeGreaterThan(0);
		expect(equipmentForFactory("heavy_vehicle_plant").fab_equipment).toBeUndefined();
		expect(equipmentForFactory("missile_plant").fab_equipment).toBeGreaterThan(0);
		expect(equipmentForFactory("ammunition_plant").machine_tools).toBeGreaterThan(
			equipmentForFactory("mine").machine_tools
		);
	});

	it("counts plants by type and ignores ordinary factories", () => {
		const counts = base("dockyard", "dockyard", "aviation_plant", "missile_plant", "radar_plant", "mine", "refinery");
		expect(counts.dockyard).toBe(2);
		expect(counts.aviation_plant).toBe(1);
		expect(counts.heavy_vehicle_plant).toBe(0);
		expect(counts.missile_plant).toBe(1);
		expect(counts.radar_plant).toBe(1);
		expect(counts.ammunition_plant).toBe(0);
	});

	it("draws more supply than an ordinary factory", () => {
		expect(supplyDemand([], ["dockyard"])).toBeGreaterThan(supplyDemand([], ["armaments"]));
		expect(supplyDemand([], ["aviation_plant"])).toBeGreaterThan(supplyDemand([], ["dockyard"]));
		expect(supplyDemand([], ["missile_plant"])).toBeGreaterThan(supplyDemand([], ["ammunition_plant"]));
	});
});

describe("plant-specific effects", () => {
	it("cuts ammunition and artillery cost with ammunition plants, up to the cap", () => {
		expect(ammunitionSupplyFactor(base("ammunition_plant"))).toBe(
			1 - MILITARY_INDUSTRY_SPECIAL.AMMUNITION_COST_PER_PLANT
		);
		const capped = ammunitionSupplyFactor(
			base("ammunition_plant", "ammunition_plant", "ammunition_plant", "ammunition_plant")
		);
		expect(capped).toBe(
			1 - MILITARY_INDUSTRY_SPECIAL.AMMUNITION_MAX_PLANTS * MILITARY_INDUSTRY_SPECIAL.AMMUNITION_COST_PER_PLANT
		);
		const infantry = adjustUnitIndustry(MILITARY_UNIT_TEMPLATES.infantry, base("ammunition_plant"));
		expect(infantry.template.ammunitionCost ?? 0).toBeLessThan(MILITARY_UNIT_TEMPLATES.infantry.ammunitionCost ?? 0);
	});

	it("adds radar coverage and missile defence, capped", () => {
		expect(radarCoverageBonus(base("radar_plant"))).toBe(MILITARY_INDUSTRY_SPECIAL.RADAR_PER_PLANT);
		expect(radarCoverageBonus(base("radar_plant", "radar_plant", "radar_plant", "radar_plant"))).toBe(
			MILITARY_INDUSTRY_SPECIAL.RADAR_MAX_PLANTS * MILITARY_INDUSTRY_SPECIAL.RADAR_PER_PLANT
		);
		expect(missileDefenceBonus(base("missile_plant"))).toBe(MILITARY_INDUSTRY_SPECIAL.MISSILE_DEFENCE_PER_PLANT);
		expect(missileDefenceBonus(base("missile_plant", "missile_plant", "missile_plant", "missile_plant"))).toBe(
			MILITARY_INDUSTRY_SPECIAL.MISSILE_DEFENCE_MAX_PLANTS * MILITARY_INDUSTRY_SPECIAL.MISSILE_DEFENCE_PER_PLANT
		);
	});
});

describe("military industry bonus", () => {
	it("grows per plant and caps at MAX_PLANTS", () => {
		const one = militaryIndustryBonus("sea", base("dockyard"));
		const two = militaryIndustryBonus("sea", base("dockyard", "dockyard"));
		const many = militaryIndustryBonus("sea", base("dockyard", "dockyard", "dockyard", "dockyard"));
		expect(one.timeFactor).toBe(1 - MILITARY_INDUSTRY_BONUS.TIME_PER_PLANT);
		expect(two.timeFactor).toBe(1 - 2 * MILITARY_INDUSTRY_BONUS.TIME_PER_PLANT);
		expect(many.timeFactor).toBe(two.timeFactor);
		expect(many.costFactor).toBe(two.costFactor);
	});

	it("only counts plants of the matching branch", () => {
		const naval = militaryIndustryBonus("sea", base("aviation_plant", "heavy_vehicle_plant"));
		expect(naval.plants).toBe(0);
		expect(naval.timeFactor).toBe(1);
	});

	it("maps units to their branch", () => {
		expect(militaryIndustryBranchForUnit("armor")).toBe("land");
		expect(militaryIndustryBranchForUnit("fighterjet")).toBe("air");
		expect(militaryIndustryBranchForUnit("carrier")).toBe("sea");
		expect(militaryIndustryBranchForUnit("infantry")).toBeNull();
	});

	it("discounts equipment and drill time for a matching unit", () => {
		const armor = MILITARY_UNIT_TEMPLATES.armor;
		const plain = adjustUnitIndustry(armor, EMPTY_MILITARY_INDUSTRY);
		const boosted = adjustUnitIndustry(armor, base("heavy_vehicle_plant", "heavy_vehicle_plant"));
		expect(plain.timeHours).toBe(armor.trainingDuration);
		expect(boosted.timeHours).toBeLessThan(plain.timeHours);
		expect(boosted.template.currencyCost).toBeLessThan(plain.template.currencyCost);
		expect(boosted.template.vehiclesCost ?? 0).toBeLessThan(plain.template.vehiclesCost ?? 0);
		expect(boosted.bonus.plants).toBe(2);
	});

	it("leaves infantry without a vehicle plant bonus", () => {
		const infantry = MILITARY_UNIT_TEMPLATES.infantry;
		const adjusted = adjustUnitIndustry(infantry, base("heavy_vehicle_plant"));
		expect(adjusted.bonus.plants).toBe(0);
		expect(adjusted.timeHours).toBe(infantry.trainingDuration);
	});
});

describe("military industry gates", () => {
	it("requires the matching plant only for the heaviest formations", () => {
		expect(militaryIndustryGate("armor", EMPTY_MILITARY_INDUSTRY).allowed).toBe(false);
		expect(militaryIndustryGate("armor", base("heavy_vehicle_plant")).allowed).toBe(true);
		expect(militaryIndustryGate("fighterjet", EMPTY_MILITARY_INDUSTRY).allowed).toBe(false);
		expect(militaryIndustryGate("fighterjet", base("aviation_plant")).allowed).toBe(true);
		expect(militaryIndustryGate("infantry", EMPTY_MILITARY_INDUSTRY).allowed).toBe(true);
		expect(militaryIndustryGate("mechanized", EMPTY_MILITARY_INDUSTRY).allowed).toBe(true);
	});

	it("gates capital ships behind a dockyard", () => {
		expect(shipIndustryGate("capital", EMPTY_MILITARY_INDUSTRY).allowed).toBe(false);
		expect(shipIndustryGate("capital", base("dockyard")).allowed).toBe(true);
		expect(shipIndustryGate("escort", EMPTY_MILITARY_INDUSTRY).allowed).toBe(true);
		expect(shipIndustryGate("submarine", EMPTY_MILITARY_INDUSTRY).allowed).toBe(true);
	});

	it("names the missing plant in the refusal", () => {
		const gate = militaryIndustryGate("armor", EMPTY_MILITARY_INDUSTRY);
		expect(gate.required).toBe("heavy_vehicle_plant");
		expect(gate.reason).toContain(MILITARY_INDUSTRY.heavy_vehicle_plant.label);
	});
});

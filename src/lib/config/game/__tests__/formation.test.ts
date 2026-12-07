// Aggregate formation maths and template composition helpers.
import { describe, expect, it } from "@rstest/core";
import {
	FORMATION,
	compositionOf,
	compositionTotal,
	formationStats,
	missingFromTemplate,
	pickReserveUnits,
	type FormationUnitTemplate
} from "../formation.config.js";

const TEMPLATES: Record<string, FormationUnitTemplate> = {
	infantry: { baseAttack: 15, baseDefense: 20, combatWidth: 2, domain: "land" },
	armor: { baseAttack: 50, baseDefense: 40, combatWidth: 4, domain: "land" },
	fighter: { baseAttack: 60, baseDefense: 35, combatWidth: 4, domain: "air" }
};

const infantry = { unitType: "infantry", health: 100, organization: 100, supplyLevel: 100, fuel: 0 };
const armor = { unitType: "armor", health: 100, organization: 80, supplyLevel: 90, fuel: 60 };
const fighter = { unitType: "fighter", health: 100, organization: 60, supplyLevel: 70, fuel: 40 };

describe("formationStats", () => {
	it("is zeroed and neutral for an empty formation", () => {
		const stats = formationStats({ units: [], templates: TEMPLATES });
		expect(stats.unitCount).toBe(0);
		expect(stats.totalAttack).toBe(0);
		expect(stats.totalDefence).toBe(0);
		expect(stats.combatWidth).toBe(0);
		expect(stats.averageOrganization).toBe(0);
		expect(stats.maxOrganization).toBe(0);
		expect(stats.averageStrength).toBe(0);
		expect(stats.supplyUse).toBe(0);
		expect(stats.averageFuel).toBe(0);
		expect(stats.domains).toEqual([]);
		expect(stats.commander).toEqual({ attack: 1, defense: 1 });
		expect(stats.airSupport).toBe(1);
	});

	it("sums attack, defence and width, and averages organisation and strength", () => {
		const stats = formationStats({ units: [infantry, armor], templates: TEMPLATES });
		expect(stats.unitCount).toBe(2);
		expect(stats.totalAttack).toBe(65);
		expect(stats.totalDefence).toBe(60);
		expect(stats.combatWidth).toBe(6);
		expect(stats.averageOrganization).toBe(90);
		expect(stats.maxOrganization).toBe(100);
		expect(stats.averageStrength).toBe(100);
		expect(stats.supplyUse).toBe(6 * FORMATION.SUPPLY_PER_WIDTH);
		expect(stats.averageFuel).toBe(30);
		expect(stats.domains).toEqual(["land"]);
	});

	it("weights attack and defence by the strength a unit has left", () => {
		const stats = formationStats({
			units: [
				{ ...infantry, health: 50 },
				{ ...armor, health: 100 }
			],
			templates: TEMPLATES
		});
		// 15 * 0.5 + 50 = 57.5 → 58; 20 * 0.5 + 40 = 50
		expect(stats.totalAttack).toBe(58);
		expect(stats.totalDefence).toBe(50);
		expect(stats.averageStrength).toBe(75);
	});

	it("applies the commander's attack and defence multipliers", () => {
		const stats = formationStats({
			units: [infantry, armor],
			templates: TEMPLATES,
			commander: { attack: 1.12, defense: 0.94 }
		});
		expect(stats.totalAttack).toBe(Math.round(65 * 1.12));
		expect(stats.totalDefence).toBe(Math.round(60 * 0.94));
		expect(stats.commander).toEqual({ attack: 1.12, defense: 0.94 });
	});

	it("lets air support lift attack fully and defence by half the bonus", () => {
		const stats = formationStats({ units: [infantry, armor], templates: TEMPLATES, airSupport: 1.2 });
		expect(stats.totalAttack).toBe(78); // 65 * 1.2
		expect(stats.totalDefence).toBe(66); // 60 * 1.1
		expect(stats.airSupport).toBe(1.2);
	});

	it("lists the domains present in canonical order", () => {
		const stats = formationStats({ units: [fighter, armor], templates: TEMPLATES });
		expect(stats.domains).toEqual(["land", "air"]);
	});

	it("ignores unknown unit types for combat maths but still counts them", () => {
		const stats = formationStats({
			units: [{ unitType: "mystery", health: 100, organization: 50 }, armor],
			templates: TEMPLATES
		});
		expect(stats.unitCount).toBe(2);
		expect(stats.totalAttack).toBe(50);
		expect(stats.combatWidth).toBe(4);
		expect(stats.averageOrganization).toBe(65);
	});
});

describe("template composition helpers", () => {
	it("counts units by type", () => {
		expect(compositionOf([infantry, infantry, armor])).toEqual({ infantry: 2, armor: 1 });
		expect(compositionOf([])).toEqual({});
	});

	it("totals only whole positive counts", () => {
		expect(compositionTotal({ infantry: 3, armor: 1 })).toBe(4);
		expect(compositionTotal({ infantry: 0, armor: -2, artillery: 1.9 })).toBe(1);
	});

	it("reports what a template still needs", () => {
		expect(missingFromTemplate({ infantry: 3, armor: 1 }, [infantry])).toEqual({ infantry: 2, armor: 1 });
		expect(missingFromTemplate({ infantry: 1 }, [infantry, infantry])).toEqual({});
		expect(missingFromTemplate({}, [infantry])).toEqual({});
	});

	it("picks reserve units by type up to the template and the unit cap", () => {
		const reserve = [
			{ id: 1, unitType: "armor" },
			{ id: 2, unitType: "infantry" },
			{ id: 3, unitType: "infantry" },
			{ id: 4, unitType: "infantry" }
		];
		const picked = pickReserveUnits({ infantry: 2, armor: 1 }, [], reserve);
		expect(picked.map((u) => u.id)).toEqual([1, 2, 3]);

		const capped = pickReserveUnits({ infantry: 3 }, [{ unitType: "infantry" }], reserve, 2);
		expect(capped.map((u) => u.id)).toEqual([2]);

		const full = pickReserveUnits({ infantry: 3 }, Array(FORMATION.MAX_UNITS).fill(infantry), reserve);
		expect(full).toEqual([]);
	});
});

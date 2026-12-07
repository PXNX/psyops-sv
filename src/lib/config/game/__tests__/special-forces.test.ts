// Special forces (military.config.ts, combat.config.ts): the niche each new
// land type fills, the commando cap and the airdrop rule. No database here.
import { describe, expect, it } from "@rstest/core";
import {
	MILITARY_UNIT_TEMPLATES,
	SPECIAL_FORCES,
	canUpgrade,
	commandoCap,
	commandoFortIgnore,
	isAirdropUnit
} from "../military.config";
import { unitTerrainModifier } from "../combat.config";
import { DOMAIN_UNITS, domainOfUnit } from "../domains.config";
import { manpowerCostOf } from "../manpower.config";

const NEW_TYPES = ["paratrooper", "mountaineer", "commando"] as const;

describe("special forces templates", () => {
	it("defines a full template for every new type", () => {
		for (const type of NEW_TYPES) {
			const template = MILITARY_UNIT_TEMPLATES[type];
			expect(template).toBeDefined();
			expect(template.unitType).toBe(type);
			expect(template.baseAttack).toBeGreaterThan(0);
			expect(template.baseDefense).toBeGreaterThan(0);
			expect(template.combatWidth).toBeGreaterThan(0);
			expect(template.trainingDuration).toBeGreaterThan(0);
			expect(template.currencyCost).toBeGreaterThan(0);
			expect(manpowerCostOf(type)).toBeGreaterThan(0);
		}
	});

	it("keeps them land units, so divisions and the land domain accept them", () => {
		for (const type of NEW_TYPES) {
			expect(MILITARY_UNIT_TEMPLATES[type].domain).toBe("land");
			expect(domainOfUnit(type)).toBe("land");
			expect(DOMAIN_UNITS.land).toContain(type);
		}
	});

	it("keeps marines amphibious infantry rather than a second marine type", () => {
		expect(MILITARY_UNIT_TEMPLATES.marine.domain).toBe("land");
		expect(isAirdropUnit("marine")).toBe(false);
		expect(NEW_TYPES as readonly string[]).not.toContain("marine");
	});

	it("makes the commando the hardest-hitting and narrowest land unit", () => {
		const land = Object.values(MILITARY_UNIT_TEMPLATES).filter((t) => t.domain === "land");
		const commando = MILITARY_UNIT_TEMPLATES.commando;
		for (const template of land) {
			if (template.unitType === "commando") continue;
			expect(commando.baseAttack).toBeGreaterThan(template.baseAttack);
			expect(commando.combatWidth).toBeLessThanOrEqual(template.combatWidth);
		}
	});
});

describe("terrain niche", () => {
	it("favours mountaineers in mountains and hills, normal on plains", () => {
		expect(unitTerrainModifier("mountaineer", "mountain")).toBeGreaterThan(1.2);
		expect(unitTerrainModifier("mountaineer", "hills")).toBeGreaterThan(1);
		expect(unitTerrainModifier("mountaineer", "jungle")).toBeGreaterThan(1);
		expect(unitTerrainModifier("mountaineer", "plains")).toBe(1);
		expect(unitTerrainModifier("mountaineer", "mountain")).toBeGreaterThan(unitTerrainModifier("mountaineer", "hills"));
	});

	it("gives marines their shore bonus", () => {
		expect(unitTerrainModifier("marine", "shore")).toBeGreaterThan(1);
		expect(unitTerrainModifier("marine", "plains")).toBe(1);
	});

	it("leaves line units unmodified everywhere", () => {
		for (const terrain of ["plains", "forest", "hills", "mountain", "urban", "desert", "jungle", "shore"]) {
			expect(unitTerrainModifier("infantry", terrain)).toBe(1);
			expect(unitTerrainModifier("armor", terrain)).toBe(1);
		}
	});
});

describe("commando limits", () => {
	it("scales the cap with the army, clamped between 1 and the hard cap", () => {
		expect(commandoCap(0)).toBe(SPECIAL_FORCES.commando.MIN_CAP);
		expect(commandoCap(5)).toBe(1);
		expect(commandoCap(50)).toBe(4);
		expect(commandoCap(100)).toBe(8);
		expect(commandoCap(10_000)).toBe(SPECIAL_FORCES.commando.MAX_CAP);
	});

	it("never trusts a nonsense unit count", () => {
		expect(commandoCap(-20)).toBe(1);
		expect(commandoCap(Number.NaN)).toBe(1);
		expect(commandoCap(Number.POSITIVE_INFINITY)).toBe(1);
	});

	it("lets a commando ignore part of a fortification, nobody else", () => {
		expect(commandoFortIgnore("commando")).toBe(SPECIAL_FORCES.commando.FORT_IGNORE);
		expect(commandoFortIgnore("commando")).toBeGreaterThan(0);
		expect(commandoFortIgnore("infantry")).toBe(0);
	});
});

describe("airdrop rule", () => {
	it("lets only paratroopers insert by air", () => {
		expect(isAirdropUnit("paratrooper")).toBe(true);
		for (const type of ["infantry", "armor", "marine", "mountaineer", "commando"]) {
			expect(isAirdropUnit(type)).toBe(false);
		}
	});
});

describe("upgrade paths", () => {
	it("branches infantry into the airborne and mountain schools", () => {
		expect(canUpgrade("infantry", "paratrooper")).toBe(true);
		expect(canUpgrade("infantry", "mountaineer")).toBe(true);
	});

	it("does not turn a line battalion into a capped commando", () => {
		expect(canUpgrade("infantry", "commando")).toBe(false);
	});
});

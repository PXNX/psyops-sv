// Military industry: the plants that tie the economy to the armed forces.
//
// A state's industrial base is every factory in its regions, whoever owns it:
// a privately run dockyard builds the same navy hulls as a state-owned one.
// Each plant gives two effects:
//   * a soft bonus - 10% faster and 10% cheaper per matching plant (at most
//     two) for the units of its branch, and
//   * a hard gate for the heaviest things only: capital ships need a dockyard,
//     fighter jets an aviation plant, armour a heavy vehicle plant.
// Three plants also have a niche of their own: ammunition plants cut shell and
// launcher costs, radar plants add radar coverage, missile plants add
// air-defence strength. Gates never touch existing units; they only decide what
// can be built next. Bonuses and gates are enforced in the services (training,
// fleet, premium, strike, recon, amphibious), not just by the buttons.
//
// Pure data and pure functions only: the factory, training and navy screens
// and the services import them.

import { ECONOMY_CONFIG } from "./economy.config.js";
import { MILITARY_UNIT_TEMPLATES, type MilitaryUnitTemplate } from "./military.config.js";
import type { ShipCategory } from "./fleet.config.js";

export type MilitaryIndustryBranch = "sea" | "air" | "land";
export type MilitaryIndustryFactoryType =
	"dockyard" | "aviation_plant" | "heavy_vehicle_plant" | "ammunition_plant" | "missile_plant" | "radar_plant";

export interface MilitaryIndustryPlant {
	factoryType: MilitaryIndustryFactoryType;
	branch: MilitaryIndustryBranch;
	label: string;
	short: string;
	blurb: string;
	/** Existing goods this plant can make (see SHIFT_RECIPES). */
	outputs: readonly string[];
	/** True when the output is a manufactured product rather than a resource. */
	productOutput: boolean;
	/** MW reserved on the state grid when one is built. */
	energyDraw: number;
	/** Posts one plant may open. */
	maxWorkers: number;
	/** Creation cost as a multiple of ECONOMY_CONFIG.FACTORY_CREATION_COST. */
	costMultiplier: number;
}

export const MILITARY_INDUSTRY: Record<MilitaryIndustryFactoryType, MilitaryIndustryPlant> = {
	dockyard: {
		factoryType: "dockyard",
		branch: "sea",
		label: "Dockyard",
		short: "Naval works",
		blurb: "Steel and fuel for the fleet. Speeds and cheapens hull construction; capital ships need one in the state.",
		outputs: ["steel", "fuel"],
		productOutput: false,
		energyDraw: 90,
		maxWorkers: 75,
		costMultiplier: 1.5
	},
	aviation_plant: {
		factoryType: "aviation_plant",
		branch: "air",
		label: "Aviation plant",
		short: "Air works",
		blurb:
			"Avionics, electronics and server hardware for the air arm. Speeds and cheapens squadron training; fighter jets need one.",
		outputs: ["electronics", "hardware"],
		productOutput: true,
		energyDraw: 120,
		maxWorkers: 60,
		costMultiplier: 1.5
	},
	heavy_vehicle_plant: {
		factoryType: "heavy_vehicle_plant",
		branch: "land",
		label: "Heavy vehicle plant",
		short: "Armour works",
		blurb: "Armoured vehicles for the army. Speeds and cheapens vehicle-borne training; armour needs one in the state.",
		outputs: ["vehicles"],
		productOutput: true,
		energyDraw: 100,
		maxWorkers: 75,
		costMultiplier: 1.5
	},
	ammunition_plant: {
		factoryType: "ammunition_plant",
		branch: "land",
		label: "Ammunition plant",
		short: "Shell works",
		blurb: "Ammunition and artillery for the army. Cuts the ammunition and artillery equipment cost of training.",
		outputs: ["ammunition", "artillery"],
		productOutput: true,
		energyDraw: 90,
		maxWorkers: 70,
		costMultiplier: 1.4
	},
	missile_plant: {
		factoryType: "missile_plant",
		branch: "air",
		label: "Missile plant",
		short: "Missile works",
		blurb: "Missiles, launchers and air-defence seekers. Adds missile-defence strength to the state's air defence.",
		outputs: ["artillery", "electronics"],
		productOutput: true,
		energyDraw: 130,
		maxWorkers: 60,
		costMultiplier: 1.6
	},
	radar_plant: {
		factoryType: "radar_plant",
		branch: "air",
		label: "Radar plant",
		short: "Sensor works",
		blurb: "Radar and sensor sets. Adds radar coverage that cues the state's air defence.",
		outputs: ["electronics", "hardware"],
		productOutput: true,
		energyDraw: 120,
		maxWorkers: 55,
		costMultiplier: 1.6
	}
};

export const MILITARY_INDUSTRY_FACTORY_TYPES = Object.keys(MILITARY_INDUSTRY) as MilitaryIndustryFactoryType[];

/** The plant behind a factory type, or null for the ordinary economy. */
export function militaryIndustryPlant(factoryType: string): MilitaryIndustryPlant | null {
	return MILITARY_INDUSTRY[factoryType as MilitaryIndustryFactoryType] ?? null;
}

/** Cost of founding a factory of this type (base cost times its multiplier). */
export function factoryCreationCost(factoryType: string): number {
	const plant = militaryIndustryPlant(factoryType);
	return Math.round(ECONOMY_CONFIG.FACTORY_CREATION_COST * (plant?.costMultiplier ?? 1));
}

// ── Bonus ──────────────────────────────────────────────────────────────────

export const MILITARY_INDUSTRY_BONUS = {
	/** Training/build time cut per matching plant. */
	TIME_PER_PLANT: 0.1,
	/** Equipment cost cut per matching plant. */
	COST_PER_PLANT: 0.1,
	/** More plants than this add nothing: a base is capped, not stacked forever. */
	MAX_PLANTS: 2
} as const;

/** How many of each plant a state's industrial base holds. */
export type MilitaryIndustryBase = Record<MilitaryIndustryFactoryType, number>;

/** No plants at all: the neutral base for independent regions and tests. */
export const EMPTY_MILITARY_INDUSTRY: MilitaryIndustryBase = {
	dockyard: 0,
	aviation_plant: 0,
	heavy_vehicle_plant: 0,
	ammunition_plant: 0,
	missile_plant: 0,
	radar_plant: 0
};

/** Count the plants in a list of factory types (any owner, any region of the state). */
export function militaryIndustryCounts(factoryTypes: readonly string[]): MilitaryIndustryBase {
	const counts: MilitaryIndustryBase = { ...EMPTY_MILITARY_INDUSTRY };
	for (const type of factoryTypes) {
		if (type in counts) counts[type as MilitaryIndustryFactoryType]++;
	}
	return counts;
}

export interface MilitaryIndustryBonus {
	branch: MilitaryIndustryBranch | null;
	/** Matching plants counted, after the cap. */
	plants: number;
	/** Multiplier for training/build time (1 = no bonus). */
	timeFactor: number;
	/** Multiplier for equipment/currency cost (1 = no bonus). */
	costFactor: number;
}

const roundFactor = (value: number) => Math.round(value * 100) / 100;

/** Bonus of one branch from a state's industrial base. */
export function militaryIndustryBonus(
	branch: MilitaryIndustryBranch,
	base: MilitaryIndustryBase
): MilitaryIndustryBonus {
	const total = Object.values(MILITARY_INDUSTRY)
		.filter((plant) => plant.branch === branch)
		.reduce((sum, plant) => sum + base[plant.factoryType], 0);
	const plants = Math.min(MILITARY_INDUSTRY_BONUS.MAX_PLANTS, total);
	return {
		branch,
		plants,
		timeFactor: roundFactor(1 - plants * MILITARY_INDUSTRY_BONUS.TIME_PER_PLANT),
		costFactor: roundFactor(1 - plants * MILITARY_INDUSTRY_BONUS.COST_PER_PLANT)
	};
}

/** Which branch a unit's training belongs to (null for line infantry and other unarmoured units). */
export function militaryIndustryBranchForUnit(unitType: string): MilitaryIndustryBranch | null {
	const template = MILITARY_UNIT_TEMPLATES[unitType as keyof typeof MILITARY_UNIT_TEMPLATES];
	if (!template) return null;
	if (template.domain === "sea") return "sea";
	if (template.domain === "air") return "air";
	return (template.vehiclesCost ?? 0) > 0 ? "land" : null;
}

/** Bonus that applies to a unit type, if any. */
export function militaryIndustryBonusForUnit(unitType: string, base: MilitaryIndustryBase): MilitaryIndustryBonus {
	const branch = militaryIndustryBranchForUnit(unitType);
	return branch ? militaryIndustryBonus(branch, base) : { branch: null, plants: 0, timeFactor: 1, costFactor: 1 };
}

/** The same sea bonus applies to hulls ordered at a dock. */
export function shipIndustryBonus(base: MilitaryIndustryBase): MilitaryIndustryBonus {
	return militaryIndustryBonus("sea", base);
}

// ── Plant-specific effects ────────────────────────────────────────────────
// Besides the branch bonus, three plants have their own niche: ammunition
// supply, radar coverage and missile defence. They are deliberately small and
// capped so a single state cannot stack its way out of the air war.

export const MILITARY_INDUSTRY_SPECIAL = {
	/** Ammunition/artillery equipment cost cut per ammunition plant. */
	AMMUNITION_COST_PER_PLANT: 0.1,
	AMMUNITION_MAX_PLANTS: 3,
	/** Radar coverage levels added per radar plant. */
	RADAR_PER_PLANT: 1,
	RADAR_MAX_PLANTS: 3,
	/** Air-defence equivalents added per missile plant (half a battalion each). */
	MISSILE_DEFENCE_PER_PLANT: 0.5,
	MISSILE_DEFENCE_MAX_PLANTS: 4
} as const;

/** Extra discount on ammunition and artillery equipment from ammunition plants. */
export function ammunitionSupplyFactor(base: MilitaryIndustryBase): number {
	const plants = Math.min(MILITARY_INDUSTRY_SPECIAL.AMMUNITION_MAX_PLANTS, base.ammunition_plant);
	return roundFactor(1 - plants * MILITARY_INDUSTRY_SPECIAL.AMMUNITION_COST_PER_PLANT);
}

/** Radar coverage levels the state's radar plants add to a region's air defence. */
export function radarCoverageBonus(base: MilitaryIndustryBase): number {
	const plants = Math.min(MILITARY_INDUSTRY_SPECIAL.RADAR_MAX_PLANTS, base.radar_plant);
	return plants * MILITARY_INDUSTRY_SPECIAL.RADAR_PER_PLANT;
}

/** Air-defence equivalents the state's missile plants add. */
export function missileDefenceBonus(base: MilitaryIndustryBase): number {
	const plants = Math.min(MILITARY_INDUSTRY_SPECIAL.MISSILE_DEFENCE_MAX_PLANTS, base.missile_plant);
	return plants * MILITARY_INDUSTRY_SPECIAL.MISSILE_DEFENCE_PER_PLANT;
}

export interface IndustryAdjustedUnit {
	/** The template with its equipment and currency costs discounted. */
	template: MilitaryUnitTemplate;
	/** Drill time in hours after the time bonus. */
	timeHours: number;
	bonus: MilitaryIndustryBonus;
}

/** Apply a state's industrial bonus to one unit template. */
export function adjustUnitIndustry(template: MilitaryUnitTemplate, base: MilitaryIndustryBase): IndustryAdjustedUnit {
	const bonus = militaryIndustryBonusForUnit(template.unitType, base);
	const ammo = ammunitionSupplyFactor(base);
	const scale = (value: number | undefined) => Math.max(0, Math.round((value ?? 0) * bonus.costFactor));
	return {
		template: {
			...template,
			currencyCost: scale(template.currencyCost),
			ironCost: scale(template.ironCost),
			steelCost: scale(template.steelCost),
			gunpowderCost: scale(template.gunpowderCost),
			riflesCost: scale(template.riflesCost),
			// Shells and launchers come cheaper from an ammunition plant.
			ammunitionCost: Math.round(scale(template.ammunitionCost) * ammo),
			artilleryCost: Math.round(scale(template.artilleryCost) * ammo),
			vehiclesCost: scale(template.vehiclesCost),
			explosivesCost: scale(template.explosivesCost)
		},
		timeHours: Math.max(1, Math.round(template.trainingDuration * bonus.timeFactor)),
		bonus
	};
}

// ── Gates ──────────────────────────────────────────────────────────────────

/** Unit types that cannot be raised without the matching plant. */
export const MILITARY_INDUSTRY_GATES: Partial<Record<string, MilitaryIndustryFactoryType>> = {
	armor: "heavy_vehicle_plant",
	fighterjet: "aviation_plant",
	// Sea units are ordered as hulls (shipIndustryGate), but the template list
	// shows the same requirement for the carrier.
	carrier: "dockyard"
};

/** Capital ships are the hulls gated behind a dockyard. */
export const CAPITAL_SHIP_INDUSTRY: MilitaryIndustryFactoryType = "dockyard";

export interface MilitaryIndustryGate {
	allowed: boolean;
	required: MilitaryIndustryFactoryType | null;
	reason: string;
}

const ALLOWED: MilitaryIndustryGate = { allowed: true, required: null, reason: "" };

function gateFor(required: MilitaryIndustryFactoryType, base: MilitaryIndustryBase): MilitaryIndustryGate {
	if (base[required] > 0) return { allowed: true, required, reason: "" };
	const plant = MILITARY_INDUSTRY[required];
	return {
		allowed: false,
		required,
		reason: `${plant.label} required: build one in a region of your state first.`
	};
}

/** Whether a unit type may be raised given the state's industrial base. */
export function militaryIndustryGate(unitType: string, base: MilitaryIndustryBase): MilitaryIndustryGate {
	const required = MILITARY_INDUSTRY_GATES[unitType];
	return required ? gateFor(required, base) : ALLOWED;
}

/** Whether a hull of this category may be ordered at a dock. */
export function shipIndustryGate(category: ShipCategory, base: MilitaryIndustryBase): MilitaryIndustryGate {
	if (category !== "capital") return ALLOWED;
	return gateFor(CAPITAL_SHIP_INDUSTRY, base);
}

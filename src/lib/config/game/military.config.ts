// Military units configuration
import type { militaryUnitTypeEnum } from "#lib/server/schema.js";
import type { Domain } from "./domains.config";
import { manpowerCostOf } from "./manpower.config";

export type MilitaryUnitTemplate = {
	id: number;
	unitType: (typeof militaryUnitTypeEnum.enumValues)[number];
	/** The domain the unit fights in: land, sea or air. */
	domain: Domain;
	baseAttack: number;
	baseDefense: number;
	combatWidth: number;
	trainingDuration: number;
	currencyCost: number;
	ironCost: number | undefined;
	steelCost: number | undefined;
	gunpowderCost: number | undefined;
	riflesCost: number | undefined;
	ammunitionCost: number | undefined;
	artilleryCost: number;
	vehiclesCost: number | undefined;
	explosivesCost: number | undefined;
};

export const MILITARY_UNIT_TEMPLATES: Record<(typeof militaryUnitTypeEnum.enumValues)[number], MilitaryUnitTemplate> = {
	infantry: {
		id: 1,
		unitType: "infantry" as const,
		domain: "land",
		baseAttack: 15,
		baseDefense: 20,
		combatWidth: 2,
		trainingDuration: 6,
		currencyCost: 50000,
		ironCost: 0,
		steelCost: 50,
		gunpowderCost: 100,
		riflesCost: 500,
		ammunitionCost: 1000,
		artilleryCost: 0,
		vehiclesCost: 0,
		explosivesCost: 50
	},
	armor: {
		id: 2,
		unitType: "armor" as const,
		domain: "land",
		baseAttack: 50,
		baseDefense: 40,
		combatWidth: 4,
		trainingDuration: 12,
		currencyCost: 200000,
		ironCost: 200,
		steelCost: 500,
		gunpowderCost: 200,
		riflesCost: 200,
		ammunitionCost: 2000,
		artilleryCost: 0,
		vehiclesCost: 50,
		explosivesCost: 100
	},
	mechanized: {
		id: 3,
		unitType: "mechanized" as const,
		domain: "land",
		baseAttack: 30,
		baseDefense: 30,
		combatWidth: 3,
		trainingDuration: 10,
		currencyCost: 150000,
		ironCost: 100,
		steelCost: 300,
		gunpowderCost: 150,
		riflesCost: 400,
		ammunitionCost: 1500,
		artilleryCost: 0,
		vehiclesCost: 30,
		explosivesCost: 75
	},
	artillery: {
		id: 4,
		unitType: "artillery" as const,
		domain: "land",
		baseAttack: 40,
		baseDefense: 15,
		combatWidth: 3,
		trainingDuration: 8,
		currencyCost: 100000,
		ironCost: 150,
		steelCost: 200,
		gunpowderCost: 300,
		riflesCost: 100,
		ammunitionCost: 3000,
		artilleryCost: 20,
		vehiclesCost: 10,
		explosivesCost: 200
	},
	air_defence: {
		id: 5,
		unitType: "air_defence" as const,
		domain: "land",
		baseAttack: 25,
		baseDefense: 25,
		combatWidth: 2,
		trainingDuration: 10,
		currencyCost: 175000,
		ironCost: 100,
		steelCost: 400,
		gunpowderCost: 100,
		riflesCost: 200,
		ammunitionCost: 1000,
		artilleryCost: 15,
		vehiclesCost: 20,
		explosivesCost: 150
	},
	fighter_squadron: {
		id: 6,
		unitType: "fighter_squadron" as const,
		domain: "air",
		baseAttack: 60,
		baseDefense: 35,
		combatWidth: 4,
		trainingDuration: 16,
		currencyCost: 300000,
		ironCost: 200,
		steelCost: 600,
		gunpowderCost: 150,
		riflesCost: 100,
		ammunitionCost: 2500,
		artilleryCost: 0,
		vehiclesCost: 12,
		explosivesCost: 200
	},
	bomber_squadron: {
		id: 7,
		unitType: "bomber_squadron" as const,
		domain: "air",
		baseAttack: 70,
		baseDefense: 20,
		combatWidth: 5,
		trainingDuration: 18,
		currencyCost: 350000,
		ironCost: 250,
		steelCost: 700,
		gunpowderCost: 200,
		riflesCost: 50,
		ammunitionCost: 2000,
		artilleryCost: 0,
		vehiclesCost: 8,
		explosivesCost: 500
	},
	// ── Sea ────────────────────────────────────────────────────────────────
	frigate: {
		id: 8,
		unitType: "frigate" as const,
		domain: "sea",
		baseAttack: 45,
		baseDefense: 35,
		combatWidth: 4,
		trainingDuration: 20,
		currencyCost: 260000,
		ironCost: 150,
		steelCost: 800,
		gunpowderCost: 50,
		riflesCost: 0,
		ammunitionCost: 1500,
		artilleryCost: 0,
		vehiclesCost: 0,
		explosivesCost: 100
	},
	submarine: {
		id: 9,
		unitType: "submarine" as const,
		domain: "sea",
		baseAttack: 60,
		baseDefense: 20,
		combatWidth: 3,
		trainingDuration: 26,
		currencyCost: 400000,
		ironCost: 200,
		steelCost: 700,
		gunpowderCost: 0,
		riflesCost: 0,
		ammunitionCost: 500,
		artilleryCost: 0,
		vehiclesCost: 0,
		explosivesCost: 300
	},
	carrier: {
		id: 10,
		unitType: "carrier" as const,
		domain: "sea",
		baseAttack: 30,
		baseDefense: 55,
		combatWidth: 6,
		trainingDuration: 40,
		currencyCost: 900000,
		ironCost: 300,
		steelCost: 1500,
		gunpowderCost: 100,
		riflesCost: 0,
		ammunitionCost: 2000,
		artilleryCost: 0,
		vehiclesCost: 20,
		explosivesCost: 200
	},
	landing_ship: {
		id: 11,
		unitType: "landing_ship" as const,
		domain: "sea",
		baseAttack: 8,
		baseDefense: 30,
		combatWidth: 4,
		trainingDuration: 18,
		currencyCost: 220000,
		ironCost: 100,
		steelCost: 600,
		gunpowderCost: 20,
		riflesCost: 0,
		ammunitionCost: 300,
		artilleryCost: 0,
		vehiclesCost: 40,
		explosivesCost: 50
	},
	// Amphibious infantry: land domain, but it can be landed from the sea.
	marine: {
		id: 12,
		unitType: "marine" as const,
		domain: "land",
		baseAttack: 28,
		baseDefense: 24,
		combatWidth: 2,
		trainingDuration: 10,
		currencyCost: 90000,
		ironCost: 20,
		steelCost: 100,
		gunpowderCost: 80,
		riflesCost: 400,
		ammunitionCost: 1200,
		artilleryCost: 0,
		vehiclesCost: 0,
		explosivesCost: 100
	},
	// ── Air arm (aircraft.config.ts) ─────────────────────────────────────────
	transport_aircraft: {
		id: 13,
		unitType: "transport_aircraft" as const,
		domain: "air",
		baseAttack: 8,
		baseDefense: 20,
		combatWidth: 3,
		trainingDuration: 12,
		currencyCost: 220000,
		ironCost: 100,
		steelCost: 350,
		gunpowderCost: 0,
		riflesCost: 0,
		ammunitionCost: 200,
		artilleryCost: 0,
		vehiclesCost: 20,
		explosivesCost: 50
	},
	bomber: {
		id: 14,
		unitType: "bomber" as const,
		domain: "air",
		baseAttack: 80,
		baseDefense: 22,
		combatWidth: 5,
		trainingDuration: 20,
		currencyCost: 420000,
		ironCost: 200,
		steelCost: 700,
		gunpowderCost: 0,
		riflesCost: 0,
		ammunitionCost: 3000,
		artilleryCost: 0,
		vehiclesCost: 10,
		explosivesCost: 400
	},
	tanker_aircraft: {
		id: 15,
		unitType: "tanker_aircraft" as const,
		domain: "air",
		baseAttack: 6,
		baseDefense: 25,
		combatWidth: 3,
		trainingDuration: 14,
		currencyCost: 260000,
		ironCost: 120,
		steelCost: 400,
		gunpowderCost: 0,
		riflesCost: 0,
		ammunitionCost: 100,
		artilleryCost: 0,
		vehiclesCost: 15,
		explosivesCost: 60
	},
	fighterjet: {
		id: 16,
		unitType: "fighterjet" as const,
		domain: "air",
		baseAttack: 65,
		baseDefense: 45,
		combatWidth: 4,
		trainingDuration: 18,
		currencyCost: 380000,
		ironCost: 220,
		steelCost: 650,
		gunpowderCost: 0,
		riflesCost: 0,
		ammunitionCost: 2800,
		artilleryCost: 0,
		vehiclesCost: 12,
		explosivesCost: 220
	},
	close_air_support: {
		id: 17,
		unitType: "close_air_support" as const,
		domain: "air",
		baseAttack: 55,
		baseDefense: 30,
		combatWidth: 4,
		trainingDuration: 16,
		currencyCost: 330000,
		ironCost: 180,
		steelCost: 520,
		gunpowderCost: 0,
		riflesCost: 0,
		ammunitionCost: 2400,
		artilleryCost: 0,
		vehiclesCost: 14,
		explosivesCost: 260
	},
	naval_bomber: {
		id: 18,
		unitType: "naval_bomber" as const,
		domain: "air",
		baseAttack: 75,
		baseDefense: 28,
		combatWidth: 5,
		trainingDuration: 20,
		currencyCost: 440000,
		ironCost: 210,
		steelCost: 720,
		gunpowderCost: 0,
		riflesCost: 0,
		ammunitionCost: 3200,
		artilleryCost: 0,
		vehiclesCost: 10,
		explosivesCost: 340
	},
	helicopter: {
		id: 19,
		unitType: "helicopter" as const,
		domain: "air",
		baseAttack: 22,
		baseDefense: 24,
		combatWidth: 2,
		trainingDuration: 11,
		currencyCost: 240000,
		ironCost: 90,
		steelCost: 330,
		gunpowderCost: 0,
		riflesCost: 0,
		ammunitionCost: 600,
		artilleryCost: 0,
		vehiclesCost: 8,
		explosivesCost: 90
	},
	// ── Special forces (SPECIAL_FORCES below) ───────────────────────────────
	// Elite light infantry. Each is a land unit (it forms divisions and takes
	// ground), but each has a niche no line battalion has.
	paratrooper: {
		id: 20,
		unitType: "paratrooper" as const,
		domain: "land",
		baseAttack: 30,
		baseDefense: 24,
		combatWidth: 2,
		trainingDuration: 12,
		currencyCost: 130000,
		ironCost: 30,
		steelCost: 120,
		gunpowderCost: 100,
		riflesCost: 500,
		ammunitionCost: 1400,
		artilleryCost: 0,
		vehiclesCost: 5,
		explosivesCost: 120
	},
	mountaineer: {
		id: 21,
		unitType: "mountaineer" as const,
		domain: "land",
		baseAttack: 24,
		baseDefense: 30,
		combatWidth: 2,
		trainingDuration: 10,
		currencyCost: 110000,
		ironCost: 25,
		steelCost: 100,
		gunpowderCost: 90,
		riflesCost: 450,
		ammunitionCost: 1100,
		artilleryCost: 0,
		vehiclesCost: 5,
		explosivesCost: 80
	},
	commando: {
		id: 22,
		unitType: "commando" as const,
		domain: "land",
		baseAttack: 54,
		baseDefense: 26,
		combatWidth: 1,
		trainingDuration: 16,
		currencyCost: 260000,
		ironCost: 120,
		steelCost: 260,
		gunpowderCost: 180,
		riflesCost: 350,
		ammunitionCost: 1800,
		artilleryCost: 0,
		vehiclesCost: 10,
		explosivesCost: 300
	}
};

// ── Special forces ─────────────────────────────────────────────────────────
// Elite land units with a niche: paratroopers insert by air, mountaineers own
// rough terrain, the Kraken-inspired Kommandoeinheit is a scarce shock unit.
// The caps and conditions are enforced by the services (special-forces.ts,
// battle-engine.ts), not only by the buttons that raise them.
export const SPECIAL_FORCES = {
	commando: {
		/** Share of a state's land army the cap scales with. */
		SHARE: 0.08,
		/** A state may always field this many, so a fresh army can raise one. */
		MIN_CAP: 1,
		/** Hard ceiling: a huge army still fields a small elite. */
		MAX_CAP: 10,
		/** Share of a defender's fortification bonus a commando ignores. */
		FORT_IGNORE: 0.5
	},
	/** Unit types that may be air-inserted into a battle (see battleSide). */
	AIRDROP_UNITS: ["paratrooper"]
} as const;

/**
 * How many Kommandoeinheiten a state may field for a land army of
 * `landUnits`: 8% of it, clamped between 1 and 10. A cap rather than a queue,
 * so a state that loses its army loses the right to replace its elite.
 */
export function commandoCap(landUnits: number): number {
	const units = Math.max(0, Math.floor(Number.isFinite(landUnits) ? landUnits : 0));
	return Math.min(
		SPECIAL_FORCES.commando.MAX_CAP,
		Math.max(SPECIAL_FORCES.commando.MIN_CAP, Math.floor(units * SPECIAL_FORCES.commando.SHARE))
	);
}

/** Whether a unit type can be inserted into a battle by air. */
export function isAirdropUnit(unitType: string): boolean {
	return (SPECIAL_FORCES.AIRDROP_UNITS as readonly string[]).includes(unitType);
}

/** Share of a fortification's protection this unit type ignores (0 for line units). */
export function commandoFortIgnore(unitType: string): number {
	return unitType === "commando" ? SPECIAL_FORCES.commando.FORT_IGNORE : 0;
}

// A battered unit is brought back to strength with fresh recruits and new
// equipment instead of being disbanded. The cost is a share of its build
// cost, scaled by how much strength is missing; manpower comes from the
// region the unit is stationed in (manpower.config.ts).
export const REINFORCE = {
	/** Strength a reinforced unit is brought back to. */
	TARGET_HEALTH: 100,
	/** Share of the build cost charged for a unit that is fully destroyed. */
	COST_FACTOR: 0.5,
	/** Share of the recruit cost drawn from the manpower pool for a fully destroyed unit. */
	MANPOWER_FACTOR: 0.5
} as const;

/** Currency, resources and equipment one unit action costs. */
export interface UnitPaymentCost {
	currency: number;
	resources: { iron: number; steel: number; gunpowder: number };
	products: { rifles: number; ammunition: number; artillery: number; vehicles: number; explosives: number };
}

export interface ReinforceCost extends UnitPaymentCost {
	/** Strength points restored. */
	health: number;
	manpower: number;
}

const EMPTY_REINFORCE_COST: ReinforceCost = {
	health: 0,
	manpower: 0,
	currency: 0,
	resources: { iron: 0, steel: 0, gunpowder: 0 },
	products: { rifles: 0, ammunition: 0, artillery: 0, vehicles: 0, explosives: 0 }
};

/** What it costs to bring a unit of `unitType` from `health` back to full strength. */
export function reinforceCost(
	unitType: string,
	health: number,
	target: number = REINFORCE.TARGET_HEALTH
): ReinforceCost {
	const template = MILITARY_UNIT_TEMPLATES[unitType as keyof typeof MILITARY_UNIT_TEMPLATES];
	const missing = Math.max(0, Math.min(target, Math.round(target - health)));
	if (!template || missing <= 0) return { ...EMPTY_REINFORCE_COST };
	const share = (missing / target) * REINFORCE.COST_FACTOR;
	const scale = (value: number | undefined) => Math.max(0, Math.ceil((value ?? 0) * share));
	return {
		health: missing,
		manpower: Math.ceil(manpowerCostOf(unitType) * (missing / target) * REINFORCE.MANPOWER_FACTOR),
		currency: scale(template.currencyCost),
		resources: {
			iron: scale(template.ironCost),
			steel: scale(template.steelCost),
			gunpowder: scale(template.gunpowderCost)
		},
		products: {
			rifles: scale(template.riflesCost),
			ammunition: scale(template.ammunitionCost),
			artillery: scale(template.artilleryCost),
			vehicles: scale(template.vehiclesCost),
			explosives: scale(template.explosivesCost)
		}
	};
}

// ── Modernization ──────────────────────────────────────────────────────────
// An existing formation can be re-equipped to a better template instead of
// being disbanded and raised anew: it keeps its experience, its name and its
// slot in a division or airgroup. The price is the gap between the two
// templates (the old equipment is traded in, scaled by what is left of the
// unit), and the crew retrains before the unit is ready again. Sea units are
// ships, not templates to retrain, and never upgrade.

export const UPGRADE = {
	/** Share of the template price gap charged for the conversion. */
	COST_FACTOR: 0.75,
	/** Retraining takes this share of the target's training duration. */
	TIME_FACTOR: 0.5,
	/**
	 * Share of its experience the formation keeps. Modernization is retraining:
	 * new equipment, drills and doctrine dilute the old crew's habits, so a
	 * unit comes out greener than it went in. A flat share is used instead of a
	 * per-path curve - easy to reason about, and no path is punished for being
	 * "more different" than another.
	 */
	EXPERIENCE_KEPT: 0.7,
	/** Experience can never exceed this through an upgrade. */
	MAX_EXPERIENCE: 100
} as const;

export type UpgradeUnitType = (typeof militaryUnitTypeEnum.enumValues)[number];

/**
 * Legal modernization paths: which template a unit type can be re-equipped
 * into. Only same-domain, non-sea conversions are listed and the helpers below
 * enforce that again, so a bad entry here can never turn a battalion into a
 * ship or a ship into anything.
 */
export const UPGRADE_PATHS: Partial<Record<UpgradeUnitType, readonly UpgradeUnitType[]>> = {
	// Land: the infantry → mechanized → armour line, an artillery branch,
	// amphibious training for marines and the special-forces schools.
	infantry: ["mechanized", "artillery", "marine", "paratrooper", "mountaineer"],
	marine: ["mechanized"],
	mechanized: ["armor"],
	// Air: squadrons re-role into the aircraft types the air arm flies.
	fighter_squadron: ["fighterjet", "close_air_support"],
	bomber_squadron: ["bomber", "naval_bomber"],
	transport_aircraft: ["tanker_aircraft"],
	helicopter: ["close_air_support"]
};

/** What a unit can be modernized into (empty for ships and terminal types). */
export function upgradeTargets(unitType: string): UpgradeUnitType[] {
	const from = MILITARY_UNIT_TEMPLATES[unitType as UpgradeUnitType];
	const paths = UPGRADE_PATHS[unitType as UpgradeUnitType];
	if (!from || !paths) return [];
	return paths.filter((target) => {
		const to = MILITARY_UNIT_TEMPLATES[target];
		return !!to && to.domain === from.domain && to.domain !== "sea";
	});
}

/** Whether `unitType` may be modernized into `targetType` at all. */
export function canUpgrade(unitType: string, targetType: string): boolean {
	return upgradeTargets(unitType).includes(targetType as UpgradeUnitType);
}

export interface UpgradeCost {
	from: string;
	to: string;
	/** Strength (0-100) the price was scaled by. */
	health: number;
	/** Hours the unit spends retraining before it is ready again. */
	retrainingHours: number;
	currency: number;
	resources: { iron: number; steel: number; gunpowder: number };
	products: { rifles: number; ammunition: number; artillery: number; vehicles: number; explosives: number };
}

/**
 * The price of re-equipping a unit of `unitType` (at `health` strength) into
 * `targetType`: the per-item gap between the two templates, scaled by the
 * strength the unit still has (a battered unit has less old equipment to
 * trade in) and by UPGRADE.COST_FACTOR. Null for an illegal path.
 */
export function upgradeCost(unitType: string, targetType: string, health: number): UpgradeCost | null {
	if (!canUpgrade(unitType, targetType)) return null;
	const from = MILITARY_UNIT_TEMPLATES[unitType as UpgradeUnitType];
	const to = MILITARY_UNIT_TEMPLATES[targetType as UpgradeUnitType];
	if (!from || !to) return null;
	const strength = Math.max(0, Math.min(100, health)) / 100;
	const price = (target: number | undefined, current: number | undefined) =>
		Math.max(0, Math.ceil(((target ?? 0) - (current ?? 0) * strength) * UPGRADE.COST_FACTOR));
	return {
		from: from.unitType,
		to: to.unitType,
		health: Math.round(strength * 100),
		retrainingHours: Math.max(1, Math.ceil(to.trainingDuration * UPGRADE.TIME_FACTOR)),
		currency: price(to.currencyCost, from.currencyCost),
		resources: {
			iron: price(to.ironCost, from.ironCost),
			steel: price(to.steelCost, from.steelCost),
			gunpowder: price(to.gunpowderCost, from.gunpowderCost)
		},
		products: {
			rifles: price(to.riflesCost, from.riflesCost),
			ammunition: price(to.ammunitionCost, from.ammunitionCost),
			artillery: price(to.artilleryCost, from.artilleryCost),
			vehicles: price(to.vehiclesCost, from.vehiclesCost),
			explosives: price(to.explosivesCost, from.explosivesCost)
		}
	};
}

/**
 * Experience after modernization: retraining dilutes it, so the unit keeps
 * UPGRADE.EXPERIENCE_KEPT of what it had (rounded down), never above the cap.
 */
export function upgradedExperience(experience: number): number {
	return Math.min(UPGRADE.MAX_EXPERIENCE, Math.floor(Math.max(0, experience) * UPGRADE.EXPERIENCE_KEPT));
}

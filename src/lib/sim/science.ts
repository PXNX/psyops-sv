/**
 * Technology: what a polity knows, priced in research points.
 *
 * Research accumulates monthly (scribes and priests do the work, coin and
 * the "invest" edict accelerate it) into the council's chosen focus.
 * Progress is continuous — a tech at 60% already delivers 60% of its
 * effect — and completion is chronicled. The definitions here are pure
 * data plus level helpers, so derived values (military power, harvests)
 * can read them without import cycles; the monthly research step lives
 * in monthly.ts with the other social systems.
 */
import type { Polity, TechId, World } from "./types";

// Local clamp: derived.ts imports techLevel from here, so this module must
// not import back (keeps the dependency graph one-directional).
function clamp(v: number, min: number, max: number): number {
	return v < min ? min : v > max ? max : v;
}

export interface TechDef {
	id: TechId;
	name: string;
	/** Research points required to complete. */
	cost: number;
	requires?: TechId;
	blurb: string;
}

export const TECH_ORDER: readonly TechId[] = [
	"agronomy",
	"irrigation",
	"logistics",
	"medicine",
	"metallurgy",
	"manufacturing",
	"tactics",
	"engineering",
	"printing",
	"sanitation",
	"reclamation",
	"steelworking",
	"siege_engineering",
	"accountancy"
];

export const TECH_DEFS: Record<TechId, TechDef> = {
	agronomy: {
		id: "agronomy",
		name: "Agronomy",
		cost: 70,
		blurb: "Seed selection, rotation and manuring: crops grow better in every field."
	},
	irrigation: {
		id: "irrigation",
		name: "Irrigation",
		cost: 110,
		requires: "agronomy",
		blurb: "Channels, dikes and cisterns blunt droughts, floods and blights."
	},
	logistics: {
		id: "logistics",
		name: "Logistics",
		cost: 90,
		blurb: "Way stations and organised caravans: grain moves further, faster, cheaper."
	},
	medicine: {
		id: "medicine",
		name: "Medicine",
		cost: 110,
		blurb: "Herbals, midwives and quarantine: fewer deaths, and epidemics bite less."
	},
	metallurgy: {
		id: "metallurgy",
		name: "Metallurgy",
		cost: 120,
		blurb: "Smelted bronze and iron: ore is worth more and armies carry real weapons."
	},
	manufacturing: {
		id: "manufacturing",
		name: "Manufacturing",
		cost: 150,
		requires: "metallurgy",
		blurb: "Organised workshops turn ore, timber and stone into saleable goods at scale."
	},
	tactics: {
		id: "tactics",
		name: "Tactics",
		cost: 110,
		requires: "metallurgy",
		blurb: "Drill, banners and signal horns: militias fight above their numbers."
	},
	engineering: {
		id: "engineering",
		name: "Engineering",
		cost: 130,
		requires: "metallurgy",
		blurb: "Surveyed walls and mantlets: fortifications hold far longer under assault."
	},
	printing: {
		id: "printing",
		name: "Printing",
		cost: 120,
		blurb: "Movable type and paper mills: newspapers reach the whole polity and rumour travels faster."
	},
	sanitation: {
		id: "sanitation",
		name: "Sanitation",
		cost: 120,
		requires: "medicine",
		blurb: "Covered drains, night-soil carts and clean wells: refuse stops breeding sickness."
	},
	reclamation: {
		id: "reclamation",
		name: "Reclamation",
		cost: 140,
		requires: "manufacturing",
		blurb: "Sorting yards, scrap furnaces and compost pits: the town mines its own refuse."
	},
	steelworking: {
		id: "steelworking",
		name: "Steelworking",
		cost: 170,
		requires: "manufacturing",
		blurb:
			"Crucible steel and pattern-welded blades: workshops forge weapons that bend less and bite deeper, and metal goods fetch a finer price."
	},
	siege_engineering: {
		id: "siege_engineering",
		name: "Siege Engineering",
		cost: 150,
		requires: "engineering",
		blurb:
			"Towers, mantlets, saps and counter-mines: walls go up faster, hold longer, and enemy walls come down sooner."
	},
	accountancy: {
		id: "accountancy",
		name: "Accountancy",
		cost: 110,
		requires: "printing",
		blurb:
			"Double-entry ledgers and audited books: banks lend larger sums at kinder rates, and papers and works keep their coin longer."
	}
};

export function emptyResearch(): Record<TechId, number> {
	return {
		agronomy: 0,
		irrigation: 0,
		metallurgy: 0,
		manufacturing: 0,
		tactics: 0,
		engineering: 0,
		medicine: 0,
		logistics: 0,
		printing: 0,
		sanitation: 0,
		reclamation: 0,
		steelworking: 0,
		siege_engineering: 0,
		accountancy: 0
	};
}

/** 0..1 progress of a polity in a technology (1 = mastered). */
export function techLevel(polity: Polity | undefined, tech: TechId): number {
	if (!polity) return 0;
	const points = polity.research?.[tech] ?? 0;
	return clamp(points / TECH_DEFS[tech].cost, 0, 1);
}

export function techComplete(polity: Polity | undefined, tech: TechId): boolean {
	return techLevel(polity, tech) >= 1;
}

/** Total technologies mastered across the world, for headlines and audits. */
export function masteredTechCount(world: World): number {
	let count = 0;
	for (const polity of world.polities) {
		for (const tech of TECH_ORDER) if (techComplete(polity, tech)) count++;
	}
	return count;
}

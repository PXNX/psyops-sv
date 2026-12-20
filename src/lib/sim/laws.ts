/**
 * Standing law: durable legislation, decided through the offices that
 * already exist — president, ministers and parliament. No parallel
 * government types: each law names the existing proposal type it travels
 * as (`via`, from the psyops proposal taxonomy) and the channel that
 * decides it, following PERMISSIONS_CONFIG:
 *
 * - president: decree, signed alone. Fast, used for emergencies;
 *   bypassing parliament costs legitimacy.
 * - ministry: the responsible minister auto-executes within their
 *   remit (economy, health, education, infrastructure, defense).
 * - parliament: a voted bill. Slow and harder to pass or repeal, but
 *   it carries legitimacy with it.
 *
 * Edicts are monthly executive posture; laws persist and reshape the
 * formulas that read them — taxation, the grain reserve, trade volumes,
 * waste capacity, schooling, research, militia levies, military power,
 * death rates, unrest and migration thresholds each consult `hasLaw`.
 * The definitions here are data plus pure scoring functions over a
 * context the monthly automation assembles (see councilLaws in
 * monthly.ts), so the systems that consume laws never import it.
 */
import { techLevel } from "./science";
import type { LawId, Polity } from "./types";

function clamp(v: number, min: number, max: number): number {
	return v < min ? min : v > max ? max : v;
}

export function hasLaw(polity: Polity | undefined, id: LawId): boolean {
	return polity?.laws.includes(id) ?? false;
}

/** Effective sanitation: the researched art plus a sanitation code's crews. */
export function sanitationLevel(polity: Polity | undefined): number {
	return clamp(techLevel(polity, "sanitation") + (hasLaw(polity, "sanitation_code") ? 0.4 : 0), 0, 1);
}

/** Who decides a law, mirroring the existing proposal permissions. */
export type LawChannel = "president" | "ministry" | "parliament";

/** The six ministries that already exist in the proposal permissions. */
export type LawMinistry = "economy" | "foreign_affairs" | "defense" | "infrastructure" | "education" | "health";

export const MINISTRY_LABELS: Record<LawMinistry, string> = {
	economy: "Economy",
	foreign_affairs: "Foreign Affairs",
	defense: "Defense",
	infrastructure: "Infrastructure",
	education: "Education",
	health: "Health"
};

/**
 * The existing proposal type a law travels as. Values are the proposal
 * taxonomy already in the schema; "budget" is the generic fiscal
 * vehicle for bills with no dedicated proposal type.
 */
export type LawVia =
	| "tax"
	| "border_control"
	| "fortifications"
	| "infrastructure"
	| "school"
	| "hospital"
	| "budget"
	| "martial_law"
	| "salary";

/** Polity aggregates the decision-maker reads when weighing legislation. */
export interface LawContext {
	avgMonths: number;
	avgUnrest: number;
	avgEducation: number;
	avgBurden: number;
	avgInfra: number;
	avgFoodSecurity: number;
	treasury: number;
	popTotal: number;
	atWar: boolean;
	threatened: boolean;
	rivalStronger: boolean;
	epidemicActive: boolean;
	/** Wildfires recorded across the polity's settlements in the last year. */
	wildfires: number;
	deathShare: number;
	hasNews: boolean;
	tradedRecently: boolean;
	printing: number;
	manufacturing: number;
	metallurgy: number;
	greed: number;
	compassion: number;
	ambition: number;
	caution: number;
}

export interface LawDef {
	id: LawId;
	name: string;
	blurb: string;
	/** Existing proposal type this law travels as. */
	via: LawVia;
	/** President, responsible ministry, or parliament — as already empowered. */
	channel: LawChannel;
	/** Responsible ministry when channel is "ministry". */
	ministry?: LawMinistry;
	/** Why the decision-maker wants the law (also its repeal test). */
	score: (ctx: LawContext) => number;
	reason: (ctx: LawContext) => string;
}

export const LAW_ORDER: readonly LawId[] = [
	"cadastre",
	"estate_tax",
	"grain_reserve",
	"grain_requisition",
	"price_controls",
	"anti_hoarding",
	"land_reform",
	"schooling_mandate",
	"sanitation_code",
	"quarantine",
	"guild_licensing",
	"labor_code",
	"conscription",
	"standing_army",
	"arms_monopoly",
	"tariffs",
	"free_market",
	"border_permits",
	"press_licensing",
	"clergy_establishment",
	"university_charter",
	"central_bank",
	"public_works",
	"poor_relief",
	"road_tolls",
	"fire_brigade"
];

export const LAW_DEFS: Record<LawId, LawDef> = {
	cadastre: {
		id: "cadastre",
		name: "Census & Cadastre",
		blurb: "Surveyed fields and a tax roll with names on it: collection jumps, evasion shrinks.",
		via: "tax",
		channel: "ministry",
		ministry: "economy",
		score: (c) => 0.3 + c.greed * 0.3 + (c.treasury < 2500 ? 0.35 : 0) + c.avgInfra * 0.2,
		reason: (c) => `The treasury stands at ${Math.round(c.treasury)} coin; a named tax roll would fill it`
	},
	estate_tax: {
		id: "estate_tax",
		name: "Estate & Inheritance Tax",
		blurb: "Great estates pay a yearly levy on their wealth. The treasury feasts; the oligarchs seethe.",
		via: "tax",
		channel: "parliament",
		score: (c) => 0.15 + c.greed * 0.45 + (c.avgUnrest > 0.35 ? 0.3 : 0) - c.ambition * 0.1,
		reason: () => "The great estates are rich enough to tax, and the mob wants them to"
	},
	grain_reserve: {
		id: "grain_reserve",
		name: "Strategic Grain Reserve",
		blurb: "The polity buys deep into reserve every month, against the lean year.",
		via: "budget",
		channel: "parliament",
		score: (c) => 0.2 + (c.avgMonths < 2 ? 0.5 : c.avgMonths < 3 ? 0.2 : 0) + c.caution * 0.3,
		reason: (c) => `Granaries hold ${c.avgMonths.toFixed(1)} months; the reserve must deepen`
	},
	grain_requisition: {
		id: "grain_requisition",
		name: "Emergency Grain Requisition",
		blurb: "The state seizes grain for the reserve at fixed prices. Full barns, furious farmers.",
		via: "budget",
		channel: "president",
		score: (c) => 0.1 + (c.avgMonths < 1.2 ? 0.55 : 0) + c.greed * 0.25 - c.compassion * 0.3,
		reason: (c) => `Granaries hold ${c.avgMonths.toFixed(1)} months; requisition fills them now`
	},
	price_controls: {
		id: "price_controls",
		name: "Grain Price Controls",
		blurb: "Bread prices are capped by decree. The hungry riot less; farmers earn less and sow less.",
		via: "budget",
		channel: "president",
		score: (c) => 0.1 + (c.avgMonths < 1.5 ? 0.55 : 0) + (c.avgUnrest > 0.5 ? 0.3 : 0) + c.compassion * 0.3,
		reason: () => "Bread prices are beyond bearing; the president caps them by decree"
	},
	anti_hoarding: {
		id: "anti_hoarding",
		name: "Anti-Hoarding Inspections",
		blurb: "Granary inspectors may open private stores in lean months. Oligarchs disgorge sooner.",
		via: "budget",
		channel: "ministry",
		ministry: "economy",
		score: (c) => 0.15 + (c.avgMonths < 1.8 ? 0.35 : 0) + c.compassion * 0.25 + c.ambition * 0.15,
		reason: () => "Private granaries sit full while the towns hunger; inspectors will open them"
	},
	land_reform: {
		id: "land_reform",
		name: "Land Reform",
		blurb: "Oligarch estates are broken up and taxed down. Resentment cools; great fortunes shrink.",
		via: "budget",
		channel: "parliament",
		score: (c) => 0.05 + (c.avgUnrest > 0.45 ? 0.5 : 0) + c.compassion * 0.4 - c.greed * 0.4,
		reason: () => "Land hunger and estate resentment breed revolt; break the great estates"
	},
	schooling_mandate: {
		id: "schooling_mandate",
		name: "Public Schooling Mandate",
		blurb: "Every town must keep a school the treasury pays for. Costly, and slow — and it compounds.",
		via: "school",
		channel: "ministry",
		ministry: "education",
		score: (c) =>
			0.2 +
			(c.avgEducation < 0.4 ? 0.45 : c.avgEducation < 0.6 ? 0.2 : 0) +
			(c.treasury > 4000 ? 0.25 : 0) +
			c.compassion * 0.2,
		reason: (c) => `Barely ${Math.round(c.avgEducation * 100)}% of people can read; mandate schools`
	},
	sanitation_code: {
		id: "sanitation_code",
		name: "Sanitation Code",
		blurb: "Drains, night-soil carts and covered refuse: the sorting yards grow and the sickness ebbs.",
		via: "hospital",
		channel: "ministry",
		ministry: "health",
		score: (c) => 0.15 + (c.avgBurden > 1.5 ? 0.5 : c.avgBurden > 0.8 ? 0.25 : 0) + c.compassion * 0.25,
		reason: (c) => `Refuse stands ${c.avgBurden.toFixed(1)} units per head; mandate the crews`
	},
	quarantine: {
		id: "quarantine",
		name: "Public Health & Quarantine",
		blurb: "Sick houses are sealed, roads watched, funerals hurried. Epidemics bite a third less.",
		via: "hospital",
		channel: "president",
		score: (c) => 0.1 + (c.epidemicActive ? 0.6 : 0) + (c.deathShare > 0.004 ? 0.5 : 0) + c.caution * 0.2,
		reason: () => "The sickness needs roadblocks and sealed doors, not prayers alone"
	},
	guild_licensing: {
		id: "guild_licensing",
		name: "Guild Licensing",
		blurb: "Licensed guilds set standards and prices. Artisan goods fetch more; entry costs rise.",
		via: "budget",
		channel: "parliament",
		score: (c) => 0.2 + (c.manufacturing > 0.3 ? 0.35 : 0) + c.greed * 0.25 + c.ambition * 0.2,
		reason: () => "Workshops want charters, standards and the prices that follow"
	},
	labor_code: {
		id: "labor_code",
		name: "Labor Code",
		blurb: "Wage floors and protected hiring halls. Hands earn more and riot less.",
		via: "budget",
		channel: "parliament",
		score: (c) => 0.1 + (c.avgUnrest > 0.4 ? 0.45 : 0) + c.compassion * 0.35,
		reason: () => "Hungry hands make idle mobs; a wage floor buys quiet"
	},
	conscription: {
		id: "conscription",
		name: "Conscription",
		blurb: "Every able body owes spear-service. Levies double; the ranks cost less and grumble more.",
		via: "fortifications",
		channel: "president",
		score: (c) => 0.15 + (c.atWar ? 0.6 : c.threatened ? 0.3 : 0) + c.ambition * 0.25,
		reason: (c) => (c.atWar ? "The war demands bodies; conscription answers" : "The borders want a standing obligation")
	},
	standing_army: {
		id: "standing_army",
		name: "Standing Army",
		blurb: "A professional core, drilled and paid year-round. Costly in peace, decisive in war.",
		via: "fortifications",
		channel: "ministry",
		ministry: "defense",
		score: (c) => 0.15 + (c.atWar || c.rivalStronger ? 0.4 : 0) + c.ambition * 0.3 + (c.treasury > 4000 ? 0.2 : 0),
		reason: (c) =>
			c.atWar ? "Militia improvises; professionals hold the line" : "Rivals drill while we muster farmers"
	},
	arms_monopoly: {
		id: "arms_monopoly",
		name: "State Arms Monopoly",
		blurb: "Only licensed furnaces may forge weapons, under state contract. Sharper steel, fuller treasuries.",
		via: "fortifications",
		channel: "ministry",
		ministry: "defense",
		score: (c) => 0.15 + (c.metallurgy > 0.4 ? 0.4 : 0) + (c.atWar ? 0.3 : 0) + c.greed * 0.2,
		reason: () => "Furnaces exist; the state will own what they forge for war"
	},
	tariffs: {
		id: "tariffs",
		name: "Tariffs & Customs",
		blurb: "Border duties on every cross-polity load. Revenue rises; less grain moves.",
		via: "tax",
		channel: "ministry",
		ministry: "economy",
		score: (c) => 0.2 + (c.tradedRecently ? 0.35 : 0) + c.greed * 0.35,
		reason: () => "Caravans cross our roads and pay nothing for the privilege"
	},
	free_market: {
		id: "free_market",
		name: "Free Internal Market",
		blurb: "Internal tolls abolished; grain moves where prices call it. Abroad, the customs stay.",
		via: "budget",
		channel: "parliament",
		score: (c) => 0.15 + (c.avgInfra > 0.5 ? 0.2 : 0) + c.ambition * 0.25 - c.greed * 0.1,
		reason: () => "Tolls strangle our own grain roads; tear them down"
	},
	border_permits: {
		id: "border_permits",
		name: "Border Permits",
		blurb: "Crossing needs papers. Migration slows to a vetted trickle; the fearful approve.",
		via: "border_control",
		channel: "president",
		score: (c) => 0.1 + (c.atWar ? 0.3 : 0) + c.caution * 0.35 + c.ambition * 0.1,
		reason: () => "Strangers stream in with the rumours; papers will slow them"
	},
	press_licensing: {
		id: "press_licensing",
		name: "Press Licensing",
		blurb: "Printing needs a licence and the censor's eye. Rumour travels slower; resentment smoulders.",
		via: "martial_law",
		channel: "parliament",
		score: (c) => 0.1 + (c.hasNews ? 0.35 : 0) + (c.avgUnrest > 0.45 ? 0.3 : 0) + c.caution * 0.2,
		reason: () => "Papers inflame the towns; licence the presses"
	},
	clergy_establishment: {
		id: "clergy_establishment",
		name: "Established Clergy",
		blurb: "The priesthood is funded and recognised. Sermons steady the towns; scribes gain a second bench.",
		via: "salary",
		channel: "parliament",
		score: (c) => 0.2 + c.compassion * 0.3 + c.caution * 0.2 - c.ambition * 0.1,
		reason: () => "Fund the priests; a steadied pulpit steadies the square"
	},
	university_charter: {
		id: "university_charter",
		name: "University Charter",
		blurb: "A chartered university with an endowment. Research quickens by a third.",
		via: "budget",
		channel: "parliament",
		score: (c) => 0.15 + (c.treasury > 5000 ? 0.35 : 0) + c.ambition * 0.3 + c.compassion * 0.1,
		reason: () => "Endow a university and knowledge stops crawling"
	},
	central_bank: {
		id: "central_bank",
		name: "Central Bank Charter",
		blurb: "A chartered bank backs the treasury's borrowing. Reserves cost a quarter less to hold.",
		via: "budget",
		channel: "parliament",
		score: (c) => 0.15 + (c.treasury < 3000 ? 0.3 : 0) + c.greed * 0.3,
		reason: () => "Cheap credit for the reserve and the roads; charter a bank"
	},
	public_works: {
		id: "public_works",
		name: "Public Works Duty",
		blurb: "Corvée gangs build roads and walls in season. Infrastructure rises; backs ache.",
		via: "infrastructure",
		channel: "ministry",
		ministry: "infrastructure",
		score: (c) => 0.15 + (c.avgInfra < 0.45 ? 0.45 : 0) + c.ambition * 0.2 - c.compassion * 0.15,
		reason: (c) => `Roads crawl at ${c.avgInfra.toFixed(2)}; put the season's labour on them`
	},
	poor_relief: {
		id: "poor_relief",
		name: "Poor Relief",
		blurb: "The treasury feeds the destitute and pays for almshouses. The desperate riot less; the books groan.",
		via: "budget",
		channel: "parliament",
		score: (c) => 0.1 + (c.avgUnrest > 0.4 ? 0.45 : 0) + c.compassion * 0.4 + (c.treasury > 3000 ? 0.2 : 0),
		reason: (c) => `Unrest stands at ${Math.round(c.avgUnrest * 100)}%; relief cools it before it becomes revolt`
	},
	road_tolls: {
		id: "road_tolls",
		name: "Road Tolls",
		blurb:
			"Bridges and highway gates charge a fee, and the toll takes maintain the roads. Caravans pay, and some go around.",
		via: "infrastructure",
		channel: "ministry",
		ministry: "infrastructure",
		score: (c) =>
			0.15 + (c.treasury < 3000 ? 0.3 : 0) + c.greed * 0.3 + (c.avgInfra > 0.4 ? 0.15 : 0) - c.compassion * 0.15,
		reason: (c) => `The roads want upkeep and the treasury holds ${Math.round(c.treasury)} coin; let the traffic pay`
	},
	fire_brigade: {
		id: "fire_brigade",
		name: "Fire Brigade",
		blurb:
			"Paid crews, water carts and firebreaks stand ready in every town. Wildfires burn shallower and the fields recover while they still smoulder.",
		via: "infrastructure",
		channel: "ministry",
		ministry: "infrastructure",
		score: (c) => 0.15 + Math.min(0.75, c.wildfires * 0.3) + (c.avgUnrest > 0.3 ? 0.25 : 0) + c.caution * 0.15,
		reason: (c) =>
			c.wildfires > 0
				? `Wildfires struck ${c.wildfires} times this year; a standing brigade would answer them`
				: `Unrest stands at ${Math.round(c.avgUnrest * 100)}%; watchmen and water carts would steady the towns`
	}
};

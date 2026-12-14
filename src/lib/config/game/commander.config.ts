// src/lib/config/game/commander.config.ts
// Officers are earned through the state academy. Each has 0–3 traits that make
// some capabilities better and others worse; the same trait table feeds sea,
// air and ground modifiers so a commander behaves consistently everywhere.

export type CommanderTraitId =
	| "bold"
	| "cautious"
	| "logistician"
	| "navigator"
	| "scout"
	| "engineer"
	| "inspiring"
	| "reckless"
	| "veteran"
	| "night_owl"
	| "rigid"
	| "careless";

export interface CommanderTrait {
	id: CommanderTraitId;
	label: string;
	description: string;
	attack: number;
	defense: number;
	speed: number;
	intel: number;
}

export interface CommanderModifiers {
	attack: number;
	defense: number;
	speed: number;
	intel: number;
}

export const COMMANDER_TRAITS: Record<CommanderTraitId, CommanderTrait> = {
	bold: {
		id: "bold",
		label: "Bold",
		description: "+12% attack, −6% defence",
		attack: 0.12,
		defense: -0.06,
		speed: 0,
		intel: 0
	},
	cautious: {
		id: "cautious",
		label: "Cautious",
		description: "+12% defence, −6% attack",
		attack: -0.06,
		defense: 0.12,
		speed: 0,
		intel: 0
	},
	logistician: {
		id: "logistician",
		label: "Logistician",
		description: "+8% speed, +5% defence",
		attack: 0,
		defense: 0.05,
		speed: 0.08,
		intel: 0
	},
	navigator: {
		id: "navigator",
		label: "Navigator",
		description: "+15% speed, +5% intel",
		attack: 0,
		defense: 0,
		speed: 0.15,
		intel: 0.05
	},
	scout: {
		id: "scout",
		label: "Scout",
		description: "+20% intel, +3% attack",
		attack: 0.03,
		defense: 0,
		speed: 0,
		intel: 0.2
	},
	engineer: {
		id: "engineer",
		label: "Engineer",
		description: "+8% defence, −10% fuel use",
		attack: 0,
		defense: 0.08,
		speed: 0,
		intel: 0
	},
	inspiring: {
		id: "inspiring",
		label: "Inspiring",
		description: "+8% attack and defence",
		attack: 0.08,
		defense: 0.08,
		speed: 0,
		intel: 0
	},
	reckless: {
		id: "reckless",
		label: "Reckless",
		description: "+18% attack, −12% defence",
		attack: 0.18,
		defense: -0.12,
		speed: 0,
		intel: 0
	},
	veteran: {
		id: "veteran",
		label: "Veteran",
		description: "+6% attack, defence and speed",
		attack: 0.06,
		defense: 0.06,
		speed: 0.04,
		intel: 0
	},
	night_owl: {
		id: "night_owl",
		label: "Night owl",
		description: "+12% intel, +5% attack",
		attack: 0.05,
		defense: 0,
		speed: 0,
		intel: 0.12
	},
	rigid: {
		id: "rigid",
		label: "Rigid",
		description: "+10% defence, −10% speed",
		attack: 0,
		defense: 0.1,
		speed: -0.1,
		intel: 0
	},
	careless: {
		id: "careless",
		label: "Careless",
		description: "−15% intel, −5% defence",
		attack: 0,
		defense: -0.05,
		speed: 0,
		intel: -0.15
	}
};

export const COMMANDER_TRAIT_IDS = Object.keys(COMMANDER_TRAITS) as CommanderTraitId[];

/** Certain pairs reinforce each other, rewarding interesting combinations. */
export const COMMANDER_SYNERGIES: {
	id: string;
	needs: CommanderTraitId[];
	label: string;
	bonus: CommanderModifiers;
}[] = [
	{
		id: "charge",
		needs: ["bold", "reckless"],
		label: "Reckless charge",
		bonus: { attack: 0.05, defense: -0.05, speed: 0, intel: 0 }
	},
	{
		id: "screen",
		needs: ["navigator", "scout"],
		label: "Recon screen",
		bonus: { attack: 0, defense: 0, speed: 0.03, intel: 0.08 }
	},
	{
		id: "hardened",
		needs: ["inspiring", "veteran"],
		label: "Hardened command",
		bonus: { attack: 0.04, defense: 0.04, speed: 0, intel: 0 }
	}
];

export const COMMANDER_MAX_LEVEL = 10;
/** Experience per level, up to level 10. */
export const COMMANDER_XP_PER_LEVEL = 100;

// ── Ranks ───────────────────────────────────────────────────────────────────
// The ladder is purely derived from the ten experience levels, so a promotion
// needs no stored state: every rank change follows from experience alone.

export type CommanderRankTone = "neutral" | "blue" | "cyan" | "amber" | "orange" | "purple";

export interface CommanderRank {
	id: "lieutenant" | "captain" | "major" | "colonel" | "brigadier" | "general";
	label: string;
	/** Lowest level that holds this rank. */
	minLevel: number;
	/** Position on the ladder (0 = lowest), for sorting and insignia. */
	tier: number;
	tone: CommanderRankTone;
}

export const COMMANDER_RANKS: CommanderRank[] = [
	{ id: "lieutenant", label: "Lieutenant", minLevel: 0, tier: 0, tone: "neutral" },
	{ id: "captain", label: "Captain", minLevel: 2, tier: 1, tone: "blue" },
	{ id: "major", label: "Major", minLevel: 4, tier: 2, tone: "cyan" },
	{ id: "colonel", label: "Colonel", minLevel: 6, tier: 3, tone: "amber" },
	{ id: "brigadier", label: "Brigadier", minLevel: 8, tier: 4, tone: "orange" },
	{ id: "general", label: "General", minLevel: 10, tier: 5, tone: "purple" }
];

/** The rank held at a level (clamped to the ladder). */
export function commanderRank(level: number): CommanderRank {
	const l = Math.max(0, Math.min(COMMANDER_MAX_LEVEL, Math.floor(level)));
	let rank = COMMANDER_RANKS[0]!;
	for (const candidate of COMMANDER_RANKS) if (l >= candidate.minLevel) rank = candidate;
	return rank;
}

/** The next rank up, or null for a general at the top of the ladder. */
export function nextCommanderRank(level: number): CommanderRank | null {
	const l = Math.max(0, Math.min(COMMANDER_MAX_LEVEL, Math.floor(level)));
	return COMMANDER_RANKS.find((rank) => rank.minLevel > l) ?? null;
}

/** Progress from the current rank towards the next promotion. */
export function commanderPromotion(experience: number): {
	rank: CommanderRank;
	next: CommanderRank | null;
	into: number;
	needed: number;
	percent: number;
} {
	const xp = Math.max(0, Math.floor(experience));
	const level = commanderLevel(xp);
	const rank = commanderRank(level);
	const next = nextCommanderRank(level);
	if (!next) return { rank, next: null, into: 0, needed: 0, percent: 100 };
	const start = rank.minLevel * COMMANDER_XP_PER_LEVEL;
	const end = next.minLevel * COMMANDER_XP_PER_LEVEL;
	const into = Math.max(0, xp - start);
	const needed = end - start;
	return { rank, next, into, needed, percent: Math.min(100, (into / needed) * 100) };
}

// ── Medals ─────────────────────────────────────────────────────────────────
// Decorations for the officer corps. Automatic awards are tied to a stable
// event key so the same battle, mission or action can never mint twice.

export type CommanderMedalId = "victory" | "laurel" | "steadfast" | "valor" | "covert" | "sea" | "commendation";

export interface CommanderMedal {
	id: CommanderMedalId;
	label: string;
	description: string;
	/** Ribbon stripes, left to right (hex colours, rendered as a gradient). */
	ribbon: string[];
	tone: CommanderRankTone;
	/** Experience granted along with the medal. */
	xp: number;
	/** Awarded by the state's leadership rather than by an event. */
	manual: boolean;
}

export const COMMANDER_MEDALS: Record<CommanderMedalId, CommanderMedal> = {
	victory: {
		id: "victory",
		label: "Victory Cross",
		description: "For victory in the field.",
		ribbon: ["#7a1712", "#e0b04a", "#7a1712"],
		tone: "amber",
		xp: 15,
		manual: false
	},
	laurel: {
		id: "laurel",
		label: "Laurel of Command",
		description: "For five victories in the field.",
		ribbon: ["#2f4a2a", "#d4af37", "#2f4a2a", "#d4af37", "#2f4a2a"],
		tone: "purple",
		xp: 25,
		manual: false
	},
	steadfast: {
		id: "steadfast",
		label: "Steadfast Shield",
		description: "For holding the line through a long, losing battle.",
		ribbon: ["#1f3a5f", "#9fb3c8", "#1f3a5f"],
		tone: "blue",
		xp: 10,
		manual: false
	},
	valor: {
		id: "valor",
		label: "Wound Badge",
		description: "For carrying on after a grave wound.",
		ribbon: ["#5b1f1f", "#c9a227", "#5b1f1f"],
		tone: "amber",
		xp: 10,
		manual: false
	},
	covert: {
		id: "covert",
		label: "Covert Star",
		description: "For a successful special operation.",
		ribbon: ["#16324a", "#4a8fb5", "#16324a"],
		tone: "cyan",
		xp: 10,
		manual: false
	},
	sea: {
		id: "sea",
		label: "Naval Laurel",
		description: "For sinking an enemy ship in a fleet action.",
		ribbon: ["#12304a", "#d8d8d8", "#12304a"],
		tone: "blue",
		xp: 10,
		manual: false
	},
	commendation: {
		id: "commendation",
		label: "Order of Merit",
		description: "For personal commendation by the state's leadership.",
		ribbon: ["#4a2a63", "#d4af37", "#4a2a63"],
		tone: "purple",
		xp: 20,
		manual: true
	}
};

export const COMMANDER_MEDAL_IDS = Object.keys(COMMANDER_MEDALS) as CommanderMedalId[];

/** Medals the president or defence minister may hand out personally. */
export const COMMENDABLE_MEDALS: CommanderMedalId[] = ["commendation"];

export const COMMANDER_MEDAL_RULES = {
	/** A lost battle must last this many rounds for the shield. */
	steadfastRounds: 5,
	/** Health at or below this after a wound counts as gravely wounded. */
	graveWoundHealth: 25,
	/** Victories needed for the Laurel of Command. */
	laurelVictories: 5,
	/** One personal commendation per commander in this window. */
	commendationCooldownDays: 7,
	commendationCitationMin: 10,
	commendationCitationMax: 300
} as const;

export interface CommanderMedalContext {
	/** How the battle ended for this commander. */
	outcome?: "victory" | "defeat";
	/** Victories including the one just won. */
	victories?: number;
	/** Rounds fought in the battle. */
	rounds?: number;
	missionSuccess?: boolean;
	navalKill?: boolean;
	/** Health left after a wound (0 = killed, no medal). */
	healthAfterWound?: number;
}

/**
 * Which medals one event earns. Pure so the rules can be tested without a
 * database; the service turns each id into a row with an idempotent event key.
 */
export function commanderMedalsFor(context: CommanderMedalContext): CommanderMedalId[] {
	const medals: CommanderMedalId[] = [];
	if (context.outcome === "victory") {
		const victories = context.victories ?? 1;
		if (victories >= 1) medals.push("victory");
		if (victories === COMMANDER_MEDAL_RULES.laurelVictories) medals.push("laurel");
	} else if (context.outcome === "defeat" && (context.rounds ?? 0) >= COMMANDER_MEDAL_RULES.steadfastRounds) {
		medals.push("steadfast");
	}
	if (context.missionSuccess) medals.push("covert");
	if (context.navalKill) medals.push("sea");
	if (
		context.healthAfterWound != null &&
		context.healthAfterWound > 0 &&
		context.healthAfterWound <= COMMANDER_MEDAL_RULES.graveWoundHealth
	) {
		medals.push("valor");
	}
	return medals;
}

/** A medal's ribbon as a CSS gradient, ready for `style:background`. */
export function commanderMedalRibbon(medal: CommanderMedalId): string {
	const colors = COMMANDER_MEDALS[medal].ribbon;
	const step = 100 / colors.length;
	return `linear-gradient(90deg, ${colors.map((color, i) => `${color} ${i * step}% ${(i + 1) * step}%`).join(", ")})`;
}

export function commanderLevel(experience: number): number {
	return Math.max(0, Math.min(COMMANDER_MAX_LEVEL, Math.floor(Math.max(0, experience) / COMMANDER_XP_PER_LEVEL)));
}

/** Progress within the current level, for roster bars. */
export function commanderProgress(experience: number): {
	level: number;
	into: number;
	needed: number;
	percent: number;
} {
	const xp = Math.max(0, Math.floor(experience));
	const level = commanderLevel(xp);
	if (level >= COMMANDER_MAX_LEVEL) return { level, into: 0, needed: 0, percent: 100 };
	const into = xp % COMMANDER_XP_PER_LEVEL;
	return { level, into, needed: COMMANDER_XP_PER_LEVEL, percent: (into / COMMANDER_XP_PER_LEVEL) * 100 };
}

/** Header aggregates for the officer corps: who is left, how seasoned, posted or hurt. */
export function corpsSummary(officers: { experience: number; health: number; alive: boolean; assigned: boolean }[]): {
	total: number;
	alive: number;
	averageLevel: number;
	assigned: number;
	unassigned: number;
	wounded: number;
	killed: number;
} {
	const alive = officers.filter((o) => o.alive);
	const levels = alive.reduce((sum, o) => sum + commanderLevel(o.experience), 0);
	return {
		total: officers.length,
		alive: alive.length,
		averageLevel: alive.length ? Math.round((levels / alive.length) * 10) / 10 : 0,
		assigned: alive.filter((o) => o.assigned).length,
		unassigned: alive.filter((o) => !o.assigned).length,
		wounded: alive.filter((o) => o.health < 100).length,
		killed: officers.filter((o) => !o.alive).length
	};
}

/** Multipliers applied by traits, ten small experience levels and wounds. */
export function commanderModifiers(traitIds: string[], experience = 0, health = 100, alive = true): CommanderModifiers {
	const out: CommanderModifiers = { attack: 1, defense: 1, speed: 1, intel: 1 };
	if (!alive) return out;
	for (const id of traitIds) {
		const trait = COMMANDER_TRAITS[id as CommanderTraitId];
		if (!trait) continue;
		out.attack += trait.attack;
		out.defense += trait.defense;
		out.speed += trait.speed;
		out.intel += trait.intel;
	}
	for (const synergy of COMMANDER_SYNERGIES) {
		if (synergy.needs.every((id) => traitIds.includes(id))) {
			out.attack += synergy.bonus.attack;
			out.defense += synergy.bonus.defense;
			out.speed += synergy.bonus.speed;
			out.intel += synergy.bonus.intel;
		}
	}
	const levelBonus = 1 + commanderLevel(experience) * 0.015;
	const woundPenalty = health <= 0 ? 0 : health < 50 ? 0.85 : 1;
	out.attack = Math.max(0.6, out.attack * levelBonus * woundPenalty);
	out.defense = Math.max(0.6, out.defense * levelBonus * woundPenalty);
	out.speed = Math.max(0.6, out.speed * levelBonus * woundPenalty);
	out.intel = Math.max(0.6, out.intel * levelBonus * woundPenalty);
	return out;
}

/** How many traits a fresh officer gets: 0–3, most get one or two. */
export function rollTraitCount(rng: () => number = Math.random): number {
	const roll = rng();
	if (roll < 0.1) return 0;
	if (roll < 0.45) return 1;
	if (roll < 0.85) return 2;
	return 3;
}

export function rollTraits(rng: () => number = Math.random): CommanderTraitId[] {
	const pool = [...COMMANDER_TRAIT_IDS];
	const out: CommanderTraitId[] = [];
	for (let i = 0; i < rollTraitCount(rng) && pool.length; i++) {
		out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]!);
	}
	return out;
}

const FIRST_NAMES = [
	"Alina",
	"Bram",
	"Cora",
	"Dmitri",
	"Elise",
	"Farid",
	"Greta",
	"Hugo",
	"Iris",
	"Jonas",
	"Kira",
	"Lars",
	"Mira",
	"Niko",
	"Orla",
	"Pavel",
	"Quentin",
	"Rosa",
	"Soren",
	"Talia",
	"Ulrich",
	"Vera",
	"Willem",
	"Yara",
	"Zoltan"
];
const LAST_NAMES = [
	"Adler",
	"Bauer",
	"Castellan",
	"Dahl",
	"Eberhardt",
	"Ferrand",
	"Gatto",
	"Hoffmann",
	"Ivanov",
	"Jansen",
	"Kovacs",
	"Lindqvist",
	"Moreau",
	"Navarro",
	"Ostrowski",
	"Petrov",
	"Quintana",
	"Reinhardt",
	"Sato",
	"Thornton",
	"Ueda",
	"Voss",
	"Weber",
	"Xiang",
	"Yilmaz",
	"Zeller"
];

export function rollCommanderName(rng: () => number = Math.random): string {
	return `${FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)]} ${LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)]}`;
}

/** Number of distinct generated portrait variants. */
export const COMMANDER_PORTRAIT_COUNT = 8;

export function rollPortrait(rng: () => number = Math.random): number {
	return Math.floor(rng() * COMMANDER_PORTRAIT_COUNT);
}

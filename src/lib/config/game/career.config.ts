// src/lib/config/game/career.config.ts
// A player's own career: what earns experience, the ranks it leads to, the
// three directives of the day and the weekly effort of a state. Pure rules;
// services/career.ts applies them.

// ── What counts ─────────────────────────────────────────────────────────────

export interface CareerKind {
	label: string;
	xp: number;
	/** How often a day it earns anything, so nothing is worth grinding. */
	daily: number;
}

export const CAREER_KINDS = {
	shift: { label: "Worked a shift", xp: 12, daily: 4 },
	wage: { label: "Collected wages", xp: 6, daily: 4 },
	production: { label: "Queued production", xp: 10, daily: 6 },
	training: { label: "Trained a unit", xp: 10, daily: 8 },
	exercise: { label: "Ran an exercise", xp: 12, daily: 6 },
	trade: { label: "Closed a trade", xp: 8, daily: 8 },
	invest: { label: "Made an investment", xp: 8, daily: 4 },
	supply: { label: "Moved supplies", xp: 10, daily: 6 },
	recon: { label: "Flew recon", xp: 12, daily: 6 },
	covert: { label: "Ran a covert operation", xp: 16, daily: 8 },
	strike: { label: "Launched a strike", xp: 25, daily: 4 },
	battle: { label: "Fought in a battle", xp: 20, daily: 6 },
	order: { label: "Gave a battle order", xp: 15, daily: 10 },
	diplomacy: { label: "Shaped foreign policy", xp: 20, daily: 4 },
	vote: { label: "Cast a vote", xp: 15, daily: 6 },
	bill: { label: "Tabled a bill", xp: 25, daily: 3 },
	govern: { label: "Ran public business", xp: 12, daily: 6 },
	article: { label: "Published a story", xp: 30, daily: 2 },
	comment: { label: "Joined a discussion", xp: 5, daily: 6 },
	chat: { label: "Spoke on the radio", xp: 3, daily: 10 },
	react: { label: "Reacted", xp: 2, daily: 10 },
	saluted: { label: "Received a salute", xp: 4, daily: 10 },
	muster: { label: "Answered a muster", xp: 5, daily: 5 },
	mustered: { label: "Muster complete", xp: 15, daily: 5 },
	travel: { label: "Set out on a journey", xp: 10, daily: 3 },
	found: { label: "Founded something", xp: 40, daily: 2 },
	season: { label: "Fought a scenario", xp: 6, daily: 20 },
	forecast: { label: "Made a call", xp: 6, daily: 8 },
	called: { label: "Called it right", xp: 30, daily: 10 },
	drill: { label: "Finished a drill", xp: 0, daily: 30 },
	duel: { label: "Finished a duel", xp: 30, daily: 6 },
	directive: { label: "Directive complete", xp: 40, daily: 3 },
	streak: { label: "All directives complete", xp: 30, daily: 1 },
	effort: { label: "Weekly effort complete", xp: 100, daily: 2 }
} as const satisfies Record<string, CareerKind>;

export type CareerKindId = keyof typeof CAREER_KINDS;

/**
 * Which form action earns what: the page (":id" stands for one segment) and
 * the action's name. A hook applies this after an action succeeded.
 */
const CREDITS: Record<string, Partial<Record<string, CareerKindId>>> = {
	"/production": {
		startWork: "shift",
		collectAndClockIn: "shift",
		collectWage: "wage",
		startProduction: "production",
		queueAffordable: "production"
	},
	"/factory/:id": { startShift: "shift", collectPayment: "wage", expandFactory: "invest" },
	"/factory/create": { default: "found" },
	"/company/create": { default: "found" },
	"/training": {
		train: "training",
		reinforce: "training",
		bulkReinforce: "training",
		modernizeUnit: "training",
		completeTraining: "training",
		bulkCompleteTraining: "training",
		startExercise: "exercise",
		bulkExercise: "exercise",
		completeExercise: "exercise"
	},
	"/market": { buyStock: "trade", listStock: "trade" },
	"/market/:id": {
		buyListing: "trade",
		buyListingAsState: "trade",
		buyListingAsRegion: "trade",
		createListing: "trade",
		createRegionListing: "trade"
	},
	"/state/:id/market": { default: "trade" },
	"/bonds": { buy: "invest", redeem: "invest" },
	"/armaments": { buy: "trade", list: "trade", approve: "govern", reject: "govern" },
	"/supply": { convoy: "supply", repair: "supply", ration: "supply", stabilize: "supply" },
	"/domains": {
		naval: "battle",
		launchSatellite: "recon",
		spaceOp: "covert",
		openLane: "supply",
		openRoute: "supply",
		runRoute: "supply",
		convoy: "supply",
		repair: "supply",
		upgradeAi: "invest",
		upgradeSpaceDefence: "invest",
		closeZone: "govern"
	},
	"/intel": { buyDrone: "invest" },
	"/map": { launchRecon: "recon", launchSeaIntel: "recon" },
	"/ops": { launch: "covert", upgradeDefence: "invest" },
	"/ops/commando": { launch: "covert" },
	"/ops/network": {
		intrude: "covert",
		act: "covert",
		deep: "covert",
		exfil: "covert",
		plant: "covert",
		flip: "covert"
	},
	"/battle/:id": { deploy: "battle", order: "order" },
	"/war/:id": { proposeCeasefire: "diplomacy", answerCeasefire: "diplomacy" },
	"/war/corps": { startTraining: "training", assign: "training", commend: "govern" },
	"/region/:id": {
		startBattle: "battle",
		launchStrike: "strike",
		launchRecon: "recon",
		startTravel: "travel",
		purchaseVisa: "travel",
		startProgramme: "govern",
		startRevolution: "battle",
		joinRevolution: "battle",
		fightForFreedom: "battle"
	},
	"/region/:id/construction": { default: "govern" },
	"/region/:id/budget": { default: "govern" },
	"/region/:id/patronage": { default: "invest" },
	"/state/:id": {
		declareWar: "diplomacy",
		sanction: "diplomacy",
		bailout: "diplomacy",
		updateState: "govern",
		applyResidence: "travel",
		purchaseVisa: "travel"
	},
	"/state/:id/parliament": { vote: "vote", default: "govern" },
	"/state/:id/election/:id": { default: "vote" },
	"/state/:id/proposal/create": { default: "bill" },
	"/state/:id/foreign-affairs": { default: "diplomacy" },
	"/state/:id/budget": { default: "govern" },
	"/state/:id/debt": { default: "govern" },
	"/state/:id/energy": { default: "govern" },
	"/state/:id/construction": { default: "govern" },
	"/bloc/create": { default: "found" },
	"/bloc/:id": {
		proposeExpulsion: "diplomacy",
		voteExpulsion: "vote",
		voteApplication: "vote",
		voteBlocLeader: "vote",
		declareEmbargo: "diplomacy"
	},
	"/company/:id": {
		goPublic: "invest",
		depositBudget: "invest",
		buyShareListing: "trade",
		createShareListing: "trade"
	},
	"/party/create": { default: "found" },
	"/newspaper/create": { default: "found" },
	"/seasons/:id": { start: "season", command: "season" },
	"/posts/new": { default: "article" },
	"/posts/:id": { addComment: "comment", upvote: "react", commentVote: "react", votePoll: "vote" },
	"/chat/global": { send: "chat" },
	"/chat/party": { send: "chat" },
	"/chat/user/:id": { postMessage: "chat" }
};

const ROUTES = Object.entries(CREDITS).map(([route, actions]) => ({
	pattern: new RegExp(`^${route.replaceAll(":id", "[^/]+")}/?$`),
	wild: (route.match(/:id/g) ?? []).length,
	actions
}));
// "/ops/network" before "/ops/:id", so the exact page always wins.
ROUTES.sort((a, b) => a.wild - b.wild);

/** What a form action on a page earns, or null when it earns nothing. */
export function creditFor(pathname: string, action: string): CareerKindId | null {
	const route = ROUTES.find(({ pattern }) => pattern.test(pathname));
	if (!route) return null;
	return route.actions[action] ?? route.actions.default ?? null;
}

// ── Ranks ───────────────────────────────────────────────────────────────────

/** Experience needed in total to reach a level. */
export const xpForLevel = (level: number) => 60 * (level - 1) * level;

export function levelFor(xp: number): number {
	let level = 1;
	while (xp >= xpForLevel(level + 1)) level++;
	return level;
}

export type Insignia = { chevrons?: number; bars?: number; stars?: number; wreath?: boolean };

export interface CareerRank {
	label: string;
	from: number;
	insignia: Insignia;
}

export const CAREER_RANKS: readonly CareerRank[] = [
	{ label: "Recruit", from: 1, insignia: {} },
	{ label: "Private", from: 2, insignia: { chevrons: 1 } },
	{ label: "Corporal", from: 3, insignia: { chevrons: 2 } },
	{ label: "Sergeant", from: 5, insignia: { chevrons: 3 } },
	{ label: "Staff Sergeant", from: 7, insignia: { chevrons: 3, bars: 1 } },
	{ label: "Lieutenant", from: 9, insignia: { bars: 1 } },
	{ label: "Captain", from: 12, insignia: { bars: 2 } },
	{ label: "Major", from: 15, insignia: { bars: 3 } },
	{ label: "Lieutenant Colonel", from: 19, insignia: { bars: 2, stars: 1 } },
	{ label: "Colonel", from: 23, insignia: { bars: 3, stars: 1 } },
	{ label: "Brigadier", from: 28, insignia: { stars: 1, wreath: true } },
	{ label: "Major General", from: 34, insignia: { stars: 2, wreath: true } },
	{ label: "Lieutenant General", from: 40, insignia: { stars: 3, wreath: true } },
	{ label: "General", from: 48, insignia: { stars: 4, wreath: true } },
	{ label: "Marshal", from: 60, insignia: { stars: 5, wreath: true } }
];

export const rankFor = (level: number): CareerRank => CAREER_RANKS.findLast((rank) => rank.from <= level)!;

export interface CareerStanding {
	xp: number;
	level: number;
	rank: CareerRank;
	next: CareerRank | null;
	/** Experience into this level, and what the level takes. */
	into: number;
	span: number;
}

export function standingFor(xp: number): CareerStanding {
	const level = levelFor(xp);
	const base = xpForLevel(level);
	return {
		xp,
		level,
		rank: rankFor(level),
		next: CAREER_RANKS.find((rank) => rank.from > level) ?? null,
		into: xp - base,
		span: xpForLevel(level + 1) - base
	};
}

// ── Directives ──────────────────────────────────────────────────────────────

export interface Directive {
	id: string;
	/** One directive comes from each desk, so a day is never all one thing. */
	desk: "front" | "home" | "people";
	title: string;
	/** Any of these counts towards it. */
	kinds: readonly CareerKindId[];
	goal: number;
	href: string;
}

export const DIRECTIVES: readonly Directive[] = [
	{ id: "drill", desk: "front", title: "Finish 2 drills", kinds: ["drill"], goal: 2, href: "/drills" },
	{ id: "orders", desk: "front", title: "Give a battle order", kinds: ["order"], goal: 1, href: "/war" },
	{ id: "duel", desk: "front", title: "Finish a duel", kinds: ["duel"], goal: 1, href: "/duels" },
	{
		id: "forces",
		desk: "front",
		title: "Train or exercise a unit",
		kinds: ["training", "exercise"],
		goal: 1,
		href: "/training"
	},
	{ id: "eyes", desk: "front", title: "Fly a recon mission", kinds: ["recon"], goal: 1, href: "/map" },
	{ id: "shift", desk: "home", title: "Work a shift", kinds: ["shift"], goal: 1, href: "/production" },
	{ id: "output", desk: "home", title: "Queue production", kinds: ["production"], goal: 1, href: "/production" },
	{ id: "trade", desk: "home", title: "Close 2 trades", kinds: ["trade", "invest"], goal: 2, href: "/market" },
	{ id: "drill-home", desk: "home", title: "Finish a drill", kinds: ["drill"], goal: 1, href: "/drills" },
	{ id: "supply", desk: "home", title: "Move supplies", kinds: ["supply"], goal: 1, href: "/supply" },
	{ id: "call", desk: "people", title: "Call 2 outcomes", kinds: ["forecast"], goal: 2, href: "/war" },
	{ id: "radio", desk: "people", title: "Say 3 things on the radio", kinds: ["chat"], goal: 3, href: "/chat/global" },
	{ id: "salute", desk: "people", title: "React to 3 posts or messages", kinds: ["react"], goal: 3, href: "/posts" },
	{ id: "vote", desk: "people", title: "Cast a vote", kinds: ["vote"], goal: 1, href: "/civic" },
	{
		id: "press",
		desk: "people",
		title: "Write or discuss a story",
		kinds: ["article", "comment"],
		goal: 1,
		href: "/posts"
	}
];

export const DESKS = ["front", "home", "people"] as const;

export const CAREER = {
	/** Paid into the wallet per directive, and once more for all three. */
	DIRECTIVE_CASH: 500,
	ALL_DONE_CASH: 1_500,
	/** Extra experience per day of the running streak, up to a week. */
	STREAK_XP: 10,
	STREAK_MAX: 7,
	/** Each directive can be exchanged once a day. */
	SWAPS_PER_SLOT: 1,
	/** A state's weekly goal in experience per resident, and its bounds. */
	EFFORT_PER_RESIDENT: 250,
	EFFORT_MIN: 500,
	EFFORT_MAX: 100_000,
	/** What a resident must have put in to draw the bonus. */
	EFFORT_SHARE: 50,
	EFFORT_CASH: 2_500
} as const;

/** The UTC day a moment falls on, "2026-12-23". */
export const utcDay = (at: Date) => at.toISOString().slice(0, 10);

/** The ISO week a moment falls in, "2026-W52". */
export function isoWeek(at: Date): string {
	const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
	// The week belongs to the year its Thursday is in.
	day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
	const start = Date.UTC(day.getUTCFullYear(), 0, 1);
	const week = Math.ceil(((day.getTime() - start) / 86_400_000 + 1) / 7);
	return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** A small stable hash, so the same player gets the same day on every server. */
export function stableHash(text: string): number {
	let hash = 2_166_136_261;
	for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16_777_619);
	return (hash ^ (hash >>> 13)) >>> 0;
}

/** The directive of one desk for a player's day; `swap` picks the next one. */
export function directiveFor(accountId: string, day: string, slot: number, swap = 0): Directive {
	const pool = DIRECTIVES.filter((directive) => directive.desk === DESKS[slot]);
	return pool[(stableHash(`${accountId}|${day}|${slot}`) + swap) % pool.length]!;
}

export const directiveById = (id: string) => DIRECTIVES.find((directive) => directive.id === id) ?? null;

/** The day before a UTC day. */
export const dayBefore = (day: string) => utcDay(new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000));

export const effortGoal = (residents: number) =>
	Math.min(CAREER.EFFORT_MAX, Math.max(CAREER.EFFORT_MIN, residents * CAREER.EFFORT_PER_RESIDENT));

// ── What pages receive ──────────────────────────────────────────────────────

export interface DirectiveView {
	slot: number;
	id: string;
	title: string;
	href: string;
	goal: number;
	progress: number;
	claimed: boolean;
	canSwap: boolean;
}

export interface EffortView {
	stateId: number;
	stateName: string;
	week: string;
	goal: number;
	progress: number;
	share: number;
	complete: boolean;
	claimed: boolean;
}

/** What everyone can see of a player's career. */
export interface ServiceRecord {
	xp: number;
	bestStreak: number;
	duel: { rating: number; wins: number; losses: number };
	salutes: number;
	/** The viewer already saluted today. */
	saluted: boolean;
}

export interface CareerView {
	xp: number;
	streak: number;
	/** The streak still counts but today isn't done yet. */
	streakAtRisk: boolean;
	directives: DirectiveView[];
	effort: EffortView | null;
	duel: { rating: number; wins: number; losses: number };
}

/** Sent on the player's own line after something was earned. */
export interface CareerNews {
	kind: CareerKindId;
	label: string;
	xp: number;
	total: number;
	/** Set when this pushed the player into a new rank. */
	promotedTo?: string;
	/** A directive that just reached its goal. */
	ready?: string;
}

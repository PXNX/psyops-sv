/**
 * Chronicle world state. Everything is plain JSON data: a world can be
 * serialised to localStorage, exported to a file, and resumed exactly,
 * because the RNG state travels inside it.
 */

export type Role = "oligarch" | "farmer" | "merchant" | "artisan" | "soldier" | "priest" | "scribe";

export type Biome = "plains" | "river" | "forest" | "hills" | "coast" | "steppe";

export type DisasterKind =
	"drought" | "flood" | "blight" | "epidemic" | "harsh winter" | "wildfire" | "earthquake" | "locusts";

export interface Disaster {
	kind: DisasterKind;
	/** 0..1 */
	severity: number;
	startedTick: number;
	endsTick: number;
}

/** Flows accumulated over the current month; reset into `lastFlow` monthly. */
export interface MonthlyFlow {
	foodProduced: number;
	foodConsumed: number;
	births: number;
	deaths: number;
	netMigration: number;
	foodImported: number;
	foodExported: number;
	taxPaid: number;
	/** Total waste shed by the settlement this month (all streams). */
	wasteGenerated: number;
	/** Waste sorted and processed this month. */
	wasteProcessed: number;
	/** Materials recovered from refuse, by stream. */
	recTimber: number;
	recStone: number;
	recOre: number;
	recGoods: number;
	/** Organic waste composted into the fields this month. */
	composted: number;
}

export function emptyFlow(): MonthlyFlow {
	return {
		foodProduced: 0,
		foodConsumed: 0,
		births: 0,
		deaths: 0,
		netMigration: 0,
		foodImported: 0,
		foodExported: 0,
		taxPaid: 0,
		wasteGenerated: 0,
		wasteProcessed: 0,
		recTimber: 0,
		recStone: 0,
		recOre: 0,
		recGoods: 0,
		composted: 0
	};
}

export interface Settlement {
	id: string;
	name: string;
	polityId: string;
	biome: Biome;
	/** Map coordinates, 0..100. */
	x: number;
	y: number;
	population: number;
	/** Grain units; one person eats ~0.85 units per day. */
	food: number;
	timber: number;
	stone: number;
	ore: number;
	/** Manufactured goods, sold for coin. */
	goods: number;
	/** Local resource endowments, 0..~1.5: how rich the land is in each. */
	endowment: { timber: number; stone: number; ore: number };
	/**
	 * Fraction of each endowment not yet extracted, 0..1. Primary extraction
	 * thins the vein/stand/quarry; timber regrows, stone and ore do not, so
	 * recovered refuse becomes the deeper source over centuries.
	 */
	endowmentLeft: { timber: number; stone: number; ore: number };
	/**
	 * Unprocessed refuse stockpiles by stream. Everything the settlement
	 * makes, eats, breaks or smelts sheds waste here; what is not sorted
	 * and recovered stays as a health and order burden on the town.
	 */
	waste: { timber: number; stone: number; ore: number; organic: number; goods: number };
	/** 0..1 share of the settlement that can read, reckon and be taught. */
	education: number;
	fertility: number;
	water: number;
	/** 0..1 roads, markets, granaries. */
	infrastructure: number;
	/** 0..1 walls, terrain, watchtowers. */
	fortification: number;
	/** Standing militia (people, not a stat abstraction). */
	militia: number;
	priceFood: number;
	monthsOfFood: number;
	/** 0..1 derived from monthsOfFood. */
	foodSecurity: number;
	/** 0..1 */
	stability: number;
	/** 0..1 */
	unrest: number;
	disaster: Disaster | null;
	deserted: boolean;
	lastRevoltTick: number;
	flow: MonthlyFlow;
	lastFlow: MonthlyFlow;
}

export type Edict =
	"balanced" | "release_grain" | "raise_taxes" | "cut_taxes" | "levy_militia" | "fortify" | "invest" | "amnesty";

/**
 * Standing laws of a polity: durable legislation, as opposed to edicts
 * (monthly executive posture). Laws are decided through the existing
 * offices — presidential decree, ministerial auto-execution within a
 * ministry's remit, or a parliamentary vote — see laws.ts.
 */
export type LawId =
	| "cadastre"
	| "estate_tax"
	| "grain_reserve"
	| "grain_requisition"
	| "price_controls"
	| "anti_hoarding"
	| "land_reform"
	| "schooling_mandate"
	| "sanitation_code"
	| "quarantine"
	| "guild_licensing"
	| "labor_code"
	| "conscription"
	| "standing_army"
	| "arms_monopoly"
	| "tariffs"
	| "free_market"
	| "border_permits"
	| "press_licensing"
	| "clergy_establishment"
	| "university_charter"
	| "central_bank"
	| "public_works"
	| "poor_relief"
	| "road_tolls"
	| "fire_brigade";

export type TechId =
	| "agronomy"
	| "irrigation"
	| "metallurgy"
	| "manufacturing"
	| "tactics"
	| "engineering"
	| "medicine"
	| "logistics"
	| "printing"
	| "reclamation"
	| "sanitation"
	| "steelworking"
	| "siege_engineering"
	| "accountancy";

export interface Polity {
	id: string;
	name: string;
	color: string;
	treasury: number;
	/** Fraction of income taken monthly, 0.04..0.30. */
	taxRate: number;
	legitimacy: number;
	/** Grain units held in the polity reserve. */
	grainReserve: number;
	rulerId: string | null;
	edict: Edict;
	edictReason: string;
	lastWarTick: number;
	/** Research points accumulated per technology; level = points / cost, 0..1. */
	research: Record<TechId, number>;
	researchFocus: TechId;
	researchReason: string;
	/** Laws currently in force, in enactment order. */
	laws: LawId[];
	/** Tick of the last enactment or repeal; councils legislate slowly. */
	lastLawTick: number;
	lawReason: string;
}

export type CompanyKind = "bank" | "news" | "manufacturing";

export interface Newspaper {
	id: string;
	name: string;
	/** Settlement the paper is published in and mostly read in. */
	settlementId: string;
	/** 0..1 share of the locality that reads it; recomputed monthly. */
	reach: number;
	/** 0..1: falls when coverage contradicts observable reality. */
	credibility: number;
	/** -1..1: positive defends the council, negative attacks it. */
	bias: number;
	/** -1..1 sentiment of the latest edition toward the local ruler. */
	lastSentiment: number;
	lastHeadline: string;
	lastTick: number;
	/** Paid advertisements running beside the news (companies.ts). */
	ads: AdContract[];
}

/**
 * A company buying space in a newspaper. The advertiser pays `paid` coin each
 * month the contract runs, and reads as a boost to its own trade: manufactured
 * goods sell better and banks take in more deposits where the paper is read.
 */
export interface AdContract {
	/** The advertising company (never a news outlet). */
	companyId: string;
	/** Coin the advertiser pays the paper per month. */
	paid: number;
	sinceTick: number;
}

export interface Company {
	id: string;
	name: string;
	kind: CompanyKind;
	/** Owning oligarch. On death the company passes to a local heir or dissolves. */
	ownerId: string;
	homeSettlementId: string;
	polityId: string;
	/** Coin on hand inside the company (bank reserves, press funds, workshop float). */
	cash: number;
	foundedTick: number;
	dissolved: boolean;
	lastDecision: string;
	newspapers: Newspaper[];
}

export type LoanStatus = "active" | "repaid" | "defaulted";

export interface Loan {
	id: string;
	bankId: string;
	borrowerKind: "polity" | "oligarch";
	borrowerId: string;
	purpose: string;
	principal: number;
	/** Principal repaid so far. */
	repaid: number;
	/** Monthly interest on the outstanding balance, as a fraction. */
	rate: number;
	termMonths: number;
	issuedTick: number;
	dueTick: number;
	missedPayments: number;
	status: LoanStatus;
}

export interface Skills {
	farming: number;
	trade: number;
	warfare: number;
	craft: number;
	admin: number;
}

/** Stable personality weights, 0..1. They bend every decision the person makes. */
export interface Traits {
	ambition: number;
	greed: number;
	compassion: number;
	caution: number;
}

export interface Needs {
	food: number;
	safety: number;
	status: number;
	income: number;
}

/**
 * What a person believes about a settlement. Beliefs are imperfect and go
 * stale: migration and trade decisions act on beliefs, not on the truth,
 * which is how rumours and bad harvests elsewhere pull people the wrong way.
 */
export interface Belief {
	foodPrice: number;
	safety: number;
	confidence: number;
	tick: number;
}

export interface Estate {
	/** Share of the settlement's land, 0..1 across its oligarchs. */
	land: number;
	/** Grain units personally controlled. */
	granary: number;
	guildShares: number;
	loyalMilitia: number;
}

export interface Person {
	id: string;
	name: string;
	settlementId: string;
	role: Role;
	age: number;
	lifespan: number;
	alive: boolean;
	wealth: number;
	/** 0..1 */
	health: number;
	/** 0..1 personal schooling: what this person was actually taught. */
	education: number;
	popularity: number;
	influence: number;
	isOligarch: boolean;
	estate: Estate | null;
	skills: Skills;
	traits: Traits;
	needs: Needs;
	beliefs: Record<string, Belief>;
	/** personId -> trust, -1..1 (sparse). */
	relationships: Record<string, number>;
	lastGoal: string;
	lastDecision: string;
}

export interface PolityRelation {
	a: string;
	b: string;
	/** 0..1 trade intensity. */
	trade: number;
	/** -1..1 */
	trust: number;
	/** 0..1 */
	rivalry: number;
	state: "peace" | "truce" | "war";
	warId: string | null;
	sinceTick: number;
	truceUntil: number;
}

export interface War {
	id: string;
	attackerId: string;
	defenderId: string;
	targetSettlementId: string;
	cause: string;
	startedTick: number;
	endedTick: number | null;
	battles: number;
	attackerLosses: number;
	defenderLosses: number;
	attackerGains: number;
	defenderGains: number;
	attackerExhaustion: number;
	defenderExhaustion: number;
	status: "active" | "ended";
	outcome: string;
}

export type EventCategory =
	"environment" | "economy" | "politics" | "war" | "migration" | "population" | "oligarch" | "science" | "media";

export interface HistoryEvent {
	id: string;
	tick: number;
	/** formatDate(tick) at recording time. */
	date: string;
	category: EventCategory;
	title: string;
	summary: string;
	settlementId?: string;
	polityId?: string;
	personId?: string;
}

/**
 * A seat inside the world. Every oligarch holds one: a human's seat speaks
 * through a real account, a bot's through the simulation. The seat gives its
 * holder the same estate, purse, popularity and influence, the same council
 * succession, the same wars. What a human replaces is only the bot's choice -
 * which estate action to take, and, if they hold the council seal, which
 * edicts and laws to set. A human can take over a bot's magnate and hand it
 * back; bots keep every office no person holds, so a world plays fine alone
 * and several players can hold seats in the same shared world.
 */
export type PlayerOfficeKind = "citizen" | "magnate" | "minister" | "ruler";

/** Who drives a seat: a signed-in person, or the simulation itself. */
export type SeatKind = "player" | "bot";

export interface PlayerSeat {
	id: string;
	/**
	 * "player" for a signed-in account, "bot" for a simulation-held seat.
	 * Bot seats exist so every oligarch is represented by one seat model;
	 * only player seats make a world shared or give a ruler's orders.
	 */
	kind: SeatKind;
	/** The account behind the seat ("bot:<personId>" for a bot seat). */
	accountId: string;
	/** The notable the player speaks through. */
	personId: string;
	/** Persona name, as the player wants it read in the chronicle. */
	name: string;
	/** Honorific the player can style freely ("Captain of the Watch"). */
	title: string;
	bio: string;
	/** Banner colour for the map and rosters, "#rrggbb". */
	color: string;
	polityId: string;
	settlementId: string;
	joinedTick: number;
	lastSeenTick: number;
	/** Last estate action; a house acts once a month, like the bots. */
	lastActionTick: number;
	/** Last order of any kind; councils defer for a season after it. */
	lastOrderTick: number;
	/** Last council order (only while ruling). */
	lastCouncilTick: number;
	/** Last proclamation, to keep the chronicle from drowning in speeches. */
	lastProclaimTick: number;
	/** Latest office read from the polity (refreshed monthly). */
	office: PlayerOfficeKind;
	officeSinceTick: number;
	ordersIssued: number;
	/** False once the person behind the seat dies; an heir may take over. */
	alive: boolean;
}

export interface MonthStat {
	tick: number;
	population: number;
	food: number;
	avgPrice: number;
	stability: number;
	wars: number;
	/** Births recorded during the finished month. */
	births: number;
	/** Deaths recorded during the finished month. */
	deaths: number;
	/** Gross notable migration during the finished month (sum of |flows|). */
	migration: number;
	/** Population-weighted mean unrest, 0..1. */
	unrest: number;
	/** Population-weighted mean schooling, 0..1. */
	education: number;
	/** Sum of every polity treasury. */
	treasury: number;
}

/** One settlement's monthly reckoning, for map replay and per-town charts. */
export interface SettlementStat {
	tick: number;
	settlementId: string;
	population: number;
	/** Owning polity at this tick (conquest changes it). */
	polityId: string;
	foodSecurity: number;
	unrest: number;
	education: number;
	monthsOfFood: number;
}

export interface TradeFlow {
	fromId: string;
	toId: string;
	food: number;
	price: number;
	tick: number;
}

/**
 * The chronicler's influence: the watcher's limited hold on an otherwise
 * self-playing world. One point is earned per season of simulated time, so
 * interventions stay occasional instead of becoming a second control loop.
 */
export const INFLUENCE_START = 3;
export const INFLUENCE_MAX = 5;
export const INFLUENCE_EVERY_DAYS = 90;

export interface World {
	version: 6;
	seed: string;
	rngState: number;
	tick: number;
	/** Slow environmental drift; positive makes disasters likelier and worse. */
	climateIndex: number;
	/** Remaining influence points; spent on interventions (see interventions.ts). */
	influence: number;
	/** Tick the last influence point was earned. */
	lastInfluenceTick: number;
	settlements: Settlement[];
	polities: Polity[];
	people: Person[];
	/** Human players living inside this world (bots fill every other office). */
	players: PlayerSeat[];
	relations: Record<string, PolityRelation>;
	wars: War[];
	companies: Company[];
	loans: Loan[];
	history: HistoryEvent[];
	stats: MonthStat[];
	/** Per-settlement monthly snapshots, oldest first, capped like stats. */
	settlementStats: SettlementStat[];
	/** Most recent month's trade routes, for the map and knowledge updates. */
	lastTrades: TradeFlow[];
	counters: {
		event: number;
		war: number;
		person: number;
		company: number;
		loan: number;
		newspaper: number;
		seat: number;
	};
}

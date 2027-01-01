// Single source of truth for the app's navigation. The desktop sidebar, the
// phone menu sheet, the command palette and the dashboard directory all read
// from this list, so a destination is added or moved in exactly one place.

export type NavIcon =
	| "overview"
	| "map"
	| "chronicle"
	| "intel"
	| "ops"
	| "comms"
	| "inbox"
	| "forces"
	| "war"
	| "armaments"
	| "supply"
	| "drills"
	| "duels"
	| "production"
	| "market"
	| "company"
	| "bonds"
	| "transactions"
	| "state"
	| "region"
	| "party"
	| "bloc"
	| "civic"
	| "domains"
	| "seasons"
	| "visas"
	| "fallen"
	| "posts"
	| "newspaper"
	| "glossary"
	| "docs"
	| "changelog"
	| "profile"
	| "settings"
	| "premium"
	| "giftcode"
	| "moderation"
	| "admin";

export type AppNavGroupId = "command" | "forces" | "economy" | "state" | "press" | "account" | "staff";

export interface AppNavItem {
	href: string;
	label: string;
	/** One-line hint shown in the command palette, phone sheet and directory. */
	description: string;
	icon: NavIcon;
	/** Extra search words for the command palette. */
	keywords?: string[];
	/** Other URL prefixes that belong to this destination. */
	aliases?: string[];
	/** In the primary phone bottom bar. */
	dock?: boolean;
}

/** Phone bottom-bar order; the labels come from the matching APP_SECTIONS entries. */
export const DOCK_HREFS = ["/", "/map", "/posts", "/training", "/production"] as const;

export interface AppNavGroup {
	id: AppNavGroupId;
	label: string;
	blurb: string;
	items: AppNavItem[];
}

export const APP_NAV_GROUPS: AppNavGroup[] = [
	{
		id: "command",
		label: "Command",
		blurb: "What is happening now",
		items: [
			{
				href: "/",
				label: "Overview",
				description: "Command deck, front lines and daily directives",
				icon: "overview",
				keywords: ["dashboard", "home", "briefing"],
				dock: true
			},
			{
				href: "/map",
				label: "Map",
				description: "Situation chart, regions and live forces",
				icon: "map",
				keywords: ["situation", "globe", "chart"],
				dock: true
			},
			{
				href: "/chronicle",
				label: "Chronicle",
				description: "Shared worlds, councils and the long simulation",
				icon: "chronicle",
				keywords: ["world", "history", "simulation"]
			},
			{
				href: "/intel",
				label: "Intel",
				description: "Directorate desk, intercepts and imagery",
				icon: "intel",
				keywords: ["recon", "reports", "sitrep"]
			},
			{
				href: "/ops",
				label: "Ops",
				description: "Covert operations, commando missions and networks",
				icon: "ops",
				keywords: ["operations", "covert", "commando", "cyber"]
			},
			{
				href: "/chat",
				label: "Comms",
				description: "Signal rooms, parties and direct lines",
				icon: "comms",
				keywords: ["chat", "messages", "radio"]
			},
			{
				href: "/inbox",
				label: "Inbox",
				description: "The mailroom, notices and dispatches",
				icon: "inbox",
				keywords: ["mail", "notifications"]
			}
		]
	},
	{
		id: "forces",
		label: "Forces",
		blurb: "Units, fronts and readiness",
		items: [
			{
				href: "/training",
				label: "Forces",
				description: "Order of battle, recruitment and the drill yard",
				icon: "forces",
				keywords: ["army", "navy", "aviation", "military", "order of battle"],
				aliases: ["/battle"],
				dock: true
			},
			{
				href: "/war",
				label: "Wars",
				description: "Fronts, war records and corps",
				icon: "war",
				keywords: ["battle", "front", "conflict"]
			},
			{
				href: "/armaments",
				label: "Armaments",
				description: "Arms market, licences and deliveries",
				icon: "armaments",
				keywords: ["weapons", "trades", "equipment"]
			},
			{
				href: "/supply",
				label: "Supply",
				description: "Depot ledger, convoys and waybills",
				icon: "supply",
				keywords: ["logistics", "convoy", "depot"]
			},
			{
				href: "/drills",
				label: "Drills",
				description: "Short daily drills and the leaderboard",
				icon: "drills",
				keywords: ["training", "practice", "games"]
			},
			{
				href: "/duels",
				label: "Duels",
				description: "Head-to-head skirmish tables",
				icon: "duels",
				keywords: ["match", "skirmish", "pvp"]
			}
		]
	},
	{
		id: "economy",
		label: "Economy",
		blurb: "Industry, exchange and treasury",
		items: [
			{
				href: "/production",
				label: "Production",
				description: "Factory floor, work orders and storeroom",
				icon: "production",
				keywords: ["factory", "industry", "goods"],
				aliases: ["/factory"],
				dock: true
			},
			{
				href: "/market",
				label: "Market",
				description: "Exchange floor, quotes and listed companies",
				icon: "market",
				keywords: ["exchange", "trade", "stocks", "prices"]
			},
			{
				href: "/company",
				label: "Companies",
				description: "Company register, holdings and annual reports",
				icon: "company",
				keywords: ["corporations", "business", "register"]
			},
			{
				href: "/bonds",
				label: "Bonds",
				description: "Treasury certificates and coupon payments",
				icon: "bonds",
				keywords: ["debt", "yield", "investment"]
			},
			{
				href: "/transactions",
				label: "Transactions",
				description: "Statement of account and money movements",
				icon: "transactions",
				keywords: ["ledger", "payments", "history"]
			}
		]
	},
	{
		id: "state",
		label: "State",
		blurb: "Nations, regions and politics",
		items: [
			{
				href: "/state",
				label: "States",
				description: "The almanac of every state and alliance",
				icon: "state",
				keywords: ["countries", "nations", "almanac"]
			},
			{
				href: "/region",
				label: "Regions",
				description: "Regional gazetteer, works and populations",
				icon: "region",
				keywords: ["provinces", "territory", "construction"]
			},
			{
				href: "/party",
				label: "Parties",
				description: "Political parties, rosters and manifestos",
				icon: "party",
				keywords: ["politics", "elections"]
			},
			{
				href: "/bloc",
				label: "Blocs",
				description: "Military alliances and their charters",
				icon: "bloc",
				keywords: ["alliance", "treaty", "coalition"]
			},
			{
				href: "/civic",
				label: "Patronage",
				description: "The patron's ledger and public works",
				icon: "civic",
				keywords: ["projects", "buildings", "oligarch"]
			},
			{
				href: "/domains",
				label: "Domains",
				description: "Constellations, blockades and strategic reach",
				icon: "domains",
				keywords: ["space", "orbital", "gps", "satellites"]
			},
			{
				href: "/seasons",
				label: "Seasons",
				description: "Seasonal objectives and rewards",
				icon: "seasons",
				keywords: ["pass", "rewards", "campaign"]
			},
			{
				href: "/visas",
				label: "Visas",
				description: "Travel papers and residence permits",
				icon: "visas",
				keywords: ["residency", "passport", "travel"]
			},
			{
				href: "/fallen",
				label: "Memorial",
				description: "Fallen states and blocs remembered",
				icon: "fallen",
				keywords: ["fallen", "memorial", "candles"]
			}
		]
	},
	{
		id: "press",
		label: "Press & reference",
		blurb: "Dispatches, manuals and records",
		items: [
			{
				href: "/posts",
				label: "Posts",
				description: "The front page, dispatches and subscribed feeds",
				icon: "posts",
				keywords: ["news", "articles", "press", "feed"],
				dock: true
			},
			{
				href: "/newspaper",
				label: "Newspapers",
				description: "Published sheets and newsroom mastheads",
				icon: "newspaper",
				keywords: ["press", "editions", "journalism"]
			},
			{
				href: "/glossary",
				label: "Glossary",
				description: "Field-manual lexicon and word drill",
				icon: "glossary",
				keywords: ["terms", "definitions", "help"]
			},
			{
				href: "/docs",
				label: "Field manual",
				description: "Guides to every system and command",
				icon: "docs",
				keywords: ["docs", "documentation", "guide", "tutorial"]
			},
			{
				href: "/changelog",
				label: "Changelog",
				description: "What shipped in the war room",
				icon: "changelog",
				keywords: ["updates", "releases", "news"]
			}
		]
	},
	{
		id: "account",
		label: "Account",
		blurb: "Operator settings and support",
		items: [
			{
				href: "/settings",
				label: "Settings",
				description: "Appearance, notifications and account",
				icon: "settings",
				keywords: ["preferences", "theme", "profile"]
			},
			{
				href: "/premium",
				label: "Premium",
				description: "Supporter plans and perks",
				icon: "premium",
				keywords: ["subscription", "plans"]
			},
			{
				href: "/giftcode",
				label: "Gift codes",
				description: "Redeem codes for rewards",
				icon: "giftcode",
				keywords: ["redeem", "code", "gift"]
			},
			{
				href: "/my-moderation",
				label: "Moderation record",
				description: "Your own reports and moderation history",
				icon: "moderation",
				keywords: ["reports", "actions", "record"]
			}
		]
	}
];

/** Flat list with group metadata, kept for consumers that only need an index. */
export const APP_SECTIONS = APP_NAV_GROUPS.flatMap((group) =>
	group.items.map((item) => ({ ...item, groupId: group.id, groupLabel: group.label }))
);

export type AppSection = (typeof APP_SECTIONS)[number];

/** Staff-only destinations, added to the shell for the roles that can open them. */
export const APP_STAFF_NAV: AppNavItem[] = [
	{
		href: "/moderators",
		label: "Moderation",
		description: "Reports, actions and the moderator roster",
		icon: "moderation",
		keywords: ["staff", "reports", "actions"],
		dock: false
	},
	{
		href: "/admin",
		label: "Admin",
		description: "Broadcasts, users, flags and telemetry",
		icon: "admin",
		keywords: ["administration", "staff", "telemetry"]
	}
];

/** The nav entry that owns a path, longest prefix first. */
export function findNavItem(pathname: string, items: AppNavItem[]): AppNavItem | null {
	let match: AppNavItem | null = null;
	let bestLength = -1;
	const matchesPrefix = (prefix: string) => pathname === prefix || pathname.startsWith(prefix + "/");
	for (const item of items) {
		if (item.href === "/") {
			if (pathname === "/") return item;
			continue;
		}
		const prefixes = [item.href, ...(item.aliases ?? [])];
		for (const prefix of prefixes) {
			if (!matchesPrefix(prefix) || prefix.length <= bestLength) continue;
			match = item;
			bestLength = prefix.length;
		}
	}
	return match;
}

const FALLBACK_LABELS: Record<string, string> = {
	user: "Profile",
	moderators: "Moderation record"
};

/** A human label for the top bar breadcrumb: Forces rather than /training. */
export function sectionLabelFor(pathname: string, items: AppNavItem[]): string {
	const item = findNavItem(pathname, items);
	if (item) return item.label;
	const segment = pathname.split("/")[1];
	if (!segment) return "Overview";
	return FALLBACK_LABELS[segment] ?? segment.replace(/-/g, " ");
}

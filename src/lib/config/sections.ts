// Every top-level destination in one place. The dock shows a curated few
// (`dock`), while the Overview directory and the command palette list the
// rest - so a section is added here once and appears everywhere.

export interface AppSection {
	href: string;
	label: string;
	/** In the primary dock (the always-visible entry points). */
	dock?: boolean;
}

export const APP_SECTIONS: AppSection[] = [
	{ href: "/", label: "Overview", dock: true },
	{ href: "/chronicle", label: "Chronicle" },
	{ href: "/map", label: "Map", dock: true },
	{ href: "/posts", label: "Posts", dock: true },
	{ href: "/chat", label: "Comms" },
	{ href: "/market", label: "Market" },
	{ href: "/training", label: "Forces", dock: true },
	{ href: "/intel", label: "Intel" },
	{ href: "/ops", label: "Ops" },
	{ href: "/supply", label: "Supply" },
	{ href: "/armaments", label: "Armaments" },
	{ href: "/civic", label: "Patronage" },
	{ href: "/domains", label: "Domains" },
	{ href: "/production", label: "Production", dock: true },
	{ href: "/bonds", label: "Bonds" },
	{ href: "/seasons", label: "Seasons" },
	{ href: "/drills", label: "Drills" },
	{ href: "/duels", label: "Duels" },
	{ href: "/inbox", label: "Inbox" },
	{ href: "/transactions", label: "Transactions" },
	{ href: "/settings", label: "Settings" }
];

// src/lib/config/glossary.ts
// The in-game glossary: the vocabulary the rest of the app assumes you know,
// in plain words, grouped by the area of the game it belongs to.
//
// Definitions are derived from the config modules, services and player docs
// that own each rule (docs/SPEC_*.md, src/lib/docs/*.md and src/lib/config/game).
// This file is pure data plus pure search helpers: no database, no SvelteKit,
// so the page and its tests share exactly the same filtering logic.

export type GlossaryArea = "economy" | "military" | "politics" | "map" | "society" | "chronicle";

export interface GlossaryAreaSpec {
	id: GlossaryArea;
	label: string;
	blurb: string;
}

export const GLOSSARY_AREAS = [
	{ id: "economy", label: "Economy", blurb: "Money, factories, markets and the state's purse." },
	{ id: "military", label: "Military", blurb: "Armies, fleets, battles and the logistics behind them." },
	{ id: "politics", label: "Politics", blurb: "Parties, elections, government and public support." },
	{ id: "map", label: "Map", blurb: "Regions, sea hexes, airspace and what you can see." },
	{ id: "society", label: "Society", blurb: "People, needs, health and the scores around them." },
	{ id: "chronicle", label: "Chronicle", blurb: "The persistent world simulation and its vocabulary." }
] as const satisfies readonly GlossaryAreaSpec[];

export interface GlossaryEntry {
	/** Stable anchor id, also the URL fragment: /glossary#supply. */
	id: string;
	term: string;
	area: GlossaryArea;
	/** One to three player-friendly sentences. */
	definition: string;
	/** Ids of related entries. */
	seeAlso?: readonly string[];
	/** In-app page where the thing matters, when there is one. */
	href?: string;
}

export const GLOSSARY = [
	// ── Economy ─────────────────────────────────────────────────────────────
	{
		id: "bond",
		term: "Bond",
		area: "economy",
		definition:
			"A loan to a state treasury, sold in slices. You pay a principal, collect coupons while it runs and get the principal back at maturity; the state records who issued the offering.",
		seeAlso: ["coupon", "credit-rating"],
		href: "/bonds"
	},
	{
		id: "coupon",
		term: "Coupon",
		area: "economy",
		definition:
			"The interest a bond pays, twice a game year - about every 3.5 real days. The rate is fixed when you buy, so a later change in the state's credit rating cannot alter a bond already sold.",
		seeAlso: ["bond", "credit-rating"],
		href: "/bonds"
	},
	{
		id: "credit-rating",
		term: "Credit rating",
		area: "economy",
		definition:
			"An A-E grade of how risky a state's debt is, built from debt-to-GDP, its treasury cushion, wars, stability, capitulation and allies. The worse the grade, the higher the coupon on new bonds.",
		seeAlso: ["bond", "coupon", "treasury"],
		href: "/bonds"
	},
	{
		id: "company-budget",
		term: "Company budget",
		area: "economy",
		definition:
			"The money a company holds, separate from its owner's wallet. Wages, factory expansion and other company costs come out of it, and the company page shows what it can afford.",
		seeAlso: ["ebitda"],
		href: "/company"
	},
	{
		id: "ebitda",
		term: "EBITDA",
		area: "economy",
		definition:
			"Earnings before interest, tax, depreciation and amortisation: output value minus wages and material inputs. It is the operating number on factory and company pages, before financing and accounting noise.",
		seeAlso: ["company-budget", "dividend"],
		href: "/company"
	},
	{
		id: "ipo",
		term: "IPO",
		area: "economy",
		definition:
			"Initial public offering - taking a company public. The issue price is set from its cash plus the book value of its factories, and the shares only reach the market 72 hours after filing.",
		seeAlso: ["dividend", "market-fee"],
		href: "/market"
	},
	{
		id: "dividend",
		term: "Dividend",
		area: "economy",
		definition:
			"A payout of company profit to its shareholders, split by holding. Public companies pay them on a cooldown (or can turn automatic payouts off), and the company page shows the yield and history.",
		seeAlso: ["ipo", "ebitda"],
		href: "/company"
	},
	{
		id: "market-fee",
		term: "Market fee",
		area: "economy",
		definition:
			"The 2% the market takes on every trade, on top of the state's market-transaction tax. A quick round trip therefore has to clear a real price move to pay off.",
		seeAlso: ["ipo"],
		href: "/market"
	},
	{
		id: "strike",
		term: "Strike",
		area: "economy",
		definition:
			"A fair-pay walkout in a factory. The wider the gap between the posted wage and the fair wage - living wage, local averages, hardship, what the company can afford - the deeper the output cut, and only paying the demanded wage ends it and sets a new minimum.",
		seeAlso: ["productivity-streak", "company-budget"],
		href: "/factory"
	},
	{
		id: "productivity-streak",
		term: "Productivity streak",
		area: "economy",
		definition:
			"A factory's run of clean, uninterrupted shifts, worth +0.5% output each up to +50%. A strike or a dry shift resets it.",
		seeAlso: ["strike"],
		href: "/factory"
	},
	{
		id: "guide-price",
		term: "Guide price",
		area: "economy",
		definition:
			"The moving reference price of military hardware on the armaments market, following units on offer and units traded in the past week. Offers must sit between a quarter and four times it.",
		seeAlso: ["condition", "export-licence"],
		href: "/armaments"
	},
	{
		id: "export-licence",
		term: "Export licence",
		area: "economy",
		definition:
			"The defence minister's (or president's) approval to sell arms to a foreign state. Only the licensed state may buy the offer, refusing returns the units to the seller, and a licensed foreign sale pays a 5% levy.",
		seeAlso: ["guide-price", "bloc"],
		href: "/armaments"
	},
	{
		id: "condition",
		term: "Condition",
		area: "economy",
		definition:
			"How worn a piece of hardware is, from 100 (new) down. Every change of hands costs 12 condition points - never below 30 - and worn stock is worth less.",
		seeAlso: ["guide-price"],
		href: "/armaments"
	},
	{
		id: "exploitation-policy",
		term: "Exploitation policy",
		area: "economy",
		definition:
			"A state's extraction law for its resources: conservation, standard, industrial or unrestricted. It multiplies mine output and depletion, sways stability, and unrestricted extraction also fouls water.",
		seeAlso: ["stability"],
		href: "/production"
	},
	{
		id: "trade-lane",
		term: "Trade lane",
		area: "economy",
		definition:
			"An air corridor or sea lane a state opens and pays for. It earns the treasury every collection cycle while it stays open, and a blockade, EEZ closure or airspace closure can throttle it.",
		seeAlso: ["blockade", "eez"]
	},
	{
		id: "treasury",
		term: "Treasury",
		area: "economy",
		definition:
			"The state's own budget account: taxes, bond proceeds and trading revenue go in; salaries, construction, missions and social programmes come out. Its ledger lives on the state's budget page.",
		seeAlso: ["bond", "proposal"],
		href: "/state"
	},

	// ── Military ────────────────────────────────────────────────────────────
	{
		id: "supply",
		term: "Supply",
		area: "military",
		definition:
			"The logistics pool a region provides to the units and factories in it, built from infrastructure, borders, port and terrain. A shortage lowers combat and factory output and drains each unit's own supply stock.",
		seeAlso: ["depot", "convoy", "blockade"],
		href: "/supply"
	},
	{
		id: "depot",
		term: "Depot",
		area: "military",
		definition:
			"A logistics node that stores and forwards supply. Its capacity grows with nearby factories and infrastructure, and it is a targetable strike target.",
		seeAlso: ["supply", "convoy"],
		href: "/supply"
	},
	{
		id: "convoy",
		term: "Convoy",
		area: "military",
		definition:
			"A supply shipment sent between regions, with an optional escort package. It follows roads and sea lift, can be interdicted by a blockade, and boosts the destination's capacity for 36 hours when it arrives.",
		seeAlso: ["supply", "blockade"],
		href: "/supply"
	},
	{
		id: "blockade",
		term: "Blockade",
		area: "military",
		definition:
			"Cutting a port off with mines or naval control. It throttles sea-lane trade, cuts the blockaded region's supply capacity and makes convoy runs risky.",
		seeAlso: ["minefield", "port", "trade-lane"],
		href: "/map"
	},
	{
		id: "combat-width",
		term: "Combat width",
		area: "military",
		definition:
			"How much room a battle has for units: 80 base, scaled by terrain - a mountain is half of plains - so a large army can only bring part of itself to the front.",
		seeAlso: ["division", "fortifications"]
	},
	{
		id: "organisation",
		term: "Organisation",
		area: "military",
		definition:
			"A unit's cohesion. It drains in combat; below 20 the unit is exhausted, below 10 it retreats, and it recovers 10 per day of rest - less when abroad or short of supply.",
		seeAlso: ["supply", "readiness", "combat-width"],
		href: "/training"
	},
	{
		id: "morale",
		term: "Morale",
		area: "military",
		definition:
			"A side's will to keep fighting. State stability scales combat morale between 0.9 and 1.1, so a collapsing home front is felt on the battlefield.",
		seeAlso: ["stability", "war-exhaustion"]
	},
	{
		id: "planning-bonus",
		term: "Planning bonus",
		area: "military",
		definition:
			"The attack bonus a battle earns during its planning phase: up to +50%, gained at 1% per hour. It rewards giving the staff time before the push.",
		seeAlso: ["combat-width", "division"]
	},
	{
		id: "fortifications",
		term: "Fortifications",
		area: "military",
		definition:
			"Regional defences built by law. Each level cuts incoming damage by 15%, and they also make naval landings and paradrops riskier.",
		seeAlso: ["combat-width", "garrison"],
		href: "/map"
	},
	{
		id: "garrison",
		term: "Garrison",
		area: "military",
		definition:
			"The units defending a region. In special operations it is the number of hostile units there: every one lowers a mission's success odds and raises its chance of detection.",
		seeAlso: ["readiness", "casus-belli", "fortifications"],
		href: "/ops"
	},
	{
		id: "war-exhaustion",
		term: "War exhaustion",
		area: "military",
		definition:
			"Weariness that grows 0.5 per hour of war regardless of the front, forcing a white peace at 100. Stability scales the limit (0.8-1.2), so an unstable state cannot sustain a long war. In the Chronicle wars end above 18% exhaustion or when an army runs out of food.",
		seeAlso: ["stability", "ceasefire", "capitulation"],
		href: "/war"
	},
	{
		id: "casus-belli",
		term: "Casus belli",
		area: "military",
		definition:
			"A justified grievance that lets a state strike back with war-only operations without being at war. A caught peacetime cyber op or a traced raid grants one for seven days.",
		seeAlso: ["garrison", "sanctions"]
	},
	{
		id: "conscription",
		term: "Conscription",
		area: "military",
		definition:
			"The share of the population called under arms. It fills manpower but costs stability, shrinks the civilian labour pool and cuts factory output as more people serve.",
		seeAlso: ["manpower", "stability", "labour-share"],
		href: "/training"
	},
	{
		id: "manpower",
		term: "Manpower",
		area: "military",
		definition:
			"Civilians available to train into units. Each unit costs a number of them, and a region must keep at least 1,000 civilians.",
		seeAlso: ["conscription", "fuel"],
		href: "/training"
	},
	{
		id: "fuel",
		term: "Fuel",
		area: "military",
		definition:
			"The fuel a unit or squadron carries. Empty units fight at half strength, and the state's military reserve refills them over time.",
		seeAlso: ["manpower", "sortie"],
		href: "/training"
	},
	{
		id: "combined-arms",
		term: "Combined arms",
		area: "military",
		definition:
			"Fighting with more than one domain - land, sea and air. Each extra fighting domain adds +8% to a side's battle multiplier, and the domain edge matrix rewards the mix that counters the enemy's.",
		seeAlso: ["division", "air-wing"],
		href: "/domains"
	},
	{
		id: "division",
		term: "Division",
		area: "military",
		definition:
			"A land formation of units under one commander. The commander's traits scale every unit in it, and a supporting air wing helps its attack fully and its defence at half strength.",
		seeAlso: ["air-wing", "organisation", "combat-width"],
		href: "/training"
	},
	{
		id: "air-wing",
		term: "Air wing",
		area: "military",
		definition:
			"An air formation (airgroup) of squadrons under one commander. It can support a division, hold an airspace sector or fly from a carrier for extended range.",
		seeAlso: ["division", "squadron", "sortie", "luftraum"],
		href: "/training"
	},
	{
		id: "squadron",
		term: "Squadron",
		area: "military",
		definition:
			"The trained aircraft unit: fighter, bomber, transport, tanker, close air support, naval bomber or helicopter. Each has a role, burns fuel and gains experience from missions.",
		seeAlso: ["air-wing", "sortie", "fuel"],
		href: "/training"
	},
	{
		id: "sortie",
		term: "Sortie",
		area: "military",
		definition:
			"One aircraft mission. Fuel is spent at launch, the effect lands when the flight timer completes, and a sortie cooldown keeps a squadron from flying nonstop.",
		seeAlso: ["squadron", "air-wing"],
		href: "/domains"
	},
	{
		id: "readiness",
		term: "Readiness",
		area: "military",
		definition:
			"Whether a unit can be committed right now: out of training, not already in a battle, strong enough, and with enough organisation and supply.",
		seeAlso: ["organisation", "supply", "garrison"],
		href: "/training"
	},
	{
		id: "roro",
		term: "Ro-Ro",
		area: "military",
		definition:
			"Roll-on/roll-off ferry: a civilian hull that carries vehicles and people. Coastal regions with infrastructure 2+ also count its capacity as sea lift for logistics.",
		seeAlso: ["supply", "dock"],
		href: "/training"
	},
	{
		id: "stalemate",
		term: "Stalemate",
		area: "military",
		definition:
			"A war with no battle activity for seven days ends automatically. It is the quiet counterpart to exhaustion: a front neither side can move.",
		seeAlso: ["war-exhaustion", "ceasefire"],
		href: "/war"
	},
	{
		id: "ceasefire",
		term: "Ceasefire",
		area: "military",
		definition:
			"A negotiated pause in a war. An offer stays open for 48 hours, and a declined offer blocks a new one for 12.",
		seeAlso: ["war-exhaustion", "capitulation"],
		href: "/war"
	},
	{
		id: "capitulation",
		term: "Capitulation",
		area: "military",
		definition:
			"A state or bloc losing the war - its last regions gone or its leadership surrendering. Capitulated states and blocs are listed under Fallen.",
		seeAlso: ["war-exhaustion"],
		href: "/fallen"
	},

	// ── Politics ────────────────────────────────────────────────────────────
	{
		id: "bloc",
		term: "Bloc",
		area: "politics",
		definition:
			"An alliance of states, led by a bloc leader with High Representatives mirroring the state portfolios. Members get a civilian stance bonus, fight wars as one side and can embargo rivals.",
		seeAlso: ["high-representative", "stance", "sanctions"],
		href: "/bloc"
	},
	{
		id: "portfolio",
		term: "Portfolio",
		area: "politics",
		definition:
			"One of four paired ministries a state minister owns: Science & Health, Economy & Energy, Foreign & Trade, Defence & Interior. Holding several is allowed.",
		seeAlso: ["ministry", "high-representative"],
		href: "/state"
	},
	{
		id: "ministry",
		term: "Ministry",
		area: "politics",
		definition:
			"One of eight desks - science, health, economy, energy, foreign affairs, trade, defence, interior - grouped into four portfolios. Its holder can open the desk for live figures and act within its remit.",
		seeAlso: ["portfolio", "proposal"],
		href: "/state"
	},
	{
		id: "high-representative",
		term: "High Representative",
		area: "politics",
		definition:
			"A bloc's counterpart of a minister, one per portfolio, on top of the bloc leader. They speak for member states in foreign and trade affairs.",
		seeAlso: ["bloc", "portfolio"],
		href: "/bloc"
	},
	{
		id: "proposal",
		term: "Proposal",
		area: "politics",
		definition:
			"A bill put to parliament: taxes, buildings, borders, war, exploitation, salaries, martial law and more. A normal bill votes for one day and needs 60% of the chamber; a minister or president can sign their own into law at once.",
		seeAlso: ["martial-law", "election"],
		href: "/state"
	},
	{
		id: "martial-law",
		term: "Martial law",
		area: "politics",
		definition:
			"A one-week declaration that suspends parliamentary elections. Ballots are refused while it lasts, and it self-expires on its stored timestamp - no cron switches it off.",
		seeAlso: ["proposal", "election"],
		href: "/state"
	},
	{
		id: "election",
		term: "Election",
		area: "politics",
		definition:
			"The vote for parliament or bloc leadership. Half of the effective result is cast ballots, half is oligarchs weighted by wealth and party loyalty, so a party's appeal matters as much as the count.",
		seeAlso: ["oligarch", "proposal"],
		href: "/party"
	},
	{
		id: "oligarch",
		term: "Oligarch",
		area: "politics",
		definition:
			"A wealthy voter whose backing is weighted by wealth in elections. In the Chronicle an oligarch is a landholding notable with an estate granary, loyal militia and council influence.",
		seeAlso: ["election", "influence", "granary"],
		href: "/party"
	},
	{
		id: "stability",
		term: "Stability",
		area: "politics",
		definition:
			"A derived 0-100 score of how firmly a regime stands, labelled loyal (70+), stable (48+), uneasy (32+), unrest (18+) or collapsing. It scales combat morale and the war-exhaustion limit, and emigration starts below 35.",
		seeAlso: ["unrest", "opinion", "emigration"],
		href: "/state"
	},
	{
		id: "unrest",
		term: "Unrest",
		area: "politics",
		definition:
			"In the main game the restless band of stability (18-32). In the Chronicle it is its own pressure that grows from hunger, land concentration, taxes, war and disasters, and boils over into revolt above 78%.",
		seeAlso: ["stability", "revolt"],
		href: "/state"
	},
	{
		id: "patronage",
		term: "Patronage",
		area: "politics",
		definition:
			"Personally funding civic buildings - water works, clinics, schools and the like - from your own wallet. Each finished project buys civilian goodwill in its region, and you can expand it twice.",
		seeAlso: ["civic-project", "opinion"],
		href: "/civic"
	},
	{
		id: "civic-project",
		term: "Civic project",
		area: "politics",
		definition:
			"One of the six pay-it-yourself civic buildings. They raise regional opinion, some have concrete side effects (a clinic adds hospital capacity, water works add water), and expanding what you have beats spamming new ones.",
		seeAlso: ["patronage", "opinion"],
		href: "/civic"
	},
	{
		id: "opinion",
		term: "Opinion",
		area: "politics",
		definition:
			"How a region's civilians regard their state and its leaders, 0-100. It feeds stability, and hardship, war crimes and unmet services push it down while civic projects and good supply raise it.",
		seeAlso: ["stability", "hardship", "patronage"],
		href: "/state"
	},
	{
		id: "stance",
		term: "Stance",
		area: "politics",
		definition:
			"One state's attitude to another, from -100 to +100 (default 0): hostile at -50 or less, unfriendly below -10, friendly from 10, warm from 50. Declaring war drops it 18, a bailout raises it.",
		seeAlso: ["bloc"],
		href: "/state"
	},
	{
		id: "visa",
		term: "Visa",
		area: "politics",
		definition:
			"An entry permit for settling in another state: 5,000 credits, valid 30 days and carrying a 20% visa tax. Applications are handled on the visas desk.",
		seeAlso: ["residence"],
		href: "/visas"
	},
	{
		id: "sanctions",
		term: "Sanctions",
		area: "politics",
		definition:
			"Trade restrictions a state or bloc places on another. Listings from sanctioned states are flagged and cannot be bought by the sanctioning state's players, and arms trade is blocked too.",
		seeAlso: ["bloc", "market-fee"],
		href: "/market"
	},

	// ── Map ─────────────────────────────────────────────────────────────────
	{
		id: "region",
		term: "Region",
		area: "map",
		definition:
			"A land tile with terrain, population, infrastructure and buildings, belonging to a state. Your residence and home region both point at one.",
		seeAlso: ["residence", "terrain"],
		href: "/map"
	},
	{
		id: "hex",
		term: "Hex",
		area: "map",
		definition:
			"One cell of the sea grid, identified by q,r coordinates. Ports, ships, minefields and airspace sectors all sit on hexes.",
		seeAlso: ["eez", "port", "luftraum"],
		href: "/map"
	},
	{
		id: "eez",
		term: "EEZ",
		area: "map",
		definition:
			"Exclusive economic zone: the two rings of offshore water a coastal region claims, grown from its real shoreline. Ports, ships and mines sit inside it, and a state can close its EEZ to foreign shipping.",
		seeAlso: ["port", "blockade", "trade-lane"],
		href: "/map"
	},
	{
		id: "luftraum",
		term: "Luftraum",
		area: "map",
		definition:
			"An airspace sector (LR-A1 ... LR-H16) grouping several sea hexes and the land regions above them. Aerial mode shows how many regions, ships and ready aircraft each sector holds.",
		seeAlso: ["hex", "air-wing"],
		href: "/map"
	},
	{
		id: "fog-of-war",
		term: "Fog of war",
		area: "map",
		definition:
			"What you cannot see. Enemy ships stay hidden unless a fresh sea-intel report - EO, IR, SAR, sonar, radar or air reconnaissance - covered their hex in the last 12 hours.",
		seeAlso: ["sea-intel", "hex"],
		href: "/map"
	},
	{
		id: "sea-intel",
		term: "Sea intel",
		area: "map",
		definition:
			"A sensor report over a hex: EO identifies hulls, IR works at night, SAR sees through cloud, sonar finds submarines and radar sweeps wide. Reports expire after 12 hours.",
		seeAlso: ["fog-of-war", "port"],
		href: "/map"
	},
	{
		id: "port",
		term: "Port",
		area: "map",
		definition:
			"The one harbour a coastal region can have, placed on a hex in its EEZ. It stores fuel, loads and unloads cargo, and can be expanded for more fuel storage.",
		seeAlso: ["dock", "eez", "roro"],
		href: "/training"
	},
	{
		id: "dock",
		term: "Dock",
		area: "map",
		definition:
			"A shipyard in a port. Its level is the number of build bays (up to 4), so a higher dock builds hulls in parallel and repairs ships faster.",
		seeAlso: ["port", "roro"],
		href: "/training"
	},
	{
		id: "minefield",
		term: "Minefield",
		area: "map",
		definition:
			"Mines laid by a frigate or submarine on a hex. Merchant ships refuse to enter, so mining the hexes around a port blockades it; warships pushing through take damage, and mines expire after 48 hours.",
		seeAlso: ["blockade", "port"],
		href: "/map"
	},
	{
		id: "map-history",
		term: "Map history",
		area: "map",
		definition:
			"A replay of the world on a past day, opened with ?history=YYYY-MM-DD from the map toolbar. Daily snapshots recolour regions by owner while live tactical layers are hidden.",
		seeAlso: ["region"],
		href: "/map"
	},
	{
		id: "terrain",
		term: "Terrain",
		area: "map",
		definition:
			"The ground type of a region - plains, forest, hills, mountain, urban, shore and so on. It changes combat width, logistics capacity, population and defence.",
		seeAlso: ["region", "combat-width", "supply"],
		href: "/map"
	},
	{
		id: "infrastructure",
		term: "Infrastructure",
		area: "map",
		definition:
			"A region's base level of roads, rail and utilities. It adds supply capacity, trade route throughput, population and power rating, and strikes can knock it down.",
		seeAlso: ["supply", "connectivity", "terrain"],
		href: "/map"
	},
	{
		id: "connectivity",
		term: "Connectivity",
		area: "map",
		definition:
			"A regional level from internet backbones, network switches and radio masts. It adds to civilian happiness and helps businesses and datacenters work.",
		seeAlso: ["infrastructure", "civilians"],
		href: "/map"
	},
	{
		id: "residence",
		term: "Residence",
		area: "map",
		definition:
			"Where a player currently stands, as opposed to their home region - their permanent citizenship. State resident counts follow the current region, so a traveller is counted where they are.",
		seeAlso: ["region", "visa"],
		href: "/map"
	},

	// ── Society ─────────────────────────────────────────────────────────────
	{
		id: "civilians",
		term: "Civilians",
		area: "society",
		definition:
			"The non-player population of a region, derived rather than individual accounts. They work factories, consume needs, pay taxes, and can be conscripted, sickened or killed.",
		seeAlso: ["civilian-needs", "labour-share", "outbreak"],
		href: "/state"
	},
	{
		id: "civilian-needs",
		term: "Civilian needs",
		area: "society",
		definition:
			"Per civilian per day: food, water, electricity and heat, weighted 35/30/20/15. Coverage below 0.85 counts as a shortage and turns into hardship.",
		seeAlso: ["hardship", "civilians"],
		href: "/state"
	},
	{
		id: "hardship",
		term: "Hardship",
		area: "society",
		definition:
			"How badly a region's civilians are under-served. It cuts opinion (20 per point) and stability (14 per point), and above small thresholds adds deaths and emigration.",
		seeAlso: ["civilian-needs", "opinion", "emigration"],
		href: "/state"
	},
	{
		id: "labour-share",
		term: "Labour share",
		area: "society",
		definition:
			"The share of civilians who can take a factory job: 20% with no schools, +5 points per education level, capped at 70%. Conscription and hospital strain shrink it further.",
		seeAlso: ["education-level", "conscription"],
		href: "/state"
	},
	{
		id: "education-level",
		term: "Education level",
		area: "society",
		definition:
			"A region's school level. It decides the labour share, adds population, raises stability and feeds research capacity.",
		seeAlso: ["labour-share", "stability"],
		href: "/state"
	},
	{
		id: "emigration",
		term: "Emigration",
		area: "society",
		definition:
			"People leaving a region. It starts when stability falls below 35 at 2% per year, hardship adds more above a threshold, and annual population change is capped at 5%.",
		seeAlso: ["stability", "hardship"],
		href: "/state"
	},
	{
		id: "outbreak",
		term: "Outbreak",
		area: "society",
		definition:
			"A biological disease event - influenza, cholera or typhus - with its own spread, mortality and recovery rates. Hospitals, clean water, nutrition and field clinics are what hold it back.",
		seeAlso: ["civilian-needs", "civic-project"],
		href: "/state"
	},
	{
		id: "karma",
		term: "Karma",
		area: "society",
		definition:
			"A community score from upvotes on your posts and comments and from medals. It is not the same as the civilian reputation of your region.",
		seeAlso: ["reputation"]
	},
	{
		id: "reputation",
		term: "Reputation",
		area: "society",
		definition:
			"How the civilians of your region regard you, built from services, patronage and losses. It is a separate ledger from community karma.",
		seeAlso: ["karma", "patronage", "opinion"]
	},

	// ── Chronicle ───────────────────────────────────────────────────────────
	{
		id: "chronicle",
		term: "Chronicle",
		area: "chronicle",
		definition:
			"The persistent world simulation in /chronicle: a seeded, deterministic world of polities, towns and notables that advances one day per tick. It keeps running on its own, and the watcher may intervene.",
		seeAlso: ["seed", "polity", "intervention"],
		href: "/chronicle"
	},
	{
		id: "seed",
		term: "Seed",
		area: "chronicle",
		definition:
			"The number a Chronicle world grows from. The same seed and day count always reproduce the same world, so a seed is a world's identity.",
		seeAlso: ["chronicle"],
		href: "/chronicle"
	},
	{
		id: "notable",
		term: "Notable",
		area: "chronicle",
		definition:
			"One of the decision-making people of the Chronicle: skills, traits, wealth, health, popularity and beliefs about other towns. Migration, council and war all come down to their choices.",
		seeAlso: ["beliefs", "migration", "oligarch"],
		href: "/chronicle"
	},
	{
		id: "polity",
		term: "Polity",
		area: "chronicle",
		definition:
			"A Chronicle political entity - an oligarchic league, march or charter - with a council, treasury, laws and settlements. Polities trade, tax, legislate and go to war.",
		seeAlso: ["settlement", "edict", "mandate"],
		href: "/chronicle"
	},
	{
		id: "settlement",
		term: "Settlement",
		area: "chronicle",
		definition:
			"A Chronicle town with a population, granary, prices and infrastructure. Its oligarchs and notables decide its politics, and its granary feeds or starves its people.",
		seeAlso: ["polity", "granary", "months-of-food"],
		href: "/chronicle"
	},
	{
		id: "influence",
		term: "Influence",
		area: "chronicle",
		definition:
			"Two linked currencies: an oligarch's standing (land, wealth, loyal spears, popularity and administrative skill), and the watcher's intervention points. The watcher earns one per season and spends them to nudge the world.",
		seeAlso: ["intervention", "oligarch"],
		href: "/chronicle"
	},
	{
		id: "legitimacy",
		term: "Legitimacy",
		area: "chronicle",
		definition:
			"The council's standing in the Chronicle. Laws passed through parliament raise it, presidential decrees and revolts lower it, and a legitimacy slump gridlocks parliament.",
		seeAlso: ["edict", "mandate", "revolt"],
		href: "/chronicle"
	},
	{
		id: "edict",
		term: "Edict",
		area: "chronicle",
		definition:
			"The council's monthly executive posture - release grain, raise or cut taxes, levy militia, fortify, invest, amnesty or balance. A new edict must beat the incumbent by a margin, so policy is stable but can snap.",
		seeAlso: ["legitimacy", "mandate"],
		href: "/chronicle"
	},
	{
		id: "mandate",
		term: "Mandate",
		area: "chronicle",
		definition:
			"A Chronicle law that commits a polity to a policy, such as the Public Schooling Mandate. Laws persist and reshape taxation, trade, schooling, unrest and more, and each is decided by the president, a ministry or parliament.",
		seeAlso: ["edict", "legitimacy", "tariff"],
		href: "/chronicle"
	},
	{
		id: "tariff",
		term: "Tariff",
		area: "chronicle",
		definition:
			"The Tariffs & Customs law: border duties on every cross-polity load. Treasury revenue rises, but less grain moves between polities.",
		seeAlso: ["mandate", "months-of-food"],
		href: "/chronicle"
	},
	{
		id: "tension",
		term: "Tension",
		area: "chronicle",
		definition:
			"A Chronicle pair's accumulated score of rivalry, distrust, hunger and opportunism. Past 0.60 a stronger polity may declare war, citing the top factor.",
		seeAlso: ["war-exhaustion", "polity"],
		href: "/chronicle"
	},
	{
		id: "months-of-food",
		term: "Months of food",
		area: "chronicle",
		definition:
			"A town's granary divided by its monthly consumption. It sets the grain price, war planning and hunger - Deepfrost is when the granaries run empty.",
		seeAlso: ["granary", "season", "beliefs"],
		href: "/chronicle"
	},
	{
		id: "beliefs",
		term: "Beliefs",
		area: "chronicle",
		definition:
			"What a notable thinks grain costs and how safe a place is elsewhere. People act on beliefs, not truth, so a town can keep attracting migrants after its granaries fail.",
		seeAlso: ["notable", "migration"],
		href: "/chronicle"
	},
	{
		id: "migration",
		term: "Migration",
		area: "chronicle",
		definition:
			"Notables moving with household cohorts toward the place their scores prefer, capped at 4% of the origin's population per month. Rumour, not perfect knowledge, drives it.",
		seeAlso: ["beliefs", "notable"],
		href: "/chronicle"
	},
	{
		id: "revolt",
		term: "Revolt",
		area: "chronicle",
		definition:
			"What happens when unrest passes 78% after a 180-day cooldown: tax cuts, lost legitimacy, a popularity crash and the crowd seizing part of the ruler's granary.",
		seeAlso: ["unrest", "legitimacy", "granary"],
		href: "/chronicle"
	},
	{
		id: "intervention",
		term: "Intervention",
		area: "chronicle",
		definition:
			"The watcher's hand in the Chronicle: spend influence to override an edict, endow a research chair, broker peace or release relief grain. It rides mechanisms the world already uses, so interference stays occasional.",
		seeAlso: ["influence", "edict"],
		href: "/chronicle"
	},
	{
		id: "season",
		term: "Season",
		area: "chronicle",
		definition:
			"One of four three-month blocks in the Chronicle year. Harvest yields swing from 0.30 in Deepfrost to 1.55 in Highsun, so seasons drive food, prices, migration and war.",
		seeAlso: ["months-of-food", "granary"],
		href: "/chronicle"
	},
	{
		id: "militia",
		term: "Militia",
		area: "chronicle",
		definition:
			"Armed men a polity levies or an oligarch funds. Battle power is militia times skill, food logistics and fortification, so a hungry army loses even with numbers.",
		seeAlso: ["oligarch", "war-exhaustion"],
		href: "/chronicle"
	},
	{
		id: "granary",
		term: "Granary",
		area: "chronicle",
		definition:
			"A settlement's or oligarch's grain store, capped at about six months before it spoils. Full granaries mean cheap bread; empty ones mean hunger, unrest and war.",
		seeAlso: ["months-of-food", "revolt"],
		href: "/chronicle"
	}
] as const satisfies readonly GlossaryEntry[];

/** Lower-case and trim a search query; empty means "everything". */
export function normalizeGlossaryQuery(query: string | null | undefined): string {
	return (query ?? "").trim().toLowerCase();
}

/** Case-insensitive match over the term and its definition. */
export function glossaryEntryMatches(entry: GlossaryEntry, query: string): boolean {
	const q = normalizeGlossaryQuery(query);
	if (!q) return true;
	return entry.term.toLowerCase().includes(q) || entry.definition.toLowerCase().includes(q);
}

/** Entries matching the query and, when any are given, one of the areas. */
export function filterGlossary(
	entries: readonly GlossaryEntry[],
	query = "",
	areas: readonly GlossaryArea[] = []
): GlossaryEntry[] {
	const selected = new Set(areas);
	return entries.filter(
		(entry) => (selected.size === 0 || selected.has(entry.area)) && glossaryEntryMatches(entry, query)
	);
}

/** How many entries of each area match the query (area selection is ignored). */
export function glossaryAreaCounts(entries: readonly GlossaryEntry[], query = ""): Record<GlossaryArea, number> {
	const counts = Object.fromEntries(GLOSSARY_AREAS.map((area) => [area.id, 0])) as Record<GlossaryArea, number>;
	for (const entry of entries) if (glossaryEntryMatches(entry, query)) counts[entry.area] += 1;
	return counts;
}

/** Entries sorted by term and grouped under their first letter. */
export function groupGlossaryAlphabetically(
	entries: readonly GlossaryEntry[]
): { letter: string; entries: GlossaryEntry[] }[] {
	const sorted = entries.toSorted((a, b) => a.term.localeCompare(b.term, "en", { sensitivity: "base" }));
	const groups: { letter: string; entries: GlossaryEntry[] }[] = [];
	for (const entry of sorted) {
		const first = entry.term[0] ?? "";
		const letter = /[a-z]/i.test(first) ? first.toUpperCase() : "#";
		const last = groups.at(-1);
		if (last && last.letter === letter) last.entries.push(entry);
		else groups.push({ letter, entries: [entry] });
	}
	return groups;
}

/** One question of the word drill: a definition, and four terms to pick from. */
export interface GlossaryQuestion {
	id: string;
	/** The definition with the term itself blanked out. */
	clue: string;
	options: readonly { id: string; term: string }[];
}

export const GLOSSARY_OPTIONS = 4;

/** Hide a term (and its plain plural) wherever its own definition gives it away. */
export function blankTerm(definition: string, term: string): string {
	const pattern = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return definition.replace(new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?:e?s)?(?![\\p{L}\\p{N}])`, "giu"), "_____");
}

/**
 * Draw the next question. Wrong answers come from the same area first, so they
 * are worth thinking about. `skip` holds the ids asked lately.
 */
export function drawGlossaryQuestion(
	entries: readonly GlossaryEntry[],
	rng: () => number,
	skip: readonly string[] = []
): GlossaryQuestion | null {
	if (entries.length < GLOSSARY_OPTIONS) return null;
	const shuffle = <T>(list: readonly T[]): T[] => {
		const copy = [...list];
		for (let i = copy.length - 1; i > 0; i--) {
			const j = Math.floor(rng() * (i + 1));
			[copy[i], copy[j]] = [copy[j]!, copy[i]!];
		}
		return copy;
	};
	const fresh = entries.filter((entry) => !skip.includes(entry.id));
	const answer = shuffle(fresh.length > 0 ? fresh : entries)[0]!;
	const others = shuffle(entries.filter((entry) => entry.id !== answer.id));
	const near = others.filter((entry) => entry.area === answer.area);
	const far = others.filter((entry) => entry.area !== answer.area);
	const options = shuffle([answer, ...[...near, ...far].slice(0, GLOSSARY_OPTIONS - 1)]);
	return {
		id: answer.id,
		clue: blankTerm(answer.definition, answer.term),
		options: options.map(({ id, term }) => ({ id, term }))
	};
}

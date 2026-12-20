/**
 * World generation. A seed grows a whole civilization: three oligarchic
 * polities, nine settlements bent by biome, and ~45 notable inhabitants
 * (oligarchs, farmers, merchants, artisans, soldiers, priests, scribes)
 * with skills, traits, beliefs about other places, and relationships.
 * Generation draws only from the seeded RNG, in a fixed order.
 */
import { formatDate } from "./calendar";
import { foundCompanies } from "./companies";
import { foodPriceOf, foodSecurityOf, monthsOfFoodOf, relationKey } from "./derived";
import { ensureBotSeats } from "./players";
import { SeededRng } from "./rng";
import { emptyResearch } from "./science";
import {
	emptyFlow,
	INFLUENCE_START,
	type Biome,
	type Person,
	type Polity,
	type Role,
	type Settlement,
	type Skills,
	type World
} from "./types";

const POLITY_NAMES = [
	"Aureate League",
	"Kestrel Marches",
	"Vey Charter",
	"Sorrel Compact",
	"Ironhold Pact",
	"Marlowe Concord"
];
const POLITY_COLORS = ["#c08a2d", "#7fa3c0", "#b5563c", "#7fb069", "#9a86d8", "#5fb4a5"];

const FIRST_NAMES = [
	"Aldric",
	"Berta",
	"Cassian",
	"Odilia",
	"Hendrik",
	"Maren",
	"Tomas",
	"Ilsa",
	"Rurik",
	"Petra",
	"Anselm",
	"Wilma",
	"Joren",
	"Helka",
	"Bruno",
	"Sanna",
	"Otto",
	"Liisa",
	"Corvin",
	"Ada",
	"Emmerich",
	"Noor",
	"Sten",
	"Agnes",
	"Valter",
	"Runa",
	"Dietrich",
	"Mila",
	"Kaspar",
	"Ebba"
];
const LAST_NAMES = [
	"Vane",
	"Ostrander",
	"Kell",
	"Marlowe",
	"Ivers",
	"Hallow",
	"Braske",
	"Fenwick",
	"Orso",
	"Lindqvist",
	"Amber",
	"Tolliver",
	"Renn",
	"Sorrel",
	"Voss",
	"Harrow",
	"Keene",
	"Alder",
	"Marek",
	"Fenn"
];
const NAME_ROOTS = [
	"Ash",
	"Bren",
	"Cal",
	"Dor",
	"Elk",
	"Fen",
	"Gar",
	"Hal",
	"Ivo",
	"Kel",
	"Lor",
	"Mar",
	"Nor",
	"Ost",
	"Rav",
	"Sel",
	"Tor",
	"Val",
	"Wil",
	"Yar"
];
const NAME_SUFFIXES: Record<Biome, string[]> = {
	plains: ["field", "ton", "worth", "ham"],
	river: ["ford", "bridge", "mere", "haven"],
	forest: ["holt", "shaw", "grove", "wald"],
	hills: ["fell", "tor", "crest", "down"],
	coast: ["port", "haven", "strand", "bay"],
	steppe: ["garth", "wold", "flat", "stead"]
};
const BIOME_FERTILITY: Record<Biome, number> = {
	plains: 1.25,
	river: 1.2,
	forest: 0.95,
	hills: 0.8,
	coast: 1.0,
	steppe: 0.7
};
const BIOME_ENDOWMENT: Record<Biome, { timber: number; stone: number; ore: number }> = {
	plains: { timber: 0.4, stone: 0.4, ore: 0.3 },
	river: { timber: 0.7, stone: 0.5, ore: 0.4 },
	forest: { timber: 1.4, stone: 0.4, ore: 0.3 },
	hills: { timber: 0.6, stone: 1.3, ore: 1.2 },
	coast: { timber: 0.8, stone: 0.5, ore: 0.5 },
	steppe: { timber: 0.3, stone: 0.7, ore: 0.4 }
};

/** Fixed map layout: three clusters of three settlements. */
const LAYOUT: { x: number; y: number; polity: number }[] = [
	{ x: 16, y: 28, polity: 0 },
	{ x: 34, y: 16, polity: 0 },
	{ x: 22, y: 52, polity: 0 },
	{ x: 52, y: 22, polity: 1 },
	{ x: 70, y: 14, polity: 1 },
	{ x: 58, y: 44, polity: 1 },
	{ x: 36, y: 70, polity: 2 },
	{ x: 62, y: 68, polity: 2 },
	{ x: 80, y: 52, polity: 2 }
];

function skillsFor(rng: SeededRng, role: Role): Skills {
	const base: Skills = { farming: 0.3, trade: 0.3, warfare: 0.3, craft: 0.3, admin: 0.3 };
	switch (role) {
		case "oligarch":
			base.admin = rng.range(0.5, 0.95);
			base.trade = rng.range(0.4, 0.9);
			break;
		case "farmer":
			base.farming = rng.range(0.55, 0.95);
			break;
		case "merchant":
			base.trade = rng.range(0.55, 0.95);
			break;
		case "artisan":
			base.craft = rng.range(0.55, 0.95);
			break;
		case "soldier":
			base.warfare = rng.range(0.55, 0.95);
			break;
		case "priest":
			base.admin = rng.range(0.4, 0.8);
			break;
		case "scribe":
			base.admin = rng.range(0.55, 0.95);
			break;
	}
	return {
		farming: base.farming,
		trade: base.trade,
		warfare: base.warfare,
		craft: base.craft,
		admin: base.admin
	};
}

export function createWorld(seed: string): World {
	const rng = new SeededRng(seed);
	const polityNames = rng.shuffled(POLITY_NAMES).slice(0, 3);
	const biomes = rng.shuffled<Biome>([
		"plains",
		"river",
		"forest",
		"hills",
		"coast",
		"steppe",
		"river",
		"forest",
		"hills"
	]);

	const polities: Polity[] = polityNames.map((name, i) => ({
		id: `pol${i + 1}`,
		name,
		color: POLITY_COLORS[i],
		treasury: Math.round(rng.range(4000, 9000)),
		taxRate: rng.range(0.08, 0.16),
		legitimacy: rng.range(0.5, 0.8),
		grainReserve: 0,
		rulerId: null,
		edict: "balanced",
		edictReason: "A new council finds its footing.",
		lastWarTick: -10000,
		research: emptyResearch(),
		researchFocus: rng.pick(["agronomy", "logistics", "metallurgy", "medicine"] as const),
		researchReason: "A new council endows its scribes and waits to see what sticks.",
		laws: [],
		lastLawTick: -10000,
		lawReason: "No laws yet; the council governs by edict and custom."
	}));

	const usedNames = new Set<string>();
	const settlements: Settlement[] = LAYOUT.map((spot, i) => {
		const biome = biomes[i];
		let name = "";
		while (!name || usedNames.has(name)) {
			name = rng.pick(NAME_ROOTS) + rng.pick(NAME_SUFFIXES[biome]);
		}
		usedNames.add(name);
		const population = Math.round(rng.range(900, 5200));
		const s: Settlement = {
			id: `s${i + 1}`,
			name,
			polityId: polities[spot.polity].id,
			biome,
			x: spot.x,
			y: spot.y,
			population,
			food: 0,
			timber: Math.round(population * 0.18 * BIOME_ENDOWMENT[biome].timber),
			stone: Math.round(population * 0.12 * BIOME_ENDOWMENT[biome].stone),
			ore: Math.round(population * 0.1 * BIOME_ENDOWMENT[biome].ore),
			goods: Math.round(population * 0.05),
			endowment: { ...BIOME_ENDOWMENT[biome] },
			endowmentLeft: { timber: 1, stone: 1, ore: 1 },
			waste: { timber: 0, stone: 0, ore: 0, organic: 0, goods: 0 },
			education: rng.range(0.1, 0.35),
			fertility: BIOME_FERTILITY[biome] * rng.range(0.85, 1.15),
			water: rng.range(0.5, 1.25),
			infrastructure: rng.range(0.3, 0.75),
			fortification: biome === "hills" ? rng.range(0.45, 0.8) : rng.range(0.1, 0.5),
			militia: Math.round(population * rng.range(0.015, 0.03)),
			priceFood: 2,
			monthsOfFood: 0,
			foodSecurity: 0,
			stability: rng.range(0.55, 0.85),
			unrest: rng.range(0.05, 0.2),
			disaster: null,
			deserted: false,
			lastRevoltTick: -10000,
			flow: emptyFlow(),
			lastFlow: emptyFlow()
		};
		// Start with 1.3–3.2 months of grain in the granaries.
		s.food = population * 0.85 * 30 * rng.range(1.3, 3.2);
		s.monthsOfFood = monthsOfFoodOf(s);
		s.priceFood = foodPriceOf(s);
		s.foodSecurity = foodSecurityOf(s);
		return s;
	});

	const roles: Role[] = ["oligarch", "farmer", "merchant", "artisan", "soldier"];
	const people: Person[] = [];
	let personCounter = 0;

	const makePerson = (settlement: Settlement, role: Role, overrides: Partial<Person> = {}): Person => {
		personCounter++;
		const isOligarch = role === "oligarch";
		const age = isOligarch ? Math.round(rng.range(35, 66)) : Math.round(rng.range(18, 58));
		// Oligarch houses come in three flavours: kind and forgiving, neutral,
		// or bold and risk-daring. This biases their traits (and so every
		// decision they score); other notables keep the plain distribution.
		const temperament = isOligarch ? rng.pick(["kind", "neutral", "bold"] as const) : "neutral";
		const person: Person = {
			id: `p${personCounter}`,
			name: `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`,
			settlementId: settlement.id,
			role,
			age,
			lifespan: Math.round(rng.range(68, 98)),
			alive: true,
			wealth: isOligarch ? Math.round(rng.range(3000, 13000)) : Math.round(rng.range(40, 420)),
			health: rng.range(0.7, 1),
			education:
				role === "scribe"
					? rng.range(0.65, 0.9)
					: role === "priest"
						? rng.range(0.55, 0.85)
						: role === "oligarch"
							? rng.range(0.5, 0.8)
							: role === "merchant"
								? rng.range(0.35, 0.65)
								: role === "artisan"
									? rng.range(0.25, 0.55)
									: rng.range(0.15, 0.45),
			popularity: rng.range(0.3, 0.7),
			influence: 0,
			isOligarch,
			estate: isOligarch
				? {
						land: rng.range(0.12, 0.3),
						granary: rng.range(2000, 9000),
						guildShares: rng.range(1, 6),
						loyalMilitia: Math.round(rng.range(20, 140))
					}
				: null,
			skills: skillsFor(rng, role),
			traits: {
				ambition: temperament === "bold" ? rng.range(0.7, 0.95) : rng.range(0.1, 0.95),
				greed: temperament === "kind" ? rng.range(0.02, 0.3) : rng.range(0.1, 0.95),
				compassion: temperament === "kind" ? rng.range(0.7, 0.95) : rng.range(0.1, 0.95),
				caution: temperament === "bold" ? rng.range(0.02, 0.3) : rng.range(0.1, 0.95)
			},
			needs: { food: 0.8, safety: 0.8, status: 0.6, income: 0.7 },
			beliefs: {},
			relationships: {},
			lastGoal: "Find a stable footing",
			lastDecision: "Arrived in the first reckoning of the world.",
			...overrides
		};
		if (isOligarch && person.estate) {
			person.influence =
				person.estate.land * 2.2 +
				person.wealth / 900 +
				person.estate.loyalMilitia / 60 +
				person.popularity * 2 +
				person.skills.admin * 1.5;
		}
		return person;
	};

	for (const settlement of settlements) {
		for (const role of roles) people.push(makePerson(settlement, role));
		// One extra notable per settlement, rotating by index.
		const extra = (["priest", "scribe", "farmer", "merchant", "soldier"] as Role[])[Number(settlement.id.slice(1)) % 5];
		people.push(makePerson(settlement, extra));
	}

	// Beliefs: home is known well; elsewhere prices are misjudged by distance
	// and noise, safety is a shrug. Decisions act on these, not the truth.
	for (const person of people) {
		for (const target of settlements) {
			if (target.id === person.settlementId) {
				person.beliefs[target.id] = {
					foodPrice: target.priceFood,
					safety: 1 - target.unrest,
					confidence: 0.95,
					tick: 0
				};
			} else {
				const dist = Math.hypot(
					target.x - settlementByIdHelper(settlements, person.settlementId).x,
					target.y - settlementByIdHelper(settlements, person.settlementId).y
				);
				const error = 1 + rng.gauss() * (0.25 + dist / 180);
				person.beliefs[target.id] = {
					foodPrice: Math.max(0.3, target.priceFood * error),
					safety: Math.max(0.05, Math.min(0.95, 0.55 + rng.gauss() * 0.25)),
					confidence: Math.max(0.15, 0.7 - dist / 160),
					tick: 0
				};
			}
		}
	}

	// Relationships: kin and neighbours at home, allies and rivals among
	// oligarchs of the same polity.
	const link = (a: Person, b: Person, trust: number) => {
		a.relationships[b.id] = trust;
		b.relationships[a.id] = trust;
	};
	for (const settlement of settlements) {
		const locals = people.filter((p) => p.settlementId === settlement.id);
		for (let i = 0; i < locals.length; i++) {
			for (let j = i + 1; j < locals.length; j++) {
				if (rng.chance(0.45)) link(locals[i], locals[j], rng.range(0.15, 0.75));
			}
		}
		const oligarchs = locals.filter((p) => p.isOligarch);
		for (const a of oligarchs) {
			for (const b of people.filter((p) => p.isOligarch && p.id !== a.id)) {
				const samePolity = settlements.find((s) => s.id === b.settlementId)?.polityId === settlement.polityId;
				if (rng.chance(samePolity ? 0.4 : 0.12)) {
					link(a, b, samePolity ? rng.range(-0.5, 0.7) : rng.range(-0.6, 0.4));
				}
			}
		}
	}

	// Council heads: the most influential oligarch in each polity.
	for (const polity of polities) {
		const candidates = people.filter(
			(p) => p.isOligarch && settlements.find((s) => s.id === p.settlementId)?.polityId === polity.id
		);
		candidates.sort((a, b) => b.influence - a.influence);
		polity.rulerId = candidates[0]?.id ?? null;
	}

	const relations: World["relations"] = {};
	for (let i = 0; i < polities.length; i++) {
		for (let j = i + 1; j < polities.length; j++) {
			const a = polities[i].id;
			const b = polities[j].id;
			relations[relationKey(a, b)] = {
				a,
				b,
				trade: rng.range(0.35, 0.7),
				trust: rng.range(-0.2, 0.5),
				rivalry: rng.range(0.1, 0.45),
				state: "peace",
				warId: null,
				sinceTick: 0,
				truceUntil: 0
			};
		}
	}

	// Companies are founded last, once owners, towns and councils exist:
	// one bank, one news outlet and one manufactory per polity.
	const founding = foundCompanies(rng, polities, settlements, people);

	const world: World = {
		version: 6,
		seed,
		rngState: rng.state,
		tick: 0,
		climateIndex: 0,
		influence: INFLUENCE_START,
		lastInfluenceTick: 0,
		settlements,
		polities,
		people,
		players: [],
		relations,
		wars: [],
		companies: founding.companies,
		loans: [],
		history: [],
		stats: [],
		settlementStats: [],
		lastTrades: [],
		counters: {
			event: 0,
			war: 0,
			person: personCounter,
			company: founding.companyCount,
			loan: 0,
			newspaper: founding.newspaperCount,
			seat: 0
		}
	};

	// Every oligarch is seated: the bots hold the houses no person speaks for.
	ensureBotSeats(world);

	record(
		world,
		"politics",
		"The first reckoning",
		"Three oligarchic polities take stock of their granaries, councils and militias. Nobody rules the whole world — yet."
	);
	return world;
}

function settlementByIdHelper(settlements: Settlement[], id: string): Settlement {
	return settlements.find((s) => s.id === id) as Settlement;
}

function record(world: World, category: World["history"][number]["category"], title: string, summary: string) {
	world.counters.event++;
	world.history.push({
		id: `e${world.counters.event}`,
		tick: world.tick,
		date: formatDate(world.tick),
		category,
		title,
		summary
	});
}

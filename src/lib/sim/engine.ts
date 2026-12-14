/**
 * The daily heartbeat of Chronicle, plus yearly turnover and save/load.
 *
 * A tick is one day. Order inside a day is fixed: environment (climate,
 * disasters), production, consumption, population. Monthly systems (trade,
 * politics, war) and yearly ones (ageing, succession) hang off the day
 * counter. All randomness flows from the world's SeededRng in a fixed
 * order, so replays are bit-identical.
 */
import { MONTHS_PER_YEAR, seasonAt, seasonYield } from "./calendar";
import { clamp, isAtWar, roleSkillAvg, totalPopulation, wasteBurden } from "./derived";
import { addEvent, capitalise, disasterFactor, refreshDerived } from "./helpers";
import { hasLaw, sanitationLevel } from "./laws";
import { runMonthly } from "./monthly";
import { SeededRng } from "./rng";
import { emptyResearch, techLevel } from "./science";
import { emptyFlow, type DisasterKind, type Person, type Role, type Settlement, type World } from "./types";
import { runWarMonthly } from "./war";

const FIRST_NAMES = [
	"Alma",
	"Birk",
	"Celia",
	"Doran",
	"Elin",
	"Falk",
	"Grete",
	"Hob",
	"Iona",
	"Jasper",
	"Kett",
	"Lina"
];
const LAST_NAMES = ["Ashby", "Fenner", "Gorse", "Hale", "Iversen", "Krait", "Lowen", "Moss", "Noll", "Osser"];

const DISASTERS_BY_BIOME: Record<Settlement["biome"], DisasterKind[]> = {
	plains: ["drought", "blight", "harsh winter"],
	river: ["flood", "blight", "epidemic"],
	forest: ["blight", "epidemic", "drought"],
	hills: ["harsh winter", "drought", "flood"],
	coast: ["flood", "epidemic", "blight"],
	steppe: ["drought", "harsh winter", "blight"]
};

function dailyEnvironment(world: World, rng: SeededRng): void {
	world.climateIndex = clamp(world.climateIndex + (rng.next() - 0.49) * 0.004 - world.climateIndex * 0.002, -0.6, 1.2);
	const season = seasonAt(world.tick);
	for (const s of world.settlements) {
		if (s.disaster) {
			if (world.tick >= s.disaster.endsTick) {
				const kind = s.disaster.kind;
				s.disaster = null;
				addEvent(
					world,
					"environment",
					`The ${kind} in ${s.name} has passed`,
					`After long weeks, ${s.name} counts its losses and begins again.`,
					{ settlementId: s.id, polityId: s.polityId }
				);
			}
			continue;
		}
		if (s.population < 50) continue;
		let chance = 0.0006 * (1 + Math.max(0, world.climateIndex));
		if (season === "Highsun") chance *= 1.6;
		if (season === "Deepfrost") chance *= 1.3;
		// Refuse breeds sickness: a town drowning in its own waste invites
		// epidemics (and worse luck generally) until sanitation catches up.
		const burden = wasteBurden(s);
		if (burden > 2) chance *= 1 + Math.min(2, (burden - 2) * 0.35);
		if (rng.chance(chance)) {
			const kind = rng.pick(DISASTERS_BY_BIOME[s.biome]);
			const severity = clamp(rng.range(0.35, 0.95) + world.climateIndex * 0.12, 0.1, 1);
			const duration = Math.round(rng.range(25, 95) * (kind === "epidemic" ? 1.5 : 1));
			s.disaster = {
				kind,
				severity,
				startedTick: world.tick,
				endsTick: world.tick + duration
			};
			addEvent(
				world,
				"environment",
				`${capitalise(kind)} strikes ${s.name}`,
				`Severity ${Math.round(severity * 100)}%. Crops, stores and tempers suffer; the council of ${
					world.polities.find((p) => p.id === s.polityId)?.name ?? "the marches"
				} watches the sky.`,
				{ settlementId: s.id, polityId: s.polityId }
			);
		}
	}
}

function dailyProductionAndPopulation(world: World, rng: SeededRng): void {
	const growthSeason = seasonYield(world.tick);
	const seasonalCrops = seasonAt(world.tick) === "Highsun" || seasonAt(world.tick) === "Harvest";
	for (const s of world.settlements) {
		const polity = world.polities.find((p) => p.id === s.polityId);
		let disaster = disasterFactor(s);
		// Irrigation halves the bite of drought, flood and blight.
		const irrigation = techLevel(polity, "irrigation");
		if (
			irrigation > 0 &&
			s.disaster &&
			(s.disaster.kind === "drought" || s.disaster.kind === "flood" || s.disaster.kind === "blight")
		) {
			disaster = 1 - (1 - disaster) * (1 - irrigation * 0.5);
		}
		const atWar = isAtWar(world, s.polityId);
		const labour = atWar ? 0.94 : 1;
		const agronomy = techLevel(polity, "agronomy");
		// Skilled farmers matter: the notables' farming craft bends the
		// whole settlement's harvest (education raises that craft over time).
		const farmerSkill = roleSkillAvg(world, s.id, "farmer", "farming");
		const farmerFactor = clamp(0.7 + 0.45 * farmerSkill, 0.7, 1.25);
		const produced =
			s.population *
			0.92 *
			s.fertility *
			growthSeason *
			disaster *
			labour *
			farmerFactor *
			(1 + agronomy * 0.25) *
			(1 + world.climateIndex * 0.06);
		s.flow.foodProduced += produced;
		s.food += produced;
		// Granary cap: ~6 months of consumption; the surplus spoils into
		// the organic waste stream instead of vanishing from the world.
		const cap = s.population * 0.85 * 30 * 6;
		if (s.food > cap) {
			const spoiled = (s.food - cap) * 0.85;
			s.food = cap;
			s.waste.organic = Math.min(s.population * 12, s.waste.organic + spoiled);
			s.flow.wasteGenerated += spoiled;
		}

		// Primary extraction draws down a finite endowment: the richer the
		// vein, the slower it thins; timber regrows, stone and ore do not.
		// Every load sheds offcuts and slag into the matching waste stream.
		const extract = (mat: "timber" | "stone" | "ore", ratePerCapita: number, wasteShare: number, floor: number) => {
			const left = s.endowmentLeft[mat];
			const extracted = s.population * ratePerCapita * s.endowment[mat] * (0.5 + s.infrastructure) * left;
			s[mat] = Math.min(s.population * 2.5, s[mat] + extracted);
			if (s.population > 0) {
				s.endowmentLeft[mat] = Math.max(floor, left - extracted / (s.population * 250));
			}
			const offcut = extracted * wasteShare;
			s.waste[mat] = Math.min(s.population * 12, s.waste[mat] + offcut);
			s.flow.wasteGenerated += offcut;
		};
		extract("timber", 0.015, 0.12, 0.25);
		extract("stone", 0.012, 0.1, 0.2);
		extract("ore", 0.01, 0.18, 0.12);
		s.endowmentLeft.timber = Math.min(1, s.endowmentLeft.timber + (1 - s.endowmentLeft.timber) * 0.00006);

		const goodsFactor = (1 + techLevel(polity, "manufacturing") * 0.5) * (1 + techLevel(polity, "metallurgy") * 0.25);
		const artisanSkill = roleSkillAvg(world, s.id, "artisan", "craft");
		const craftFactor = clamp(0.75 + 0.4 * artisanSkill, 0.75, 1.3);
		if (!s.disaster || s.disaster.kind !== "epidemic") {
			s.goods +=
				s.population * 0.006 * s.infrastructure * disaster * (seasonalCrops ? 1.05 : 0.95) * goodsFactor * craftFactor;
		} else {
			s.goods += s.population * 0.002 * s.infrastructure * goodsFactor * craftFactor;
		}
		// Goods wear out and break: a trickle of every stock returns to the
		// refuse streams as timber, metal and stone by material.
		const broken = s.goods * 0.002;
		if (broken > 0) {
			s.goods -= broken;
			s.waste.timber = Math.min(s.population * 12, s.waste.timber + broken * 0.4);
			s.waste.ore = Math.min(s.population * 12, s.waste.ore + broken * 0.3);
			s.waste.stone = Math.min(s.population * 12, s.waste.stone + broken * 0.3);
			s.flow.wasteGenerated += broken;
		}

		refreshDerived(s);
		const need = s.population * 0.85;
		const eaten = Math.min(s.food, need);
		s.food -= eaten;
		s.flow.foodConsumed += eaten;
		// Kitchen, market and table waste: a few percent of everything eaten.
		const kitchenWaste = eaten * 0.028 * (1 - s.infrastructure * 0.4);
		s.waste.organic = Math.min(s.population * 12, s.waste.organic + kitchenWaste);
		s.flow.wasteGenerated += kitchenWaste;
		refreshDerived(s);
		const starvation = need > 0 ? 1 - eaten / need : 0;

		const medicine = techLevel(polity, "medicine");
		let birthRate = 0.000045 * (0.45 + s.foodSecurity);
		let deathRate = 0.000032 * (1 + (1 - s.foodSecurity) * 1.6 + starvation * 2.2) * (1 - medicine * 0.25);
		// Refuse burden: unprocessed waste sickens the town directly.
		// Sanitation cuts that bite hard; nothing else does.
		const burdenNow = wasteBurden(s);
		if (burdenNow > 1.5) {
			const excess = Math.min(1.2, (burdenNow - 1.5) * 0.25);
			deathRate *= 1 + excess * (1 - sanitationLevel(polity) * 0.55);
		}
		if (s.disaster?.kind === "epidemic") {
			// Quarantine law blunts an epidemic by a third.
			const quarantineFactor = hasLaw(polity, "quarantine") ? 0.65 : 1;
			deathRate *= 1 + s.disaster.severity * 2 * (1 - medicine * 0.5) * quarantineFactor;
			birthRate *= 0.55;
		}
		if (s.disaster?.kind === "drought" || s.disaster?.kind === "flood") {
			birthRate *= 0.8;
		}
		const births = s.population * birthRate * rng.range(0.92, 1.08);
		const deaths = s.population * deathRate * rng.range(0.92, 1.08);
		s.population = Math.max(0, s.population + births - deaths);
		s.flow.births += births;
		s.flow.deaths += deaths;
		if (s.population < 100 && !s.deserted && s.population >= 0) {
			s.deserted = true;
			addEvent(
				world,
				"population",
				`${s.name} is nearly deserted`,
				`Fewer than a hundred souls remain in ${s.name}. Its fields revert to scrub and memory.`,
				{ settlementId: s.id, polityId: s.polityId }
			);
		}
		if (s.population > 400) s.deserted = false;
		refreshDerived(s);
	}
}

function makeYoungAdult(world: World, rng: SeededRng, settlement: Settlement): Person {
	world.counters.person++;
	const roles: Role[] = ["farmer", "artisan", "merchant", "soldier", "scribe", "priest"];
	const role = rng.pick(roles);
	const person: Person = {
		id: `p${world.counters.person}`,
		name: `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`,
		settlementId: settlement.id,
		role,
		age: 17,
		lifespan: Math.round(rng.range(68, 98)),
		alive: true,
		wealth: Math.round(rng.range(20, 160)),
		health: rng.range(0.75, 1),
		education: 0,
		popularity: rng.range(0.25, 0.6),
		influence: 0,
		isOligarch: false,
		estate: null,
		skills: {
			farming: rng.range(0.3, 0.8),
			trade: rng.range(0.25, 0.75),
			warfare: rng.range(0.25, 0.75),
			craft: rng.range(0.25, 0.8),
			admin: rng.range(0.2, 0.7)
		},
		traits: {
			ambition: rng.range(0.1, 0.9),
			greed: rng.range(0.1, 0.9),
			compassion: rng.range(0.1, 0.9),
			caution: rng.range(0.1, 0.9)
		},
		needs: { food: 0.8, safety: 0.8, status: 0.5, income: 0.7 },
		beliefs: {},
		relationships: {},
		lastGoal: "Come of age",
		lastDecision: "Took adult standing in the settlement reckoning."
	};
	for (const target of world.settlements) {
		person.beliefs[target.id] =
			target.id === settlement.id
				? { foodPrice: target.priceFood, safety: 1 - target.unrest, confidence: 0.9, tick: world.tick }
				: {
						foodPrice: Math.max(0.3, target.priceFood * (1 + rng.gauss() * 0.4)),
						safety: Math.max(0.1, Math.min(0.9, target.id ? 0.55 + rng.gauss() * 0.2 : 0.5)),
						confidence: 0.35,
						tick: world.tick
					};
	}
	for (const other of world.people) {
		if (other.alive && other.settlementId === settlement.id && rng.chance(0.35)) {
			const trust = rng.range(0.15, 0.65);
			person.relationships[other.id] = trust;
			other.relationships[person.id] = trust;
		}
	}
	return person;
}

function yearlyTurnover(world: World, rng: SeededRng): void {
	for (const person of world.people) {
		if (!person.alive) continue;
		person.age++;
		if (person.age >= person.lifespan) {
			person.alive = false;
			person.health = 0;
			const home = world.settlements.find((s) => s.id === person.settlementId);
			if (person.isOligarch && person.estate) {
				// The estate breaks up: grain to the town, spears to the militia,
				// land shared among surviving oligarchs at home.
				if (home) {
					home.food += person.estate.granary * 0.6;
					home.militia += Math.round(person.estate.loyalMilitia * 0.5);
					refreshDerived(home);
					const heirs = world.people.filter(
						(p) => p.alive && p.isOligarch && p.estate && p.settlementId === home.id && p.id !== person.id
					);
					const landShare = person.estate.land / Math.max(1, heirs.length);
					for (const heir of heirs) {
						if (heir.estate) heir.estate.land = clamp(heir.estate.land + landShare, 0, 0.6);
					}
				}
				addEvent(
					world,
					"oligarch",
					`${person.name} dies; the estate is broken up`,
					`${person.name} of ${home?.name ?? "the marches"} died at ${person.age}. Grain, land and loyal spears scatter to heirs, rivals and the town militia.`,
					{ personId: person.id, settlementId: person.settlementId, polityId: home?.polityId }
				);
			} else if (person.age > 70 || rng.chance(0.3)) {
				addEvent(
					world,
					"population",
					`${person.name} dies at ${person.age}`,
					`${person.name}, ${person.role} of ${home?.name ?? "the marches"}, is entered in the year's reckoning.`,
					{ personId: person.id, settlementId: person.settlementId }
				);
			}
		}
	}

	// New notables come of age where the living are fewest.
	const aliveCount = world.people.filter((p) => p.alive).length;
	if (aliveCount < 72) {
		const additions = Math.min(4, 72 - aliveCount);
		const byPopulation = [...world.settlements].sort((a, b) => b.population - a.population);
		for (let i = 0; i < additions; i++) {
			const settlement = byPopulation[i % byPopulation.length];
			const person = makeYoungAdult(world, rng, settlement);
			world.people.push(person);
			if (i === 0) {
				addEvent(
					world,
					"population",
					`A new generation comes of age in ${settlement.name}`,
					`Young ${person.role}s take adult standing. The chronicle records ${person.name} among them.`,
					{ settlementId: settlement.id, polityId: settlement.polityId, personId: person.id }
				);
			}
		}
	}
}

function monthlySnapshot(world: World): void {
	const population = totalPopulation(world);
	const food = world.settlements.reduce((sum, s) => sum + s.food, 0);
	const avgPrice =
		world.settlements.reduce((sum, s) => sum + s.priceFood * s.population, 0) /
		Math.max(
			1,
			world.settlements.reduce((sum, s) => sum + s.population, 0)
		);
	const stability =
		world.settlements.reduce((sum, s) => sum + s.stability * s.population, 0) /
		Math.max(
			1,
			world.settlements.reduce((sum, s) => sum + s.population, 0)
		);
	const weighted = (pick: (s: Settlement) => number) =>
		world.settlements.reduce((sum, s) => sum + pick(s) * s.population, 0) / Math.max(1, population);
	world.stats.push({
		tick: world.tick,
		population,
		food: Math.round(food),
		avgPrice: Math.round(avgPrice * 100) / 100,
		stability: Math.round(stability * 1000) / 1000,
		wars: world.wars.filter((w) => w.status === "active").length,
		births: Math.round(world.settlements.reduce((sum, s) => sum + s.flow.births, 0)),
		deaths: Math.round(world.settlements.reduce((sum, s) => sum + s.flow.deaths, 0)),
		migration: Math.round(world.settlements.reduce((sum, s) => sum + Math.abs(s.flow.netMigration), 0)),
		unrest: Math.round(weighted((s) => s.unrest) * 1000) / 1000,
		education: Math.round(weighted((s) => s.education) * 1000) / 1000,
		treasury: Math.round(world.polities.reduce((sum, p) => sum + p.treasury, 0))
	});
	if (world.stats.length > 720) world.stats.splice(0, world.stats.length - 720);
	// Per-settlement reckonings ride along for map replay: who held the
	// town and how big it was, month by month. Capped to the same window.
	for (const s of world.settlements) {
		world.settlementStats.push({
			tick: world.tick,
			settlementId: s.id,
			population: Math.round(s.population),
			polityId: s.polityId,
			foodSecurity: Math.round(s.foodSecurity * 1000) / 1000,
			unrest: Math.round(s.unrest * 1000) / 1000,
			education: Math.round(s.education * 1000) / 1000,
			monthsOfFood: Math.round(s.monthsOfFood * 100) / 100
		});
	}
	const settlementStatCap = 720 * Math.max(1, world.settlements.length);
	if (world.settlementStats.length > settlementStatCap) {
		world.settlementStats.splice(0, world.settlementStats.length - settlementStatCap);
	}
	// Rotate flows: this month becomes lastFlow for audits.
	for (const s of world.settlements) {
		s.lastFlow = { ...s.flow };
		s.flow = emptyFlow();
	}
}

/** Advance the world by one day. Mutates and returns the world. */
export function stepDay(world: World): World {
	world.tick++;
	const rng = SeededRng.fromState(world.rngState);
	dailyEnvironment(world, rng);
	dailyProductionAndPopulation(world, rng);
	if (world.tick % 30 === 0) {
		runMonthly(world, rng);
		runWarMonthly(world, rng);
		monthlySnapshot(world);
	}
	if (world.tick % 360 === 0) yearlyTurnover(world, rng);
	// Kings die too: oligarch deaths can leave a polity rulerless until the
	// next monthly council, which is exactly the kind of interregnum the
	// chronicle is for. The monthly succession above handles it.
	void MONTHS_PER_YEAR;
	world.rngState = rng.state;
	return world;
}

/** Advance by n days. Returns the same world (mutated). */
export function stepDays(world: World, days: number): World {
	for (let i = 0; i < days; i++) stepDay(world);
	return world;
}

export function serializeWorld(world: World): string {
	return JSON.stringify(world);
}

export function deserializeWorld(json: string): World {
	const parsed = JSON.parse(json) as Omit<World, "version"> & { version: number };
	if (
		!parsed ||
		(parsed.version !== 1 &&
			parsed.version !== 2 &&
			parsed.version !== 3 &&
			parsed.version !== 4 &&
			parsed.version !== 5) ||
		typeof parsed.seed !== "string" ||
		typeof parsed.tick !== "number" ||
		!Array.isArray(parsed.settlements) ||
		!Array.isArray(parsed.polities) ||
		!Array.isArray(parsed.people) ||
		!Array.isArray(parsed.history)
	) {
		throw new Error("Invalid Chronicle world file: expected a Chronicle save (version 1, 2, 3, 4 or 5).");
	}
	// Version 1 saves predate science and companies; version 2 predates the
	// waste/education layer; version 3 predates standing law; version 4
	// predates the deeper monthly history. Migrate in
	// place with founding defaults so old worlds (and server rows) resume
	// untouched apart from the new systems starting from their beginnings.
	parsed.version = 5;
	for (const polity of parsed.polities) {
		polity.research ??= emptyResearch();
		for (const tech of Object.keys(emptyResearch()) as (keyof typeof polity.research)[]) {
			polity.research[tech] ??= 0;
		}
		polity.researchFocus ??= "agronomy";
		polity.researchReason ??= "Recovered from an older reckoning; the scribes start again.";
		polity.laws ??= [];
		polity.lastLawTick ??= -10000;
		polity.lawReason ??= "No laws yet; the council governs by edict and custom.";
	}
	// Version 5 extended the monthly reckoning and began recording
	// per-settlement snapshots. Older rows simply start empty there;
	// their global series keeps its founding fields with zeros beyond.
	parsed.settlementStats ??= [];
	for (const stat of parsed.stats ?? []) {
		stat.births ??= 0;
		stat.deaths ??= 0;
		stat.migration ??= 0;
		stat.unrest ??= 0;
		stat.education ??= 0;
		stat.treasury ??= 0;
	}
	parsed.stats ??= [];
	for (const s of parsed.settlements as Settlement[]) {
		s.endowmentLeft ??= { timber: 1, stone: 1, ore: 1 };
		s.waste ??= { timber: 0, stone: 0, ore: 0, organic: 0, goods: 0 };
		s.education ??= 0.25;
		s.flow = { ...emptyFlow(), ...s.flow };
		s.lastFlow = { ...emptyFlow(), ...s.lastFlow };
	}
	for (const p of parsed.people as Person[]) {
		p.education ??= 0.3;
	}
	parsed.companies ??= [];
	parsed.loans ??= [];
	parsed.counters.company ??= 0;
	parsed.counters.loan ??= 0;
	parsed.counters.newspaper ??= 0;
	return parsed as World;
}

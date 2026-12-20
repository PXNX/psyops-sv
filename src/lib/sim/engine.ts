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
import { addEvent, capitalise, disasterFactor, killNotable, refreshDerived } from "./helpers";
import { grantInfluence } from "./interventions";
import { hasLaw, sanitationLevel } from "./laws";
import { runMonthly } from "./monthly";
import { runPlayersDaily, runPlayersMonthly, ensureBotSeats } from "./players";
import { SeededRng } from "./rng";
import { emptyResearch, techLevel } from "./science";
import {
	emptyFlow,
	INFLUENCE_START,
	type DisasterKind,
	type Person,
	type Role,
	type Settlement,
	type World
} from "./types";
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
	plains: ["drought", "blight", "harsh winter", "wildfire", "locusts"],
	river: ["flood", "blight", "epidemic", "locusts"],
	forest: ["blight", "epidemic", "drought", "wildfire"],
	hills: ["harsh winter", "drought", "flood"],
	coast: ["flood", "epidemic", "blight"],
	steppe: ["drought", "harsh winter", "blight", "wildfire", "locusts"]
};

/** Base weights per kind (before season affinity). Earthquakes are rare everywhere. */
const DISASTER_BASE_WEIGHTS: Record<DisasterKind, number> = {
	drought: 1,
	flood: 1,
	blight: 0.9,
	epidemic: 0.7,
	"harsh winter": 0.9,
	wildfire: 0.8,
	earthquake: 0.04,
	locusts: 0.7
};

/** Seasonal affinity: some disasters are likelier in certain seasons. */
const DISASTER_SEASON_WEIGHTS: Record<DisasterKind, Partial<Record<string, number>>> = {
	drought: { Highsun: 2.2, Harvest: 1.4 },
	flood: { Thaw: 2.0, Highsun: 1.3 },
	blight: { Highsun: 1.6, Harvest: 1.5 },
	epidemic: { Harvest: 1.4, Deepfrost: 1.2 },
	"harsh winter": { Deepfrost: 2.5 },
	wildfire: { Highsun: 3.0, Harvest: 1.8 },
	locusts: { Highsun: 2.6, Harvest: 1.9, Thaw: 0.6 },
	earthquake: {} // earthquakes don't care about seasons
};

/** Biomes where earthquakes can occur at all (tectonic + coastal subsidence). */
const EARTHQUAKE_BIOMES = new Set<Settlement["biome"]>(["hills", "coast", "river"]);

function pickDisasterKind(rng: SeededRng, biome: Settlement["biome"], season: string): DisasterKind {
	const kinds = [...DISASTERS_BY_BIOME[biome]];
	// Earthquakes are a separate rare add-on for tectonic/coastal biomes,
	// not part of the normal seasonal rotation.
	if (EARTHQUAKE_BIOMES.has(biome)) kinds.push("earthquake");
	const weights = kinds.map((k) => DISASTER_BASE_WEIGHTS[k] * (DISASTER_SEASON_WEIGHTS[k]?.[season] ?? 1));
	const total = weights.reduce((a, b) => a + b, 0);
	let roll = rng.next() * total;
	for (let i = 0; i < kinds.length; i++) {
		roll -= weights[i];
		if (roll <= 0) return kinds[i];
	}
	return kinds[kinds.length - 1];
}

/** Immediate physical impact when a disaster strikes: stores, buildings, soil, lives. */
function applyDisasterImpact(
	world: World,
	rng: SeededRng,
	s: Settlement,
	kind: DisasterKind,
	severity: number
): string[] {
	const polity = world.polities.find((p) => p.id === s.polityId);
	const losses: string[] = [];

	// --- Stores and stocks ---
	if (kind === "flood" || kind === "wildfire" || kind === "earthquake") {
		const foodLoss = s.food * severity * (kind === "flood" ? 0.45 : kind === "wildfire" ? 0.35 : 0.25);
		if (foodLoss > 1) {
			s.food = Math.max(0, s.food - foodLoss);
			s.flow.foodConsumed += 0; // spoiled grain goes to waste, not eaten
			s.waste.organic = Math.min(s.population * 12, s.waste.organic + foodLoss * 0.7);
			s.flow.wasteGenerated += foodLoss * 0.7;
			losses.push(`${Math.round(foodLoss)} grain spoiled`);
		}
	}
	if (kind === "wildfire" || kind === "earthquake" || kind === "flood") {
		const timberLoss = s.timber * severity * 0.3;
		const goodsLoss = s.goods * severity * 0.25;
		if (timberLoss > 0) {
			s.timber = Math.max(0, s.timber - timberLoss);
			losses.push(`${Math.round(timberLoss)} timber burned/crushed`);
		}
		if (goodsLoss > 0) {
			s.goods = Math.max(0, s.goods - goodsLoss);
			losses.push(`${Math.round(goodsLoss)} goods destroyed`);
		}
	}

	if (kind === "locusts") {
		// Swarms strip the fields and the granary: stored grain goes first,
		// and the stripped soil carries fewer nutrients into next season.
		const foodLoss = s.food * severity * 0.5;
		if (foodLoss > 1) {
			s.food = Math.max(0, s.food - foodLoss);
			s.waste.organic = Math.min(s.population * 12, s.waste.organic + foodLoss * 0.2);
			s.flow.wasteGenerated += foodLoss * 0.2;
			losses.push(`${Math.round(foodLoss)} grain devoured`);
		}
		s.fertility = clamp(s.fertility - severity * 0.1, 0.2, 1.6);
	}

	// --- Buildings and infrastructure ---
	if (kind === "earthquake" || kind === "wildfire" || kind === "flood") {
		const infraHits = severity * (kind === "earthquake" ? 0.45 : kind === "wildfire" ? 0.3 : 0.22);
		const before = s.infrastructure;
		s.infrastructure = clamp(s.infrastructure - infraHits, 0.05, 1);
		const fortHit = severity * (kind === "earthquake" ? 0.3 : 0.12);
		s.fortification = clamp(s.fortification - fortHit, 0, 0.95);
		if (before - s.infrastructure > 0.03) {
			losses.push(`buildings and roads smashed (${Math.round((before - s.infrastructure) * 100)}% damaged)`);
		}
	}

	// --- Soil and fertility ---
	if (kind === "flood") {
		// Floods deposit silt (fertility up later) but scour topsoil now.
		s.fertility = clamp(s.fertility - severity * 0.18, 0.2, 1.6);
	} else if (kind === "wildfire") {
		s.fertility = clamp(s.fertility - severity * 0.28, 0.2, 1.6);
		// Ash and charcoal enrich the next seasons; composting handles it monthly.
	} else if (kind === "drought") {
		s.fertility = clamp(s.fertility - severity * 0.12, 0.2, 1.6);
		s.water = clamp(s.water - severity * 0.35, 0, 1);
	} else if (kind === "earthquake") {
		s.fertility = clamp(s.fertility - severity * 0.08, 0.2, 1.6);
	}

	// --- Deaths: civilians and (rarely) notables ---
	const deathRate =
		kind === "earthquake"
			? 0.018
			: kind === "wildfire"
				? 0.012
				: kind === "flood"
					? 0.008
					: kind === "harsh winter"
						? 0.006
						: kind === "epidemic"
							? 0.02 // epidemics kill over time via daily deathRate too
							: 0.002;
	const deaths = Math.round(s.population * deathRate * severity * rng.range(0.7, 1.3));
	if (deaths > 0) {
		s.population = Math.max(0, s.population - deaths);
		s.flow.deaths += deaths;
		losses.push(`${deaths} dead`);
		// Notables: each living person faces the same per-capita risk, amplified.
		for (const person of world.people) {
			if (!person.alive || person.settlementId !== s.id) continue;
			const risk = deathRate * severity * 3.5;
			if (rng.chance(risk)) killNotable(world, person, kind, s);
		}
	}

	// --- Militia losses (able-bodied men are often first responders / conscripts) ---
	if (kind === "earthquake" || kind === "wildfire" || kind === "flood") {
		const militiaLoss = Math.round(s.militia * severity * 0.12 * rng.range(0.5, 1));
		if (militiaLoss > 0) {
			s.militia = Math.max(0, s.militia - militiaLoss);
			losses.push(`${militiaLoss} militia lost`);
		}
	}

	// --- Treasury relief cost (the council pays to rebuild) ---
	if (polity && losses.length > 0) {
		const reliefCost = Math.round(severity * 400 * (1 + s.population / 5000));
		if (polity.treasury > 50) {
			const paid = Math.min(reliefCost, polity.treasury);
			polity.treasury -= paid;
			if (paid > 0) losses.push(`${paid} coin spent on relief and clearing`);
		}
	}

	refreshDerived(s);
	return losses;
}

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
			const kind = pickDisasterKind(rng, s.biome, season);
			const severity = clamp(rng.range(0.35, 0.95) + world.climateIndex * 0.12, 0.1, 1);
			const duration = Math.round(rng.range(25, 95) * (kind === "epidemic" ? 1.5 : 1));
			s.disaster = {
				kind,
				severity,
				startedTick: world.tick,
				endsTick: world.tick + duration
			};
			const losses = applyDisasterImpact(world, rng, s, kind, severity);
			addEvent(
				world,
				"environment",
				`${capitalise(kind)} strikes ${s.name}`,
				`Severity ${Math.round(severity * 100)}%. ${losses.join("; ") || "Crops, stores and tempers suffer"}. The council of ${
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
		// A fire brigade keeps a wildfire from burning through the fields:
		// the crews hold the line, so the harvest loses half as much.
		if (s.disaster?.kind === "wildfire" && hasLaw(polity, "fire_brigade")) {
			disaster = 1 - (1 - disaster) * 0.5;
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
						safety: clamp(0.55 + rng.gauss() * 0.2, 0.05, 0.95),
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
			killNotable(world, person, "natural causes");
		}
	}

	// New notables come of age where the living are fewest.
	const aliveCount = world.people.filter((p) => p.alive).length;
	if (aliveCount < 72) {
		const additions = Math.min(4, 72 - aliveCount);
		const byPopulation = world.settlements.toSorted((a, b) => b.population - a.population);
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
	// The watcher earns influence with the seasons; spending it is optional
	// and never feeds back into the simulation's own decisions.
	grantInfluence(world);
	runPlayersDaily(world);
	const rng = SeededRng.fromState(world.rngState);
	dailyEnvironment(world, rng);
	dailyProductionAndPopulation(world, rng);
	if (world.tick % 30 === 0) {
		runMonthly(world, rng);
		runWarMonthly(world, rng);
		runPlayersMonthly(world);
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
			parsed.version !== 5 &&
			parsed.version !== 6) ||
		typeof parsed.seed !== "string" ||
		typeof parsed.tick !== "number" ||
		!Array.isArray(parsed.settlements) ||
		!Array.isArray(parsed.polities) ||
		!Array.isArray(parsed.people) ||
		!Array.isArray(parsed.history)
	) {
		throw new Error("Invalid Chronicle world file: expected a Chronicle save (version 1 to 6).");
	}
	// Version 1 saves predate science and companies; version 2 predates the
	// waste/education layer; version 3 predates standing law; version 4
	// predates the deeper monthly history; version 5 predates player seats.
	// Migrate in place with founding defaults so old worlds (and server rows)
	// resume untouched apart from the new systems starting from their
	// beginnings.
	parsed.version = 6;
	parsed.players ??= [];
	parsed.counters.seat ??= 0;
	// Saves written before bot seats existed only hold human seats.
	for (const seat of parsed.players) seat.kind ??= "player";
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
	// Ad contracts were added to papers later: older saves resume ad-free.
	for (const company of parsed.companies) {
		for (const paper of company.newspapers ?? []) {
			paper.ads ??= [];
		}
	}
	// The chronicler's influence arrived after version 5 was first saved:
	// older rows resume with a founding hand and a fresh season clock.
	parsed.influence ??= INFLUENCE_START;
	parsed.lastInfluenceTick ??= parsed.tick;
	const world = parsed as World;
	// Every oligarch holds a seat: older rows gain bot seats for the houses
	// the simulation was already choosing for.
	ensureBotSeats(world);
	return world;
}

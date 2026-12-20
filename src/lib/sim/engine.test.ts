import { describe, expect, test } from "@rstest/core";
import { formatDate, seasonAt } from "./calendar";
import { deserializeWorld, serializeWorld, stepDay, stepDays } from "./engine";
import { adjustRelationship, explainWarTension, temperamentOf } from "./helpers";
import { SeededRng } from "./rng";
import { createWorld } from "./world";
import { stateHash, totalPopulation } from "./derived";
import { masteredTechCount, techLevel } from "./science";

describe("calendar", () => {
	test("formats the Chronicle calendar", () => {
		expect(formatDate(0)).toBe("Year 1, Thawmoon 1");
		expect(formatDate(29)).toBe("Year 1, Thawmoon 30");
		expect(formatDate(30)).toBe("Year 1, Seedmoon 1");
		expect(formatDate(359)).toBe("Year 1, Deepfrost 30");
		expect(formatDate(360)).toBe("Year 2, Thawmoon 1");
		expect(seasonAt(0)).toBe("Thaw");
		expect(seasonAt(90)).toBe("Highsun");
		expect(seasonAt(180)).toBe("Harvest");
		expect(seasonAt(270)).toBe("Deepfrost");
	});
});

describe("seeded rng", () => {
	test("same seed, same stream", () => {
		const a = new SeededRng("chronicle");
		const b = new SeededRng("chronicle");
		const xs = Array.from({ length: 20 }, () => a.next());
		const ys = Array.from({ length: 20 }, () => b.next());
		expect(xs).toEqual(ys);
		for (const x of xs) {
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x).toBeLessThan(1);
		}
	});
});

describe("determinism", () => {
	test("same seed and tick count give identical worlds", () => {
		const a = stepDays(createWorld("first-chronicle"), 720);
		const b = stepDays(createWorld("first-chronicle"), 720);
		expect(stateHash(a)).toBe(stateHash(b));
		expect(serializeWorld(a)).toBe(serializeWorld(b));
		expect(a.history.length).toBeGreaterThan(10);
	});

	test("different seeds diverge", () => {
		const a = stepDays(createWorld("alpha"), 360);
		const b = stepDays(createWorld("beta"), 360);
		expect(stateHash(a)).not.toBe(stateHash(b));
	});

	test("a saved world resumes exactly where it left off", () => {
		const continuous = stepDays(createWorld("resume-me"), 400);
		const split = createWorld("resume-me");
		stepDays(split, 200);
		const resumed = deserializeWorld(serializeWorld(split));
		stepDays(resumed, 200);
		expect(stateHash(resumed)).toBe(stateHash(continuous));
	});
});

describe("temperaments", () => {
	test("the three flavours of oligarch appear", () => {
		const seen = new Set<string>();
		for (const seed of ["temper-one", "temper-two", "temper-three", "temper-four"]) {
			for (const person of createWorld(seed).people) {
				if (person.isOligarch) seen.add(temperamentOf(person));
			}
		}
		expect(seen.has("kind")).toBe(true);
		expect(seen.has("bold")).toBe(true);
		expect(seen.has("neutral")).toBe(true);
	});

	test("a kind house forgives half of what a neutral one carries", () => {
		const world = createWorld("forgive");
		const [kind, neutral, other] = world.people;
		kind.traits = { ambition: 0.3, greed: 0.1, compassion: 0.9, caution: 0.5 };
		neutral.traits = { ambition: 0.4, greed: 0.4, compassion: 0.4, caution: 0.4 };
		expect(temperamentOf(kind)).toBe("kind");
		expect(temperamentOf(neutral)).toBe("neutral");

		kind.relationships[neutral.id] = 0;
		neutral.relationships[kind.id] = 0;
		adjustRelationship(world, kind.id, neutral.id, -0.2);
		expect(kind.relationships[neutral.id]).toBeCloseTo(-0.1, 5);

		neutral.relationships[other.id] = 0;
		other.relationships[neutral.id] = 0;
		adjustRelationship(world, neutral.id, other.id, -0.2);
		expect(neutral.relationships[other.id]).toBeCloseTo(-0.2, 5);
	});
});

describe("long-run invariants", () => {
	test("five years keep every number sane and the chronicle ordered", () => {
		const world = stepDays(createWorld("long-run"), 1800);
		expect(world.tick).toBe(1800);
		expect(world.stats.length).toBe(60);
		for (const s of world.settlements) {
			expect(Number.isFinite(s.population)).toBe(true);
			expect(s.population).toBeGreaterThanOrEqual(0);
			expect(s.food).toBeGreaterThanOrEqual(-0.001);
			expect(s.priceFood).toBeGreaterThanOrEqual(0.4);
			expect(s.priceFood).toBeLessThanOrEqual(18);
			expect(s.stability).toBeGreaterThanOrEqual(-0.001);
			expect(s.stability).toBeLessThanOrEqual(1.001);
		}
		for (let i = 1; i < world.history.length; i++) {
			expect(world.history[i].tick).toBeGreaterThanOrEqual(world.history[i - 1].tick);
		}
	});
});

describe("emergent feedback", () => {
	test("draining a granary spikes the price and pulls consequences in", () => {
		const world = createWorld("shock");
		const target = [...world.settlements].sort((a, b) => b.population - a.population)[0];
		const calmPrice = target.priceFood;
		target.food = target.population * 0.85 * 1.5; // ~1.5 days of grain
		stepDays(world, 3);
		expect(target.priceFood).toBeGreaterThan(calmPrice * 2);
		expect(target.priceFood).toBeGreaterThan(5);

		stepDays(world, 180);
		// Something downstream of hunger must have been recorded: trade,
		// migration, politics, or a disaster-driven history entry touching
		// the shocked settlement or its polity.
		const consequences = world.history.some(
			(e) =>
				e.tick > 3 &&
				(e.settlementId === target.id || e.polityId === target.polityId) &&
				["economy", "migration", "politics", "population"].includes(e.category)
		);
		expect(consequences).toBe(true);
	});

	test("beliefs about distant places start imperfect", () => {
		const world = createWorld("beliefs");
		let mistakes = 0;
		let seen = 0;
		for (const person of world.people) {
			for (const s of world.settlements) {
				if (s.id === person.settlementId) continue;
				const belief = person.beliefs[s.id];
				if (!belief) continue;
				seen++;
				if (Math.abs(belief.foodPrice - s.priceFood) / s.priceFood > 0.15) mistakes++;
			}
		}
		expect(seen).toBeGreaterThan(100);
		expect(mistakes / seen).toBeGreaterThan(0.3);
	});

	test("war tension explains itself and reacts to grain stress", () => {
		const world = createWorld("tension");
		const [a, b] = world.polities;
		const calm = explainWarTension(world, a.id, b.id);
		expect(calm.total).toBeGreaterThan(0);
		expect(calm.factors.length).toBeGreaterThanOrEqual(4);
		expect(calm.factors.reduce((sum, f) => sum + f.value, 0)).toBeCloseTo(calm.total, 10);

		for (const s of world.settlements) {
			if (s.polityId === a.id || s.polityId === b.id) s.food = s.population * 0.85 * 3;
		}
		stepDays(world, 2);
		const hungry = explainWarTension(world, a.id, b.id);
		const grainFactor = (t: ReturnType<typeof explainWarTension>) =>
			t.factors.find((f) => f.label.includes("grain"))?.value ?? 0;
		expect(grainFactor(hungry)).toBeGreaterThan(grainFactor(calm));
	});

	test("total conquest ends the war instead of crashing", () => {
		const world = createWorld("conquest");
		const [attacker, defender] = world.polities;
		const victim = world.settlements[world.settlements.length - 1];
		for (const s of world.settlements) {
			s.polityId = s.id === victim.id ? defender.id : attacker.id;
		}
		victim.militia = 0;
		victim.food = 10;
		world.counters.war++;
		world.wars.push({
			id: `w${world.counters.war}`,
			attackerId: attacker.id,
			defenderId: defender.id,
			targetSettlementId: victim.id,
			cause: "test conquest",
			startedTick: 0,
			endedTick: null,
			battles: 0,
			attackerLosses: 0,
			defenderLosses: 0,
			attackerGains: 0,
			defenderGains: 0,
			attackerExhaustion: 0,
			defenderExhaustion: 0,
			status: "active",
			outcome: ""
		});
		const rel = Object.values(world.relations)[0];
		rel.state = "war";
		rel.warId = `w${world.counters.war}`;
		stepDays(world, 360);
		for (const s of world.settlements) expect(Number.isFinite(s.population)).toBe(true);
		expect(world.wars[0].status).toBe("ended");
	});

	test("invalid saves are rejected", () => {
		expect(() => deserializeWorld("{}")).toThrow();
		expect(() => deserializeWorld("not json")).toThrow();
	});

	test("stepDay is stepDays(1)", () => {
		const a = createWorld("single");
		const b = createWorld("single");
		stepDay(a);
		stepDays(b, 1);
		expect(stateHash(a)).toBe(stateHash(b));
	});
});

describe("edicts", () => {
	test("amnesty is chosen under heavy unrest and cools the towns", () => {
		const world = createWorld("amnesty");
		const polity = world.polities[0];
		const ruler = world.people.find((p) => p.id === polity.rulerId);
		expect(ruler).toBeDefined();
		ruler!.traits.compassion = 0.9;
		ruler!.traits.greed = 0.1;
		polity.treasury = 5000;
		polity.edict = "balanced";
		const towns = world.settlements.filter((s) => s.polityId === polity.id);
		for (const s of towns) {
			s.unrest = 0.85;
			s.food = s.population * 0.85 * 90; // three months: hunger is not the driver
		}
		stepDays(world, 30);
		expect(polity.edict).toBe("amnesty");
		expect(world.history.some((e) => e.category === "politics" && /amnesty/i.test(e.title))).toBe(true);
		for (const s of towns) expect(s.unrest).toBeLessThan(0.85);
	});
});

describe("science", () => {
	test("research accumulates into the council focus within a year", () => {
		const world = stepDays(createWorld("science"), 360);
		const totalPoints = world.polities.reduce(
			(sum, p) => sum + Object.values(p.research).reduce((a, b) => a + b, 0),
			0
		);
		expect(totalPoints).toBeGreaterThan(5);
		expect(world.polities.some((p) => techLevel(p, p.researchFocus) > 0.1)).toBe(true);
		for (const p of world.polities) {
			for (const points of Object.values(p.research)) expect(Number.isFinite(points)).toBe(true);
		}
	});

	test("technologies are mastered and chronicled over a decade", () => {
		const world = stepDays(createWorld("science"), 3600);
		expect(masteredTechCount(world)).toBeGreaterThanOrEqual(5);
		expect(world.history.some((e) => e.category === "science")).toBe(true);
	});
});

describe("companies", () => {
	test("each polity founds a bank, a news outlet and a manufactory", () => {
		const world = createWorld("companies");
		for (const polity of world.polities) {
			const kinds = world.companies.filter((c) => c.polityId === polity.id && !c.dissolved).map((c) => c.kind);
			expect(kinds.sort()).toEqual(["bank", "manufacturing", "news"]);
		}
		for (const company of world.companies) {
			const owner = world.people.find((p) => p.id === company.ownerId);
			expect(owner?.alive).toBe(true);
			expect(owner?.isOligarch).toBe(true);
			expect(company.cash).toBeGreaterThan(0);
			if (company.kind === "news") expect(company.newspapers.length).toBeGreaterThanOrEqual(1);
		}
	});

	test("banks lend, loans stay sane, and cash never goes negative", () => {
		const world = stepDays(createWorld("probe-beta"), 720);
		expect(world.loans.length).toBeGreaterThan(0);
		for (const company of world.companies) {
			expect(Number.isFinite(company.cash)).toBe(true);
			expect(company.cash).toBeGreaterThanOrEqual(0);
		}
		for (const loan of world.loans) {
			expect(loan.principal).toBeGreaterThan(0);
			expect(loan.repaid).toBeLessThanOrEqual(loan.principal + 0.01);
			expect(["active", "repaid", "defaulted"]).toContain(loan.status);
		}
	});

	test("newspapers publish headlines from recorded events", () => {
		const world = stepDays(createWorld("first-chronicle"), 360);
		const papers = world.companies.filter((c) => c.kind === "news").flatMap((c) => c.newspapers);
		expect(papers.length).toBeGreaterThan(0);
		expect(papers.some((p) => p.lastHeadline !== "")).toBe(true);
		for (const paper of papers) {
			expect(paper.reach).toBeGreaterThanOrEqual(0);
			expect(paper.reach).toBeLessThanOrEqual(1);
			expect(paper.lastSentiment).toBeGreaterThanOrEqual(-1);
			expect(paper.lastSentiment).toBeLessThanOrEqual(1);
		}
	});
});

describe("waste, recycling and education", () => {
	test("towns generate waste, process it, recover materials and deplete veins", () => {
		const world = createWorld("refuse-and-schools");
		let processed = 0;
		let recovered = 0;
		let composted = 0;
		for (let month = 0; month < 60; month++) {
			stepDays(world, 30);
			for (const s of world.settlements) {
				processed += s.lastFlow.wasteProcessed;
				recovered += s.lastFlow.recTimber + s.lastFlow.recStone + s.lastFlow.recOre + s.lastFlow.recGoods;
				composted += s.lastFlow.composted;
			}
		}
		expect(processed).toBeGreaterThan(0);
		expect(recovered).toBeGreaterThan(0);
		expect(composted).toBeGreaterThan(0);
		for (const s of world.settlements) {
			expect(s.education).toBeGreaterThanOrEqual(0);
			expect(s.education).toBeLessThanOrEqual(1);
			expect(s.endowmentLeft.ore).toBeGreaterThanOrEqual(0.12);
			expect(s.endowmentLeft.ore).toBeLessThanOrEqual(1);
			expect(s.endowmentLeft.timber).toBeGreaterThanOrEqual(0.25);
			expect(s.waste.ore).toBeGreaterThanOrEqual(0);
			expect(Number.isFinite(s.waste.organic)).toBe(true);
		}
		for (const p of world.people) {
			expect(p.education).toBeGreaterThanOrEqual(0);
			expect(p.education).toBeLessThanOrEqual(1);
		}
		expect(totalPopulation(world)).toBeGreaterThan(0);
	});

	test("veins thin over time but never below their floor", () => {
		const world = createWorld("thin-veins");
		const before = world.settlements.map((s) => s.endowmentLeft.ore);
		stepDays(world, 360 * 3);
		world.settlements.forEach((s, i) => {
			expect(s.endowmentLeft.ore).toBeLessThanOrEqual(before[i]);
			expect(s.endowmentLeft.ore).toBeGreaterThanOrEqual(0.12);
		});
	});
});

describe("save migration", () => {
	test("version 1 saves without science or companies resume as version 5", () => {
		const legacy = JSON.parse(serializeWorld(createWorld("legacy"))) as Record<string, unknown>;
		legacy.version = 1;
		delete legacy.companies;
		delete legacy.loans;
		const counters = legacy.counters as Record<string, unknown>;
		delete counters.company;
		delete counters.loan;
		delete counters.newspaper;
		for (const polity of legacy.polities as Record<string, unknown>[]) {
			delete polity.research;
			delete polity.researchFocus;
			delete polity.researchReason;
		}
		const migrated = deserializeWorld(JSON.stringify(legacy));
		expect(migrated.version).toBe(6);
		expect(migrated.companies).toEqual([]);
		expect(migrated.loans).toEqual([]);
		expect(migrated.polities[0].research.agronomy).toBe(0);
		expect(migrated.polities[0].laws).toEqual([]);
		expect(migrated.settlementStats).toEqual([]);
		stepDays(migrated, 90);
		expect(Number.isFinite(migrated.tick)).toBe(true);
	});

	test("monthly history records flows and per-settlement snapshots", () => {
		const world = stepDays(createWorld("history-depth"), 90);
		expect(world.stats.length).toBe(3);
		const last = world.stats.at(-1)!;
		expect(Number.isFinite(last.births)).toBe(true);
		expect(Number.isFinite(last.treasury)).toBe(true);
		expect(last.unrest).toBeGreaterThanOrEqual(0);
		expect(world.settlementStats.length).toBe(3 * world.settlements.length);
		const snap = world.settlementStats.at(-1)!;
		expect(snap.settlementId).toBe(world.settlements.at(-1)!.id);
		expect(snap.population).toBeGreaterThan(0);
	});
});

import { describe, expect, test } from "@rstest/core";
import { createWorld } from "./world";
import { deserializeWorld, serializeWorld, stepDays } from "./engine";
import { getRelation } from "./derived";
import {
	brokerPeace,
	commissionMonument,
	daysToInfluence,
	decreeEdict,
	PATRONAGE_POINTS,
	patronizeResearch,
	sendRelief,
	holdFestival
} from "./interventions";
import { INFLUENCE_EVERY_DAYS, INFLUENCE_MAX, INFLUENCE_START, type War } from "./types";

function seedWar(world: ReturnType<typeof createWorld>): War {
	const war: War = {
		id: "w-test",
		attackerId: world.polities[0].id,
		defenderId: world.polities[1].id,
		targetSettlementId: world.settlements[0].id,
		cause: "a disputed border",
		startedTick: 0,
		endedTick: null,
		battles: 2,
		attackerLosses: 10,
		defenderLosses: 12,
		attackerGains: 0,
		defenderGains: 0,
		attackerExhaustion: 0.05,
		defenderExhaustion: 0.06,
		status: "active",
		outcome: ""
	};
	world.wars.push(war);
	const rel = getRelation(world, war.attackerId, war.defenderId);
	if (rel) {
		rel.state = "war";
		rel.warId = war.id;
	}
	return war;
}

describe("the chronicler's influence", () => {
	test("starts with a founding hand and earns one point per season up to the cap", () => {
		const world = createWorld("influence-seed");
		expect(world.influence).toBe(INFLUENCE_START);
		expect(daysToInfluence(world)).toBe(INFLUENCE_EVERY_DAYS);
		stepDays(world, INFLUENCE_EVERY_DAYS);
		expect(world.influence).toBe(INFLUENCE_START + 1);
		stepDays(world, INFLUENCE_EVERY_DAYS * 10);
		expect(world.influence).toBe(INFLUENCE_MAX);
		expect(daysToInfluence(world)).toBeNull();
	});

	test("a resumed save keeps its influence, and old saves gain a founding hand", () => {
		const world = createWorld("influence-resume");
		stepDays(world, INFLUENCE_EVERY_DAYS);
		expect(world.influence).toBe(INFLUENCE_START + 1);
		const resumed = deserializeWorld(serializeWorld(world));
		expect(resumed.influence).toBe(world.influence);
		expect(resumed.lastInfluenceTick).toBe(world.lastInfluenceTick);
		// A save written before influence existed migrates to the defaults.
		const legacy = JSON.parse(serializeWorld(world)) as Record<string, unknown>;
		delete legacy.influence;
		delete legacy.lastInfluenceTick;
		const migrated = deserializeWorld(JSON.stringify(legacy));
		expect(migrated.influence).toBe(INFLUENCE_START);
		expect(migrated.lastInfluenceTick).toBe(migrated.tick);
	});
});

describe("interventions", () => {
	test("decree overrides the council's edict and spends one point", () => {
		const world = createWorld("decree-seed");
		const polity = world.polities[0];
		const before = world.influence;
		expect(decreeEdict(world, polity.id, "fortify")).toBe(true);
		expect(polity.edict).toBe("fortify");
		expect(world.influence).toBe(before - 1);
		expect(world.history.some((e) => e.title.includes(polity.name) && e.category === "politics")).toBe(true);
		// Same edict again is a no-op and costs nothing.
		expect(decreeEdict(world, polity.id, "fortify")).toBe(false);
		expect(world.influence).toBe(before - 1);
	});

	test("patronage endows a chair and points the scribes at it", () => {
		const world = createWorld("patronage-seed");
		const polity = world.polities[0];
		const before = world.influence;
		const points = polity.research.agronomy;
		expect(patronizeResearch(world, polity.id, "agronomy")).toBe(true);
		expect(polity.research.agronomy).toBeCloseTo(points + PATRONAGE_POINTS, 6);
		expect(polity.researchFocus).toBe("agronomy");
		expect(world.influence).toBe(before - 1);
	});

	test("brokered peace ends the war and binds a truce", () => {
		const world = createWorld("peace-seed");
		const war = seedWar(world);
		const before = world.influence;
		expect(brokerPeace(world, war.id)).toBe(true);
		expect(war.status).toBe("ended");
		expect(war.endedTick).toBe(world.tick);
		expect(getRelation(world, war.attackerId, war.defenderId)?.state).toBe("truce");
		expect(world.influence).toBe(before - 1);
		expect(world.history.at(-1)?.title).toContain("chronicler brokers peace");
		// No active war left to broker.
		expect(brokerPeace(world, war.id)).toBe(false);
	});

	test("relief feeds a settlement from granary and purse", () => {
		const world = createWorld("relief-seed");
		const settlement = world.settlements[0];
		const polity = world.polities.find((p) => p.id === settlement.polityId)!;
		settlement.food = 0;
		polity.grainReserve = 5000;
		polity.treasury = 5000;
		const before = world.influence;
		expect(sendRelief(world, settlement.id)).toBe(true);
		expect(settlement.food).toBeGreaterThan(0);
		expect(polity.grainReserve).toBeLessThan(5000);
		expect(world.influence).toBe(before - 1);
	});

	test("relief with empty granary and purse changes nothing", () => {
		const world = createWorld("relief-empty");
		const settlement = world.settlements[0];
		const polity = world.polities.find((p) => p.id === settlement.polityId)!;
		settlement.food = 0;
		polity.grainReserve = 0;
		polity.treasury = 0;
		const before = world.influence;
		expect(sendRelief(world, settlement.id)).toBe(false);
		expect(world.influence).toBe(before);
	});

	test("a festival lifts the town and the council", () => {
		const world = createWorld("festival-seed");
		const settlement = world.settlements[0];
		const polity = world.polities.find((p) => p.id === settlement.polityId)!;
		settlement.stability = 0.4;
		settlement.unrest = 0.5;
		const legitimacy = polity.legitimacy;
		const before = world.influence;
		expect(holdFestival(world, settlement.id)).toBe(true);
		expect(settlement.stability).toBeGreaterThan(0.4);
		expect(settlement.unrest).toBeLessThan(0.5);
		expect(polity.legitimacy).toBeGreaterThan(legitimacy);
		expect(world.influence).toBe(before - 1);
		expect(world.history.at(-1)?.title).toContain("festival");
	});

	test("a commissioned monument raises the town and the council for good", () => {
		const world = createWorld("monument-seed");
		const settlement = world.settlements[0];
		const polity = world.polities.find((p) => p.id === settlement.polityId)!;
		settlement.infrastructure = 0.3;
		settlement.stability = 0.4;
		const legitimacy = polity.legitimacy;
		const before = world.influence;
		expect(commissionMonument(world, settlement.id)).toBe(true);
		expect(settlement.infrastructure).toBeGreaterThan(0.3);
		expect(settlement.stability).toBeGreaterThan(0.4);
		expect(polity.legitimacy).toBeGreaterThan(legitimacy);
		expect(world.influence).toBe(before - 1);
		expect(world.history.at(-1)?.title).toContain("monument");
	});

	test("a monument is refused without influence", () => {
		const world = createWorld("monument-empty");
		world.influence = 0;
		expect(commissionMonument(world, world.settlements[0].id)).toBe(false);
	});

	test("interventions refuse without influence", () => {
		const world = createWorld("influence-empty");
		world.influence = 0;
		const polity = world.polities[0];
		expect(decreeEdict(world, polity.id, "invest")).toBe(false);
		expect(patronizeResearch(world, polity.id, "agronomy")).toBe(false);
	});
});

// The combat engine against a real (in-memory) Postgres with the demo world.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { and, eq, inArray } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import {
	accounts,
	battleParticipants,
	battleRounds,
	battles,
	militaryUnits,
	regions,
	residences,
	unitGroups
} from "../schema";
import {
	processCombatRound,
	fortificationReduction,
	battleSide,
	deployToBattle,
	withdrawFromBattle
} from "../services/military/battle-engine";
import { conquestLosses, regionLevel } from "../services/politics/construction.service";
import type { RegionStat } from "#lib/config/index.js";

let handle: MockDbHandle;
let activeBattle: typeof battles.$inferSelect;
let preparingBattle: typeof battles.$inferSelect;
let warId: number;
let freedonia: number;
let sylvania: number;
let region1: typeof regions.$inferSelect;
let region2: typeof regions.$inferSelect;
let region3: typeof regions.$inferSelect;
let region5: typeof regions.$inferSelect;
let region7: typeof regions.$inferSelect;

beforeAll(async () => {
	handle = await createMockDb();
	const all = await handle.db.select().from(battles);
	activeBattle = all.find((b) => b.phase === "active")!;
	preparingBattle = all.find((b) => b.phase === "preparation")!;
	warId = activeBattle.warId;
	// The seed inserts region1..region5 first, then the terrain spread (region6+).
	const regionRows = await handle.db.select().from(regions).orderBy(regions.id);
	region1 = regionRows[0]!;
	region2 = regionRows[1]!;
	region3 = regionRows[2]!;
	region5 = regionRows[4]!;
	region7 = regionRows[6]!;
	freedonia = region1.stateId!;
	sylvania = region3.stateId!;
}, 60_000);

afterAll(async () => {
	await handle?.close();
});

describe("processCombatRound", () => {
	it("does nothing for a battle that hasn't started fighting", async () => {
		expect(await processCombatRound(handle.db, preparingBattle.id)).toBeNull();
		expect(
			await handle.db.select().from(battleRounds).where(eq(battleRounds.battleId, preparingBattle.id))
		).toHaveLength(0);
	});

	it("records a round and credits the damage each unit dealt", async () => {
		const before = (await handle.db.select().from(battleRounds).where(eq(battleRounds.battleId, activeBattle.id)))
			.length;
		const dealtBefore = (
			await handle.db.select().from(battleParticipants).where(eq(battleParticipants.battleId, activeBattle.id))
		).reduce((s, p) => s + p.damageDealt, 0);
		const result = (await processCombatRound(handle.db, activeBattle.id))!;
		expect(result.roundNumber).toBe(before + 1);
		expect(result.attackerDamage + result.defenderDamage).toBeGreaterThan(0);

		const participants = await handle.db
			.select()
			.from(battleParticipants)
			.where(eq(battleParticipants.battleId, activeBattle.id));
		const dealt = (side: string) => participants.filter((p) => p.side === side).reduce((s, p) => s + p.damageDealt, 0);
		expect(dealt("attacker") + dealt("defender") - dealtBefore).toBe(result.attackerDamage + result.defenderDamage);
	});

	it("fights until one side is destroyed, then hands the region to a winning attacker", async () => {
		// Weaken the defence so the attackers take the region, and give it
		// something to wreck.
		await handle.db
			.update(battleParticipants)
			.set({ currentStrength: 1 })
			.where(and(eq(battleParticipants.battleId, activeBattle.id), eq(battleParticipants.side, "defender")));
		await handle.db
			.update(regions)
			.set({ infrastructure: 4, fortifications: 6, education: 0, hospitals: 0, economy: 0 })
			.where(eq(regions.id, activeBattle.regionId));
		const [before] = await handle.db.select().from(regions).where(eq(regions.id, activeBattle.regionId));
		let result = null;
		for (let i = 0; i < 200; i++) {
			result = await processCombatRound(handle.db, activeBattle.id);
			if (!result || result.battleEnded) break;
		}
		expect(result?.battleEnded).toBe(true);

		const [battle] = await handle.db.select().from(battles).where(eq(battles.id, activeBattle.id));
		expect(battle!.phase).toBe("ended");
		const [region] = await handle.db.select().from(regions).where(eq(regions.id, activeBattle.regionId));
		expect(region!.stateId).toBe(
			result!.winner === "attacker" ? activeBattle.attackerStateId : activeBattle.defenderStateId
		);

		// Conquest wrecks part of the region's buildings and records exactly what
		// it took, whatever the region happened to hold.
		expect(result!.winner).toBe("attacker");
		const losses = conquestLosses(before!);
		expect(battle!.buildingsDestroyed).toEqual(Object.keys(losses).length ? losses : null);
		for (const [stat, lost] of Object.entries(losses)) {
			expect(regionLevel(region!, stat as RegionStat)).toBe(
				Math.max(0, regionLevel(before!, stat as RegionStat) - lost)
			);
		}

		const participants = await handle.db
			.select()
			.from(battleParticipants)
			.where(eq(battleParticipants.battleId, activeBattle.id));
		const loserSide = result!.winner === "attacker" ? "defender" : "attacker";
		expect(participants.filter((p) => p.side === loserSide).every((p) => p.currentStrength === 0)).toBe(true);
	});

	it("runs no further rounds once the battle has ended", async () => {
		expect(await processCombatRound(handle.db, activeBattle.id)).toBeNull();
	});
});

describe("fortificationReduction", () => {
	it("is 2% per level, capped at 50%", () => {
		expect(fortificationReduction(0)).toBe(0);
		expect(fortificationReduction(3)).toBe(6);
		expect(fortificationReduction(40)).toBe(50);
	});
});

// ── Deployment console rules ────────────────────────────────────────────────

let unitSeq = 0;
let groupSeq = 0;

async function makeBattle(overrides: Partial<typeof battles.$inferInsert> = {}) {
	const [row] = await handle.db
		.insert(battles)
		.values({
			warId,
			regionId: region2.id,
			attackerStateId: freedonia,
			defenderStateId: sylvania,
			phase: "preparation",
			terrain: "plains",
			status: "ongoing",
			startedBy: "user-1",
			...overrides
		})
		.returning();
	return row!;
}

async function makeUnit(overrides: Partial<typeof militaryUnits.$inferInsert> = {}) {
	unitSeq++;
	const [row] = await handle.db
		.insert(militaryUnits)
		.values({
			name: `Test Unit ${unitSeq}`,
			ownerId: "user-1",
			stateId: freedonia,
			regionId: region1.id,
			unitType: "infantry",
			isTraining: false,
			...overrides
		})
		.returning();
	return row!;
}

async function makeGroup(unitIds: number[], overrides: Partial<typeof unitGroups.$inferInsert> = {}) {
	groupSeq++;
	const [row] = await handle.db
		.insert(unitGroups)
		.values({
			stateId: freedonia,
			ownerId: "user-1",
			kind: "division",
			name: `Test Division ${groupSeq}`,
			...overrides
		})
		.returning();
	if (unitIds.length) {
		await handle.db.update(militaryUnits).set({ groupId: row!.id }).where(inArray(militaryUnits.id, unitIds));
	}
	return row!;
}

describe("battleSide", () => {
	it("lets attackers deploy from every owned region that borders the battle", async () => {
		const battle = await makeBattle({ regionId: region2.id });
		const eligibility = await battleSide(handle.db, "user-1", battle);
		expect(eligibility.side).toBe("attacker");
		expect(eligibility.stateId).toBe(freedonia);
		expect(eligibility.deployFromRegionIds).toEqual([region1.id, region7.id]);

		// A unit parked in a different owned region (not the residence) still deploys.
		const unit = await makeUnit({ regionId: region7.id });
		const result = await deployToBattle(handle.db, "user-1", battle.id, [
			{ kind: "unit", id: unit.id, stance: "engaged" }
		]);
		expect(result.deployed).toBe(1);
	});

	it("keeps defenders to the battle region itself", async () => {
		const battle = await makeBattle({
			regionId: region1.id,
			attackerStateId: sylvania,
			defenderStateId: freedonia
		});
		const inside = await battleSide(handle.db, "user-1", battle);
		expect(inside.side).toBe("defender");
		expect(inside.deployFromRegionIds).toEqual([region1.id]);

		// A citizen of the defending state living elsewhere cannot join from afar.
		await handle.db.insert(accounts).values({ id: "battle-far", email: "battle-far@example.com" });
		await handle.db.insert(residences).values({ userId: "battle-far", regionId: region7.id, homeRegionId: region7.id });
		const far = await battleSide(handle.db, "battle-far", battle);
		expect(far.side).toBeNull();
		expect(far.deployFromRegionIds).toEqual([]);
	});
});

describe("deployToBattle", () => {
	it("sends a whole formation with the chosen stance", async () => {
		const battle = await makeBattle();
		const group = await makeGroup([(await makeUnit()).id, (await makeUnit()).id, (await makeUnit()).id]);
		const reserve = await deployToBattle(handle.db, "user-1", battle.id, [
			{ kind: "group", id: group.id, stance: "reserve" }
		]);
		expect(reserve.deployed).toBe(3);
		expect(reserve.stances).toEqual({ engaged: 0, reserve: 3 });
		let rows = await handle.db.select().from(battleParticipants).where(eq(battleParticipants.battleId, battle.id));
		expect(rows).toHaveLength(3);
		expect(rows.every((r) => !r.isEngaged)).toBe(true);

		const second = await makeGroup([(await makeUnit()).id]);
		const front = await deployToBattle(handle.db, "user-1", battle.id, [
			{ kind: "group", id: second.id, stance: "engaged" }
		]);
		expect(front.stances).toEqual({ engaged: 1, reserve: 0 });
		rows = await handle.db.select().from(battleParticipants).where(eq(battleParticipants.battleId, battle.id));
		expect(rows.filter((r) => r.isEngaged)).toHaveLength(1);
	});

	it("refuses front-line picks wider than the terrain, but lets them wait in reserve", async () => {
		const battle = await makeBattle();
		const armor = await Promise.all(Array.from({ length: 23 }, () => makeUnit({ unitType: "armor" })));
		const group = await makeGroup(armor.map((u) => u.id));
		await expect(
			deployToBattle(handle.db, "user-1", battle.id, [{ kind: "group", id: group.id, stance: "engaged" }])
		).rejects.toThrow(/combat width/);
		expect(
			await handle.db.select().from(battleParticipants).where(eq(battleParticipants.battleId, battle.id))
		).toHaveLength(0);

		const reserve = await deployToBattle(handle.db, "user-1", battle.id, [
			{ kind: "group", id: group.id, stance: "reserve" }
		]);
		expect(reserve.deployed).toBe(23);
	});

	it("skips unready units and units already fighting, and says why", async () => {
		const battle = await makeBattle();
		const ready = await makeUnit();
		const training = await makeUnit({ isTraining: true });
		const group = await makeGroup([ready.id, training.id]);
		const result = await deployToBattle(handle.db, "user-1", battle.id, [
			{ kind: "group", id: group.id, stance: "engaged" }
		]);
		expect(result.deployed).toBe(1);
		expect(result.skipped.join(" ")).toMatch(/training/);

		await expect(
			deployToBattle(handle.db, "user-1", battle.id, [{ kind: "group", id: group.id, stance: "engaged" }])
		).rejects.toThrow(/already fighting/);
	});

	it("only sends a formation's units that stand in a deploy region", async () => {
		const battle = await makeBattle();
		const here = await makeUnit({ regionId: region1.id });
		const away = await makeUnit({ regionId: region3.id }); // Sylvania's region
		const group = await makeGroup([here.id, away.id]);
		const result = await deployToBattle(handle.db, "user-1", battle.id, [
			{ kind: "group", id: group.id, stance: "engaged" }
		]);
		expect(result.deployed).toBe(1);
		expect(result.skipped.join(" ")).toMatch(/stayed behind/);
	});

	it("refuses another player's formation", async () => {
		const battle = await makeBattle();
		const foreign = await makeGroup(
			[(await makeUnit({ ownerId: "user-3", stateId: sylvania, regionId: region3.id })).id],
			{ ownerId: "user-3", stateId: sylvania }
		);
		await expect(
			deployToBattle(handle.db, "user-1", battle.id, [{ kind: "group", id: foreign.id, stance: "engaged" }])
		).rejects.toThrow(/isn't yours/);
	});
});

describe("withdrawFromBattle", () => {
	it("pulls a unit out, syncs its strength and costs organisation", async () => {
		const battle = await makeBattle({ phase: "active" });
		const a = await makeUnit();
		const b = await makeUnit();
		const group = await makeGroup([a.id, b.id]);
		await deployToBattle(handle.db, "user-1", battle.id, [{ kind: "group", id: group.id, stance: "engaged" }]);
		const rows = await handle.db.select().from(battleParticipants).where(eq(battleParticipants.battleId, battle.id));
		const target = rows.find((r) => r.unitId === a.id)!;
		const result = await withdrawFromBattle(handle.db, "user-1", battle.id, [target.id]);
		expect(result.withdrawn).toBe(1);
		expect(await handle.db.select().from(battleParticipants).where(eq(battleParticipants.id, target.id))).toHaveLength(
			0
		);
		const [unit] = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, a.id));
		expect(unit!.organization).toBe(100 - result.organizationLost);
	});

	it("refuses to withdraw the last standing unit of a side", async () => {
		const battle = await makeBattle({ phase: "active" });
		const group = await makeGroup([(await makeUnit()).id]);
		await deployToBattle(handle.db, "user-1", battle.id, [{ kind: "group", id: group.id, stance: "engaged" }]);
		const [row] = await handle.db.select().from(battleParticipants).where(eq(battleParticipants.battleId, battle.id));
		await expect(withdrawFromBattle(handle.db, "user-1", battle.id, [row!.id])).rejects.toThrow(/last standing/);
	});

	it("refuses after the battle ended and for other players' units", async () => {
		const ended = await makeBattle({ phase: "ended", status: "attacker_won" });
		const unit = await makeUnit();
		const [participant] = await handle.db
			.insert(battleParticipants)
			.values({
				battleId: ended.id,
				unitId: unit.id,
				side: "attacker",
				currentStrength: 100,
				currentOrganization: 100,
				maxStrength: 100,
				isEngaged: true
			})
			.returning();
		await expect(withdrawFromBattle(handle.db, "user-1", ended.id, [participant!.id])).rejects.toThrow(/over/);

		const running = await makeBattle({ phase: "active" });
		const group = await makeGroup([(await makeUnit()).id]);
		await deployToBattle(handle.db, "user-1", running.id, [{ kind: "group", id: group.id, stance: "engaged" }]);
		const [row] = await handle.db.select().from(battleParticipants).where(eq(battleParticipants.battleId, running.id));
		await expect(withdrawFromBattle(handle.db, "user-2", running.id, [row!.id])).rejects.toThrow(/own units/);
	});
});

describe("reserve formations in combat", () => {
	it("keeps reserves out of the line until the front has nobody left", async () => {
		const battle = await makeBattle({ phase: "active" });
		const front = await makeUnit();
		const reserve = await makeUnit();
		const defender = await makeUnit({ ownerId: "user-2" });
		const [frontP] = await handle.db
			.insert(battleParticipants)
			.values({
				battleId: battle.id,
				unitId: front.id,
				side: "attacker",
				currentStrength: 100,
				currentOrganization: 100,
				maxStrength: 100,
				isEngaged: true,
				joinedAt: new Date("2026-01-01")
			})
			.returning();
		const [reserveP] = await handle.db
			.insert(battleParticipants)
			.values({
				battleId: battle.id,
				unitId: reserve.id,
				side: "attacker",
				currentStrength: 100,
				currentOrganization: 100,
				maxStrength: 100,
				isEngaged: false,
				joinedAt: new Date("2026-01-02")
			})
			.returning();
		await handle.db.insert(battleParticipants).values({
			battleId: battle.id,
			unitId: defender.id,
			side: "defender",
			currentStrength: 100,
			currentOrganization: 100,
			maxStrength: 100,
			isEngaged: true
		});

		await processCombatRound(handle.db, battle.id);
		let rows = await handle.db.select().from(battleParticipants).where(eq(battleParticipants.battleId, battle.id));
		expect(rows.find((r) => r.id === reserveP!.id)!.isEngaged).toBe(false);
		expect(rows.find((r) => r.id === frontP!.id)!.isEngaged).toBe(true);

		// The front falls; the reserve is committed to hold the line.
		await handle.db.update(battleParticipants).set({ currentStrength: 0 }).where(eq(battleParticipants.id, frontP!.id));
		await processCombatRound(handle.db, battle.id);
		rows = await handle.db.select().from(battleParticipants).where(eq(battleParticipants.battleId, battle.id));
		expect(rows.find((r) => r.id === reserveP!.id)!.isEngaged).toBe(true);
	});
});

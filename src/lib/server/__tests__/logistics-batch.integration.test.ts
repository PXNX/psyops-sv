// regionSupplies() reads a whole set of regions in one fixed batch of queries
// (borders, units, factories, effects, strikes, then one blockade lookup per
// state). Each region's slice must be exactly what an isolated regionSupply()
// call would say - no unit or factory leaking across regions, no blockade from
// the wrong state, no effect applied twice.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq, inArray, ne } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { factories, militaryUnits, navalBlockades, regionEffects, regions, strikes } from "../schema";
import { regionSupply, regionSupplies } from "../services/military/logistics";

const now = new Date("2026-05-01T12:00:00Z");
const HOUR = 3600_000;

let handle: MockDbHandle;
let ids: number[];
let blockadedStateId: number;
let unblockadedRegionId: number;

beforeAll(async () => {
	handle = await createMockDb();
	const db = handle.db;

	// Pick regions that already carry the interesting rows from the seed: one
	// with a stationed unit, one with factories, and one outside the first
	// region's state so a blockade can be shown to stay local.
	const [unitRegion] = await db
		.select({ regionId: militaryUnits.regionId })
		.from(militaryUnits)
		.where(eq(militaryUnits.isTraining, false))
		.limit(1);
	const [plantRegion] = await db.select({ regionId: factories.regionId }).from(factories).limit(1);
	const [hostRegion] = await db
		.select({ stateId: regions.stateId })
		.from(regions)
		.where(eq(regions.id, unitRegion!.regionId))
		.limit(1);
	blockadedStateId = hostRegion!.stateId!;
	const [otherRegion] = await db
		.select({ id: regions.id })
		.from(regions)
		.where(ne(regions.stateId, blockadedStateId))
		.limit(1);
	unblockadedRegionId = otherRegion!.id;
	ids = [...new Set([unitRegion!.regionId, plantRegion!.regionId, unblockadedRegionId])];
	const stateOf = new Map(
		(await db.select({ id: regions.id, stateId: regions.stateId }).from(regions).where(inArray(regions.id, ids))).map(
			(r) => [r.id, r.stateId]
		)
	);

	// Deterministic starting point: no leftover effects or blockades on them.
	await db.delete(regionEffects).where(inArray(regionEffects.regionId, ids));
	await db.delete(navalBlockades);

	// A supply strike on one region, a relief convoy on another, and a real
	// non-training unit where only a training one existed before.
	await db.insert(regionEffects).values([
		{
			regionId: ids[0]!,
			stateId: stateOf.get(ids[0]!) ?? null,
			kind: "supply",
			magnitude: 0.6,
			startsAt: new Date(now.getTime() - HOUR),
			expiresAt: new Date(now.getTime() + HOUR)
		},
		{
			regionId: ids[1]!,
			stateId: stateOf.get(ids[1]!) ?? null,
			kind: "supply_boost",
			magnitude: -0.2,
			startsAt: new Date(now.getTime() - HOUR),
			expiresAt: new Date(now.getTime() + HOUR)
		}
	]);
	await db.insert(militaryUnits).values({
		name: "Batch logistics garrison",
		ownerId: "user-1",
		stateId: stateOf.get(ids[1]!) ?? blockadedStateId,
		regionId: ids[1]!,
		unitType: "infantry",
		isTraining: false,
		health: 100,
		supplyLevel: 100
	});
	await db.insert(strikes).values({
		attackerStateId: blockadedStateId,
		targetStateId: blockadedStateId,
		regionId: ids[0]!,
		orderedBy: "user-1",
		tier: "operational",
		target: "bridges",
		weapon: "cruise_missile",
		cost: 1000,
		outcome: "hit",
		interceptChance: 10,
		accuracy: 80,
		intelConfidence: 70,
		conditions: { weather: "clear", night: false, cover: "plains" },
		damage: { levels: {} },
		createdAt: now
	});
	await db.insert(navalBlockades).values({
		blockaderStateId: blockadedStateId,
		targetStateId: blockadedStateId,
		strength: 80,
		startsAt: new Date(now.getTime() - HOUR),
		expiresAt: new Date(now.getTime() + HOUR)
	});
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

describe("regionSupplies", () => {
	it("gives each region the same snapshot as an isolated regionSupply call", async () => {
		const batched = await regionSupplies(handle.db, ids, now);
		expect(batched.size).toBe(ids.length);
		for (const id of ids) {
			expect(batched.get(id), `region ${id}`).toEqual(await regionSupply(handle.db, id, now));
		}
	});

	it("applies a blockade to every region of the blockaded state and no other", async () => {
		const batched = await regionSupplies(handle.db, ids, now);
		const inBlockadedState = batched.get(ids[0]!)!;
		expect(inBlockadedState.blockadeStrength).toBeCloseTo(0.8);
		expect(inBlockadedState.reasons.some((r) => r.includes("blockade"))).toBe(true);
		expect(batched.get(unblockadedRegionId)!.blockadeStrength).toBe(0);
		expect(batched.get(unblockadedRegionId)!.reasons.some((r) => r.includes("blockade"))).toBe(false);
	});

	it("deduplicates ids and returns an empty map for no ids", async () => {
		const once = await regionSupplies(handle.db, [ids[0]!], now);
		const twice = await regionSupplies(handle.db, [ids[0]!, ids[0]!], now);
		expect(twice.size).toBe(1);
		expect(twice.get(ids[0]!)).toEqual(once.get(ids[0]!));
		expect((await regionSupplies(handle.db, [])).size).toBe(0);
	});

	it("returns the zeroed snapshot for an unknown region", async () => {
		const unknown = (await regionSupplies(handle.db, [999_999], now)).get(999_999)!;
		expect(unknown).toEqual(await regionSupply(handle.db, 999_999, now));
		expect(unknown).toMatchObject({
			regionId: 999_999,
			stateId: null,
			capacity: 0,
			demand: 0,
			disruption: 1,
			blockadeStrength: 0,
			factor: 1,
			reasons: ["Unknown region"]
		});
		expect(unknown.routes).toMatchObject({ roads: 0, railways: 0, bridges: 0, routeIntegrity: 1 });
		expect(unknown.hub).toEqual({ supplyHub: 0, depot: 0, factoryCount: 0 });
	});
});

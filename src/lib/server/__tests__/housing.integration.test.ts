// Housing against the real (in-memory) database: the rent roll lands in the
// treasury, the policy validates, and the summary adds up.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { and, eq, isNotNull } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { regions, stateTreasury } from "../schema";
import { HousingError, housingSummary, housingTick, setRent } from "../services/economy/housing";

let handle: MockDbHandle;
let stateId: number;
let regionId: number;

describe("housing", () => {
	beforeAll(async () => {
		handle = await createMockDb();
		const [region] = await handle.db
			.select({ id: regions.id, stateId: regions.stateId })
			.from(regions)
			.where(isNotNull(regions.stateId))
			.limit(1);
		regionId = region!.id;
		stateId = region!.stateId!;
	});

	afterAll(async () => {
		await handle?.close();
	});

	it("collects rent into the treasury and summarises it", async () => {
		await handle.db.update(regions).set({ housing: 2, population: 2_000 }).where(eq(regions.id, regionId));
		await setRent(handle.db, stateId, 10);

		const [before] = await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, stateId)).limit(1);
		const result = await housingTick(handle.db, new Date(), 1);
		const [after] = await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, stateId)).limit(1);

		expect(result.collected).toBeGreaterThan(0);
		expect(Number(after!.balance) - Number(before!.balance)).toBe(result.collected);

		const summary = await housingSummary(handle.db, stateId);
		expect(summary.rent).toBe(10);
		expect(summary.units).toBeGreaterThanOrEqual(2 * 250);
		expect(summary.households).toBeGreaterThan(0);
		expect(summary.dailyRevenue).toBe(summary.households * 10);
		expect(summary.stability).toBeLessThan(0);
	});

	it("keeps the rent in its policy range", async () => {
		await expect(setRent(handle.db, stateId, 999)).rejects.toThrow(HousingError);
		expect(await setRent(handle.db, stateId, 3)).toBe(3);
		const summary = await housingSummary(handle.db, stateId);
		expect(summary.rent).toBe(3);
		expect(summary.stability).toBe(0);
	});
});

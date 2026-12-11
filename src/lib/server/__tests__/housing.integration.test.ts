// Housing against the real (in-memory) database: rent reaches the players who
// own the housing, property tax reaches the treasury, the policy validates,
// and the summary adds up.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq, isNotNull } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { accounts, regions, stateBuildings, stateTreasury, userWallets } from "../schema";
import { HousingError, housingSummary, housingTick, setRent } from "../services/economy/housing";

let handle: MockDbHandle;
let stateId: number;
let regionId: number;
let userId: string;

const treasury = async () =>
	Number(
		(await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, stateId)).limit(1))[0]?.balance ?? 0
	);
const wallet = async () =>
	Number((await handle.db.select().from(userWallets).where(eq(userWallets.userId, userId)).limit(1))[0]?.balance ?? 0);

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
		userId = (await handle.db.select().from(accounts).limit(1))[0]!.id;
		// Keep this state's rent roll to the region we control.
		await handle.db.update(regions).set({ housing: 0 }).where(eq(regions.stateId, stateId));
		await handle.db.delete(stateBuildings).where(eq(stateBuildings.regionId, regionId));
	});

	afterAll(async () => {
		await handle?.close();
	});

	it("pays the housing's owners and taxes the state", async () => {
		await handle.db.update(regions).set({ housing: 2, population: 2_000 }).where(eq(regions.id, regionId));
		await handle.db.insert(stateBuildings).values(
			Array.from({ length: 2 }, (_, i) => ({
				name: `Housing block ${i + 1}`,
				buildingType: "housing" as const,
				regionId,
				stateId,
				builtBy: userId,
				isUnderConstruction: false
			}))
		);
		await setRent(handle.db, stateId, 10);

		const [beforeWallet, beforeTreasury] = [await wallet(), await treasury()];
		const result = await housingTick(handle.db, 1);
		const [afterWallet, afterTreasury] = [await wallet(), await treasury()];

		// 500 occupied households at $10: $5,000 gross, 20% property tax.
		expect(result.collected).toBeGreaterThanOrEqual(5_000);
		expect(afterWallet - beforeWallet).toBe(4_000);
		expect(afterTreasury - beforeTreasury).toBe(1_000);
		expect(result.ownerPaid).toBeGreaterThanOrEqual(4_000);

		const summary = await housingSummary(handle.db, stateId, userId);
		expect(summary.rent).toBe(10);
		expect(summary.units).toBeGreaterThanOrEqual(2 * 250);
		expect(summary.households).toBe(500);
		expect(summary.you?.levels).toBe(2);
		expect(summary.you?.daily).toBe(4_000);
		expect(summary.you?.taxDaily).toBe(1_000);
		expect(summary.treasuryDaily).toBe(summary.dailyRevenue - summary.ownerDaily);
		expect(summary.stability).toBeLessThan(0);
	});

	it("pays unowned housing into the treasury", async () => {
		await handle.db.delete(stateBuildings).where(eq(stateBuildings.regionId, regionId));
		await handle.db.update(regions).set({ housing: 1, population: 500 }).where(eq(regions.id, regionId));
		await setRent(handle.db, stateId, 10);

		const before = await treasury();
		// 125 households at $10, nobody recorded as owner.
		const result = await housingTick(handle.db, 1);
		expect(result.ownerPaid).toBe(0);
		expect(await treasury()).toBe(before + 1_250);

		const summary = await housingSummary(handle.db, stateId, userId);
		expect(summary.you).toBeNull();
		expect(summary.owners).toHaveLength(0);
		expect(summary.treasuryDaily).toBe(summary.dailyRevenue);
	});

	it("keeps the rent in its policy range", async () => {
		await expect(setRent(handle.db, stateId, 999)).rejects.toThrow(HousingError);
		expect(await setRent(handle.db, stateId, 3)).toBe(3);
		const summary = await housingSummary(handle.db, stateId, userId);
		expect(summary.rent).toBe(3);
		expect(summary.stability).toBe(0);
	});
});

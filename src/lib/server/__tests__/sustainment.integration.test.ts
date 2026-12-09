// Sustainment against a real (in-memory) Postgres: resting units recover
// organisation, strength and supply, while training, exercising, deployed or
// attacked units do not; reinforcement collects recruits and equipment from
// the right wallet, treasury and stockpiles in one transaction.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@rstest/core";
import { eq, ne } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import {
	battleParticipants,
	battles,
	governmentBudgetTransactions,
	militaryUnits,
	productInventory,
	regions,
	resourceInventory,
	stateProductInventory,
	stateResourceInventory,
	stateTreasury,
	userWallets
} from "../schema";
import { SUSTAINMENT, recoveryGain, reinforceCost, restedUnit } from "#lib/config/index.js";
import { processSustainmentTick, reinforceUnit } from "../services/military/sustainment";

let handle: MockDbHandle;
let freedonia: number;
let sylvania: number;
let homeRegion: number;
let foreignRegion: number;
let contestedRegion: number;

const alice = "user-1"; // president of Freedonia
const bob = "user-2";
const diana = "user-4";

beforeAll(async () => {
	handle = await createMockDb();
	const stateRows = await handle.db.select({ stateId: stateTreasury.stateId }).from(stateTreasury);
	const [first, second] = stateRows.map((row) => row.stateId).sort((a, b) => a - b);
	freedonia = first!;
	sylvania = second!;

	const rows = await handle.db.select({ id: regions.id, stateId: regions.stateId }).from(regions);
	const contested = new Set(
		(await handle.db.select({ regionId: battles.regionId }).from(battles).where(ne(battles.phase, "ended"))).map(
			(row) => row.regionId
		)
	);
	contestedRegion = [...contested][0]!;
	homeRegion = rows.find((row) => row.stateId === freedonia && !contested.has(row.id))!.id;
	foreignRegion = rows.find((row) => row.stateId === sylvania && !contested.has(row.id))!.id;
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

beforeEach(async () => {
	await handle.db.delete(militaryUnits);
});

const setPopulation = (regionId: number, n: number) =>
	handle.db.update(regions).set({ population: n }).where(eq(regions.id, regionId));
const loadUnit = async (id: number) =>
	(await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, id)))[0]!;
const storedPopulation = async (regionId: number) =>
	(await handle.db.select({ population: regions.population }).from(regions).where(eq(regions.id, regionId)))[0]!
		.population ?? 0;

async function makeUnit(overrides: Partial<typeof militaryUnits.$inferInsert> = {}) {
	const [unit] = await handle.db
		.insert(militaryUnits)
		.values({
			name: "Test Battalion",
			ownerId: alice,
			stateId: freedonia,
			regionId: homeRegion,
			unitType: "infantry",
			organization: 40,
			health: 50,
			supplyLevel: 40,
			isTraining: false,
			...overrides
		})
		.returning();
	return unit!;
}

async function giveOwnerStock(userId: string) {
	const [wallet] = await handle.db.select().from(userWallets).where(eq(userWallets.userId, userId));
	if (wallet) await handle.db.update(userWallets).set({ balance: 1_000_000 }).where(eq(userWallets.userId, userId));
	else await handle.db.insert(userWallets).values({ userId, balance: 1_000_000 });
	for (const product of ["rifles", "ammunition", "artillery", "vehicles", "explosives"] as const) {
		await handle.db
			.insert(productInventory)
			.values({ userId, productType: product, quantity: 100_000 })
			.onConflictDoUpdate({
				target: [productInventory.userId, productInventory.productType],
				set: { quantity: 100_000 }
			});
	}
	for (const resource of ["iron", "steel", "gunpowder"] as const) {
		await handle.db
			.insert(resourceInventory)
			.values({ userId, resourceType: resource, quantity: 100_000 })
			.onConflictDoUpdate({
				target: [resourceInventory.userId, resourceInventory.resourceType],
				set: { quantity: 100_000 }
			});
	}
}

async function giveStateStock(stateId: number) {
	const [treasury] = await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, stateId));
	if (treasury)
		await handle.db.update(stateTreasury).set({ balance: 1_000_000 }).where(eq(stateTreasury.stateId, stateId));
	else await handle.db.insert(stateTreasury).values({ stateId, balance: 1_000_000 });
	for (const product of ["rifles", "ammunition", "artillery", "vehicles", "explosives"] as const) {
		await handle.db
			.insert(stateProductInventory)
			.values({ stateId, productType: product, quantity: 100_000 })
			.onConflictDoUpdate({
				target: [stateProductInventory.stateId, stateProductInventory.productType],
				set: { quantity: 100_000 }
			});
	}
	for (const resource of ["iron", "steel", "gunpowder"] as const) {
		await handle.db
			.insert(stateResourceInventory)
			.values({ stateId, resourceType: resource, quantity: 100_000 })
			.onConflictDoUpdate({
				target: [stateResourceInventory.stateId, stateResourceInventory.resourceType],
				set: { quantity: 100_000 }
			});
	}
}

async function joinActiveBattle(unitId: number) {
	const [battle] = await handle.db.select().from(battles).where(eq(battles.phase, "active")).limit(1);
	await handle.db.insert(battleParticipants).values({
		battleId: battle!.id,
		unitId,
		side: "defender",
		currentStrength: 50,
		currentOrganization: 40,
		maxStrength: 100
	});
}

describe("rest recovery", () => {
	it("rests an idle unit and reports what it regained", async () => {
		await setPopulation(homeRegion, 500_000);
		const unit = await makeUnit();
		const summary = await processSustainmentTick(handle.db, new Date(), SUSTAINMENT.TICK_HOURS);
		expect(summary).toMatchObject({ rested: 1, blocked: 0 });
		expect(await loadUnit(unit.id)).toMatchObject(restedUnit(unit, { hours: SUSTAINMENT.TICK_HOURS }));
	});

	it("caps every meter at 100", async () => {
		const unit = await makeUnit({ organization: 99, health: 99, supplyLevel: 99 });
		await processSustainmentTick(handle.db, new Date(), SUSTAINMENT.TICK_HOURS);
		expect(await loadUnit(unit.id)).toMatchObject({ organization: 100, health: 100, supplyLevel: 100 });
	});

	it("does not rest units in training or on exercise", async () => {
		const training = await makeUnit({ isTraining: true });
		const exercising = await makeUnit({ isExercising: true });
		const summary = await processSustainmentTick(handle.db, new Date(), SUSTAINMENT.TICK_HOURS);
		expect(summary).toMatchObject({ rested: 0, blocked: 2 });
		expect((await loadUnit(training.id)).organization).toBe(40);
		expect((await loadUnit(exercising.id)).organization).toBe(40);
	});

	it("does not rest units deployed in an active battle", async () => {
		const unit = await makeUnit();
		await joinActiveBattle(unit.id);
		const summary = await processSustainmentTick(handle.db, new Date(), SUSTAINMENT.TICK_HOURS);
		expect(summary.rested).toBe(0);
		expect((await loadUnit(unit.id)).organization).toBe(40);
	});

	it("does not rest garrisons in a contested region", async () => {
		const unit = await makeUnit({ regionId: contestedRegion });
		const summary = await processSustainmentTick(handle.db, new Date(), SUSTAINMENT.TICK_HOURS);
		expect(summary.rested).toBe(0);
		expect((await loadUnit(unit.id)).health).toBe(50);
	});

	it("rests more slowly outside the unit's own state", async () => {
		const unit = await makeUnit({ regionId: foreignRegion });
		await processSustainmentTick(handle.db, new Date(), SUSTAINMENT.TICK_HOURS);
		const after = await loadUnit(unit.id);
		const expected = restedUnit(unit, { hours: SUSTAINMENT.TICK_HOURS, foreign: true });
		expect(after).toMatchObject(expected);
		expect(after.supplyLevel).toBeLessThan(restedUnit(unit, { hours: SUSTAINMENT.TICK_HOURS }).supplyLevel);
	});
});

describe("reinforcement", () => {
	it("lets the owner pay from their wallet, stockpile and region manpower", async () => {
		await setPopulation(homeRegion, 500_000);
		await giveOwnerStock(alice);
		const unit = await makeUnit();
		const cost = reinforceCost(unit.unitType, unit.health);
		const [walletBefore] = await handle.db.select().from(userWallets).where(eq(userWallets.userId, alice));
		const [riflesBefore] = await handle.db.select().from(productInventory).where(eq(productInventory.userId, alice));
		const populationBefore = await storedPopulation(homeRegion);

		const result = await reinforceUnit(handle.db, alice, unit.id);
		expect(result.payer).toBe("owner");
		expect((await loadUnit(unit.id)).health).toBe(100);

		const [walletAfter] = await handle.db.select().from(userWallets).where(eq(userWallets.userId, alice));
		expect(Number(walletAfter!.balance)).toBe(Number(walletBefore!.balance) - cost.currency);
		const [riflesAfter] = await handle.db.select().from(productInventory).where(eq(productInventory.userId, alice));
		expect(riflesAfter!.quantity).toBe(riflesBefore!.quantity - cost.products.rifles);
		expect(await storedPopulation(homeRegion)).toBe(populationBefore - cost.manpower);
	});

	it("lets state leadership pay from the treasury and state stockpiles", async () => {
		await setPopulation(homeRegion, 500_000);
		await giveStateStock(freedonia);
		const unit = await makeUnit({ ownerId: bob });
		const cost = reinforceCost(unit.unitType, unit.health);
		const [treasuryBefore] = await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, freedonia));
		const [riflesBefore] = await handle.db
			.select()
			.from(stateProductInventory)
			.where(eq(stateProductInventory.stateId, freedonia));

		const result = await reinforceUnit(handle.db, alice, unit.id);
		expect(result.payer).toBe("state");
		expect((await loadUnit(unit.id)).health).toBe(100);

		const [treasuryAfter] = await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, freedonia));
		expect(Number(treasuryAfter!.balance)).toBe(Number(treasuryBefore!.balance) - cost.currency);
		const [riflesAfter] = await handle.db
			.select()
			.from(stateProductInventory)
			.where(eq(stateProductInventory.stateId, freedonia));
		expect(riflesAfter!.quantity).toBe(riflesBefore!.quantity - cost.products.rifles);

		const ledger = await handle.db
			.select()
			.from(governmentBudgetTransactions)
			.where(eq(governmentBudgetTransactions.stateId, freedonia));
		expect(ledger.some((row) => row.transactionType === "military" && row.amount === -cost.currency)).toBe(true);
	});

	it("keeps everyone else out", async () => {
		const unit = await makeUnit({ ownerId: bob });
		await expect(reinforceUnit(handle.db, diana, unit.id)).rejects.toThrow(/owner or the state/);
	});

	it("rolls the whole payment back when the wallet is short", async () => {
		await setPopulation(homeRegion, 500_000);
		await giveOwnerStock(alice);
		await handle.db.update(userWallets).set({ balance: 0 }).where(eq(userWallets.userId, alice));
		const unit = await makeUnit();
		const populationBefore = await storedPopulation(homeRegion);

		await expect(reinforceUnit(handle.db, alice, unit.id)).rejects.toThrow(/wallet needs/);
		expect((await loadUnit(unit.id)).health).toBe(50);
		expect(await storedPopulation(homeRegion)).toBe(populationBefore);
	});

	it("refuses units that are training, deployed or already full", async () => {
		await setPopulation(homeRegion, 500_000);
		await giveOwnerStock(alice);
		const training = await makeUnit({ isTraining: true });
		await expect(reinforceUnit(handle.db, alice, training.id)).rejects.toThrow(/still training/);

		const deployed = await makeUnit();
		await joinActiveBattle(deployed.id);
		await expect(reinforceUnit(handle.db, alice, deployed.id)).rejects.toThrow(/active battle/);

		const full = await makeUnit({ health: 100 });
		await expect(reinforceUnit(handle.db, alice, full.id)).rejects.toThrow(/full strength/);
	});
});

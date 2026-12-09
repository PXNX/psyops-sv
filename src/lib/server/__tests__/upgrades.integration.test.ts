// Modernization against a real (in-memory) Postgres: authority, payment from
// the wallet or the treasury, illegal paths, blocked states, formation rules
// and rollback when the payer is short.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@rstest/core";
import { and, eq, like } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import {
	battleParticipants,
	battles,
	governmentBudgetTransactions,
	militaryUnits,
	ministers,
	productInventory,
	regions,
	resourceInventory,
	stateProductInventory,
	stateResourceInventory,
	stateTreasury,
	unitGroups,
	userWallets
} from "../schema";
import { upgradeCost } from "#lib/config/index.js";
import { UpgradeError, upgradeUnit } from "../services/military/upgrades";

let handle: MockDbHandle;
let freedonia: number;
let sylvania: number;
let homeRegion: number;
let foreignRegion: number;
let seq = 0;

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
	homeRegion = rows.find((row) => row.stateId === freedonia)!.id;
	foreignRegion = rows.find((row) => row.stateId === sylvania)!.id;
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

beforeEach(async () => {
	await handle.db.delete(militaryUnits);
	await handle.db.delete(unitGroups);
	await handle.db.delete(ministers);
});

async function makeUnit(overrides: Partial<typeof militaryUnits.$inferInsert> = {}) {
	const [unit] = await handle.db
		.insert(militaryUnits)
		.values({
			name: `Test Battalion ${++seq}`,
			ownerId: alice,
			stateId: freedonia,
			regionId: homeRegion,
			unitType: "infantry",
			organization: 80,
			health: 100,
			supplyLevel: 80,
			fuel: 80,
			experience: 40,
			isTraining: false,
			...overrides
		})
		.returning();
	return unit!;
}

async function makeGroup(kind: "division" | "airgroup", overrides: Partial<typeof unitGroups.$inferInsert> = {}) {
	const [group] = await handle.db
		.insert(unitGroups)
		.values({ stateId: freedonia, ownerId: alice, kind, name: `${kind} ${++seq}`, ...overrides })
		.returning();
	return group!;
}

const loadUnit = async (id: number) =>
	(await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, id)))[0]!;

const walletBalance = async (userId: string) =>
	Number((await handle.db.select().from(userWallets).where(eq(userWallets.userId, userId)))[0]?.balance ?? 0);

async function productQuantity(userId: string, product: (typeof productInventory.$inferInsert)["productType"]) {
	const [row] = await handle.db
		.select()
		.from(productInventory)
		.where(and(eq(productInventory.userId, userId), eq(productInventory.productType, product)));
	return row?.quantity ?? 0;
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
		currentStrength: 80,
		currentOrganization: 80,
		maxStrength: 100
	});
}

describe("modernization", () => {
	it("lets the owner pay from their wallet, keeping the formation slot but diluting experience", async () => {
		await giveOwnerStock(alice);
		const group = await makeGroup("division");
		const unit = await makeUnit({ groupId: group.id, experience: 40 });
		const cost = upgradeCost("infantry", "mechanized", unit.health)!;
		const walletBefore = await walletBalance(alice);
		const ammoBefore = await productQuantity(alice, "ammunition");
		const at = new Date("2026-01-01T00:00:00Z");

		const result = await upgradeUnit(handle.db, alice, unit.id, "mechanized", at);
		expect(result.payer).toBe("owner");
		expect(result.previousType).toBe("infantry");

		const after = await loadUnit(unit.id);
		expect(after.unitType).toBe("mechanized");
		expect(after.groupId).toBe(group.id);
		expect(after.health).toBe(100);
		expect(after.experience).toBe(28); // 40 × 0.7: retraining diluted it
		expect(after.isTraining).toBe(true);
		expect(after.trainingStartedAt?.getTime()).toBe(at.getTime());
		expect(after.trainingCompletesAt?.getTime()).toBe(at.getTime() + cost.retrainingHours * 3_600_000);

		expect(await walletBalance(alice)).toBe(walletBefore - cost.currency);
		expect(await productQuantity(alice, "ammunition")).toBe(ammoBefore - cost.products.ammunition);
	});

	it("lets the president pay from the treasury and books the spending", async () => {
		await giveStateStock(freedonia);
		const unit = await makeUnit({ ownerId: bob });
		const cost = upgradeCost("infantry", "mechanized", unit.health)!;
		const [treasuryBefore] = await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, freedonia));
		const ledgerBefore = await handle.db
			.select()
			.from(governmentBudgetTransactions)
			.where(like(governmentBudgetTransactions.description, "Modernizing%"));

		const result = await upgradeUnit(handle.db, alice, unit.id, "mechanized");
		expect(result.payer).toBe("state");
		expect((await loadUnit(unit.id)).unitType).toBe("mechanized");

		const [treasuryAfter] = await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, freedonia));
		expect(Number(treasuryAfter!.balance)).toBe(Number(treasuryBefore!.balance) - cost.currency);

		const ledgerAfter = await handle.db
			.select()
			.from(governmentBudgetTransactions)
			.where(like(governmentBudgetTransactions.description, "Modernizing%"));
		expect(ledgerAfter.length).toBe(ledgerBefore.length + 1);
		const booking = ledgerAfter.find((row) => row.amount === -cost.currency);
		expect(booking).toMatchObject({ transactionType: "military", authorizedBy: alice });
	});

	it("lets the defence minister modernize a unit they do not own", async () => {
		await handle.db.insert(ministers).values({ userId: diana, stateId: freedonia, ministry: "defense" });
		await giveStateStock(freedonia);
		const unit = await makeUnit({ ownerId: bob });
		const result = await upgradeUnit(handle.db, diana, unit.id, "mechanized");
		expect(result.payer).toBe("state");
	});

	it("keeps everyone else out", async () => {
		const unit = await makeUnit({ ownerId: bob });
		await expect(upgradeUnit(handle.db, diana, unit.id, "mechanized")).rejects.toThrow(/owner or the state/);
	});

	it("does not care where the unit is stationed", async () => {
		await giveOwnerStock(alice);
		const abroad = await makeUnit({ regionId: foreignRegion });
		expect((await upgradeUnit(handle.db, alice, abroad.id, "mechanized")).unit.unitType).toBe("mechanized");
	});

	it("refuses illegal paths, ships, repeats and unknown types", async () => {
		await giveOwnerStock(alice);
		const infantry = await makeUnit();
		await expect(upgradeUnit(handle.db, alice, infantry.id, "fighterjet")).rejects.toThrow(/cannot be modernized/);
		await expect(upgradeUnit(handle.db, alice, infantry.id, "infantry")).rejects.toThrow(/already infantry/);
		await expect(upgradeUnit(handle.db, alice, infantry.id, "dragon")).rejects.toThrow(/Unknown unit type/);

		const ship = await makeUnit({ unitType: "frigate" });
		await expect(upgradeUnit(handle.db, alice, ship.id, "submarine")).rejects.toThrow(/cannot be modernized/);

		const armor = await makeUnit({ unitType: "armor" });
		await expect(upgradeUnit(handle.db, alice, armor.id, "infantry")).rejects.toThrow(/cannot be modernized/);
	});

	it("refuses units that are training, exercising, destroyed or deployed", async () => {
		await giveOwnerStock(alice);
		const training = await makeUnit({ isTraining: true });
		await expect(upgradeUnit(handle.db, alice, training.id, "mechanized")).rejects.toThrow(/still training/);

		const exercising = await makeUnit({ isExercising: true });
		await expect(upgradeUnit(handle.db, alice, exercising.id, "mechanized")).rejects.toThrow(/on exercise/);

		const destroyed = await makeUnit({ health: 0 });
		await expect(upgradeUnit(handle.db, alice, destroyed.id, "mechanized")).rejects.toThrow(/no strength/);

		const deployed = await makeUnit();
		await joinActiveBattle(deployed.id);
		await expect(upgradeUnit(handle.db, alice, deployed.id, "mechanized")).rejects.toThrow(/active battle/);
	});

	it("rolls the whole order back when the wallet or stockpile is short", async () => {
		await giveOwnerStock(alice);
		await handle.db.update(userWallets).set({ balance: 0 }).where(eq(userWallets.userId, alice));
		const poor = await makeUnit({ experience: 40 });
		await expect(upgradeUnit(handle.db, alice, poor.id, "mechanized")).rejects.toThrow(/wallet needs/);
		expect(await loadUnit(poor.id)).toMatchObject({ unitType: "infantry", experience: 40, isTraining: false });

		await giveOwnerStock(alice);
		await handle.db
			.update(productInventory)
			.set({ quantity: 0 })
			.where(and(eq(productInventory.userId, alice), eq(productInventory.productType, "ammunition")));
		const unarmed = await makeUnit();
		await expect(upgradeUnit(handle.db, alice, unarmed.id, "mechanized")).rejects.toThrow(/Not enough ammunition/);
		expect((await loadUnit(unarmed.id)).unitType).toBe("infantry");
	});

	it("keeps the unit compatible with its formation kind", async () => {
		await giveOwnerStock(alice);
		const airgroup = await makeGroup("airgroup");
		const helicopter = await makeUnit({ unitType: "helicopter", groupId: airgroup.id });
		const result = await upgradeUnit(handle.db, alice, helicopter.id, "close_air_support");
		expect(result.unit.unitType).toBe("close_air_support");

		// A land unit forced into an airgroup cannot stay there as another land type.
		const oddball = await makeUnit({ unitType: "infantry", groupId: airgroup.id });
		await expect(upgradeUnit(handle.db, alice, oddball.id, "mechanized")).rejects.toThrow(/cannot join an airgroup/);
	});

	it("refuses a formation that is already over the unit cap", async () => {
		await giveOwnerStock(alice);
		const division = await makeGroup("division");
		const unit = await makeUnit({ groupId: division.id });
		await handle.db.insert(militaryUnits).values(
			Array.from({ length: 50 }, () => ({
				name: `Fill ${++seq}`,
				ownerId: alice,
				stateId: freedonia,
				regionId: homeRegion,
				unitType: "infantry" as const,
				groupId: division.id,
				isTraining: false
			}))
		);
		await expect(upgradeUnit(handle.db, alice, unit.id, "mechanized")).rejects.toThrow(/more than 50 units/);
	});

	it("reports a missing unit and an unknown target clearly", async () => {
		await expect(upgradeUnit(handle.db, alice, 999_999, "mechanized")).rejects.toBeInstanceOf(UpgradeError);
	});
});

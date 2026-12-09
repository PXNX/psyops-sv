// src/lib/server/services/military/sustainment.ts
// The recovery loop for land, air and sea units: a unit that is not training,
// exercising, deployed in an active battle or sitting in a contested region
// rests and regains organisation, strength and supply (combat.config.ts,
// SUSTAINMENT). A battered unit can also be reinforced back to full strength
// with fresh recruits and equipment instead of being disbanded
// (military.config.ts, REINFORCE).
//
// No SvelteKit virtual modules at the top level (tests import this file).
import { and, eq, inArray, ne, or, sql } from "drizzle-orm";
import type { Database } from "../../db";
import {
	battleParticipants,
	battles,
	governmentBudgetTransactions,
	militaryUnits,
	ministers,
	presidents,
	productInventory,
	regions,
	resourceInventory,
	stateProductInventory,
	stateResourceInventory,
	stateTreasury,
	userWallets,
	type MilitaryUnit
} from "../../schema";
import {
	EXERCISE_CONFIG,
	REINFORCE,
	SUSTAINMENT,
	canCoverManpower,
	reinforceCost,
	restedUnit,
	type ReinforceCost,
	type UnitPaymentCost
} from "#lib/config/index.js";
import { regionManpower, reserveManpower } from "./manpower";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Db = Database | Tx;

/** A player-facing reason the unit could not be reinforced. */
export class SustainmentError extends Error {}

/** Who pays for a reinforcement: the unit's owner or its state's leadership. */
export type ReinforcePayer = "owner" | "state";

export interface RestContext {
	/** The unit is a participant in a battle that has not ended. */
	inBattle?: boolean;
	/** The unit's region is the site of a battle that has not ended. */
	underAttack?: boolean;
}

/** Why a unit cannot recover right now, or null when it may rest. */
export function restBlockedReason(
	unit: { isTraining: boolean; isExercising: boolean },
	context: RestContext = {}
): string | null {
	if (unit.isTraining) return "in training";
	if (unit.isExercising && EXERCISE_CONFIG.BLOCKS_RECOVERY) return "exercising";
	if (context.inBattle) return "deployed in an active battle";
	if (context.underAttack) return "under attack";
	return null;
}

async function deployedUnitIds(db: Db, unitIds: number[]): Promise<Set<number>> {
	if (!unitIds.length) return new Set();
	const rows = await db
		.select({ unitId: battleParticipants.unitId })
		.from(battleParticipants)
		.innerJoin(battles, eq(battleParticipants.battleId, battles.id))
		.where(and(inArray(battleParticipants.unitId, unitIds), ne(battles.phase, "ended")));
	return new Set(rows.map((row) => row.unitId));
}

async function contestedRegionIds(db: Db): Promise<Set<number>> {
	const rows = await db.select({ regionId: battles.regionId }).from(battles).where(ne(battles.phase, "ended"));
	return new Set(rows.map((row) => row.regionId));
}

/** Whether a unit is committed to a battle that has not ended (engaged or held in reserve). */
export async function unitInActiveBattle(db: Db, unitId: number): Promise<boolean> {
	const [row] = await db
		.select({ id: battleParticipants.id })
		.from(battleParticipants)
		.innerJoin(battles, eq(battleParticipants.battleId, battles.id))
		.where(and(eq(battleParticipants.unitId, unitId), ne(battles.phase, "ended")))
		.limit(1);
	return !!row;
}

export interface SustainmentSummary {
	/** Units whose meters moved this tick. */
	rested: number;
	/** Units skipped because they were busy or under attack. */
	blocked: number;
	organization: number;
	health: number;
	supplyLevel: number;
}

/**
 * One sustainment tick: every eligible unit recovers a slice of its meters.
 * Units in their own state rest at the full rate; units stationed elsewhere
 * recover at FOREIGN_FACTOR.
 */
export async function processSustainmentTick(
	db: Database,
	now: Date = new Date(),
	hours: number = SUSTAINMENT.TICK_HOURS
): Promise<SustainmentSummary> {
	const units = await db
		.select()
		.from(militaryUnits)
		.where(
			or(
				sql`${militaryUnits.organization} < 100`,
				sql`${militaryUnits.health} < 100`,
				sql`${militaryUnits.supplyLevel} < 100`
			)
		);
	if (!units.length) return { rested: 0, blocked: 0, organization: 0, health: 0, supplyLevel: 0 };

	const deployed = await deployedUnitIds(
		db,
		units.map((unit) => unit.id)
	);
	const contested = await contestedRegionIds(db);
	const regionIds = [...new Set(units.map((unit) => unit.regionId))];
	const regionStates = new Map(
		(
			await db.select({ id: regions.id, stateId: regions.stateId }).from(regions).where(inArray(regions.id, regionIds))
		).map((region) => [region.id, region.stateId])
	);

	let rested = 0;
	let blocked = 0;
	let organization = 0;
	let health = 0;
	let supplyLevel = 0;
	for (const unit of units) {
		const reason = restBlockedReason(unit, {
			inBattle: deployed.has(unit.id),
			underAttack: contested.has(unit.regionId)
		});
		if (reason) {
			blocked++;
			continue;
		}
		const foreign = regionStates.get(unit.regionId) !== unit.stateId;
		const next = restedUnit(unit, { hours, foreign });
		const gains = {
			organization: next.organization - unit.organization,
			health: next.health - unit.health,
			supplyLevel: next.supplyLevel - unit.supplyLevel
		};
		if (gains.organization <= 0 && gains.health <= 0 && gains.supplyLevel <= 0) continue;
		await db
			.update(militaryUnits)
			.set({ ...next, updatedAt: now })
			.where(eq(militaryUnits.id, unit.id));
		rested++;
		organization += gains.organization;
		health += gains.health;
		supplyLevel += gains.supplyLevel;
	}
	return { rested, blocked, organization, health, supplyLevel };
}

/** The owner, the state's president or its defence minister may reinforce. */
export async function reinforceAuthority(
	db: Db,
	userId: string,
	unit: { ownerId: string; stateId: number }
): Promise<ReinforcePayer | null> {
	if (unit.ownerId === userId) return "owner";
	const [president] = await db
		.select({ id: presidents.id })
		.from(presidents)
		.where(and(eq(presidents.userId, userId), eq(presidents.stateId, unit.stateId)))
		.limit(1);
	if (president) return "state";
	const [minister] = await db
		.select({ id: ministers.id })
		.from(ministers)
		.where(and(eq(ministers.userId, userId), eq(ministers.stateId, unit.stateId), eq(ministers.ministry, "defense")))
		.limit(1);
	return minister ? "state" : null;
}

const productsOf = (cost: UnitPaymentCost) =>
	[
		["rifles", cost.products.rifles],
		["ammunition", cost.products.ammunition],
		["artillery", cost.products.artillery],
		["vehicles", cost.products.vehicles],
		["explosives", cost.products.explosives]
	] as const;

const resourcesOf = (cost: UnitPaymentCost) =>
	[
		["iron", cost.resources.iron],
		["steel", cost.resources.steel],
		["gunpowder", cost.resources.gunpowder]
	] as const;

/** Take a unit cost from the owner's wallet and personal stockpile. */
export async function chargeOwner(db: Db, userId: string, cost: UnitPaymentCost): Promise<void> {
	const [wallet] = await db
		.select({ balance: userWallets.balance })
		.from(userWallets)
		.where(eq(userWallets.userId, userId))
		.for("update");
	if (!wallet || Number(wallet.balance) < cost.currency)
		throw new SustainmentError(`Your wallet needs ${cost.currency.toLocaleString()} for this order.`);

	for (const [product, needed] of productsOf(cost)) {
		if (needed <= 0) continue;
		const [row] = await db
			.select({ quantity: productInventory.quantity })
			.from(productInventory)
			.where(and(eq(productInventory.userId, userId), eq(productInventory.productType, product)))
			.for("update");
		if (!row || row.quantity < needed)
			throw new SustainmentError(`Not enough ${product} in your stockpile (${needed.toLocaleString()} needed).`);
	}
	for (const [resource, needed] of resourcesOf(cost)) {
		if (needed <= 0) continue;
		const [row] = await db
			.select({ quantity: resourceInventory.quantity })
			.from(resourceInventory)
			.where(and(eq(resourceInventory.userId, userId), eq(resourceInventory.resourceType, resource)))
			.for("update");
		if (!row || row.quantity < needed)
			throw new SustainmentError(`Not enough ${resource} in your stockpile (${needed.toLocaleString()} needed).`);
	}

	await db
		.update(userWallets)
		.set({ balance: sql`${userWallets.balance} - ${cost.currency}`, updatedAt: new Date() })
		.where(eq(userWallets.userId, userId));
	for (const [product, needed] of productsOf(cost)) {
		if (needed <= 0) continue;
		await db
			.update(productInventory)
			.set({ quantity: sql`${productInventory.quantity} - ${needed}`, updatedAt: new Date() })
			.where(and(eq(productInventory.userId, userId), eq(productInventory.productType, product)));
	}
	for (const [resource, needed] of resourcesOf(cost)) {
		if (needed <= 0) continue;
		await db
			.update(resourceInventory)
			.set({ quantity: sql`${resourceInventory.quantity} - ${needed}`, updatedAt: new Date() })
			.where(and(eq(resourceInventory.userId, userId), eq(resourceInventory.resourceType, resource)));
	}
}

/** Take a unit cost from the state treasury and state stockpiles, booking it in the budget ledger. */
export async function chargeState(
	db: Db,
	userId: string,
	unit: MilitaryUnit,
	cost: UnitPaymentCost,
	purpose: string = `Reinforcing ${unit.name}`
): Promise<void> {
	const [treasury] = await db
		.select({ balance: stateTreasury.balance })
		.from(stateTreasury)
		.where(eq(stateTreasury.stateId, unit.stateId))
		.for("update");
	if (!treasury || Number(treasury.balance) < cost.currency)
		throw new SustainmentError(`The treasury needs ${cost.currency.toLocaleString()} for this order.`);

	for (const [product, needed] of productsOf(cost)) {
		if (needed <= 0) continue;
		const [row] = await db
			.select({ quantity: stateProductInventory.quantity })
			.from(stateProductInventory)
			.where(and(eq(stateProductInventory.stateId, unit.stateId), eq(stateProductInventory.productType, product)))
			.for("update");
		if (!row || row.quantity < needed)
			throw new SustainmentError(`The state stockpile lacks ${product} (${needed.toLocaleString()} needed).`);
	}
	for (const [resource, needed] of resourcesOf(cost)) {
		if (needed <= 0) continue;
		const [row] = await db
			.select({ quantity: stateResourceInventory.quantity })
			.from(stateResourceInventory)
			.where(and(eq(stateResourceInventory.stateId, unit.stateId), eq(stateResourceInventory.resourceType, resource)))
			.for("update");
		if (!row || row.quantity < needed)
			throw new SustainmentError(`The state stockpile lacks ${resource} (${needed.toLocaleString()} needed).`);
	}

	await db
		.update(stateTreasury)
		.set({
			balance: sql`${stateTreasury.balance} - ${cost.currency}`,
			totalSpent: sql`${stateTreasury.totalSpent} + ${cost.currency}`,
			updatedAt: new Date()
		})
		.where(eq(stateTreasury.stateId, unit.stateId));
	for (const [product, needed] of productsOf(cost)) {
		if (needed <= 0) continue;
		await db
			.update(stateProductInventory)
			.set({ quantity: sql`${stateProductInventory.quantity} - ${needed}`, updatedAt: new Date() })
			.where(and(eq(stateProductInventory.stateId, unit.stateId), eq(stateProductInventory.productType, product)));
	}
	for (const [resource, needed] of resourcesOf(cost)) {
		if (needed <= 0) continue;
		await db
			.update(stateResourceInventory)
			.set({ quantity: sql`${stateResourceInventory.quantity} - ${needed}`, updatedAt: new Date() })
			.where(and(eq(stateResourceInventory.stateId, unit.stateId), eq(stateResourceInventory.resourceType, resource)));
	}
	await db.insert(governmentBudgetTransactions).values({
		stateId: unit.stateId,
		transactionType: "military",
		amount: -cost.currency,
		balanceAfter: Number(treasury.balance) - cost.currency,
		description: purpose,
		authorizedBy: userId
	});
}

export interface ReinforceResult {
	unit: MilitaryUnit;
	cost: ReinforceCost;
	payer: ReinforcePayer;
}

/**
 * Bring a unit back to full strength. The owner pays from their wallet and
 * personal stockpile; state leadership pays from the treasury and the state's
 * stockpiles. Recruits come from the unit's region, all inside one transaction.
 */
export async function reinforceUnit(
	db: Database,
	userId: string,
	unitId: number,
	now: Date = new Date()
): Promise<ReinforceResult> {
	return db.transaction(async (tx) => {
		const [unit] = await tx.select().from(militaryUnits).where(eq(militaryUnits.id, unitId)).for("update");
		if (!unit) throw new SustainmentError("That unit does not exist.");
		const payer = await reinforceAuthority(tx, userId, unit);
		if (!payer)
			throw new SustainmentError(
				"Only the unit's owner or the state's president or defence minister can reinforce it."
			);
		if (unit.isTraining) throw new SustainmentError(`${unit.name} is still training.`);
		if (unit.isExercising) throw new SustainmentError(`${unit.name} is on exercise; let it finish first.`);
		if (await unitInActiveBattle(tx, unit.id))
			throw new SustainmentError(`${unit.name} is deployed in an active battle.`);

		const cost = reinforceCost(unit.unitType, unit.health);
		if (cost.health <= 0) throw new SustainmentError(`${unit.name} is already at full strength.`);

		const available = await regionManpower(tx, unit.regionId);
		if (!canCoverManpower(available, cost.manpower))
			throw new SustainmentError(
				`The region only has ${available.toLocaleString()} spare civilians; ${cost.manpower.toLocaleString()} are needed.`
			);

		if (payer === "owner") await chargeOwner(tx, userId, cost);
		else await chargeState(tx, userId, unit, cost);
		await reserveManpower(tx, unit.regionId, cost.manpower);

		const [updated] = await tx
			.update(militaryUnits)
			.set({ health: REINFORCE.TARGET_HEALTH, updatedAt: now })
			.where(eq(militaryUnits.id, unit.id))
			.returning();
		return { unit: updated!, cost, payer };
	});
}

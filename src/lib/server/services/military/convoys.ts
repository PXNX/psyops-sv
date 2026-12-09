// src/lib/server/services/military/convoys.ts
// Player-ordered logistics: relief convoys that restore a region's carrying
// capacity, and repair crews that rebuild infrastructure a strategic strike
// tore down. Both are paid for in treasury and machine tools, and both can be
// undone by the next blockade or airstrike.
//
// No SvelteKit virtual modules at the top level (tests import this file).
import { and, eq, sql } from "drizzle-orm";
import type { Database } from "../../db";
import {
	governmentBudgetTransactions,
	ministers,
	presidents,
	regionEffects,
	regions,
	stateProductInventory,
	stateTreasury,
	states,
	supplyConvoys
} from "../../schema";
import {
	CONVOY,
	REPAIR,
	ESCORT_PACKAGES,
	type EscortPackage,
	convoyBoost,
	convoyCost,
	convoyCargoLimit,
	convoyInterdictionChance,
	convoyTravelHours,
	repairCost,
	canRepair
} from "#lib/config/index.js";
import { blockadeStrengthOn, seaControlOf } from "./naval";
import { regionSupply } from "./logistics";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Db = Database | Tx;

const HOUR = 3600_000;

export class ConvoyError extends Error {}

export type ConvoyRole = "president" | "economy";
export const CONVOY_ROLE_LABEL: Record<ConvoyRole, string> = {
	president: "President",
	economy: "Minister of the Economy"
};

/** Who may order logistics work: president or economy minister. */
export async function convoyAuthority(db: Db, userId: string): Promise<{ stateId: number; role: ConvoyRole } | null> {
	const [president] = await db
		.select({ stateId: presidents.stateId })
		.from(presidents)
		.where(eq(presidents.userId, userId))
		.limit(1);
	if (president) return { stateId: president.stateId, role: "president" };
	const [minister] = await db
		.select({ stateId: ministers.stateId })
		.from(ministers)
		.where(and(eq(ministers.userId, userId), eq(ministers.ministry, "economy")))
		.limit(1);
	return minister ? { stateId: minister.stateId, role: "economy" } : null;
}

/** Great-circle distance between two regions, from their map coordinates. */
export function regionDistanceKm(
	a: { latitude: unknown; longitude: unknown },
	b: { latitude: unknown; longitude: unknown }
): number {
	const toNum = (v: unknown) => Number(v ?? 0);
	const lat1 = (toNum(a.latitude) * Math.PI) / 180;
	const lat2 = (toNum(b.latitude) * Math.PI) / 180;
	const dLat = lat2 - lat1;
	const dLon = ((toNum(b.longitude) - toNum(a.longitude)) * Math.PI) / 180;
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
	return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface LaunchConvoyInput {
	stateId: number;
	orderedBy: string;
	originRegionId: number;
	targetRegionId: number;
	cargo: number;
	escort?: EscortPackage;
	rng?: () => number;
	now?: Date;
}

export interface ConvoyResult {
	convoyId: number;
	outcome: "delivered" | "intercepted" | "lost";
	interceptionChance: number;
	travelHours: number;
	cost: number;
	deliveredCargo: number;
	escort: EscortPackage;
	message: string;
}

/**
 * Dispatch a relief convoy. Its cargo only counts if it gets through: a
 * blockade and the enemy's sea power raise the chance of interception, while
 * the state's own hulls escort it and cut that risk.
 */
export async function launchSupplyConvoy(db: Database, input: LaunchConvoyInput): Promise<ConvoyResult> {
	const now = input.now ?? new Date();
	const rng = input.rng ?? Math.random;
	const cargo = Math.floor(input.cargo);
	if (!Number.isInteger(cargo) || cargo <= 0) throw new ConvoyError("Choose a positive cargo.");
	if (input.originRegionId === input.targetRegionId) throw new ConvoyError("Choose two different regions.");

	return db.transaction(async (tx) => {
		const [origin, target] = await Promise.all([
			tx.select().from(regions).where(eq(regions.id, input.originRegionId)),
			tx.select().from(regions).where(eq(regions.id, input.targetRegionId))
		]);
		if (!origin[0] || !target[0]) throw new ConvoyError("One of those regions doesn't exist.");
		if (origin[0].stateId !== input.stateId || target[0].stateId !== input.stateId)
			throw new ConvoyError("Convoys can only run between regions of your own state.");

		const supply = await regionSupply(tx, input.originRegionId, now);
		const limit = convoyCargoLimit(supply.capacity, supply.demand);
		if (cargo > limit)
			throw new ConvoyError(
				`The origin can spare at most ${limit} supply units; its own units and factories need the rest.`
			);

		const escort = input.escort ?? "none";
		const escortPkg = ESCORT_PACKAGES[escort];
		const cost = convoyCost(cargo, escort);
		const [treasury] = await tx
			.select({ balance: stateTreasury.balance })
			.from(stateTreasury)
			.where(eq(stateTreasury.stateId, input.stateId))
			.for("update");
		if (!treasury || Number(treasury.balance) < cost)
			throw new ConvoyError(`The treasury needs ${cost.toLocaleString()} to dispatch this convoy.`);

		const escorts = await seaControlOf(tx, input.stateId);
		const blockade = await blockadeStrengthOn(tx, input.stateId, now);
		const baseChance = convoyInterdictionChance(blockade, escorts);
		const chance = Math.round(Math.max(0, Math.min(0.95, baseChance - escortPkg.riskReduction)) * 1000) / 1000;
		const intercepted = rng() < chance;
		const outcome: ConvoyResult["outcome"] = intercepted ? (rng() < 0.5 ? "intercepted" : "lost") : "delivered";
		const travelHours = convoyTravelHours(regionDistanceKm(origin[0], target[0]));

		await tx
			.update(stateTreasury)
			.set({
				balance: sql`${stateTreasury.balance} - ${cost}`,
				totalSpent: sql`${stateTreasury.totalSpent} + ${cost}`,
				updatedAt: now
			})
			.where(eq(stateTreasury.stateId, input.stateId));

		let deliveredCargo = 0;
		if (outcome === "delivered") {
			deliveredCargo = cargo;
			const targetSupply = await regionSupply(tx, input.targetRegionId, now);
			const boost = convoyBoost(cargo, targetSupply.demand);
			if (boost > 0) {
				await tx.insert(regionEffects).values({
					regionId: input.targetRegionId,
					stateId: input.stateId,
					kind: "supply_boost",
					// Negative magnitude is a boost; positive magnitudes are cuts.
					magnitude: -boost,
					startsAt: now,
					expiresAt: new Date(now.getTime() + (CONVOY.BOOST_HOURS + travelHours) * HOUR)
				});
			}
		}

		const [convoy] = await tx
			.insert(supplyConvoys)
			.values({
				stateId: input.stateId,
				originRegionId: input.originRegionId,
				targetRegionId: input.targetRegionId,
				orderedBy: input.orderedBy,
				cargo,
				escortPoints: escorts + escortPkg.escortBonus,
				interceptionChance: Math.round(chance * 100),
				travelHours,
				cost,
				outcome
			})
			.returning({ id: supplyConvoys.id });

		await tx.insert(governmentBudgetTransactions).values({
			stateId: input.stateId,
			transactionType: "supply_convoy",
			amount: -cost,
			balanceAfter: Number(treasury.balance) - cost,
			description: `Supply convoy (${escortPkg.label.toLowerCase()}): ${cargo} units to region ${input.targetRegionId} (${outcome})`,
			authorizedBy: input.orderedBy
		});

		const message =
			outcome === "delivered"
				? `Convoy delivered ${cargo} supply units with ${escortPkg.label.toLowerCase()}; the region's roads carry more for ${CONVOY.BOOST_HOURS} h.`
				: `Convoy ${outcome}: the cargo never reached region ${input.targetRegionId} despite ${escortPkg.label.toLowerCase()}.`;
		return {
			convoyId: convoy.id,
			outcome,
			interceptionChance: chance,
			travelHours,
			cost,
			deliveredCargo,
			escort,
			message
		};
	});
}

export interface RepairResult {
	regionId: number;
	level: number;
	cost: number;
	tools: number;
	message: string;
}

/** Rebuild one infrastructure level a strike knocked down. */
export async function repairInfrastructure(db: Database, regionId: number, userId: string): Promise<RepairResult> {
	const authority = await convoyAuthority(db, userId);
	if (!authority) throw new ConvoyError("Only the president or economy minister can fund repairs.");
	return db.transaction(async (tx) => {
		const [region] = await tx.select().from(regions).where(eq(regions.id, regionId)).for("update");
		if (!region) throw new ConvoyError("That region doesn't exist.");
		if (region.stateId !== authority.stateId) throw new ConvoyError("You can only repair your own regions.");
		const level = region.infrastructure ?? 0;
		if (!canRepair(level)) throw new ConvoyError("That region's infrastructure is already at its best.");
		const cost = repairCost(level);

		const [treasury] = await tx
			.select({ balance: stateTreasury.balance })
			.from(stateTreasury)
			.where(eq(stateTreasury.stateId, authority.stateId))
			.for("update");
		if (!treasury || Number(treasury.balance) < cost)
			throw new ConvoyError(`The treasury needs ${cost.toLocaleString()} for this repair.`);
		const [tools] = await tx
			.select({ quantity: stateProductInventory.quantity })
			.from(stateProductInventory)
			.where(
				and(
					eq(stateProductInventory.stateId, authority.stateId),
					eq(stateProductInventory.productType, "machine_tools")
				)
			)
			.for("update");
		if ((tools?.quantity ?? 0) < REPAIR.TOOLS)
			throw new ConvoyError(`Repairs need ${REPAIR.TOOLS} machine tools in the state stockpile.`);

		await tx
			.update(stateTreasury)
			.set({
				balance: sql`${stateTreasury.balance} - ${cost}`,
				totalSpent: sql`${stateTreasury.totalSpent} + ${cost}`,
				updatedAt: new Date()
			})
			.where(eq(stateTreasury.stateId, authority.stateId));
		await tx
			.update(stateProductInventory)
			.set({ quantity: sql`${stateProductInventory.quantity} - ${REPAIR.TOOLS}`, updatedAt: new Date() })
			.where(
				and(
					eq(stateProductInventory.stateId, authority.stateId),
					eq(stateProductInventory.productType, "machine_tools")
				)
			);
		await tx
			.update(regions)
			.set({ infrastructure: level + 1 })
			.where(eq(regions.id, regionId));
		await tx.insert(governmentBudgetTransactions).values({
			stateId: authority.stateId,
			transactionType: "infrastructure_repair",
			amount: -cost,
			balanceAfter: Number(treasury.balance) - cost,
			description: `Rebuilt infrastructure in region ${regionId} to level ${level + 1}`,
			authorizedBy: userId
		});

		return {
			regionId,
			level: level + 1,
			cost,
			tools: REPAIR.TOOLS,
			message: `Region ${regionId} infrastructure rebuilt to level ${level + 1}.`
		};
	});
}

/** Ledger for the logistics page. */
export async function convoyLedger(db: Db, stateId: number, limit = 30) {
	return db
		.select()
		.from(supplyConvoys)
		.where(eq(supplyConvoys.stateId, stateId))
		.orderBy(sql`${supplyConvoys.createdAt} desc`)
		.limit(limit);
}

export interface EmergencyResult {
	regionId: number;
	cost: number;
	boost: number;
	hours: number;
	message: string;
}

export interface StabilizeResult {
	count: number;
	totalCost: number;
	regionIds: number[];
	message: string;
}

/** Emergency rationing/airdrop: immediate local supply boost for a critical region. */
export async function emergencyRationing(
	db: Database,
	regionId: number,
	userId: string,
	now = new Date()
): Promise<EmergencyResult> {
	const authority = await convoyAuthority(db, userId);
	if (!authority) throw new ConvoyError("Only the president or economy minister can order emergency rationing.");
	return db.transaction(async (tx) => {
		const [region] = await tx.select().from(regions).where(eq(regions.id, regionId)).for("update");
		if (!region) throw new ConvoyError("That region doesn't exist.");
		if (region.stateId !== authority.stateId) throw new ConvoyError("You can only support your own regions.");
		const cost = CONVOY.EMERGENCY_COST;
		const [treasury] = await tx
			.select({ balance: stateTreasury.balance })
			.from(stateTreasury)
			.where(eq(stateTreasury.stateId, authority.stateId))
			.for("update");
		if (!treasury || Number(treasury.balance) < cost)
			throw new ConvoyError(`The treasury needs ${cost.toLocaleString()} for emergency rationing.`);

		await tx
			.update(stateTreasury)
			.set({
				balance: sql`${stateTreasury.balance} - ${cost}`,
				totalSpent: sql`${stateTreasury.totalSpent} + ${cost}`,
				updatedAt: now
			})
			.where(eq(stateTreasury.stateId, authority.stateId));

		await tx.insert(regionEffects).values({
			regionId,
			stateId: authority.stateId,
			kind: "supply_boost",
			magnitude: -CONVOY.EMERGENCY_BOOST,
			startsAt: now,
			expiresAt: new Date(now.getTime() + CONVOY.EMERGENCY_HOURS * HOUR)
		});

		await tx.insert(governmentBudgetTransactions).values({
			stateId: authority.stateId,
			transactionType: "emergency_rationing",
			amount: -cost,
			balanceAfter: Number(treasury.balance) - cost,
			description: `Emergency rationing in region ${regionId} (+${Math.round(CONVOY.EMERGENCY_BOOST * 100)}% supply, ${CONVOY.EMERGENCY_HOURS}h)`,
			authorizedBy: userId
		});

		return {
			regionId,
			cost,
			boost: CONVOY.EMERGENCY_BOOST,
			hours: CONVOY.EMERGENCY_HOURS,
			message: `Emergency rationing activated in region ${regionId}: +${Math.round(CONVOY.EMERGENCY_BOOST * 100)}% supply for ${CONVOY.EMERGENCY_HOURS}h.`
		};
	});
}

/** Stabilize the most supply-critical own regions with emergency rationing. */
export async function stabilizeCriticalRegions(
	db: Database,
	stateId: number,
	userId: string,
	limit = 3,
	now = new Date()
): Promise<StabilizeResult> {
	const authority = await convoyAuthority(db, userId);
	if (!authority || authority.stateId !== stateId)
		throw new ConvoyError("Only the president or economy minister can order emergency rationing.");
	const stateRegions = await db.select({ id: regions.id }).from(regions).where(eq(regions.stateId, stateId));
	const scored = await Promise.all(
		stateRegions.map(async (r) => ({ id: r.id, factor: (await regionSupply(db, r.id, now)).factor }))
	);
	const targets = scored
		.filter((r) => r.factor < 0.75)
		.sort((a, b) => a.factor - b.factor)
		.slice(0, Math.max(1, limit));
	if (targets.length === 0) throw new ConvoyError("No critical regions need emergency rationing right now.");
	let totalCost = 0;
	const regionIds: number[] = [];
	for (const t of targets) {
		const res = await emergencyRationing(db, t.id, userId, now);
		totalCost += res.cost;
		regionIds.push(t.id);
	}
	return {
		count: regionIds.length,
		totalCost,
		regionIds,
		message: `Emergency rationing deployed to ${regionIds.length} critical region${regionIds.length === 1 ? "" : "s"}.`
	};
}

/** Convenience for the UI: cost of a convoy of the given size. */
export const CONVOY_COST = CONVOY.COST_PER_UNIT;

// Public construction: the one place buildings are started and finished.
// Parliament proposals and governors/economy ministers both start buildings
// here. A building costs money plus materials up front, then sits "under
// construction" for its template's constructionTime and raises its region's
// level by one when finished.
//
// Who pays: state orders take the money from the treasury and the materials
// from the state stockpile. A governor's order (payFrom "region") takes both
// from the region: the regional budget and the regional stockpile, never the
// state's, and only for the civilian buildings in GOVERNOR_BUILDINGS.
import { and, count, eq, gte, inArray, lte, sql } from "drizzle-orm";
import type { Database } from "#lib/server/db.js";
import {
	powerPlants,
	regionBudgets,
	regions,
	stateBuildings,
	stateProductInventory,
	stateResourceInventory,
	stateTreasury
} from "#lib/server/schema.js";
import {
	BUILDING_SPACE,
	BUILDING_TEMPLATES,
	buildingSpace,
	isGovernorBuilding,
	type BuildingType,
	type RegionStat
} from "#lib/config/index.js";
import { debitRegionBudget, isGovernorOf, RegionalBudgetError } from "./regional-budget";
import { regionStockpile, takeRegionResource } from "./regional-stockpile";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Region = typeof regions.$inferSelect;

const DAY = 24 * 60 * 60 * 1000;

type RegionLevels = Partial<Pick<Region, RegionStat>>;

/** A region's current level for a stat (power plants live in `economy`). */
export const regionLevel = (region: RegionLevels, stat: RegionStat) => region[stat] ?? 0;

export class ConstructionError extends Error {}

export interface ConstructionCheck {
	ok: boolean;
	/** Why it can't be built right now, in player language. */
	problems: string[];
	level: number;
	pending: number;
	maxLevel: number;
	costs: { resource: string; needed: number; available: number }[];
}

/**
 * Whether the next level of `type` can be started in a region right
 * now, and what they'd cost against what the state has. Pure; the caller
 * supplies the numbers.
 */
export function checkConstruction(input: {
	type: BuildingType;
	quantity: number;
	region: RegionLevels;
	pending: number;
	treasury: number;
	stockpile: Record<string, number>;
	/** Where the money comes from; only changes the wording. */
	fund?: "treasury" | "region";
	/** Building levels already used and how many the region can hold. */
	space?: { used: number; capacity: number };
}): ConstructionCheck {
	const template = BUILDING_TEMPLATES[input.type];
	const level = regionLevel(input.region, template.stat);
	const problems: string[] = [];
	// Never let a corrupt balance or NaN stock turn an unaffordable build into
	// a free one, or a quantity into a negative deduction.
	const safeNumber = (n: number) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

	// Levels go up one at a time: one order, one level, and the next only
	// once the current one is finished.
	if (input.quantity !== 1) problems.push("Buildings go up one level at a time.");
	if (input.pending > 0) {
		problems.push(`${template.name} level ${level + 1} is still under construction here.`);
	} else if (level >= template.maxLevel) {
		problems.push(`${template.statLabel} is already at its maximum of ${template.maxLevel}.`);
	}
	const infrastructure = regionLevel(input.region, "infrastructure");
	if (infrastructure < template.infrastructureRequired) {
		problems.push(
			`Needs infrastructure level ${template.infrastructureRequired} in this region (it has ${infrastructure}).`
		);
	}
	if (input.space && input.space.used >= input.space.capacity) {
		problems.push(`This region is out of building space (${input.space.used}/${input.space.capacity} levels).`);
	}

	const costs = Object.entries(template.costs).map(([resource, perUnit]) => ({
		resource,
		needed: safeNumber(perUnit),
		available: safeNumber(resource === "currency" ? input.treasury : (input.stockpile[resource] ?? 0))
	}));
	for (const c of costs) {
		if (c.available < c.needed) {
			problems.push(
				c.resource === "currency"
					? `The ${input.fund === "region" ? "regional budget" : "treasury"} is ${(c.needed - c.available).toLocaleString()} short.`
					: `The ${input.fund === "region" ? "regional stockpile" : "stockpile"} is ${(c.needed - c.available).toLocaleString()} ${c.resource} short.`
			);
		}
	}

	return { ok: problems.length === 0, problems, level, pending: input.pending, maxLevel: template.maxLevel, costs };
}

/**
 * Building space a region has used (every standing or pending building level,
 * plus the larger footprint of its power plants) and how much it can hold.
 */
export async function regionBuildingSpace(
	db: Database | Tx,
	region: { id: number; terrain?: string | null; infrastructure?: number | null }
): Promise<{ used: number; capacity: number; free: number }> {
	const [built, plants] = await Promise.all([
		db.select({ n: count() }).from(stateBuildings).where(eq(stateBuildings.regionId, region.id)),
		db.select({ n: count() }).from(powerPlants).where(eq(powerPlants.regionId, region.id))
	]);
	const used = Number(built[0]?.n ?? 0) + Number(plants[0]?.n ?? 0) * BUILDING_SPACE.SLOTS_PER_POWER_PLANT;
	const capacity = buildingSpace(region);
	return { used, capacity, free: Math.max(0, capacity - used) };
}

/** Buildings of each type still under construction in a region. */
export async function pendingByType(db: Database | Tx, regionId: number): Promise<Record<string, number>> {
	const rows = await db
		.select({ type: stateBuildings.buildingType, n: count() })
		.from(stateBuildings)
		.where(and(eq(stateBuildings.regionId, regionId), eq(stateBuildings.isUnderConstruction, true)))
		.groupBy(stateBuildings.buildingType);
	return Object.fromEntries(rows.map((r) => [r.type, Number(r.n)]));
}

export async function stateStockpile(db: Database | Tx, stateId: number): Promise<Record<string, number>> {
	const [resources, products] = await Promise.all([
		db.select().from(stateResourceInventory).where(eq(stateResourceInventory.stateId, stateId)),
		db.select().from(stateProductInventory).where(eq(stateProductInventory.stateId, stateId))
	]);
	return {
		...Object.fromEntries(resources.map((r) => [r.resourceType, r.quantity])),
		...Object.fromEntries(products.map((p) => [p.productType, p.quantity]))
	};
}

/** Keys in BuildingCosts that are finished products, not raw resources. */
const PRODUCT_COSTS = new Set(["hardware"]);

/**
 * Pays for and starts the next level of a building. All or nothing: the region is
 * locked so two orders can't both take the last free level, and each payment
 * only goes through if the money/resources are still there.
 * Throws ConstructionError with a player-readable message otherwise.
 */
export async function startConstruction(
	db: Database,
	input: {
		stateId: number;
		regionId: number;
		type: BuildingType;
		/** Always 1: levels are built one at a time. */
		quantity?: number;
		builtBy: string;
		proposalId?: number | null;
		/** "region": the governor pays from the regional budget and stockpile. */
		payFrom?: "treasury" | "region";
	}
): Promise<{ completesAt: Date }> {
	const template = BUILDING_TEMPLATES[input.type];
	if (!template) throw new ConstructionError("Unknown building type.");

	return db.transaction(async (tx) => {
		const [region] = await tx.select().from(regions).where(eq(regions.id, input.regionId)).for("update");
		if (!region || region.stateId !== input.stateId) {
			throw new ConstructionError("That region doesn't belong to this state.");
		}

		const fromRegion = input.payFrom === "region";
		if (fromRegion && !(await isGovernorOf(tx, input.builtBy, input.regionId))) {
			throw new ConstructionError("Only the region's governor can spend its budget.");
		}
		if (fromRegion && !isGovernorBuilding(input.type)) {
			throw new ConstructionError(`A ${template.name.toLowerCase()} is built by the state, not the region.`);
		}
		const [fund] = fromRegion
			? await tx
					.select({ balance: regionBudgets.balance })
					.from(regionBudgets)
					.where(eq(regionBudgets.regionId, input.regionId))
					.for("update")
			: await tx
					.select({ balance: stateTreasury.balance })
					.from(stateTreasury)
					.where(eq(stateTreasury.stateId, input.stateId));
		const check = checkConstruction({
			type: input.type,
			quantity: input.quantity ?? 1,
			region,
			pending: (await pendingByType(tx, input.regionId))[input.type] ?? 0,
			treasury: fund?.balance ?? 0,
			stockpile: fromRegion ? await regionStockpile(tx, input.regionId) : await stateStockpile(tx, input.stateId),
			fund: fromRegion ? "region" : "treasury",
			// The region row is locked, so nobody else can take the last slot meanwhile.
			space: await regionBuildingSpace(tx, region)
		});
		if (!check.ok) throw new ConstructionError(check.problems.join(" "));

		for (const { resource, needed } of check.costs) {
			if (resource === "currency" && fromRegion) {
				try {
					await debitRegionBudget(tx, input.regionId, needed, {
						kind: "construction",
						description: `${template.icon} ${template.name} level ${check.level + 1}`,
						actorId: input.builtBy
					});
				} catch (err) {
					if (err instanceof RegionalBudgetError) throw new ConstructionError(err.message);
					throw err;
				}
				continue;
			}
			if (fromRegion) {
				// Regions only stock raw materials; a finished product (hardware)
				// can't come from here.
				if (PRODUCT_COSTS.has(resource) || !(await takeRegionResource(tx, input.regionId, resource, needed))) {
					throw new ConstructionError(`The regional stockpile doesn't have ${needed} ${resource} any more.`);
				}
				continue;
			}
			const paid =
				resource === "currency"
					? await tx
							.update(stateTreasury)
							.set({
								balance: sql`${stateTreasury.balance} - ${needed}`,
								totalSpent: sql`${stateTreasury.totalSpent} + ${needed}`,
								updatedAt: new Date()
							})
							.where(and(eq(stateTreasury.stateId, input.stateId), gte(stateTreasury.balance, needed)))
							.returning({ id: stateTreasury.id })
					: PRODUCT_COSTS.has(resource)
						? await tx
								.update(stateProductInventory)
								.set({ quantity: sql`${stateProductInventory.quantity} - ${needed}`, updatedAt: new Date() })
								.where(
									and(
										eq(stateProductInventory.stateId, input.stateId),
										eq(stateProductInventory.productType, resource as never),
										gte(stateProductInventory.quantity, needed)
									)
								)
								.returning({ id: stateProductInventory.id })
						: await tx
								.update(stateResourceInventory)
								.set({ quantity: sql`${stateResourceInventory.quantity} - ${needed}`, updatedAt: new Date() })
								.where(
									and(
										eq(stateResourceInventory.stateId, input.stateId),
										eq(stateResourceInventory.resourceType, resource as never),
										gte(stateResourceInventory.quantity, needed)
									)
								)
								.returning({ id: stateResourceInventory.id });
			if (paid.length === 0) throw new ConstructionError(`Not enough ${resource} any more.`);
		}

		const startedAt = new Date();
		const completesAt = new Date(startedAt.getTime() + template.constructionTime * DAY);
		await tx.insert(stateBuildings).values({
			name: `${template.name} ${check.level + 1}`,
			buildingType: input.type,
			regionId: input.regionId,
			stateId: input.stateId,
			proposalId: input.proposalId ?? null,
			builtBy: input.builtBy,
			isUnderConstruction: true,
			constructionStartedAt: startedAt,
			constructionCompletesAt: completesAt
		});
		return { completesAt };
	});
}

/**
 * Finishes every building whose construction time is up and raises its
 * region's level. Safe to run concurrently: each building is claimed by a
 * conditional update, so its level is only ever added once.
 */
export async function completePendingConstructions(
	db: Database,
	filter: { stateId?: number; regionId?: number } = {}
): Promise<number> {
	const conditions = [
		eq(stateBuildings.isUnderConstruction, true),
		lte(stateBuildings.constructionCompletesAt, new Date())
	];
	if (filter.stateId !== undefined) conditions.push(eq(stateBuildings.stateId, filter.stateId));
	if (filter.regionId !== undefined) conditions.push(eq(stateBuildings.regionId, filter.regionId));

	const due = await db
		.select({ id: stateBuildings.id })
		.from(stateBuildings)
		.where(and(...conditions));
	if (due.length === 0) return 0;

	return db.transaction(async (tx) => {
		const claimed = await tx
			.update(stateBuildings)
			.set({ isUnderConstruction: false })
			.where(
				and(
					inArray(
						stateBuildings.id,
						due.map((d) => d.id)
					),
					eq(stateBuildings.isUnderConstruction, true)
				)
			)
			.returning({ type: stateBuildings.buildingType, regionId: stateBuildings.regionId });

		for (const b of claimed) {
			const template = BUILDING_TEMPLATES[b.type as BuildingType];
			if (!template || template.siteOnly) continue; // sites are counted, not levels
			const column = regions[template.stat];
			await tx
				.update(regions)
				.set({ [template.stat]: sql`least(coalesce(${column}, 0) + 1, ${template.maxLevel})` })
				.where(eq(regions.id, b.regionId));
		}
		return claimed.length;
	});
}

/**
 * Share of each region level destroyed when an attacker takes the region.
 * The defences were breached, so forts suffer most.
 */
export const CONQUEST_DAMAGE: Record<RegionStat, number> = {
	fortifications: 0.5,
	radar: 0.5,
	grid: 0.4,
	storage: 0.4,
	infrastructure: 0.25,
	economy: 0.25,
	hospitals: 0.2,
	education: 0.2,
	connectivity: 0.3,
	housing: 0.2,
	// Runways are cratered; the conqueror has to enact its own airbase.
	airbase: 1
};

/** Levels lost per stat when a region is conquered (at least one of anything built). */
export function conquestLosses(region: RegionLevels): Partial<Record<RegionStat, number>> {
	const losses: Partial<Record<RegionStat, number>> = {};
	for (const [stat, share] of Object.entries(CONQUEST_DAMAGE) as [RegionStat, number][]) {
		const level = regionLevel(region, stat);
		if (level > 0) losses[stat] = Math.max(1, Math.round(level * share));
	}
	return losses;
}

/**
 * Wrecks a conquered region: knocks levels off its buildings and scraps
 * anything still under construction there (it was the old owner's project).
 * Run inside the transaction that hands the region over.
 */
export async function applyConquestDamage(tx: Tx, regionId: number) {
	const [region] = await tx.select().from(regions).where(eq(regions.id, regionId)).for("update");
	if (!region) return { losses: {}, scrapped: 0 };
	const losses = conquestLosses(region);
	if (Object.keys(losses).length) {
		await tx
			.update(regions)
			.set(
				Object.fromEntries(
					Object.entries(losses).map(([stat, lost]) => [
						stat,
						Math.max(0, regionLevel(region, stat as RegionStat) - lost!)
					])
				)
			)
			.where(eq(regions.id, regionId));
	}
	const scrapped = await tx
		.delete(stateBuildings)
		.where(and(eq(stateBuildings.regionId, regionId), eq(stateBuildings.isUnderConstruction, true)))
		.returning({ id: stateBuildings.id });
	return { losses, scrapped: scrapped.length };
}

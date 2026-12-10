// src/lib/server/services/economy/housing.ts
// Public housing: the weekly rent roll, the rent policy and the summary the
// construction page shows. Housing stock itself is built like any other
// regional building (regions.housing); this service turns it into money and
// into the stability penalty that high rents carry.
import { eq, sql } from "drizzle-orm";
import type { Database } from "../../db";
import { ministers, presidents, regions, stateTreasury, states } from "../../schema";
import { HOUSING, housingDailyRevenue, housingUnits, occupiedHousing, rentStability } from "#lib/config/index.js";

export class HousingError extends Error {}

export interface HousingTickResult {
	states: number;
	households: number;
	collected: number;
}

/** Collect rent for `days` from every state's public housing into its treasury. */
export async function housingTick(db: Database, now = new Date(), days = 7): Promise<HousingTickResult> {
	const [stateRows, regionRows] = await Promise.all([
		db.select({ id: states.id, rent: states.rentPerUnit }).from(states),
		db.select({ stateId: regions.stateId, housing: regions.housing, population: regions.population }).from(regions)
	]);
	const byState = new Map<number, { housing: number | null; population: number | null }[]>();
	for (const region of regionRows) {
		if (region.stateId == null) continue;
		const list = byState.get(region.stateId) ?? [];
		list.push(region);
		byState.set(region.stateId, list);
	}

	const result: HousingTickResult = { states: 0, households: 0, collected: 0 };
	for (const state of stateRows) {
		const rs = byState.get(state.id) ?? [];
		const households = rs.reduce((sum, r) => sum + occupiedHousing(r.housing ?? 0, r.population ?? 0), 0);
		const revenue =
			rs.reduce((sum, r) => sum + housingDailyRevenue(r.housing ?? 0, r.population ?? 0, state.rent), 0) * days;
		if (revenue <= 0) continue;
		await db
			.update(stateTreasury)
			.set({
				balance: sql`${stateTreasury.balance} + ${revenue}`,
				totalCollected: sql`${stateTreasury.totalCollected} + ${revenue}`,
				updatedAt: now
			})
			.where(eq(stateTreasury.stateId, state.id));
		result.states++;
		result.households += households;
		result.collected += revenue;
	}
	return result;
}

/** Who may set a state's rent: its president or economy minister. */
export async function rentAuthority(db: Database, userId: string, stateId: number): Promise<boolean> {
	const [president, minister] = await Promise.all([
		db.query.presidents.findFirst({ where: eq(presidents.userId, userId) }),
		db.query.ministers.findFirst({ where: eq(ministers.userId, userId) })
	]);
	if (president?.stateId === stateId) return true;
	return minister?.stateId === stateId && minister.ministry === "economy";
}

/** Set the rent per household per day, in the policy range. */
export async function setRent(db: Database, stateId: number, rent: number): Promise<number> {
	const value = Math.round(rent);
	if (!Number.isFinite(value) || value < HOUSING.rentMin || value > HOUSING.rentMax)
		throw new HousingError(`Rent must be between ${HOUSING.rentMin} and ${HOUSING.rentMax} per household per day.`);
	await db.update(states).set({ rentPerUnit: value }).where(eq(states.id, stateId));
	return value;
}

export interface HousingRegionView {
	id: number;
	units: number;
	occupied: number;
	daily: number;
}

export interface HousingSummary {
	rent: number;
	regions: HousingRegionView[];
	households: number;
	units: number;
	dailyRevenue: number;
	weeklyRevenue: number;
	/** Regime-stability points the rent costs (0 at a fair rent). */
	stability: number;
}

/** The housing stock, occupancy and rent income of one state. */
export async function housingSummary(db: Database, stateId: number): Promise<HousingSummary> {
	const [[state], regionRows] = await Promise.all([
		db.select({ rent: states.rentPerUnit }).from(states).where(eq(states.id, stateId)).limit(1),
		db
			.select({ id: regions.id, housing: regions.housing, population: regions.population })
			.from(regions)
			.where(eq(regions.stateId, stateId))
	]);
	const rent = state?.rent ?? HOUSING.defaultRent;
	const views = regionRows.map((region) => ({
		id: region.id,
		units: housingUnits(region.housing ?? 0),
		occupied: occupiedHousing(region.housing ?? 0, region.population ?? 0),
		daily: housingDailyRevenue(region.housing ?? 0, region.population ?? 0, rent)
	}));
	return {
		rent,
		regions: views,
		households: views.reduce((sum, r) => sum + r.occupied, 0),
		units: views.reduce((sum, r) => sum + r.units, 0),
		dailyRevenue: views.reduce((sum, r) => sum + r.daily, 0),
		weeklyRevenue: views.reduce((sum, r) => sum + r.daily, 0) * 7,
		stability: rentStability(rent)
	};
}

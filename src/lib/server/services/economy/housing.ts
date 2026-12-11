// src/lib/server/services/economy/housing.ts
// Housing: the weekly rent roll, the rent policy and the summary the
// construction page shows. Housing stock itself is built like any other
// regional building (regions.housing); this service turns it into money for
// the players who own it, property tax for the state, and the stability
// penalty that high rents carry.
import { and, count, eq, inArray } from "drizzle-orm";
import type { Database } from "../../db";
import { ministers, presidents, regions, stateBuildings, states, userProfiles } from "../../schema";
import { HOUSING, housingPropertyTax, housingUnits, occupiedHousing, rentStability } from "#lib/config/index.js";
import { creditTreasury, creditWalletOrCreate } from "../../money.js";

export class HousingError extends Error {}

/** One player's share of a region's housing. */
interface OwnerShare {
	id: string;
	/** Housing levels they own here. */
	levels: number;
}

interface OwnerSplit extends OwnerShare {
	/** Gross rent for the period. */
	gross: number;
	/** Property tax withheld from that rent. */
	tax: number;
	/** What lands in the owner's wallet. */
	net: number;
}

interface RegionSplit {
	occupied: number;
	/** Gross rent tenants paid for the period. */
	gross: number;
	/** Rent of housing levels with no recorded owner. */
	unownedRent: number;
	/** Property tax on the owned share. */
	tax: number;
	owners: OwnerSplit[];
}

/**
 * Split one region's rent between its housing owners and the state. Pure:
 * the caller supplies the levels, population, rent and owner counts.
 */
function splitRegionRent(
	level: number,
	population: number,
	rent: number,
	days: number,
	owners: OwnerShare[]
): RegionSplit {
	const occupied = occupiedHousing(level, population);
	const gross = Math.round(occupied * Math.max(0, rent) * days);
	const ownedLevels = owners.reduce((sum, o) => sum + o.levels, 0);
	// Housing built before owners were recorded (or damaged in a war) has
	// nobody to pay: that share stays with the state.
	const ownerShare = level > 0 ? Math.min(1, ownedLevels / level) : 0;
	const ownerGross = Math.round(gross * ownerShare);

	let remaining = ownerGross;
	let tax = 0;
	const splits = owners.map((owner, i) => {
		// Every owner takes their pro-rata part; the last one takes whatever is
		// left, so the parts always add up to the gross and never overshoot it.
		const share =
			i === owners.length - 1 ? remaining : Math.min(remaining, Math.round((ownerGross * owner.levels) / ownedLevels));
		remaining -= share;
		const withheld = housingPropertyTax(share);
		tax += withheld;
		return { ...owner, gross: share, tax: withheld, net: share - withheld };
	});

	return { occupied, gross, unownedRent: gross - ownerGross, tax, owners: splits };
}

/** Housing levels per region and owner, from the buildings actually finished. */
async function housingOwners(db: Database): Promise<Map<number, OwnerShare[]>> {
	const rows = await db
		.select({ regionId: stateBuildings.regionId, owner: stateBuildings.builtBy, n: count() })
		.from(stateBuildings)
		.where(and(eq(stateBuildings.buildingType, "housing"), eq(stateBuildings.isUnderConstruction, false)))
		.groupBy(stateBuildings.regionId, stateBuildings.builtBy);
	const byRegion = new Map<number, OwnerShare[]>();
	for (const row of rows) {
		const list = byRegion.get(row.regionId) ?? [];
		list.push({ id: row.owner, levels: Number(row.n) });
		byRegion.set(row.regionId, list);
	}
	return byRegion;
}

export interface HousingTickResult {
	/** States whose housing collected anything. */
	states: number;
	households: number;
	/** Gross rent paid by tenants. */
	collected: number;
	/** Net rent that landed in owners' wallets. */
	ownerPaid: number;
	/** Property tax plus the rent of unowned housing, paid into treasuries. */
	treasury: number;
}

/**
 * Collect `days` of rent from every region's housing: the owners are paid
 * their share (minus property tax) into their wallets, and the state treasury
 * gets the tax plus the rent of housing with no recorded owner.
 */
export async function housingTick(db: Database, days = 7): Promise<HousingTickResult> {
	const [stateRows, regionRows, ownersByRegion] = await Promise.all([
		db.select({ id: states.id, rent: states.rentPerUnit }).from(states),
		db
			.select({ id: regions.id, stateId: regions.stateId, housing: regions.housing, population: regions.population })
			.from(regions),
		housingOwners(db)
	]);

	const result: HousingTickResult = { states: 0, households: 0, collected: 0, ownerPaid: 0, treasury: 0 };
	const toOwners = new Map<string, number>();
	const toTreasury = new Map<number, number>();
	const touched = new Set<number>();

	for (const state of stateRows) {
		for (const region of regionRows) {
			if (region.stateId !== state.id) continue;
			const level = region.housing ?? 0;
			if (level <= 0) continue;
			const split = splitRegionRent(
				level,
				region.population ?? 0,
				state.rent,
				days,
				ownersByRegion.get(region.id) ?? []
			);
			if (split.gross <= 0) continue;

			touched.add(state.id);
			result.households += split.occupied;
			result.collected += split.gross;
			toTreasury.set(state.id, (toTreasury.get(state.id) ?? 0) + split.tax + split.unownedRent);
			for (const owner of split.owners) {
				if (owner.net > 0) toOwners.set(owner.id, (toOwners.get(owner.id) ?? 0) + owner.net);
			}
		}
	}

	for (const [userId, amount] of toOwners) {
		await creditWalletOrCreate(db, userId, amount);
		result.ownerPaid += amount;
	}
	for (const [stateId, amount] of toTreasury) {
		if (amount <= 0) continue;
		await creditTreasury(db, stateId, amount);
		result.treasury += amount;
	}
	result.states = touched.size;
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
	/** Gross rent per day from this region. */
	daily: number;
	/** Housing levels owned by players here. */
	owned: number;
	/** Property tax per day from those levels. */
	taxDaily: number;
}

export interface HousingOwnerView {
	id: string;
	name: string;
	levels: number;
	/** Gross rent per day. */
	grossDaily: number;
	/** Property tax per day. */
	taxDaily: number;
	/** Rent per day that reaches the owner's wallet. */
	daily: number;
}

export interface HousingSummary {
	rent: number;
	regions: HousingRegionView[];
	households: number;
	units: number;
	/** Gross rent per day. */
	dailyRevenue: number;
	weeklyRevenue: number;
	/** Property tax per day. */
	taxDaily: number;
	/** Net rent that reaches owners per day. */
	ownerDaily: number;
	/** Tax plus unowned-housing rent that reaches the treasury per day. */
	treasuryDaily: number;
	propertyTaxRate: number;
	/** Everyone who owns housing in this state, biggest landlord first. */
	owners: HousingOwnerView[];
	/** The viewer's own housing, when they own any. */
	you: { levels: number; daily: number; weekly: number; taxDaily: number } | null;
	/** Regime-stability points the rent costs (0 at a fair rent). */
	stability: number;
}

/** The housing stock, who owns it, occupancy, rent income and tax of one state. */
export async function housingSummary(db: Database, stateId: number, viewerId?: string): Promise<HousingSummary> {
	const [[state], regionRows, ownersByRegion] = await Promise.all([
		db.select({ rent: states.rentPerUnit }).from(states).where(eq(states.id, stateId)).limit(1),
		db
			.select({ id: regions.id, housing: regions.housing, population: regions.population })
			.from(regions)
			.where(eq(regions.stateId, stateId)),
		housingOwners(db)
	]);
	const rent = state?.rent ?? HOUSING.defaultRent;

	const regionViews: HousingRegionView[] = [];
	const byOwner = new Map<string, HousingOwnerView>();
	for (const region of regionRows) {
		const level = region.housing ?? 0;
		const split = splitRegionRent(level, region.population ?? 0, rent, 1, ownersByRegion.get(region.id) ?? []);
		regionViews.push({
			id: region.id,
			units: housingUnits(level),
			occupied: split.occupied,
			daily: split.gross,
			owned: split.owners.reduce((sum, o) => sum + o.levels, 0),
			taxDaily: split.tax
		});
		for (const owner of split.owners) {
			const view = byOwner.get(owner.id) ?? {
				id: owner.id,
				name: owner.id,
				levels: 0,
				grossDaily: 0,
				taxDaily: 0,
				daily: 0
			};
			view.levels += owner.levels;
			view.grossDaily += owner.gross;
			view.taxDaily += owner.tax;
			view.daily += owner.net;
			byOwner.set(owner.id, view);
		}
	}

	const ownerIds = [...byOwner.keys()];
	const profiles = ownerIds.length
		? await db
				.select({ id: userProfiles.accountId, name: userProfiles.name })
				.from(userProfiles)
				.where(inArray(userProfiles.accountId, ownerIds))
		: [];
	for (const profile of profiles) {
		const view = byOwner.get(profile.id);
		if (view && profile.name) view.name = profile.name;
	}

	const dailyRevenue = regionViews.reduce((sum, r) => sum + r.daily, 0);
	const taxDaily = regionViews.reduce((sum, r) => sum + r.taxDaily, 0);
	const ownerDaily = [...byOwner.values()].reduce((sum, o) => sum + o.daily, 0);
	const mine = viewerId ? byOwner.get(viewerId) : undefined;

	return {
		rent,
		regions: regionViews,
		households: regionViews.reduce((sum, r) => sum + r.occupied, 0),
		units: regionViews.reduce((sum, r) => sum + r.units, 0),
		dailyRevenue,
		weeklyRevenue: dailyRevenue * 7,
		taxDaily,
		ownerDaily,
		// Everything not paid to an owner ends up in the treasury.
		treasuryDaily: dailyRevenue - ownerDaily,
		propertyTaxRate: HOUSING.propertyTaxRate,
		owners: [...byOwner.values()].sort((a, b) => b.daily - a.daily),
		you: mine ? { levels: mine.levels, daily: mine.daily, weekly: mine.daily * 7, taxDaily: mine.taxDaily } : null,
		stability: rentStability(rent)
	};
}

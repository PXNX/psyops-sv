// src/lib/config/game/housing.config.ts
// Housing: players build apartment blocks, rent them out, and the rent they
// earn is taxed by the state. Higher rent pays the owners more - but civilians
// who pay over the odds lose faith in the government.
//
// Pure data and pure functions only (client and server): the construction page
// imports this for the rent panel, the stability service for the penalty and
// the weekly population cron for the rent roll.

export const HOUSING = {
	/** Households one housing level holds. */
	unitsPerLevel: 250,
	/** People per household, used to cap occupied units by population. */
	peoplePerUnit: 4,
	/** Rent per household per day: the policy range. */
	rentMin: 0,
	rentMax: 20,
	defaultRent: 6,
	/** Rent at or below which nobody resents it. */
	fairRent: 5,
	/** Stability points lost per unit of rent above the fair rent. */
	rentPenaltyPerUnit: 2,
	/** Most stability a rent policy can ever cost. */
	rentPenaltyCap: 18,
	/** Share of the gross rent a housing owner pays as property tax (0-1). */
	propertyTaxRate: 0.2
} as const;

/** Households a housing level provides. */
export function housingUnits(level: number): number {
	return Math.max(0, Math.floor(level)) * HOUSING.unitsPerLevel;
}

/** Households actually lived in: housing caps, population decides. */
export function occupiedHousing(level: number, population: number): number {
	return Math.min(housingUnits(level), Math.ceil(Math.max(0, population) / HOUSING.peoplePerUnit));
}

/** Rent collected per day from one region's housing. */
export function housingDailyRevenue(level: number, population: number, rent: number): number {
	return occupiedHousing(level, population) * Math.max(0, rent);
}

/** Property tax on a gross rent payment. The owner keeps the rest. */
export function housingPropertyTax(gross: number): number {
	return Math.max(0, Math.round(Math.max(0, gross) * HOUSING.propertyTaxRate));
}

/** How angry the rent makes civilians, 0 (fair) to 1 (scorched earth). */
export function rentHate(rent: number): number {
	const over = Math.max(0, rent - HOUSING.fairRent);
	return Math.min(1, over / (HOUSING.rentMax - HOUSING.fairRent));
}

/** Stability contribution of the rent policy: 0 at fair rent, negative above. */
export function rentStability(rent: number): number {
	const over = Math.max(0, rent - HOUSING.fairRent);
	if (over <= 0) return 0;
	return -Math.min(HOUSING.rentPenaltyCap, Math.round(over * HOUSING.rentPenaltyPerUnit * 10) / 10);
}

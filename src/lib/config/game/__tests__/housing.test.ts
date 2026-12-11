// Housing: stock, occupancy, the rent roll, property tax and the stability
// price of high rents.
import { describe, expect, it } from "@rstest/core";
import {
	HOUSING,
	housingDailyRevenue,
	housingPropertyTax,
	housingUnits,
	occupiedHousing,
	rentHate,
	rentStability
} from "../housing.config.js";

describe("housing stock", () => {
	it("gives units per level", () => {
		expect(housingUnits(0)).toBe(0);
		expect(housingUnits(3)).toBe(3 * HOUSING.unitsPerLevel);
	});

	it("is capped by housing and by population", () => {
		const level = 1; // 250 units
		expect(occupiedHousing(level, 0)).toBe(0);
		expect(occupiedHousing(level, 100 * HOUSING.peoplePerUnit)).toBe(100);
		// More people than beds: the housing is the cap.
		expect(occupiedHousing(level, 1_000_000)).toBe(housingUnits(level));
		// A partial household still needs a unit.
		expect(occupiedHousing(level, HOUSING.peoplePerUnit + 1)).toBe(2);
	});

	it("earns rent from occupied households only", () => {
		expect(housingDailyRevenue(1, 0, 10)).toBe(0);
		expect(housingDailyRevenue(1, HOUSING.peoplePerUnit * 10, 6)).toBe(60);
		expect(housingDailyRevenue(1, 1_000_000, 6)).toBe(housingUnits(1) * 6);
	});

	it("taxes the rent the owners collect", () => {
		expect(housingPropertyTax(0)).toBe(0);
		expect(housingPropertyTax(1_000)).toBe(Math.round(1_000 * HOUSING.propertyTaxRate));
		expect(housingPropertyTax(-50)).toBe(0);
	});
});

describe("rent", () => {
	it("does not anger anyone at or below the fair rent", () => {
		expect(rentHate(0)).toBe(0);
		expect(rentHate(HOUSING.fairRent)).toBe(0);
		expect(rentStability(HOUSING.fairRent)).toBe(0);
	});

	it("grows with the rent and is capped", () => {
		expect(rentHate(HOUSING.rentMax)).toBe(1);
		expect(rentHate(HOUSING.rentMax) / 2).toBeGreaterThanOrEqual(0);
		expect(rentStability(HOUSING.rentMax)).toBeLessThan(rentStability(HOUSING.fairRent + 1));
		expect(rentStability(999)).toBe(-HOUSING.rentPenaltyCap);
	});
});

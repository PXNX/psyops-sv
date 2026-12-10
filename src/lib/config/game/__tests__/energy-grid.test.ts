// Grid centralization, regional pooling, battery parks and electricity trade:
// the pure maths that decides whether a windy region's power can reach a city.
import { describe, expect, it } from "@rstest/core";
import {
	BATTERY_PARK,
	GRID_CENTRALIZATION,
	MAX_GRID_CENTRALIZATION,
	PLANT_CONSTRUCTION,
	PLANT_GRID_REQUIRED,
	POWER_PLANTS,
	POWER_PLANT_TYPES,
	POWER_TRADE,
	effectiveStorage,
	gridCentralization,
	gridUpgradeCost,
	poolPower,
	powerTrade
} from "../energy.config.js";

describe("grid centralization", () => {
	it("clamps the level and prices the next one", () => {
		expect(gridCentralization(0).label).toBe("Islanded grids");
		expect(gridCentralization(2).label).toBe("National grid");
		expect(gridCentralization(99).level).toBe(MAX_GRID_CENTRALIZATION);
		expect(gridCentralization(-4).level).toBe(0);
		expect(gridUpgradeCost(0)).toBe(GRID_CENTRALIZATION[1]!.cost);
		expect(gridUpgradeCost(MAX_GRID_CENTRALIZATION)).toBeNull();
	});

	it("has rising transfer capacity and falling losses", () => {
		expect(GRID_CENTRALIZATION[0]!.loss).toBe(0);
		for (let i = 1; i < GRID_CENTRALIZATION.length; i++) {
			expect(GRID_CENTRALIZATION[i]!.transferPerRegion).toBeGreaterThan(GRID_CENTRALIZATION[i - 1]!.transferPerRegion);
			if (i > 1) expect(GRID_CENTRALIZATION[i]!.loss).toBeLessThan(GRID_CENTRALIZATION[i - 1]!.loss);
		}
	});
});

describe("poolPower", () => {
	const windy = { generation: 400, demand: 50 };
	const city = { generation: 0, demand: 250 };

	it("keeps regions islanded at level 0", () => {
		const pooled = poolPower([windy, city], 0);
		expect(pooled.transferred).toBe(0);
		expect(pooled.served).toBe(50);
		expect(pooled.shortage).toBe(250);
		expect(pooled.curtailed).toBe(350);
	});

	it("carries surplus to the deficit once the grid exists", () => {
		const pooled = poolPower([windy, city], 2);
		expect(pooled.transferred).toBe(250);
		expect(pooled.loss).toBeCloseTo(250 * GRID_CENTRALIZATION[2]!.loss);
		expect(pooled.served).toBe(50 + (250 - pooled.loss));
		expect(pooled.shortage).toBeCloseTo(pooled.loss);
		expect(pooled.curtailed).toBe(100);
	});

	it("is limited by transfer capacity", () => {
		const many = Array.from({ length: 1 }, () => city);
		const pooled = poolPower([{ generation: 5000, demand: 0 }, ...many], 1);
		expect(pooled.transferred).toBe(GRID_CENTRALIZATION[1]!.transferPerRegion * 2);
		expect(pooled.shortage).toBeGreaterThan(0);
	});

	it("adds up per region", () => {
		const pooled = poolPower([windy, city, { generation: 100, demand: 100 }], 2);
		const served = pooled.regions.reduce((sum, r) => sum + r.local + r.imported, 0);
		expect(served).toBeCloseTo(pooled.served);
		expect(pooled.shortage).toBeCloseTo(pooled.regions.reduce((sum, r) => sum + r.shortage, 0));
	});
});

describe("battery parks", () => {
	it("count as storage levels on top of the region storage", () => {
		expect(effectiveStorage({ storage: 1, batteryParks: 0 })).toBe(1);
		expect(effectiveStorage({ storage: 1, batteryParks: 2 })).toBe(1 + 2 * BATTERY_PARK.storageLevels);
		expect(effectiveStorage({})).toBe(0);
		expect(BATTERY_PARK.capacityMW).toBe(BATTERY_PARK.storageLevels * 60);
	});
});

describe("electricity trade", () => {
	it("does nothing while disabled", () => {
		expect(powerTrade({ surplus: 500, shortage: 500, enabled: false, treasury: 1_000_000 })).toEqual({
			exported: 0,
			imported: 0,
			revenue: 0,
			cost: 0
		});
	});

	it("sells surplus and buys shortage at the two prices", () => {
		const trade = powerTrade({ surplus: 200, shortage: 100, enabled: true, treasury: 1_000_000 });
		expect(trade.exported).toBe(200);
		expect(trade.imported).toBe(100);
		expect(trade.revenue).toBe(200 * POWER_TRADE.exportPricePerMW);
		expect(trade.cost).toBe(100 * POWER_TRADE.importPricePerMW);
	});

	it("caps imports by the daily limit and the treasury", () => {
		expect(powerTrade({ surplus: 0, shortage: 99_999, enabled: true, treasury: 1_000_000 }).imported).toBe(
			POWER_TRADE.maxDailyMW
		);
		expect(powerTrade({ surplus: 0, shortage: 99_999, enabled: true, treasury: 100 }).imported).toBe(
			Math.floor(100 / POWER_TRADE.importPricePerMW)
		);
	});
});

describe("plant catalogue", () => {
	it("prices every source", () => {
		for (const type of POWER_PLANT_TYPES) {
			expect(POWER_PLANTS[type], type).toBeTruthy();
			expect(PLANT_CONSTRUCTION[type], type).toBeTruthy();
			expect(PLANT_GRID_REQUIRED[type], type).toBeGreaterThanOrEqual(1);
			expect(POWER_PLANTS[type].output).toBeGreaterThan(0);
		}
		expect(POWER_PLANT_TYPES).toEqual(expect.arrayContaining(["oil", "tidal", "smr"]));
	});
});

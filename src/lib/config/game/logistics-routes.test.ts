import { describe, expect, it } from "@rstest/core";
import {
	convoyCost,
	depotCapacity,
	ESCORT_PACKAGES,
	landRouteCapacity,
	routeIntegrity,
	routeProfile,
	seaRouteCapacity,
	supplyHubCapacity
} from "./logistics.config";

describe("logistics routes/hubs", () => {
	it("reduces route integrity with bridge hits", () => {
		expect(routeIntegrity(0)).toBe(1);
		expect(routeIntegrity(2)).toBeLessThan(1);
		expect(routeIntegrity(99)).toBeGreaterThanOrEqual(0.4);
	});

	it("builds land/sea transport profiles", () => {
		const coastal = routeProfile({ id: 1, infrastructure: 4, terrain: "shore" }, 3, true, 0);
		expect(coastal.roads).toBeGreaterThan(0);
		expect(coastal.railways).toBeGreaterThan(0);
		expect(coastal.port).toBeGreaterThan(0);
		expect(coastal.ferries).toBeGreaterThan(0);
		expect(coastal.roro).toBeGreaterThan(0);
		expect(seaRouteCapacity(coastal)).toBeGreaterThan(0);
		expect(landRouteCapacity(coastal)).toBeGreaterThan(0);

		const inland = routeProfile({ id: 2, infrastructure: 1, terrain: "plains" }, 2, false, 0);
		expect(inland.port).toBe(0);
		expect(inland.ferries).toBe(0);
		expect(inland.roro).toBe(0);
		expect(inland.railways).toBe(0);
	});

	it("computes hub and depot capacity", () => {
		expect(supplyHubCapacity(5, 4)).toBeGreaterThan(supplyHubCapacity(1, 1));
		expect(depotCapacity(3, 4)).toBeGreaterThan(depotCapacity(0, 1));
	});

	it("prices convoy escort packages", () => {
		expect(convoyCost(100, 'none')).toBeLessThan(convoyCost(100, 'armed'));
		expect(convoyCost(100, 'armed')).toBeLessThan(convoyCost(100, 'heavy'));
		expect(ESCORT_PACKAGES.heavy.riskReduction).toBeGreaterThan(ESCORT_PACKAGES.armed.riskReduction);
		expect(ESCORT_PACKAGES.none.riskReduction).toBe(0);
	});
});

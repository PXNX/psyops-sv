// Owned recon platforms: the pure rules behind ownership and losses
// (services/military/recon.ts enforces them against the database).
import { describe, expect, it } from "@rstest/core";
import {
	RECON_DRONE,
	SAT_INTERCEPT_DAMAGE,
	SAT_INTERCEPT_MAX,
	SENSORS,
	SENSOR_IDS,
	satelliteInterceptChance
} from "../recon.config";

describe("recon platform rules", () => {
	it("gives no satellite risk without space defence, then scales and caps", () => {
		expect(satelliteInterceptChance(0)).toBe(0);
		expect(satelliteInterceptChance(-3)).toBe(0);
		const one = satelliteInterceptChance(1);
		expect(one).toBeGreaterThan(0);
		expect(satelliteInterceptChance(4)).toBeGreaterThan(one);
		expect(satelliteInterceptChance(100)).toBe(SAT_INTERCEPT_MAX);
		expect(SAT_INTERCEPT_MAX).toBeLessThanOrEqual(0.5);
	});

	it("keeps a drone replacement affordable and a satellite hit survivable once", () => {
		expect(RECON_DRONE.cost).toBeGreaterThan(0);
		expect(RECON_DRONE.health).toBe(100);
		// A healthy satellite survives the first hit but not the second.
		expect(SAT_INTERCEPT_DAMAGE).toBeGreaterThan(RECON_DRONE.health / 2);
		expect(SAT_INTERCEPT_DAMAGE).toBeLessThan(RECON_DRONE.health);
	});

	it("maps every sensor to a platform the state must own", () => {
		for (const id of SENSOR_IDS) {
			expect(SENSORS[id].platform === "drone" || SENSORS[id].platform === "satellite").toBe(true);
		}
	});
});

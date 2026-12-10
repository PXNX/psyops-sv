// Communications and EW: redundancy absorbs jamming, and a spoofed fix is
// worse than a noisy one.
import { describe, expect, it } from "@rstest/core";
import {
	COMMS,
	COMMS_LINKS,
	COMMS_LINK_IDS,
	EMPTY_COMMS_SOURCES,
	commsJammingEffect,
	commsMix,
	commsResilience,
	gpsFixQuality,
	gpsSpoofRisk,
	linkSaturation,
	spoofSpeedFactor,
	tropoCoverage
} from "../comms.config.js";

describe("comms links", () => {
	it("saturates with more sites", () => {
		expect(linkSaturation(0)).toBe(0);
		expect(linkSaturation(1)).toBeGreaterThan(0);
		expect(linkSaturation(10)).toBeGreaterThan(linkSaturation(1));
		expect(linkSaturation(10_000)).toBeLessThan(1);
	});

	it("defines a site or a satellite for every link", () => {
		for (const id of COMMS_LINK_IDS) {
			expect(COMMS_LINKS[id].resilience).toBeGreaterThan(0);
			expect(COMMS_LINKS[id].weight).toBeGreaterThan(0);
		}
		expect(COMMS_LINKS.tropo.site).toBe("tropo_station");
		expect(COMMS_LINKS.satcom.site).toBeNull();
	});
});

describe("resilience and jamming", () => {
	it("is zero with no links and grows with redundancy", () => {
		expect(commsResilience(EMPTY_COMMS_SOURCES)).toBe(0);
		const masts = commsResilience({ ...EMPTY_COMMS_SOURCES, radio: 1 });
		const mixed = commsResilience({ fiber: 1, tropo: 1, satcom: 1, radio: 1 });
		expect(masts).toBeGreaterThan(0);
		expect(mixed).toBeGreaterThan(masts);
		expect(mixed).toBeLessThanOrEqual(1);
	});

	it("has diminishing returns for extra sites of the same kind", () => {
		const first = commsResilience({ ...EMPTY_COMMS_SOURCES, fiber: 1 });
		const tenth = commsResilience({ ...EMPTY_COMMS_SOURCES, fiber: 10 });
		const eleventh = commsResilience({ ...EMPTY_COMMS_SOURCES, fiber: 11 });
		expect(tenth).toBeGreaterThan(first);
		expect(eleventh - tenth).toBeLessThan(first);
	});

	it("splits the traffic into a mix that sums to one", () => {
		const mix = commsMix({ fiber: 1, tropo: 2, satcom: 0, radio: 4 });
		expect(Object.values(mix).reduce((sum, n) => sum + n, 0)).toBeCloseTo(1);
		expect(mix.fiber).toBeGreaterThan(0);
		expect(commsMix(EMPTY_COMMS_SOURCES).fiber).toBe(0);
	});

	it("lets redundancy absorb most, but not all, of a jam", () => {
		expect(commsJammingEffect(40, 0)).toBe(40);
		expect(commsJammingEffect(40, 1)).toBe(Math.round(40 * (1 - COMMS.MAX_MITIGATION)));
		expect(commsJammingEffect(40, 1)).toBeGreaterThan(0);
	});
});

describe("GPS spoofing", () => {
	it("grows with jamming and falls with satellites and resilience", () => {
		const bare = gpsSpoofRisk(20, 0, 0);
		expect(gpsSpoofRisk(0, 0, 0)).toBeLessThan(bare);
		expect(gpsSpoofRisk(20, 3, 0)).toBeLessThan(bare);
		expect(gpsSpoofRisk(20, 0, 0.8)).toBeLessThan(bare);
		expect(gpsSpoofRisk(1000, 0, 0)).toBeLessThanOrEqual(COMMS.MAX_SPOOF_SHARE);
	});

	it("wrecks the fix quality but never below the floor", () => {
		expect(gpsFixQuality(0, 0)).toBe(1);
		expect(gpsFixQuality(3, 0)).toBeGreaterThan(1);
		expect(gpsFixQuality(0, 1)).toBeLessThan(1);
		expect(gpsFixQuality(0, 1)).toBeGreaterThanOrEqual(0.55);
	});

	it("slows a ship on a false course", () => {
		expect(spoofSpeedFactor(0)).toBe(1);
		expect(spoofSpeedFactor(1)).toBeLessThan(1);
		expect(spoofSpeedFactor(99)).toBeGreaterThanOrEqual(0.5);
	});
});

describe("tropo coverage", () => {
	it("covers hexes per station", () => {
		expect(tropoCoverage(0)).toBe(0);
		expect(tropoCoverage(2)).toBe(2 * COMMS.TROPO_RANGE);
	});
});

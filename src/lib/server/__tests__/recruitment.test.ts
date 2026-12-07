// The drill yard must never raise sea units: hulls are ordered at a dock.
//
// The training action imports the real db singleton (which loads SvelteKit's
// $app/env/private), so this repo's mock-db tests cannot call it, and premium
// automation is bound to that same singleton. Instead this pins down the
// shared guard both construction paths call, over every real template.
import { describe, expect, it } from "@rstest/core";
import { MILITARY_UNIT_TEMPLATES } from "#lib/config/index.js";
import { SEA_UNIT_ORDER_HINT, isDrillYardUnit } from "../services/military/recruitment";

describe("drill yard recruitment guard", () => {
	it("rejects every sea template and keeps land and air ones", () => {
		const templates = Object.values(MILITARY_UNIT_TEMPLATES);
		const sea = templates.filter((t) => t.domain === "sea");
		expect(sea.map((t) => t.unitType).sort()).toEqual(["carrier", "frigate", "landing_ship", "submarine"]);
		for (const template of sea) expect(isDrillYardUnit(template)).toBe(false);
		for (const template of templates.filter((t) => t.domain !== "sea")) expect(isDrillYardUnit(template)).toBe(true);
	});

	it("decides by domain, not by a hardcoded unit list", () => {
		expect(isDrillYardUnit({ domain: "sea" })).toBe(false);
		expect(isDrillYardUnit({ domain: "land" })).toBe(true);
		expect(isDrillYardUnit({ domain: "air" })).toBe(true);
	});

	it("points the player at the navy console and a dock in a coastal port", () => {
		expect(SEA_UNIT_ORDER_HINT).toMatch(/Navy/);
		expect(SEA_UNIT_ORDER_HINT).toMatch(/dock/);
		expect(SEA_UNIT_ORDER_HINT).toMatch(/coastal port/);
	});
});

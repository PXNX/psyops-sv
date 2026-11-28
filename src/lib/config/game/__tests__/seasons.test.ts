// src/lib/config/game/__tests__/seasons.test.ts
import { describe, expect, it } from "@rstest/core";
import { SCENARIO_SEASONS, isScenarioSeasonId, seasonPoints } from "../seasons.config.js";

describe("scenario seasons", () => {
	it("includes the fictional Putin vs. the West scenario", () => {
		expect(SCENARIO_SEASONS.some((s) => s.id === "putin_vs_west" && s.featured)).toBe(true);
		expect(isScenarioSeasonId("putin_vs_west")).toBe(true);
		expect(isScenarioSeasonId("unknown")).toBe(false);
	});

	it("scores meaningful activity and ignores the rest", () => {
		expect(seasonPoints("training")).toBeGreaterThan(0);
		expect(seasonPoints("battle")).toBeGreaterThan(seasonPoints("production"));
		expect(seasonPoints("unknown")).toBe(0);
	});
});

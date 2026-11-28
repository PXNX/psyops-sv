// src/lib/config/features/__tests__/premium.test.ts
import { describe, expect, it } from "@rstest/core";
import { PREMIUM_PLANS, isPremiumPlanId } from "../premium.config.js";

describe("premium plans", () => {
	it("offers a cheap starter bundle ahead of the long plans", () => {
		const ids = Object.keys(PREMIUM_PLANS);
		expect(ids[0]).toBe("starter");
		const starter = PREMIUM_PLANS.starter;
		expect(starter.days).toBe(7);
		expect(starter.telegramStars).toBeLessThan(PREMIUM_PLANS.monthly.telegramStars);
		expect(starter.blurb).toBeTruthy();
	});

	it("recognises every configured plan id", () => {
		for (const id of Object.keys(PREMIUM_PLANS)) expect(isPremiumPlanId(id)).toBe(true);
		expect(isPremiumPlanId("unknown")).toBe(false);
	});
});

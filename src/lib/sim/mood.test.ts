import { describe, expect, test } from "@rstest/core";
import { MOOD_BASE, moodLabel, polityMood } from "./mood";
import { createWorld } from "./world";

describe("civilian mood", () => {
	test("every fresh polity has a readable, bounded mood whose factors sum to it", () => {
		const world = createWorld("mood");
		for (const polity of world.polities) {
			const mood = polityMood(world, polity.id);
			expect(mood.score).toBeGreaterThanOrEqual(0);
			expect(mood.score).toBeLessThanOrEqual(100);
			expect(mood.factors.length).toBe(6);
			const raw = MOOD_BASE + mood.factors.reduce((sum, factor) => sum + factor.value, 0);
			expect(Math.round(Math.min(100, Math.max(0, raw)))).toBe(mood.score);
		}
	});

	test("legitimacy lifts the mood while unrest and hunger pull it down", () => {
		const world = createWorld("mood-compare");
		const polity = world.polities[0];
		const before = polityMood(world, polity.id).score;
		polity.legitimacy = 0.05;
		for (const settlement of world.settlements.filter((s) => s.polityId === polity.id)) {
			settlement.unrest = 0.95;
			settlement.foodSecurity = 0.02;
		}
		expect(polityMood(world, polity.id).score).toBeLessThan(before);
	});

	test("labels follow the score", () => {
		expect(moodLabel(90)).toBe("content");
		expect(moodLabel(60)).toBe("steady");
		expect(moodLabel(35)).toBe("uneasy");
		expect(moodLabel(5)).toBe("restless");
	});
});

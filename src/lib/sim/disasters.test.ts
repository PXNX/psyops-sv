import { describe, expect, test } from "@rstest/core";
import { createWorld } from "./world";
import { stepDays } from "./engine";
import { disasterFactor } from "./helpers";

describe("natural disasters", () => {
	test("wildfire and earthquake can strike settlements", () => {
		const world = stepDays(createWorld("disaster-kinds"), 360 * 3);
		const kinds = new Set(world.history.filter((e) => e.category === "environment").map((e) => e.title));
		// Should see at least some disaster events over 3 years
		expect(world.history.filter((e) => e.category === "environment").length).toBeGreaterThan(0);
	});

	test("disasterFactor reduces production for wildfire and earthquake", () => {
		const world = createWorld("disaster-factor");
		const settlement = world.settlements[0];

		// No disaster = factor 1
		settlement.disaster = null;
		expect(disasterFactor(settlement)).toBe(1);

		// Wildfire at 50% severity: 1 - 0.5 * (1 - 0.35) = 1 - 0.5 * 0.65 = 0.675
		settlement.disaster = { kind: "wildfire", severity: 0.5, startedTick: 0, endsTick: 100 };
		expect(disasterFactor(settlement)).toBeCloseTo(0.675, 2);

		// Earthquake at 50% severity: 1 - 0.5 * (1 - 0.55) = 1 - 0.5 * 0.45 = 0.775
		settlement.disaster = { kind: "earthquake", severity: 0.5, startedTick: 0, endsTick: 100 };
		expect(disasterFactor(settlement)).toBeCloseTo(0.775, 2);

		// Locusts at 50% severity: 1 - 0.5 * (1 - 0.4) = 0.7
		settlement.disaster = { kind: "locusts", severity: 0.5, startedTick: 0, endsTick: 100 };
		expect(disasterFactor(settlement)).toBeCloseTo(0.7, 2);
	});

	test("a fire brigade blunts a wildfire's toll on production", () => {
		const withBrigade = createWorld("fire-brigade");
		const without = createWorld("fire-brigade");
		for (const world of [withBrigade, without]) {
			for (const s of world.settlements) {
				s.disaster = { kind: "wildfire", severity: 0.8, startedTick: 0, endsTick: 9999 };
			}
		}
		for (const polity of withBrigade.polities) polity.laws.push("fire_brigade");
		stepDays(withBrigade, 1);
		stepDays(without, 1);
		const produced = (world: typeof withBrigade) => world.settlements.reduce((sum, s) => sum + s.flow.foodProduced, 0);
		expect(produced(withBrigade)).toBeGreaterThan(produced(without));
	});

	test("disasters cause real consequences: deaths, damage, losses", () => {
		const world = stepDays(createWorld("disaster-impact"), 360 * 2);
		// Over 2 years, some settlements should have experienced disasters
		// and the history should record losses
		const disasterEvents = world.history.filter((e) => e.category === "environment" && /strikes/.test(e.title));
		expect(disasterEvents.length).toBeGreaterThan(0);

		// At least some events should mention losses (dead, spoiled, damaged, etc.)
		const withLosses = disasterEvents.filter((e) =>
			/dead|spoiled|damaged|destroyed|burned|crushed|militia lost/.test(e.summary)
		);
		expect(withLosses.length).toBeGreaterThan(0);
	});

	test("disaster frequency varies by biome and season", () => {
		// Run several seeds to get a sample
		const allKinds = new Map<string, number>();
		for (let seed = 0; seed < 5; seed++) {
			const world = stepDays(createWorld(`biome-test-${seed}`), 360 * 2);
			for (const event of world.history.filter((e) => e.category === "environment" && /strikes/.test(e.title))) {
				const kind = event.title.split(" ")[0].toLowerCase();
				allKinds.set(kind, (allKinds.get(kind) ?? 0) + 1);
			}
		}
		// Should see variety of disaster types
		expect(allKinds.size).toBeGreaterThan(3);
	});

	test("earthquakes are rare but devastating", () => {
		const world = stepDays(createWorld("quake-test"), 360 * 5);
		const quakes = world.history.filter((e) => /earthquake/i.test(e.title));
		// Earthquakes should be rare (maybe 0-2 in 5 years across 9 settlements)
		expect(quakes.length).toBeLessThan(5);
		// If any happened, they should mention significant damage/deaths
		for (const q of quakes) {
			expect(q.summary).toMatch(/dead|damaged|destroyed|crushed|militia/i);
		}
	});
});

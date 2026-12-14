import { describe, expect, test } from "bun:test";
import { createWorld } from "./world";
import { findMinister, seniorLeaders } from "./derived";
import { stepDays } from "./engine";

describe("senior political leaders", () => {
	test("every polity has a living president and a deduped cabinet", () => {
		const world = createWorld("leaders-seed");
		const leaders = seniorLeaders(world);
		for (const polity of world.polities) {
			const mine = leaders.filter((l) => l.polity.id === polity.id);
			const president = mine.find((l) => l.office === "president");
			expect(president).toBeDefined();
			expect(president!.person.alive).toBe(true);
			expect(president!.person.id).toBe(polity.rulerId!);
			// No person holds two offices in the roster.
			const ids = mine.map((l) => l.person.id);
			expect(new Set(ids).size).toBe(ids.length);
			// Ministers are the same people the law automation would name.
			for (const leader of mine.filter((l) => l.office === "minister")) {
				expect(findMinister(world, polity, leader.ministry!)?.id).toBe(leader.person.id);
			}
		}
	});

	test("roster is deterministic and survives months of simulation", () => {
		const a = seniorLeaders(stepDays(createWorld("leaders-seed"), 180));
		const b = seniorLeaders(stepDays(createWorld("leaders-seed"), 180));
		expect(a.map((l) => `${l.title}:${l.person.name}`)).toEqual(b.map((l) => `${l.title}:${l.person.name}`));
		for (const leader of a) expect(leader.person.alive).toBe(true);
	});
});

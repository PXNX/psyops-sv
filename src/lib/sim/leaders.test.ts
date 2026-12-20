import { describe, expect, test } from "@rstest/core";
import { createWorld } from "./world";
import { findMinister, MINISTRY_ORDER, seniorLeaders } from "./derived";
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
			// Every ministry is filled exactly once (next-best person when the
			// first choice already holds an earlier office).
			const ministries = mine.filter((l) => l.office === "minister").map((l) => l.ministry);
			expect(new Set(ministries).size).toBe(MINISTRY_ORDER.length);
			expect(ministries.toSorted()).toEqual([...MINISTRY_ORDER].toSorted());
			// The first-assigned minister is the same person the law
			// automation would name with no exclusions.
			const first = mine.find((l) => l.ministry === MINISTRY_ORDER[0]);
			expect(first!.person.id).toBe(findMinister(world, polity, MINISTRY_ORDER[0])!.id);
		}
	});

	test("roster is deterministic and survives months of simulation", () => {
		const a = seniorLeaders(stepDays(createWorld("leaders-seed"), 180));
		const b = seniorLeaders(stepDays(createWorld("leaders-seed"), 180));
		expect(a.map((l) => `${l.title}:${l.person.name}`)).toEqual(b.map((l) => `${l.title}:${l.person.name}`));
		for (const leader of a) expect(leader.person.alive).toBe(true);
	});
});

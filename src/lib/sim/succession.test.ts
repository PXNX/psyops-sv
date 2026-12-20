import { describe, expect, test } from "@rstest/core";
import { createWorld } from "./world";
import { killNotable } from "./helpers";
import { seniorLeaders } from "./derived";
import { stepDays } from "./engine";

describe("oligarch succession", () => {
	test("an heir takes up the estate instead of scattering it", () => {
		const world = createWorld("succession");
		const living = () => world.people.filter((p) => p.alive && p.isOligarch).length;
		const before = living();
		const oligarch = world.people.find((p) => p.alive && p.isOligarch && p.estate)!;
		killNotable(world, oligarch, "test fever");
		expect(oligarch.alive).toBe(false);

		const event = world.history.at(-1)!;
		expect(event.title).toContain("inherits the estate");
		const heir = world.people.find((p) => p.id === event.personId)!;
		expect(heir.isOligarch).toBe(true);
		expect(heir.role).toBe("oligarch");
		expect(heir.estate?.land).toBeGreaterThan(0);
		// One oligarch died and one heir was raised: the bench keeps its size.
		expect(living()).toBe(before);
	});

	test("succession is deterministic from the seed", () => {
		const a = createWorld("same-seed");
		const b = createWorld("same-seed");
		const oligarchA = a.people.find((p) => p.alive && p.isOligarch)!;
		const oligarchB = b.people.find((p) => p.id === oligarchA.id)!;
		killNotable(a, oligarchA, "test");
		killNotable(b, oligarchB, "test");
		expect(a.history.at(-1)?.personId).toBe(b.history.at(-1)?.personId);
	});

	test("a polity stripped of its towns loses its president", () => {
		const world = createWorld("stateless");
		const polity = world.polities[0];
		const other = world.polities[1];
		for (const settlement of world.settlements.filter((s) => s.polityId === polity.id)) {
			settlement.polityId = other.id;
		}
		stepDays(world, 30);
		expect(polity.rulerId).toBeNull();
		const presidents = seniorLeaders(world).filter((l) => l.office === "president");
		expect(presidents.some((l) => l.polity.id === polity.id)).toBe(false);
	});
});

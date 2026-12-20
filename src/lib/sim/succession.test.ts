import { describe, expect, test } from "@rstest/core";
import { createWorld } from "./world";
import { killNotable } from "./helpers";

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
});

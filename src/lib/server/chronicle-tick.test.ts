import { afterAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { serializeWorld, stepDays } from "#lib/sim";
import { createWorld } from "#lib/sim/world.js";
import { createMockDb } from "./mock-db";
import { chronicleWorlds } from "./schema-chronicle";
import { tickAllWorldsOnce } from "./worlds";

const handle = await createMockDb({ seed: false });

afterAll(async () => {
	await handle.close();
});

describe("chronicle daily tick", () => {
	test("advances a stale world by one day, exactly once per UTC day", async () => {
		const world = stepDays(createWorld("tick-seed"), 5);
		const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000);
		await handle.db.insert(chronicleWorlds).values({
			seed: "tick-seed",
			tick: world.tick,
			state: serializeWorld(world),
			updatedAt: twoDaysAgo
		});

		const first = await tickAllWorldsOnce(handle.db);
		expect(first).toEqual({ ticked: 1, alreadyTicked: 0, failures: 0 });

		const [row] = await handle.db.select().from(chronicleWorlds).where(eq(chronicleWorlds.seed, "tick-seed"));
		expect(row.tick).toBe(6);

		const second = await tickAllWorldsOnce(handle.db);
		expect(second).toEqual({ ticked: 0, alreadyTicked: 1, failures: 0 });

		const [again] = await handle.db.select().from(chronicleWorlds).where(eq(chronicleWorlds.seed, "tick-seed"));
		expect(again.tick).toBe(6);
	});
});

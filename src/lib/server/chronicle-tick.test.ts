import { afterAll, describe, expect, test } from "@rstest/core";
import { eq } from "drizzle-orm";
import { serializeWorld, stepDays } from "#lib/sim";
import { createWorld } from "#lib/sim/world.js";
import { createMockDb } from "./mock-db";
import { chronicleWorlds } from "./schema-chronicle";
import { tickAllWorldsOnce, WORLD_TICK_INTERVAL_MS } from "./worlds";

const handle = await createMockDb({ seed: false });

afterAll(async () => {
	await handle.close();
});

describe("chronicle background tick", () => {
	test("paces one simulation day per real hour: a season every 90 hours", () => {
		expect(WORLD_TICK_INTERVAL_MS).toBe(60 * 60_000);
		// 90 days per season at one day per hour.
		expect((WORLD_TICK_INTERVAL_MS * 90) / 3_600_000).toBe(90);
	});

	test("advances an idle world by one day, at most once per interval", async () => {
		const now = new Date();
		const world = stepDays(createWorld("tick-seed"), 5);
		const inserted = await handle.db
			.insert(chronicleWorlds)
			.values({
				seed: "tick-seed",
				tick: world.tick,
				state: serializeWorld(world),
				// Saved five minutes ago: someone may still be playing.
				updatedAt: new Date(now.getTime() - 5 * 60_000)
			})
			.returning();
		expect(inserted[0]?.seed).toBe("tick-seed");

		const fresh = await tickAllWorldsOnce(handle.db, now);
		expect(fresh).toEqual({ ticked: 0, alreadyTicked: 1, failures: 0 });

		// Idle for longer than the interval: one day passes.
		await handle.db
			.update(chronicleWorlds)
			.set({ updatedAt: new Date(now.getTime() - WORLD_TICK_INTERVAL_MS - 60_000) })
			.where(eq(chronicleWorlds.seed, "tick-seed"));

		const first = await tickAllWorldsOnce(handle.db, now);
		expect(first).toEqual({ ticked: 1, alreadyTicked: 0, failures: 0 });

		const [row] = await handle.db.select().from(chronicleWorlds).where(eq(chronicleWorlds.seed, "tick-seed"));
		expect(row.tick).toBe(6);

		const second = await tickAllWorldsOnce(handle.db, now);
		expect(second).toEqual({ ticked: 0, alreadyTicked: 1, failures: 0 });

		const [again] = await handle.db.select().from(chronicleWorlds).where(eq(chronicleWorlds.seed, "tick-seed"));
		expect(again.tick).toBe(6);
	});
});

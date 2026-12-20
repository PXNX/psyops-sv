import { afterAll, describe, expect, test } from "@rstest/core";
import { eq } from "drizzle-orm";
import { applyPlayerAction, createWorld, joinWorld, serializeWorld, stepDays } from "#lib/sim";
import { createMockDb } from "./mock-db";
import { chronicleWorlds } from "./schema-chronicle";
import { getWorld, mutateWorld, putWorld } from "./worlds";

const handle = await createMockDb({ seed: false });

afterAll(async () => {
	await handle.close();
});

async function store(seed: string) {
	const world = createWorld(seed);
	await handle.db.insert(chronicleWorlds).values({ seed, tick: world.tick, state: serializeWorld(world) });
}

describe("shared world storage", () => {
	test("a join marks the world shared and bumps the revision", async () => {
		await store("shared-join");
		const outcome = await mutateWorld(handle.db, "shared-join", (world) =>
			joinWorld(world, { accountId: "user-1", name: "Mara Vey", settlementId: world.settlements[0].id })
		);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.ok).toBe(true);
		const row = await getWorld(handle.db, "shared-join");
		expect(row?.shared).toBe(true);
		expect(row?.revision).toBe(1);
	});

	test("orders mutate the stored world under the lock", async () => {
		await store("shared-orders");
		await mutateWorld(handle.db, "shared-orders", (world) =>
			joinWorld(world, { accountId: "user-1", name: "Mara Vey", settlementId: world.settlements[0].id })
		);
		const outcome = await mutateWorld(handle.db, "shared-orders", (world) =>
			applyPlayerAction(world, "user-1", { kind: "estate", action: "fund_militia" })
		);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.ok).toBe(true);
		const row = await getWorld(handle.db, "shared-orders");
		expect(row?.revision).toBe(2);
	});

	test("putWorld never clears the shared flag (the route reads it to refuse saves)", async () => {
		await store("shared-guard");
		await mutateWorld(handle.db, "shared-guard", (world) =>
			joinWorld(world, { accountId: "user-1", name: "Mara Vey", settlementId: world.settlements[0].id })
		);
		const fresh = createWorld("shared-guard");
		await putWorld(handle.db, "shared-guard", fresh.tick, serializeWorld(fresh));
		const row = await getWorld(handle.db, "shared-guard");
		expect(row?.shared).toBe(true);
	});

	test("putWorld bumps the revision of an unshared row", async () => {
		await store("solo-save");
		const world = stepDays(createWorld("solo-save"), 5);
		await putWorld(handle.db, "solo-save", world.tick, serializeWorld(world));
		const row = await getWorld(handle.db, "solo-save");
		expect(row?.revision).toBe(1);
		expect(row?.shared).toBe(false);
		expect(row?.tick).toBe(5);
		await putWorld(handle.db, "solo-save", world.tick, serializeWorld(world));
		expect((await getWorld(handle.db, "solo-save"))?.revision).toBe(2);
	});

	test("a missing world fails cleanly", async () => {
		const outcome = await mutateWorld(handle.db, "no-such-world", (world) => world.tick);
		expect(outcome).toEqual({ ok: false, reason: "missing" });
	});

	test("the row keeps the shared flag when the last seat leaves", async () => {
		await store("shared-leave");
		await mutateWorld(handle.db, "shared-leave", (world) =>
			joinWorld(world, { accountId: "user-1", name: "Mara Vey", settlementId: world.settlements[0].id })
		);
		await mutateWorld(handle.db, "shared-leave", (world) => {
			world.players = [];
			return true;
		});
		const [row] = await handle.db.select().from(chronicleWorlds).where(eq(chronicleWorlds.seed, "shared-leave"));
		expect(row.shared).toBe(false);
	});
});

// src/lib/server/__tests__/field-events.integration.test.ts
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { accounts, userProfiles, userWallets } from "../schema";
import { getPendingEvent, resolveFieldEvent, rollFieldEventFor } from "../service/field-events";

describe("field events", () => {
	let handle: MockDbHandle;

	beforeAll(async () => {
		handle = await createMockDb();
		await handle.db.insert(accounts).values([
			{ id: "event-user", email: "event@example.com" },
			{ id: "system", email: "system@example.com" }
		]);
		await handle.db.insert(userProfiles).values({ accountId: "event-user", name: "Event Test", karma: 10 });
		await handle.db.insert(userWallets).values({ userId: "event-user", balance: 1000 });
	}, 900_000);

	afterAll(async () => {
		await handle?.close();
	});

	it("offers one event and does not stack another while it is pending", async () => {
		const offered = await rollFieldEventFor("event-user", handle.db, () => 0);
		expect(offered).not.toBeNull();
		expect(await rollFieldEventFor("event-user", handle.db, () => 0)).toBeNull();
		expect((await getPendingEvent("event-user", handle.db))?.id).toBe(offered!.id);
	});

	it("applies a choice's effect once and closes the event", async () => {
		const pending = (await getPendingEvent("event-user", handle.db))!;
		const costing = pending.choices.find((c) => c.effect?.kind === "currency" && c.effect.amount < 0);
		if (costing) {
			const result = await resolveFieldEvent("event-user", pending.id, costing.id, handle.db);
			expect(result.success).toBe(true);
			const [wallet] = await handle.db.select().from(userWallets).where(eq(userWallets.userId, "event-user"));
			expect(wallet.balance).toBe(1000 + costing.effect!.amount);
		} else {
			const result = await resolveFieldEvent("event-user", pending.id, pending.choices[0].id, handle.db);
			expect(result.success).toBe(true);
		}
		expect(await getPendingEvent("event-user", handle.db)).toBeNull();
		expect((await resolveFieldEvent("event-user", pending.id, pending.choices[0].id, handle.db)).success).toBe(false);
	});
});

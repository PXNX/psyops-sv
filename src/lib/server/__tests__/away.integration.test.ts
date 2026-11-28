// src/lib/server/__tests__/away.integration.test.ts
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { accounts, awayDigests, inboxMessages, userProfiles } from "../schema";
import { recordActivity } from "../service/aide";
import { deliverAwayDigest, getAwayStatus, runAwayCaretaker, runAwayMode, setAwayMode } from "../service/away";

describe("away mode", () => {
	let handle: MockDbHandle;
	const now = new Date();
	// Activity rows use the database clock; give it a little slack.
	const later = new Date(now.getTime() + 60_000);

	beforeAll(async () => {
		handle = await createMockDb({ seed: false });
		await handle.db.insert(accounts).values([
			{ id: "away-user", email: "away@example.com" },
			{ id: "system", email: "system@example.com" }
		]);
		await handle.db.insert(userProfiles).values({
			accountId: "away-user",
			name: "Away Test",
			lastSeenAt: new Date(now.getTime() - 2 * 86_400_000),
			awayUntil: new Date(now.getTime() + 7 * 86_400_000)
		});
	}, 900_000);

	afterAll(async () => {
		await handle?.close();
	});

	it("enables and reads away mode", async () => {
		const status = await setAwayMode("away-user", 7, handle.db, now);
		expect(status.active).toBe(true);
		expect(status.until).toBe(new Date(now.getTime() + 7 * 86_400_000).toISOString());
		expect((await getAwayStatus("away-user", handle.db)).active).toBe(true);
	});

	it("caretaker does nothing harmful with an empty queue", async () => {
		const result = await runAwayCaretaker("away-user", handle.db, now);
		expect(result.trainings).toBe(0);
		expect(result.production).toBeNull();
	});

	it("delivers one digest and clears away mode", async () => {
		await recordActivity("away-user", "wage", "Collected wages while away.", handle.db);
		await handle.db.insert(inboxMessages).values({
			recipientId: "away-user",
			senderId: "system",
			messageType: "system",
			subject: "A dispatch",
			content: "Hello."
		});

		expect(await deliverAwayDigest("away-user", handle.db, later)).toBe(true);
		const [digest] = await handle.db.select().from(awayDigests).where(eq(awayDigests.userId, "away-user"));
		expect(digest.details.activities).toBeGreaterThan(0);
		expect(digest.details.messages).toBe(1);
		expect(digest.details.highlights.length).toBeGreaterThan(0);
		expect((await getAwayStatus("away-user", handle.db)).active).toBe(false);
		expect(await deliverAwayDigest("away-user", handle.db, now)).toBe(false);
	});

	it("cron processes away and returned players together", async () => {
		await setAwayMode("away-user", 1, handle.db, now);
		const result = await runAwayMode(handle.db, new Date(now.getTime() + 2 * 86_400_000));
		expect(result.delivered).toBe(1);
	});
});

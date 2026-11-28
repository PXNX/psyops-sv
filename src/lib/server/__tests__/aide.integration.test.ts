// src/lib/server/__tests__/aide.integration.test.ts
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { accounts, articles, inboxMessages, userProfiles } from "../schema";
import { getAideBriefing, markAideSeen, recordActivity } from "../service/aide";

describe("aide-de-camp briefing", () => {
	let handle: MockDbHandle;

	beforeAll(async () => {
		handle = await createMockDb({ seed: false });
		await handle.db.insert(accounts).values([
			{ id: "aide-user", email: "aide@example.com" },
			{ id: "system", email: "system@example.com" }
		]);
		await handle.db.insert(userProfiles).values({ accountId: "aide-user", name: "Aide Test" });
	}, 900_000);

	afterAll(async () => {
		await handle?.close();
	});

	it("summarises activity from the shared log, inbox and posts", async () => {
		await recordActivity("aide-user", "wage", "Collected your factory wages.", handle.db);
		await recordActivity("aide-user", "training", "Started training the 1st Infantry Battalion.", handle.db);
		await handle.db.insert(inboxMessages).values({
			recipientId: "aide-user",
			senderId: "system",
			messageType: "system",
			subject: "A dispatch",
			content: "Something happened."
		});
		await handle.db.insert(articles).values({
			title: "A dispatch",
			content: "The world only knows what you print.",
			authorId: "aide-user"
		});

		const briefing = await getAideBriefing("aide-user", handle.db);
		expect(briefing.away.total).toBe(4);
		expect(briefing.away.messages).toBe(1);
		expect(briefing.away.posts).toBe(1);
		expect(briefing.away.entries.map((e) => e.summary)).toContain("Collected your factory wages.");
		expect(briefing.suggestions.length).toBeGreaterThan(0);
	});

	it("clears the away digest once the briefing is dismissed", async () => {
		await markAideSeen("aide-user", handle.db);
		const briefing = await getAideBriefing("aide-user", handle.db);
		expect(briefing.away.total).toBe(0);
		expect(briefing.away.entries).toEqual([]);
	});
});

// src/lib/server/__tests__/inbox-center.integration.test.ts
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { accounts, inboxMessages } from "../schema";
import { loadInboxMessages, markAllInboxRead, markInboxRead } from "../services/messaging/inbox-center";

describe("inbox centre queries", () => {
	let handle: MockDbHandle;
	let idBySubject: Record<string, number>;

	beforeAll(async () => {
		handle = await createMockDb({ seed: false });
		await handle.db.insert(accounts).values([
			{ id: "inbox-a", email: "inbox-a@example.com" },
			{ id: "inbox-b", email: "inbox-b@example.com" },
			{ id: "inbox-sender", email: "inbox-sender@example.com" }
		]);
		const rows = await handle.db
			.insert(inboxMessages)
			.values([
				{
					recipientId: "inbox-a",
					senderId: "inbox-sender",
					messageType: "system",
					subject: "A system notice",
					content: "Wages have been paid.",
					sentAt: new Date("2026-12-18T10:00:00Z")
				},
				{
					recipientId: "inbox-a",
					senderId: "inbox-sender",
					messageType: "medal_award",
					subject: "A medal",
					content: "Congratulations.",
					isRead: true,
					sentAt: new Date("2026-12-19T10:00:00Z")
				},
				{
					recipientId: "inbox-a",
					senderId: "inbox-sender",
					messageType: "moderation",
					subject: "A moderation note",
					content: "Please read the rules.",
					sentAt: new Date("2026-12-20T10:00:00Z")
				},
				{
					recipientId: "inbox-b",
					senderId: "inbox-sender",
					messageType: "system",
					subject: "Someone else's notice",
					content: "Not yours.",
					sentAt: new Date("2026-12-20T11:00:00Z")
				}
			])
			.returning({ id: inboxMessages.id, subject: inboxMessages.subject });
		idBySubject = Object.fromEntries(rows.map((row) => [row.subject, row.id]));
	}, 900_000);

	afterAll(async () => {
		await handle?.close();
	});

	it("loads one recipient's messages newest first with whole-inbox counts", async () => {
		const inbox = await loadInboxMessages(handle.db, "inbox-a", "all");

		expect(inbox.messages.map((m) => m.subject)).toEqual(["A moderation note", "A medal", "A system notice"]);
		expect(inbox.counts.all).toBe(3);
		expect(inbox.counts.unread).toBe(2);
		expect(inbox.counts.byKind.system).toBe(1);
		expect(inbox.counts.byKind.medal_award).toBe(1);
		expect(inbox.counts.byKind.moderation).toBe(1);
		expect(inbox.counts.unreadByKind.system).toBe(1);
		expect(inbox.truncated).toBe(false);
	});

	it("filters by kind while keeping the counts global", async () => {
		const inbox = await loadInboxMessages(handle.db, "inbox-a", "moderation");

		expect(inbox.messages.map((m) => m.subject)).toEqual(["A moderation note"]);
		expect(inbox.counts.all).toBe(3);
		expect(inbox.counts.unread).toBe(2);
	});

	it("filters to unread only", async () => {
		const inbox = await loadInboxMessages(handle.db, "inbox-a", "all", true);

		expect(inbox.messages).toHaveLength(2);
		expect(inbox.messages.every((m) => !m.isRead)).toBe(true);
	});

	it("marks single messages read, never another recipient's", async () => {
		expect(await markInboxRead(handle.db, "inbox-a", [idBySubject["Someone else's notice"]])).toBe(0);
		expect((await loadInboxMessages(handle.db, "inbox-b", "all")).counts.unread).toBe(1);

		expect(await markInboxRead(handle.db, "inbox-a", [idBySubject["A system notice"]])).toBe(1);
		expect((await loadInboxMessages(handle.db, "inbox-a", "all")).counts.unread).toBe(1);
	});

	it("marks every unread message of one recipient read", async () => {
		expect(await markAllInboxRead(handle.db, "inbox-a")).toBe(1);
		expect((await loadInboxMessages(handle.db, "inbox-a", "all")).counts.unread).toBe(0);
		// The other recipient's unread message is untouched.
		expect((await loadInboxMessages(handle.db, "inbox-b", "all")).counts.unread).toBe(1);
	});
});

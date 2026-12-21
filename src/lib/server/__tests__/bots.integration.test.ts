// Bot residents against a real (in-memory) Postgres: pacing, voice and the
// per-run cap that keeps the global chat lively without flooding it.
import { afterAll, beforeEach, describe, expect, test } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb } from "../mock-db";
import { accounts, articles, botProfiles, chatMessages, journalists, newspapers, userProfiles } from "../schema";
import { BOT_MESSAGES_PER_RUN, runBotActivity } from "../services/bots";

const handle = await createMockDb({ seed: false });

afterAll(async () => {
	await handle.close();
});

const HOUR = 3_600_000;
const now = new Date("2026-12-21T12:00:00Z");

async function bot(id: string, persona: string, lastActedAt: Date) {
	await handle.db
		.insert(accounts)
		.values({ id, email: `${id}@example.com` })
		.onConflictDoNothing();
	await handle.db
		.insert(userProfiles)
		.values({ accountId: id, name: `Name ${id}` })
		.onConflictDoNothing();
	await handle.db.insert(botProfiles).values({ accountId: id, persona, lastActedAt });
}

beforeEach(async () => {
	await handle.db.delete(chatMessages);
	await handle.db.delete(botProfiles);
});

describe("bot activity", () => {
	test("a due bot speaks once, then keeps quiet until its cadence passes", async () => {
		await bot("bot-merchant", "merchant", new Date(now.getTime() - 24 * HOUR));
		const first = await runBotActivity(handle.db, { now, rng: () => 0 });
		expect(first.spoken).toBe(1);

		const messages = await handle.db.select().from(chatMessages).where(eq(chatMessages.senderId, "bot-merchant"));
		expect(messages).toHaveLength(1);
		expect(messages[0]!.messageType).toBe("global");
		expect(messages[0]!.content).not.toContain("{");

		// Acting marks the bot as seen, so presence is not stuck offline.
		const [profile] = await handle.db.select().from(userProfiles).where(eq(userProfiles.accountId, "bot-merchant"));
		expect(profile!.lastSeenAt?.getTime()).toBe(now.getTime());

		// Same hour again: the cadence has not passed.
		const second = await runBotActivity(handle.db, { now, rng: () => 0 });
		expect(second.spoken).toBe(0);
	});

	test("a bot that is not due yet stays quiet", async () => {
		await bot("bot-hermit", "hermit", new Date(now.getTime() - HOUR));
		const result = await runBotActivity(handle.db, { now, rng: () => 0 });
		expect(result).toEqual({ spoken: 0, dispatched: 0, quiet: 1 });
	});

	test("a due bot may still choose silence", async () => {
		await bot("bot-fen", "hermit", new Date(now.getTime() - 48 * HOUR));
		const result = await runBotActivity(handle.db, { now, rng: () => 0.99 });
		expect(result).toEqual({ spoken: 0, dispatched: 0, quiet: 1 });
	});

	test("a bot with a newspaper writes dispatches as well as chatting", async () => {
		const [paper] = await handle.db.insert(newspapers).values({ name: "Bot Gazette" }).returning();
		await bot("bot-quill", "chronicler", new Date(now.getTime() - 48 * HOUR));
		await handle.db.insert(journalists).values({ userId: "bot-quill", newspaperId: paper!.id, rank: "author" });

		const result = await runBotActivity(handle.db, { now, rng: () => 0 });
		expect(result).toEqual({ spoken: 0, dispatched: 1, quiet: 0 });

		const rows = await handle.db.select().from(articles).where(eq(articles.authorId, "bot-quill"));
		expect(rows).toHaveLength(1);
		expect(rows[0]!.newspaperId).toBe(paper!.id);
		expect(rows[0]!.title.length).toBeLessThanOrEqual(40);
		expect(rows[0]!.content).not.toContain("{");
	});

	test("one run never posts more than the cap", async () => {
		for (let i = 0; i < 5; i++) {
			await bot(`bot-cap-${i}`, "firebrand", new Date(now.getTime() - 48 * HOUR));
		}
		const result = await runBotActivity(handle.db, { now, rng: () => 0 });
		expect(result.spoken).toBe(BOT_MESSAGES_PER_RUN);
		expect(result.quiet).toBe(5 - BOT_MESSAGES_PER_RUN);
		expect(await handle.db.select().from(chatMessages)).toHaveLength(BOT_MESSAGES_PER_RUN);
	});
});

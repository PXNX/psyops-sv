// src/lib/server/services/bots.ts
// Bot residents: the simulation's own players, with a personality each.
//
// The bots are ordinary accounts (profile, wallet, chat identity) marked by a
// bot_profiles row. This service is their brain: when the activity cron runs,
// every bot whose cadence elapsed may speak in the global chat, in the voice of
// its persona and about names that actually exist in the world. Pacing lives in
// the personas (cadenceHours, chattiness) and one run never posts more than
// BOT_MESSAGES_PER_RUN messages, so bots add life without flooding it.
import { eq, isNull } from "drizzle-orm";
import {
	BOT_PERSONAS,
	botSpeaksNow,
	composeBotLine,
	composeDispatch,
	type BotDigest,
	type BotPersonaId
} from "#lib/config/index.js";
import { SeededRng } from "#lib/sim";
import type { Database } from "../db";
import {
	articles,
	botProfiles,
	chatMessages,
	journalists,
	politicalParties,
	presidents,
	states,
	userProfiles
} from "../schema";

/** Most bot messages one run may add, however many bots are due. */
export const BOT_MESSAGES_PER_RUN = 3;

export interface BotActivityResult {
	/** Chat messages written this run. */
	spoken: number;
	/** Newspaper dispatches written this run. */
	dispatched: number;
	/** Bots that were due but chose not to act, or were capped out. */
	quiet: number;
}

/** Deterministic stream from the clock, so a run is reproducible from its time. */
function seededFrom(now: Date): () => number {
	const stream = new SeededRng(`bot-activity:${now.toISOString()}`);
	return () => stream.next();
}

/** Names the bots may mention: real places, players, rulers and parties. */
async function worldDigest(db: Database): Promise<BotDigest> {
	const [placeRows, playerRows, rulerRows, partyRows] = await Promise.all([
		db.select({ name: states.name }).from(states).limit(24),
		db
			.select({ name: userProfiles.name })
			.from(userProfiles)
			.leftJoin(botProfiles, eq(botProfiles.accountId, userProfiles.accountId))
			.where(isNull(botProfiles.accountId))
			.limit(24),
		db
			.select({ name: userProfiles.name })
			.from(presidents)
			.innerJoin(userProfiles, eq(userProfiles.accountId, presidents.userId))
			.limit(12),
		db.select({ abbreviation: politicalParties.abbreviation }).from(politicalParties).limit(12)
	]);
	return {
		places: placeRows.map((row) => row.name),
		players: playerRows.map((row) => row.name).filter(Boolean),
		rulers: rulerRows.map((row) => row.name).filter(Boolean),
		parties: partyRows.map((row) => row.abbreviation).filter((abbr): abbr is string => !!abbr)
	};
}

/**
 * Let due bots act. Returns how many spoke and how many stayed quiet, so the
 * cron response shows the world breathing (or resting) without polling.
 */
export async function runBotActivity(
	db: Database,
	opts: { now?: Date; rng?: () => number } = {}
): Promise<BotActivityResult> {
	const now = opts.now ?? new Date();
	const draw = opts.rng ?? seededFrom(now);
	const bots = await db
		.select({
			accountId: botProfiles.accountId,
			persona: botProfiles.persona,
			lastActedAt: botProfiles.lastActedAt,
			// A bot with a newspaper writes dispatches as well as chatting.
			newspaperId: journalists.newspaperId
		})
		.from(botProfiles)
		.leftJoin(journalists, eq(journalists.userId, botProfiles.accountId));
	if (bots.length === 0) return { spoken: 0, dispatched: 0, quiet: 0 };
	const digest = await worldDigest(db);
	let spoken = 0;
	let dispatched = 0;
	let quiet = 0;
	for (const bot of bots) {
		const persona = BOT_PERSONAS[bot.persona as BotPersonaId];
		if (!persona) continue;
		const due = now.getTime() - bot.lastActedAt.getTime() >= persona.cadenceHours * 3_600_000;
		if (!botSpeaksNow(persona, due, draw()) || spoken + dispatched >= BOT_MESSAGES_PER_RUN) {
			quiet++;
			continue;
		}
		if (bot.newspaperId && draw() < persona.dispatchChance) {
			const dispatch = composeDispatch(persona, digest, draw);
			await db.insert(articles).values({
				title: dispatch.title,
				content: dispatch.body,
				authorId: bot.accountId,
				newspaperId: bot.newspaperId
			});
			dispatched++;
		} else {
			await db.insert(chatMessages).values({
				senderId: bot.accountId,
				messageType: "global",
				content: composeBotLine(persona, digest, draw)
			});
			spoken++;
		}
		// Acting is also being seen: the chat's presence and "last seen" read
		// the profile, and a bot that just spoke should not look offline.
		await db.update(botProfiles).set({ lastActedAt: now }).where(eq(botProfiles.accountId, bot.accountId));
		await db.update(userProfiles).set({ lastSeenAt: now }).where(eq(userProfiles.accountId, bot.accountId));
	}
	return { spoken, dispatched, quiet };
}

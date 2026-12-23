// src/lib/server/services/content/reactions.ts
// Reactions on messages, articles, battles and the rest. One row per player,
// subject and kind, so pressing the same reaction again takes it back.
import { and, count, eq, inArray } from "drizzle-orm";
import { fitsSubject, liveTopic, parseReactionSubject, type ReactionTally } from "#lib/config/index.js";
import type { Database } from "#lib/server/db.js";
import {
	articles,
	battles,
	blocs,
	chatMessages,
	parliamentaryProposals,
	partyMembers,
	states,
	wars
} from "#lib/server/schema.js";
import { duels, liveEvents, liveReactions } from "#lib/server/schema-play.js";
import { publish } from "#lib/server/live/publish.js";

/** Reactions on many subjects at once; every subject gets an entry. */
export async function reactionsFor(
	db: Database,
	subjects: string[],
	accountId: string | null
): Promise<Record<string, ReactionTally>> {
	const result: Record<string, ReactionTally> = {};
	for (const subject of subjects) result[subject] = { counts: {}, mine: [] };
	if (subjects.length === 0) return result;
	try {
		const [tallies, mine] = await Promise.all([
			db
				.select({ subject: liveReactions.subject, kind: liveReactions.kind, value: count() })
				.from(liveReactions)
				.where(inArray(liveReactions.subject, subjects))
				.groupBy(liveReactions.subject, liveReactions.kind),
			accountId
				? db
						.select({ subject: liveReactions.subject, kind: liveReactions.kind })
						.from(liveReactions)
						.where(and(inArray(liveReactions.subject, subjects), eq(liveReactions.accountId, accountId)))
				: Promise.resolve([])
		]);
		for (const row of tallies) result[row.subject]!.counts[row.kind] = Number(row.value);
		for (const row of mine) result[row.subject]!.mine.push(row.kind);
	} catch (err) {
		// A page is worth showing without its reactions.
		console.warn("[reactions] could not load:", err instanceof Error ? err.message : err);
	}
	return result;
}

/** Where a reaction is announced, or null when this player may not see the subject. */
async function announceTopic(db: Database, subject: string, accountId: string): Promise<string[] | null> {
	const parsed = parseReactionSubject(subject);
	if (!parsed) return null;
	const { kind, id } = parsed;
	if (kind === "chat") {
		const [message] = await db.select().from(chatMessages).where(eq(chatMessages.id, id)).limit(1);
		if (!message || message.isDeleted) return null;
		if (message.messageType === "global") return [liveTopic.globalChat];
		if (message.messageType === "party" && message.partyId) {
			const [member] = await db
				.select({ id: partyMembers.partyId })
				.from(partyMembers)
				.where(and(eq(partyMembers.userId, accountId), eq(partyMembers.partyId, message.partyId)))
				.limit(1);
			return member ? [liveTopic.partyChat(message.partyId)] : null;
		}
		if (message.messageType === "direct" && message.recipientId) {
			const pair = [message.senderId, message.recipientId];
			return pair.includes(accountId) ? pair.map(liveTopic.user) : null;
		}
		return null;
	}
	if (kind === "article") {
		const [row] = await db.select({ id: articles.id }).from(articles).where(eq(articles.id, id)).limit(1);
		return row ? [liveTopic.article(id)] : null;
	}
	if (kind === "battle") {
		const [row] = await db.select({ id: battles.id }).from(battles).where(eq(battles.id, id)).limit(1);
		return row ? [liveTopic.battle(id)] : null;
	}
	if (kind === "war") {
		const [row] = await db.select({ id: wars.id }).from(wars).where(eq(wars.id, id)).limit(1);
		return row ? [liveTopic.war(id)] : null;
	}
	if (kind === "duel") {
		const [row] = await db.select({ id: duels.id }).from(duels).where(eq(duels.id, id)).limit(1);
		return row ? [liveTopic.duel(id)] : null;
	}
	if (kind === "proposal") {
		const [row] = await db
			.select({ stateId: parliamentaryProposals.stateId })
			.from(parliamentaryProposals)
			.where(eq(parliamentaryProposals.id, id))
			.limit(1);
		return row ? [liveTopic.state(row.stateId)] : null;
	}
	if (kind === "state" || kind === "bloc") {
		const group = kind === "state" ? states : blocs;
		const [row] = await db.select({ fallen: group.capitulated }).from(group).where(eq(group.id, id)).limit(1);
		return row?.fallen ? [liveTopic.at("/fallen")] : null;
	}
	const [row] = await db
		.select({ id: liveEvents.id })
		.from(liveEvents)
		.where(and(eq(liveEvents.id, id), eq(liveEvents.topic, liveTopic.world)))
		.limit(1);
	return row ? [liveTopic.world] : null;
}

/** Add or take back a reaction. Returns the new tally, or null when refused. */
export async function toggleReaction(
	db: Database,
	subject: string,
	kind: string,
	accountId: string
): Promise<ReactionTally | null> {
	const parsed = parseReactionSubject(subject);
	if (!parsed || !fitsSubject(parsed.kind, kind)) return null;
	const topics = await announceTopic(db, subject, accountId);
	if (!topics) return null;
	const added = await db
		.insert(liveReactions)
		.values({ subject, kind, accountId })
		.onConflictDoNothing()
		.returning({ kind: liveReactions.kind });
	if (added.length === 0) {
		await db
			.delete(liveReactions)
			.where(
				and(eq(liveReactions.subject, subject), eq(liveReactions.kind, kind), eq(liveReactions.accountId, accountId))
			);
	}
	const tally = (await reactionsFor(db, [subject], accountId))[subject]!;
	await publish(
		db,
		topics.map((topic) => ({
			topic,
			kind: "reaction",
			actorId: accountId,
			data: { subject, counts: tally.counts }
		}))
	);
	return tally;
}

// src/lib/server/live/presence.ts
// Who is online and who is looking at the same page. A player's open live
// stream keeps their rows fresh; a row nobody refreshed counts as gone.
import { and, asc, count, eq, gt, inArray } from "drizzle-orm";
import { LIVE, type LivePresence } from "#lib/config/game/live.config.js";
import type { Database } from "../db";
import { userProfiles } from "../schema";
import { livePresence } from "../schema-play";

/** Turns a stored logo id into something a browser can load. */
export type LogoResolver = (logo: number | null) => Promise<string | null>;

export async function markPresent(
	db: Database,
	accountId: string,
	topics: string[],
	now: Date = new Date()
): Promise<void> {
	if (topics.length === 0) return;
	await db
		.insert(livePresence)
		.values(topics.map((topic) => ({ accountId, topic, lastSeenAt: now })))
		.onConflictDoUpdate({
			target: [livePresence.accountId, livePresence.topic],
			set: { lastSeenAt: now }
		});
}

export async function markGone(db: Database, accountId: string, topics: string[]): Promise<void> {
	if (topics.length === 0) return;
	await db.delete(livePresence).where(and(eq(livePresence.accountId, accountId), inArray(livePresence.topic, topics)));
}

/** Everyone present on each topic. Topics nobody is on come back empty. */
export async function readPresence(
	db: Database,
	topics: string[],
	logoUrl: LogoResolver,
	now: Date = new Date()
): Promise<LivePresence[]> {
	if (topics.length === 0) return [];
	const fresh = gt(livePresence.lastSeenAt, new Date(now.getTime() - LIVE.PRESENCE_TTL_MS));
	const counts = await db
		.select({ topic: livePresence.topic, value: count() })
		.from(livePresence)
		.where(and(inArray(livePresence.topic, topics), fresh))
		.groupBy(livePresence.topic);
	const countOf = new Map(counts.map((row) => [row.topic, Number(row.value)]));

	return Promise.all(
		topics.map(async (topic) => {
			const total = countOf.get(topic) ?? 0;
			if (total === 0) return { topic, count: 0, people: [] };
			const rows = await db
				.select({ id: livePresence.accountId, name: userProfiles.name, logo: userProfiles.logo })
				.from(livePresence)
				.leftJoin(userProfiles, eq(userProfiles.accountId, livePresence.accountId))
				.where(and(eq(livePresence.topic, topic), fresh))
				.orderBy(asc(livePresence.accountId))
				.limit(LIVE.PRESENCE_LIST_MAX);
			const people = await Promise.all(
				rows.map(async (row) => ({
					id: row.id,
					name: row.name ?? "Anonymous",
					logo: await logoUrl(row.logo).catch(() => null)
				}))
			);
			return { topic, count: total, people };
		})
	);
}

// src/lib/server/services/salutes.ts
// The part of a career everyone can see, and the salute one player gives
// another: once a day per pair, worth a little to both.
import { and, count, eq, sql } from "drizzle-orm";
import { type ServiceRecord, utcDay } from "#lib/config/index.js";
import type { Database } from "../db";
import { tellPlayer } from "../live/news";
import { userProfiles } from "../schema";
import { commanderProgress, liveReactions } from "../schema-play";
import { CareerError, creditCareer } from "./career";

const subjectOf = (accountId: string, day: string) => `salute:${accountId}:${day}`;

async function salutesOf(db: Database, accountId: string): Promise<number> {
	const [row] = await db
		.select({ value: count() })
		.from(liveReactions)
		.where(sql`starts_with(${liveReactions.subject}, ${`salute:${accountId}:`})`);
	return row?.value ?? 0;
}

/** Salute another player. Returns how many salutes they have received. */
export async function salute(db: Database, fromId: string, toId: string, now = new Date()): Promise<number> {
	if (fromId === toId) throw new CareerError("You cannot salute yourself");
	const names = await db
		.select({ id: userProfiles.accountId, name: userProfiles.name })
		.from(userProfiles)
		.where(sql`${userProfiles.accountId} in (${fromId}, ${toId})`);
	if (!names.some(({ id }) => id === toId)) throw new CareerError("There is no such player");
	const given = await db
		.insert(liveReactions)
		.values({ subject: subjectOf(toId, utcDay(now)), accountId: fromId, kind: "salute", createdAt: now })
		.onConflictDoNothing()
		.returning({ kind: liveReactions.kind });
	if (given.length === 0) throw new CareerError("You already saluted them today");
	await creditCareer(db, toId, "saluted", { now });
	await creditCareer(db, fromId, "react", { now });
	const who = names.find(({ id }) => id === fromId)?.name ?? "A commander";
	await tellPlayer(db, toId, { text: `${who} salutes you`, href: `/user/${fromId}` }, fromId);
	return salutesOf(db, toId);
}

export async function serviceRecord(
	db: Database,
	accountId: string,
	viewerId: string | null,
	now = new Date()
): Promise<ServiceRecord | null> {
	try {
		const [[row], salutes, mine] = await Promise.all([
			db.select().from(commanderProgress).where(eq(commanderProgress.accountId, accountId)).limit(1),
			salutesOf(db, accountId),
			viewerId
				? db
						.select({ kind: liveReactions.kind })
						.from(liveReactions)
						.where(
							and(eq(liveReactions.subject, subjectOf(accountId, utcDay(now))), eq(liveReactions.accountId, viewerId))
						)
						.limit(1)
				: []
		]);
		return {
			xp: row?.xp ?? 0,
			bestStreak: row?.bestStreak ?? 0,
			duel: { rating: row?.duelRating ?? 1_000, wins: row?.duelWins ?? 0, losses: row?.duelLosses ?? 0 },
			salutes,
			saluted: mine.length > 0
		};
	} catch (err) {
		console.warn("[career] could not read a service record:", err instanceof Error ? err.message : err);
		return null;
	}
}

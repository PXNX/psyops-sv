// src/lib/server/services/play-now.ts
// What a player could play this minute: matches waiting for their move and the
// drills they have not run today. A few cheap reads for the front page.
import { and, count, desc, eq, gte, isNotNull, isNull, ne, or } from "drizzle-orm";
import { DRILLS, DUEL, type DrillId, duelMapName, utcDay } from "#lib/config/index.js";
import type { Database } from "../db";
import { complain } from "../live/publish";
import { drillRuns, duels } from "../schema-play";

export interface PlayNow {
	duels: {
		/** Matches where it is this player's move, latest first. */
		yourMove: { id: number; map: string; turnEndsAt: string | null }[];
		/** Challenges sent to this player. */
		challenges: number;
		/** Open tables of other players. */
		open: number;
		/** Matches being played right now, anybody's. */
		running: number;
	};
	drills: { played: DrillId[]; next: DrillId | null };
}

export async function playNow(db: Database, accountId: string, now = new Date()): Promise<PlayNow | null> {
	try {
		const fresh = gte(duels.createdAt, new Date(now.getTime() - DUEL.OPEN_HOURS * 3_600_000));
		const waiting = and(eq(duels.status, "open"), fresh);
		const one = async (where: ReturnType<typeof and>) =>
			(await db.select({ value: count() }).from(duels).where(where))[0]?.value ?? 0;
		const [seats, challenges, open, running, runs] = await Promise.all([
			db
				.select({
					id: duels.id,
					scenarioId: duels.scenarioId,
					hostId: duels.hostId,
					hostSide: duels.hostSide,
					state: duels.state,
					turnEndsAt: duels.turnEndsAt
				})
				.from(duels)
				.where(and(eq(duels.status, "active"), or(eq(duels.hostId, accountId), eq(duels.guestId, accountId))))
				.orderBy(desc(duels.updatedAt)),
			one(and(waiting, eq(duels.invitedId, accountId))),
			one(and(waiting, isNull(duels.invitedId), ne(duels.hostId, accountId))),
			one(eq(duels.status, "active")),
			db
				.selectDistinct({ drillId: drillRuns.drillId })
				.from(drillRuns)
				.where(and(eq(drillRuns.accountId, accountId), eq(drillRuns.day, utcDay(now)), isNotNull(drillRuns.finishedAt)))
		]);
		const played = DRILLS.map(({ id }) => id).filter((id) => runs.some((run) => run.drillId === id));
		return {
			duels: {
				yourMove: seats
					.filter((row) => (row.state.side === row.hostSide) === (row.hostId === accountId))
					.map((row) => ({
						id: row.id,
						map: duelMapName(row.scenarioId),
						turnEndsAt: row.turnEndsAt?.toISOString() ?? null
					})),
				challenges,
				open,
				running
			},
			drills: { played, next: DRILLS.find(({ id }) => !played.includes(id))?.id ?? null }
		};
	} catch (err) {
		complain("could not read what there is to play", err);
		return null;
	}
}

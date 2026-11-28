// src/lib/server/service/seasons.ts
// Scenario seasons: fictional framing around real play. Joining is free and
// scores the same activity the aide already records.
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import type { Database } from "#lib/server/db.js";
import {
	SCENARIO_SEASONS,
	SEASON_SCORING,
	seasonPoints,
	type ScenarioSeason
} from "#lib/config/index.js";
import { activityLog, seasonParticipations } from "#lib/server/schema.js";
import { recordActivity } from "#lib/server/service/aide.js";

export interface SeasonView extends ScenarioSeason {
	joined: boolean;
	score: number;
	joinedAt: string | null;
	rank: number | null;
	standings: number;
}

export async function listSeasons(userId: string, database: Database): Promise<SeasonView[]> {
	const mine = await database
		.select()
		.from(seasonParticipations)
		.where(eq(seasonParticipations.userId, userId));
	const byId = new Map(mine.map((row) => [row.seasonId, row]));

	const ranked = await Promise.all(
		SCENARIO_SEASONS.map(async (season) => {
			const standings = await database
				.select({ userId: seasonParticipations.userId, score: seasonParticipations.score })
				.from(seasonParticipations)
				.where(eq(seasonParticipations.seasonId, season.id))
				.orderBy(desc(seasonParticipations.score));
			return { season, standings };
		})
	);

	return ranked.map(({ season, standings }) => {
		const entry = byId.get(season.id);
		const rankIndex = standings.findIndex((row) => row.userId === userId);
		return {
			...season,
			joined: !!entry,
			score: entry?.score ?? 0,
			joinedAt: entry?.joinedAt.toISOString() ?? null,
			rank: rankIndex < 0 ? null : rankIndex + 1,
			standings: standings.length
		};
	});
}

/** Join a season. Idempotent, and scoring starts from this moment. */
export async function joinSeason(
	userId: string,
	seasonId: string,
	database: Database,
	now = new Date()
): Promise<boolean> {
	if (!SCENARIO_SEASONS.some((season) => season.id === seasonId)) return false;
	const inserted = await database
		.insert(seasonParticipations)
		.values({ userId, seasonId, joinedAt: now, lastScoredAt: now })
		.onConflictDoNothing()
		.returning({ id: seasonParticipations.id });
	if (!inserted.length) return true;

	const season = SCENARIO_SEASONS.find((s) => s.id === seasonId)!;
	await recordActivity(userId, "season", `Joined the ${season.name} scenario.`, database);
	return true;
}

/** Cron entry point: turn new activity into season points, once. */
export async function runSeasonScoring(database: Database, now = new Date()): Promise<{ entries: number; points: number }> {
	const entries = await database.select().from(seasonParticipations);
	const kinds = Object.keys(SEASON_SCORING);
	let points = 0;
	for (const entry of entries) {
		const rows = await database
			.select({ kind: activityLog.kind })
			.from(activityLog)
			.where(
				and(
					eq(activityLog.userId, entry.userId),
					gt(activityLog.createdAt, entry.lastScoredAt),
					inArray(activityLog.kind, kinds)
				)
			);
		const gained = rows.reduce((sum, row) => sum + seasonPoints(row.kind), 0);
		if (!gained) continue;
		await database
			.update(seasonParticipations)
			.set({ score: sql`${seasonParticipations.score} + ${gained}`, lastScoredAt: now })
			.where(eq(seasonParticipations.id, entry.id));
		points += gained;
	}
	return { entries: entries.length, points };
}

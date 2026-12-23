// src/lib/server/live/headlines.ts
// The last things the whole world heard, so the ticker has something to say
// before the first new event arrives.
import { and, desc, eq, gt } from "drizzle-orm";
import { liveTopic, type LiveEvent } from "#lib/config/game/live.config.js";
import { PING_LIFE_MS } from "#lib/config/game/social.config.js";
import type { Database } from "../db";
import { liveEvents } from "../schema-play";
import { complain, toLiveEvent } from "./publish";

export async function recentHeadlines(db: Database, limit = 12): Promise<LiveEvent[]> {
	try {
		const rows = await db
			.select()
			.from(liveEvents)
			.where(eq(liveEvents.topic, liveTopic.world))
			.orderBy(desc(liveEvents.id))
			.limit(limit);
		return rows.map(toLiveEvent);
	} catch (err) {
		complain("could not read headlines", err);
		return [];
	}
}

/** The pings residents of a state put on the map that haven't faded yet. */
export async function recentPings(db: Database, stateId: number, now = new Date()): Promise<LiveEvent[]> {
	try {
		const rows = await db
			.select()
			.from(liveEvents)
			.where(
				and(
					eq(liveEvents.topic, liveTopic.allies(stateId)),
					eq(liveEvents.kind, "ping"),
					gt(liveEvents.createdAt, new Date(now.getTime() - PING_LIFE_MS))
				)
			)
			.orderBy(desc(liveEvents.id))
			.limit(40);
		return rows.map(toLiveEvent);
	} catch (err) {
		complain("could not read pings", err);
		return [];
	}
}

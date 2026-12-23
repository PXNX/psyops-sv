// src/lib/server/live/headlines.ts
// The last things the whole world heard, so the ticker has something to say
// before the first new event arrives.
import { desc, eq } from "drizzle-orm";
import { liveTopic, type LiveEvent } from "#lib/config/game/live.config.js";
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

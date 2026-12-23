// src/lib/server/live/access.ts
// Who may listen to what. Most topics are public to signed-in players; the
// private ones are a player's own line, their party's channel and the pings
// between the residents of one state.
import { and, eq } from "drizzle-orm";
import { LIVE, liveTopic, pageTopic, parseTopic } from "#lib/config/game/live.config.js";
import type { Database } from "../db";
import { partyMembers, regions, residences } from "../schema";

/** The subset of `topics` this account may follow, without duplicates. */
export async function allowedTopics(db: Database, accountId: string, topics: string[]): Promise<string[]> {
	const wanted = [...new Set(topics)].slice(0, LIVE.MAX_TOPICS);
	const verdicts = await Promise.all(
		wanted.map(async (topic) => {
			const parsed = parseTopic(topic);
			if (!parsed) return false;
			if (parsed.kind === "user") return topic === liveTopic.user(accountId);
			if (parsed.kind === "at") return pageTopic(parsed.id ?? "") === topic;
			if (parsed.kind === "chat" && parsed.id?.startsWith("party:")) {
				const partyId = Number(parsed.id.slice("party:".length));
				const [row] = await db
					.select({ id: partyMembers.partyId })
					.from(partyMembers)
					.where(and(eq(partyMembers.userId, accountId), eq(partyMembers.partyId, partyId)))
					.limit(1);
				return !!row;
			}
			if (parsed.kind === "allies") {
				const [row] = await db
					.select({ stateId: regions.stateId })
					.from(residences)
					.innerJoin(regions, eq(residences.regionId, regions.id))
					.where(eq(residences.userId, accountId))
					.limit(1);
				return row?.stateId === Number(parsed.id);
			}
			return true;
		})
	);
	return wanted.filter((_, i) => verdicts[i]);
}

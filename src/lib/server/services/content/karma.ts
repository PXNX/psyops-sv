// src/lib/server/services/content/karma.ts
// Community karma = the stored upvote counter plus the medals a player holds.
// Medals are summed on read so older decorations count too and revoking one
// (or awarding a new one) needs no separate counter migration.
import { eq } from "drizzle-orm";
import type { Database } from "../../db";
import { userMedals } from "../../schema";
import { medalKarma } from "#lib/config/index.js";

export interface KarmaWithMedals {
	total: number;
	base: number;
	medalPoints: number;
	medalCount: number;
}

export async function karmaWithMedals(
	db: Database,
	userId: string,
	storedKarma: number,
	medals?: Array<{ medalType: (typeof userMedals.$inferSelect)["medalType"] }>
): Promise<KarmaWithMedals> {
	// Callers that already loaded the player's medals (a profile ribbon) pass
	// them in, so the same rows are not read twice in one request.
	const medalRows =
		medals ??
		(await db.select({ medalType: userMedals.medalType }).from(userMedals).where(eq(userMedals.userId, userId)));
	const medalPoints = medalRows.reduce((sum, m) => sum + medalKarma(m.medalType), 0);
	return {
		total: Math.max(0, storedKarma + medalPoints),
		base: storedKarma,
		medalPoints,
		medalCount: medalRows.length
	};
}

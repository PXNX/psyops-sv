// src/routes/api/cron/seasons/+server.ts
// Daily: fold the day's recorded activity into each player's season score.
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse, cronSkipped, cronSlot } from "#lib/server/cron.js";
import { runSeasonScoring } from "#lib/server/service/seasons.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronSlot(4, undefined, now)) return cronSkipped("seasons", "not the 04:00 UTC slot");
	try {
		const { entries, points } = await runSeasonScoring(db, now);
		return cronResponse("seasons", { entries, points }, 0);
	} catch (err) {
		return cronCrash("seasons", err);
	}
};

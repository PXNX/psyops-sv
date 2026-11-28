// src/routes/api/cron/seasons/+server.ts
// Daily: fold the day's recorded activity into each player's season score.
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse } from "#lib/server/cron.js";
import { runSeasonScoring } from "#lib/server/service/seasons.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => {
	try {
		const { entries, points } = await runSeasonScoring(db);
		return cronResponse("seasons", { entries, points }, 0);
	} catch (err) {
		return cronCrash("seasons", err);
	}
};

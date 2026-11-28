// src/routes/api/cron/decorations/+server.ts
// Daily sweep: grant any decorations a player earned since the last run.
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse } from "#lib/server/cron.js";
import { runDecorationSweep } from "#lib/server/service/decorations.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => {
	try {
		const { players, granted } = await runDecorationSweep(db);
		return cronResponse("decorations", { players, granted }, 0);
	} catch (err) {
		return cronCrash("decorations", err);
	}
};

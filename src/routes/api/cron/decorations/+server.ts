// src/routes/api/cron/decorations/+server.ts
// Daily sweep: grant any decorations a player earned since the last run.
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse, cronSkipped, cronSlot } from "#lib/server/cron.js";
import { runDecorationSweep } from "#lib/server/service/decorations.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronSlot(3, undefined, now)) return cronSkipped("decorations", "not the 03:00 UTC slot");
	try {
		const { players, granted } = await runDecorationSweep(db, now);
		return cronResponse("decorations", { players, granted }, 0);
	} catch (err) {
		return cronCrash("decorations", err);
	}
};

// src/routes/api/cron/diseases/+server.ts
// Daily biological cycle: outbreaks spread, kill and recover, and new ones can
// emerge where water and food are failing. Access is checked for all
// /api/cron/* routes in hooks.server.ts.
import type { RequestHandler } from "./$types";
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse, cronSkipped, cronSlot } from "#lib/server/cron.js";
import { runDiseaseTick } from "#lib/server/services/civilians/diseases.js";

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronSlot(0, undefined, now)) return cronSkipped("diseases", "not the 00:00 UTC slot");
	try {
		const result = await runDiseaseTick(db, now);
		return cronResponse("diseases", { ...result }, 0);
	} catch (error) {
		return cronCrash("diseases", error);
	}
};

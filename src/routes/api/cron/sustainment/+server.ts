// src/routes/api/cron/sustainment/+server.ts
// Every few hours: resting units regain organisation, strength and supply
// (rules in services/military/sustainment.ts, tunables in combat.config.ts).
import type { RequestHandler } from "./$types";
import { cronCrash, cronEveryHours, cronResponse, cronSkipped } from "#lib/server/cron.js";
import { db } from "#lib/server/db.js";
import { SUSTAINMENT } from "#lib/config/index.js";
import { processSustainmentTick } from "#lib/server/services/military/sustainment.js";

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronEveryHours(SUSTAINMENT.TICK_HOURS, now))
		return cronSkipped("sustainment", `runs every ${SUSTAINMENT.TICK_HOURS} hours`);
	try {
		const summary = await processSustainmentTick(db, now);
		return cronResponse("sustainment", { ...summary }, 0);
	} catch (error) {
		return cronCrash("sustainment", error);
	}
};

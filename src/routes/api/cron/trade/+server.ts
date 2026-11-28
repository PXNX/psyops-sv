// src/routes/api/cron/trade/+server.ts
// Periodic trade revenue for open air and sea lanes. Blockades and airspace/
// EEZ closures are read at collection time, so shutting a rival's lane has an
// immediate effect on its treasury. Access is checked in hooks.server.ts.
import type { RequestHandler } from "./$types";
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse, cronEveryHours, cronSkipped } from "#lib/server/cron.js";
import { collectTradeRevenue } from "#lib/server/services/economy/trade.js";

export const config = {
	maxDuration: 60
};

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronEveryHours(6, now)) return cronSkipped("trade", "not a 6-hour slot");
	try {
		const result = await collectTradeRevenue(db, now);
		return cronResponse("trade", { ...result }, 0);
	} catch (error) {
		return cronCrash("trade", error);
	}
};

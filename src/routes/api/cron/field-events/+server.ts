// src/routes/api/cron/field-events/+server.ts
// Daily: offer at most one small field event to each player.
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse, cronSkipped, cronSlot } from "#lib/server/cron.js";
import { runFieldEvents } from "#lib/server/service/field-events.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronSlot(12, undefined, now)) return cronSkipped("field-events", "not the 12:00 UTC slot");
	try {
		const { offered } = await runFieldEvents(db);
		return cronResponse("field-events", { offered }, 0);
	} catch (err) {
		return cronCrash("field-events", err);
	}
};

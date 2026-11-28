// src/routes/api/cron/field-events/+server.ts
// Daily: offer at most one small field event to each player.
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse } from "#lib/server/cron.js";
import { runFieldEvents } from "#lib/server/service/field-events.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => {
	try {
		const { offered } = await runFieldEvents(db);
		return cronResponse("field-events", { offered }, 0);
	} catch (err) {
		return cronCrash("field-events", err);
	}
};

// src/routes/api/cron/bots/+server.ts
// Bot residents: every couple of hours the due ones may speak in their own
// voice (services/bots.ts paces them by persona and caps one run's output).
import { db } from "#lib/server/db.js";
import { cronCrash, cronEveryHours, cronResponse, cronSkipped } from "#lib/server/cron.js";
import { runBotActivity } from "#lib/server/services/bots.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronEveryHours(2, now)) return cronSkipped("bots", "not an even UTC hour");
	try {
		const result = await runBotActivity(db, { now });
		return cronResponse("bots", { ...result }, 0);
	} catch (err) {
		return cronCrash("bots", err);
	}
};

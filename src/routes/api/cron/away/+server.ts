// src/routes/api/cron/away/+server.ts
// Daily: the caretaker finishes in-progress work for players away, and a
// single digest is delivered when their return date passes.
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse, cronSkipped, cronSlot } from "#lib/server/cron.js";
import { runAwayMode } from "#lib/server/service/away.js";
import { trackEvent } from "#lib/server/telemetry.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronSlot(3, undefined, now)) return cronSkipped("away", "not the 03:00 UTC slot");
	try {
		const { away, delivered } = await runAwayMode(db, now);
		trackEvent("away.cron", { away, delivered });
		return cronResponse("away", { away, delivered }, 0);
	} catch (err) {
		return cronCrash("away", err);
	}
};

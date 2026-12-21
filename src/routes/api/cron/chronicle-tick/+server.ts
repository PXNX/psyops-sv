// The Chronicle background tick: advance every stored world by one
// simulation day, whether or not anyone opens the page. Meant to be
// poked by the host scheduler every 20 minutes; tickAllWorldsOnce only
// advances a world idle for 60 minutes (one game day per real hour).
//
//   curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/chronicle-tick
//
// Access (CRON_SECRET bearer or admin) is enforced for all /api/cron/*
// routes in hooks.server.ts.
import type { RequestHandler } from "./$types";
import { cronCrash, cronResponse, cronSkipped } from "#lib/server/cron.js";
import { db } from "#lib/server/db.js";
import { refreshChronicleMoods } from "#lib/server/chronicle-bridge.js";
import { databaseConfigured, tickAllWorldsOnce } from "#lib/server/worlds.js";

export const GET: RequestHandler = async () => {
	if (!databaseConfigured()) return cronSkipped("chronicle-tick", "no database configured");
	try {
		const result = await tickAllWorldsOnce(db);
		// The real states linked to a world follow it: refresh their mood
		// snapshots from the world as it stands after the tick.
		const moods = await refreshChronicleMoods(db);
		return cronResponse("chronicle-tick", { ...result, moods }, result.failures);
	} catch (error) {
		return cronCrash("chronicle-tick", error);
	}
};

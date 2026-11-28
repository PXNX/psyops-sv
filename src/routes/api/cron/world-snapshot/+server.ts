import type { RequestHandler } from "./$types";
import { cronCrash, cronResponse, cronSkipped, cronSlot } from "#lib/server/cron.js";
import { db } from "#lib/server/db.js";
import { captureWorldSnapshot } from "#lib/server/services/world-snapshots.js";

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronSlot(0, undefined, now)) return cronSkipped("world-snapshot", "not the 00:00 UTC slot");
	try {
		const saved = await captureWorldSnapshot(db, now);
		return cronResponse("world-snapshot", { captured: saved ? 1 : 0 }, 0);
	} catch (error) {
		return cronCrash("world-snapshot", error);
	}
};

// Weekly movement of idle civilians to regions with better job prospects.
import type { RequestHandler } from "./$types";
import { db } from "#lib/server/db.js";
import { cronCrash, cronResponse, cronSkipped, cronSlot } from "#lib/server/cron.js";
import { runMigrationTick } from "#lib/server/services/civilians/migration.js";

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronSlot(1, 1, now)) return cronSkipped("migration", "not the Monday 01:00 UTC slot");
	try {
		const result = await runMigrationTick(db, now);
		return cronResponse("migration", { ...result }, 0);
	} catch (error) {
		return cronCrash("migration", error);
	}
};

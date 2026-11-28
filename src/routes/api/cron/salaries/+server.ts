// src/routes/api/cron/salaries/+server.ts
// Weekly pay for presidents, ministers and parliament members, from each
// state's treasury. The service claims one pay period per state so a repeated
// run cannot pay twice.
import type { RequestHandler } from "./$types";
import { cronCrash, cronResponse, cronSkipped, cronSlot } from "#lib/server/cron.js";
import { db } from "#lib/server/db.js";
import { payOfficialSalaries } from "#lib/server/services/economy/official-salaries.js";

export const config = { maxDuration: 60 };

export const GET: RequestHandler = async () => {
	const now = new Date();
	if (!cronSlot(5, 1, now)) return cronSkipped("salaries", "not the Monday 05:00 UTC slot");
	try {
		const run = await payOfficialSalaries(db, now);
		return cronResponse("salaries", { ...run }, 0);
	} catch (error) {
		return cronCrash("salaries", error);
	}
};

// src/routes/api/away/+server.ts
// Read/set the player's away mode. Keeping this separate from /api/aide means
// opening the briefing never changes away state.
import { error, json } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { getAwayStatus, setAwayMode } from "#lib/server/service/away.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.account) throw error(401, "Unauthorized");
	return json(await getAwayStatus(locals.account.id, db));
};

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.account) throw error(401, "Unauthorized");
	const body = await request.json().catch(() => ({}));
	const days = body.days === null || body.days === undefined || body.days === "" ? null : Number(body.days);
	if (days !== null && (!Number.isInteger(days) || days < 1 || days > 30)) {
		throw error(400, "Away mode lasts between 1 and 30 days");
	}
	return json(await setAwayMode(locals.account.id, days, db));
};

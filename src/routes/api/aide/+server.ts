// src/routes/api/aide/+server.ts
// Briefing endpoint for the aide-de-camp widget. Reading a briefing never
// marks it as seen; the player dismisses it explicitly, so it stays available.
import { error, json } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { getAideBriefing, markAideSeen } from "#lib/server/service/aide.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.account) throw error(401, "Unauthorized");
	return json(await getAideBriefing(locals.account.id, db));
};

export const POST: RequestHandler = async ({ locals }) => {
	if (!locals.account) throw error(401, "Unauthorized");
	await markAideSeen(locals.account.id, db);
	return json({ ok: true });
};

// src/routes/api/field-event/+server.ts
// The pending event for the signed-in player, and its resolution.
import { error, json } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { getPendingEvent, resolveFieldEvent } from "#lib/server/service/field-events.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.account) throw error(401, "Unauthorized");
	return json({ event: await getPendingEvent(locals.account.id, db) });
};

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.account) throw error(401, "Unauthorized");
	const body = await request.json().catch(() => ({}));
	const eventId = Number(body.eventId);
	const choiceId = String(body.choiceId ?? "");
	if (!Number.isInteger(eventId) || !choiceId) throw error(400, "Invalid choice");

	const result = await resolveFieldEvent(locals.account.id, eventId, choiceId, db);
	if (!result.success) throw error(400, result.error ?? "Could not resolve event");
	return json(result);
};

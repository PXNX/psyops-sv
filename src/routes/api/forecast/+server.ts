// src/routes/api/forecast/+server.ts
// Call how a battle, a bill or an election will end.
import { json } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { callOutcome, ForecastError } from "#lib/server/services/forecasts.js";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, request }) => {
	const account = locals.account;
	if (!account) return json({ error: "Not signed in" }, { status: 401 });
	const body = (await request.json().catch(() => null)) as { subject?: unknown; pick?: unknown } | null;
	if (typeof body?.subject !== "string" || typeof body.pick !== "string") {
		return json({ error: "Unknown request" }, { status: 400 });
	}
	try {
		return json(await callOutcome(db, body.subject, account.id, body.pick));
	} catch (err) {
		if (err instanceof ForecastError) return json({ error: err.message }, { status: 409 });
		throw err;
	}
};

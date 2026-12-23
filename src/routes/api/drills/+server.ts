// src/routes/api/drills/+server.ts
// Start a drill, try a key, hand in a run.
import { json } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { DrillError, finishDrill, guessCipher, startDrill } from "#lib/server/services/drills.js";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, request }) => {
	const account = locals.account;
	if (!account) return json({ error: "Not signed in" }, { status: 401 });
	const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	const runId = typeof body?.runId === "string" ? body.runId : "";
	try {
		if (body?.do === "start") return json(await startDrill(db, account.id, body.drill));
		if (body?.do === "guess") return json(await guessCipher(db, account.id, runId, body.guess));
		if (body?.do === "finish") return json(await finishDrill(db, account.id, runId, body.moves));
		return json({ error: "Unknown request" }, { status: 400 });
	} catch (err) {
		if (err instanceof DrillError) return json({ error: err.message }, { status: 409 });
		throw err;
	}
};

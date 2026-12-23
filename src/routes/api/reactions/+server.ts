// src/routes/api/reactions/+server.ts
// Press a reaction, or press it again to take it back.
import { json } from "@sveltejs/kit";
import { isReaction } from "#lib/config/index.js";
import { db } from "#lib/server/db.js";
import { toggleReaction } from "#lib/server/services/content/reactions.js";
import { creditCareer } from "#lib/server/services/career.js";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, request }) => {
	const account = locals.account;
	if (!account) return json({ error: "Sign in to react" }, { status: 401 });
	const body = (await request.json().catch(() => null)) as { subject?: unknown; kind?: unknown } | null;
	if (typeof body?.subject !== "string" || !isReaction(body.kind)) {
		return json({ error: "That is not a reaction" }, { status: 400 });
	}
	const tally = await toggleReaction(db, body.subject, body.kind, account.id);
	if (!tally) return json({ error: "You can't react to that" }, { status: 404 });
	if (tally.mine?.includes(body.kind)) await creditCareer(db, account.id, "react");
	return json(tally);
};

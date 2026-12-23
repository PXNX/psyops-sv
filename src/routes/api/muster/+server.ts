// src/routes/api/muster/+server.ts
// Today's muster of a group. Read by the panel itself, because it sits on the
// pages of five kinds of group that have nothing else in common.
import { json } from "@sveltejs/kit";
import { parseMusterGroup } from "#lib/config/index.js";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { db } from "#lib/server/db.js";
import { answerMuster, MusterError, musterView } from "#lib/server/services/muster.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.account) return json({ error: "Not signed in" }, { status: 401 });
	const group = parseMusterGroup(url.searchParams.get("group"));
	if (!group) return json({ error: "No such group" }, { status: 400 });
	return json(await musterView(db, group, locals.account.id, getLogoUrl));
};

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.account) return json({ error: "Not signed in" }, { status: 401 });
	const body = (await request.json().catch(() => null)) as { group?: unknown } | null;
	const group = parseMusterGroup(body?.group);
	if (!group) return json({ error: "No such group" }, { status: 400 });
	try {
		await answerMuster(db, group, locals.account.id);
	} catch (err) {
		if (err instanceof MusterError) return json({ error: err.message }, { status: 403 });
		throw err;
	}
	return json(await musterView(db, group, locals.account.id, getLogoUrl));
};

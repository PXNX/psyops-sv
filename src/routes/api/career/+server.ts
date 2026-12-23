// src/routes/api/career/+server.ts
// Collecting and exchanging directives from the career panel, which opens over
// any page and so can't use a page's own form actions.
import { json } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { CareerError, claimDirective, claimEffort, swapDirective } from "#lib/server/services/career.js";
import { salute } from "#lib/server/services/salutes.js";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, request }) => {
	const account = locals.account;
	if (!account) return json({ error: "Not signed in" }, { status: 401 });
	const body = (await request.json().catch(() => null)) as { do?: unknown; slot?: unknown; to?: unknown } | null;
	const slot = Number(body?.slot);
	const slotOk = Number.isInteger(slot) && slot >= 0 && slot < 3;
	try {
		if (body?.do === "claim" && slotOk) return json(await claimDirective(db, account.id, slot));
		if (body?.do === "swap" && slotOk) {
			await swapDirective(db, account.id, slot);
			return json({ ok: true });
		}
		if (body?.do === "effort") return json(await claimEffort(db, account.id));
		if (body?.do === "salute" && typeof body.to === "string") {
			return json({ salutes: await salute(db, account.id, body.to) });
		}
		return json({ error: "Unknown request" }, { status: 400 });
	} catch (err) {
		if (err instanceof CareerError) return json({ error: err.message }, { status: 409 });
		throw err;
	}
};

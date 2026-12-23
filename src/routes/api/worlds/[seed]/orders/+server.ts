import { json, type RequestHandler } from "@sveltejs/kit";
import { applyPlayerAction, type PlayerAction } from "#lib/sim";
import { db } from "#lib/server/db.js";
import { reportWorldChange } from "#lib/server/live/news.js";
import { databaseConfigured, MAX_SEED_LENGTH, mutateWorld } from "#lib/server/worlds";

/**
 * One player action - a house action, a council order, a proclamation or a
 * style change - applied to the shared world under optimistic locking. The
 * seat is resolved from the signed-in account, never from the request, so a
 * player cannot act for another.
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const account = locals.account;
	if (!account) return json({ error: "sign in first" }, { status: 401 });
	if (!databaseConfigured()) return json({ error: "no database configured" }, { status: 503 });
	const seed = params.seed ?? "";
	if (seed === "" || seed.length > MAX_SEED_LENGTH) return json({ error: "seed is required" }, { status: 400 });
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: "invalid json" }, { status: 400 });
	}
	const action = ((body ?? {}) as { action?: unknown }).action;
	if (!action || typeof action !== "object" || typeof (action as { kind?: unknown }).kind !== "string") {
		return json({ error: "action must be an object with a kind" }, { status: 400 });
	}
	const outcome = await mutateWorld(db, seed, (world) => applyPlayerAction(world, account.id, action as PlayerAction));
	if (!outcome.ok) {
		return json(
			{ error: outcome.reason === "missing" ? "world not found" : "the world is busy; try again" },
			{ status: outcome.reason === "missing" ? 404 : 409 }
		);
	}
	if (!outcome.result.ok) return json({ error: outcome.result.message }, { status: 400 });
	await reportWorldChange(db, seed, { what: "order" }, account.id);
	return json({ ok: true, message: outcome.result.message, tick: outcome.world.tick });
};

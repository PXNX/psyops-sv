import { json, type RequestHandler } from "@sveltejs/kit";
import { seatByAccount, stepDays } from "#lib/sim";
import { db } from "#lib/server/db.js";
import { reportWorldChange } from "#lib/server/live/news.js";
import { databaseConfigured, MAX_SEED_LENGTH, mutateWorld } from "#lib/server/worlds";

/**
 * Advance a shared world. Only a seated player may drive the clock, and the
 * optimistic lock means simultaneous runners never skip or double-apply
 * days: one wins, the other retries on the fresh world.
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
	const rawDays = ((body ?? {}) as { days?: unknown }).days;
	const days = typeof rawDays === "number" && Number.isFinite(rawDays) ? Math.floor(rawDays) : 0;
	if (days < 1 || days > 360) return json({ error: "days must be between 1 and 360" }, { status: 400 });
	const outcome = await mutateWorld(db, seed, (world) => {
		if (!seatByAccount(world, account.id)) return false;
		stepDays(world, days);
		return true;
	});
	if (!outcome.ok) {
		return json(
			{ error: outcome.reason === "missing" ? "world not found" : "the world is busy; try again" },
			{ status: outcome.reason === "missing" ? 404 : 409 }
		);
	}
	if (!outcome.result) return json({ error: "take a seat before running the world" }, { status: 403 });
	await reportWorldChange(db, seed, { what: "time" }, account.id);
	return json({ ok: true, tick: outcome.world.tick });
};

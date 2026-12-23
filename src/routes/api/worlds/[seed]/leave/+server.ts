import { json, type RequestHandler } from "@sveltejs/kit";
import { leaveWorld } from "#lib/sim";
import { db } from "#lib/server/db.js";
import { reportWorldChange } from "#lib/server/live/news.js";
import { databaseConfigured, MAX_SEED_LENGTH, mutateWorld } from "#lib/server/worlds";

/** Give up a seat: the notable stays in the world and the bots resume it. */
export const POST: RequestHandler = async ({ params, locals }) => {
	const account = locals.account;
	if (!account) return json({ error: "sign in first" }, { status: 401 });
	if (!databaseConfigured()) return json({ error: "no database configured" }, { status: 503 });
	const seed = params.seed ?? "";
	if (seed === "" || seed.length > MAX_SEED_LENGTH) return json({ error: "seed is required" }, { status: 400 });
	const outcome = await mutateWorld(db, seed, (world) => leaveWorld(world, account.id));
	if (!outcome.ok) {
		return json(
			{ error: outcome.reason === "missing" ? "world not found" : "the world is busy; try again" },
			{ status: outcome.reason === "missing" ? 404 : 409 }
		);
	}
	if (!outcome.result) return json({ error: "you hold no seat in this world" }, { status: 404 });
	await reportWorldChange(db, seed, { what: "left" }, account.id);
	return json({ ok: true, tick: outcome.world.tick });
};

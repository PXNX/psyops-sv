import { json, type RequestHandler } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { databaseConfigured, getWorld, listWorlds, putWorld } from "#lib/server/worlds";

export const GET: RequestHandler = async () => {
	if (!databaseConfigured()) return json({ error: "no database configured" }, { status: 503 });
	try {
		return json({ worlds: await listWorlds(db) });
	} catch (err) {
		console.error("chronicle: list worlds failed", err);
		return json({ error: "database unavailable" }, { status: 503 });
	}
};

export const POST: RequestHandler = async ({ request }) => {
	if (!databaseConfigured()) return json({ error: "no database configured" }, { status: 503 });
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: "invalid json" }, { status: 400 });
	}
	const { seed, tick, state } = body as { seed?: unknown; tick?: unknown; state?: unknown };
	if (typeof seed !== "string" || seed.trim() === "" || seed.length > 200) {
		return json({ error: "seed must be a non-empty string" }, { status: 400 });
	}
	if (typeof tick !== "number" || !Number.isFinite(tick) || tick < 0) {
		return json({ error: "tick must be a non-negative number" }, { status: 400 });
	}
	if (typeof state !== "string" || state.length === 0 || state.length > 20_000_000) {
		return json({ error: "state must be a non-empty string" }, { status: 400 });
	}
	try {
		JSON.parse(state);
	} catch {
		return json({ error: "state is not valid json" }, { status: 400 });
	}
	try {
		// A world with player seats belongs to the server: whole-world saves
		// from a browser would overwrite other players' actions. Those worlds
		// are played through /api/worlds/<seed>/{join,orders,tick,influence}.
		const existing = await getWorld(db, seed);
		if (existing?.shared) {
			return json({ error: "this world is shared; use the player API instead of overwriting it" }, { status: 409 });
		}
		await putWorld(db, seed, Math.floor(tick), state);
		return json({ ok: true, seed, tick: Math.floor(tick) });
	} catch (err) {
		console.error("chronicle: store world failed", err);
		return json({ error: "database unavailable" }, { status: 503 });
	}
};

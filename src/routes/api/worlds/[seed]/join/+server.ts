import { json, type RequestHandler } from "@sveltejs/kit";
import { joinWorld } from "#lib/sim";
import { db } from "#lib/server/db.js";
import { reportWorldChange } from "#lib/server/live/news.js";
import { databaseConfigured, MAX_SEED_LENGTH, mutateWorld } from "#lib/server/worlds";

/**
 * Take a seat in a shared Chronicle world. The player either adopts a living
 * oligarch (personId) or founds a new house in a settlement. The world is
 * read-modify-written under optimistic locking, so a join never clobbers a
 * simultaneous order from another player.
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
	const input = (body ?? {}) as Record<string, unknown>;
	const str = (key: string) => (typeof input[key] === "string" ? (input[key] as string) : undefined);
	const outcome = await mutateWorld(db, seed, (world) =>
		joinWorld(world, {
			accountId: account.id,
			settlementId: str("settlementId"),
			personId: str("personId"),
			name: str("name"),
			title: str("title"),
			bio: str("bio"),
			color: str("color")
		})
	);
	if (!outcome.ok) {
		return json(
			{ error: outcome.reason === "missing" ? "world not found" : "the world is busy; try again" },
			{ status: outcome.reason === "missing" ? 404 : 409 }
		);
	}
	if (!outcome.result.ok) return json({ error: outcome.result.error }, { status: 400 });
	await reportWorldChange(db, seed, { what: "joined", who: outcome.result.seat.name }, account.id);
	return json({ ok: true, seat: outcome.result.seat, tick: outcome.world.tick });
};

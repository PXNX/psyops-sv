import { json, type RequestHandler } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { databaseConfigured, getWorld } from "#lib/server/worlds";

export const GET: RequestHandler = async ({ params }) => {
	if (!databaseConfigured()) return json({ error: "no database configured" }, { status: 503 });
	const seed = params.seed ?? "";
	if (seed === "") return json({ error: "seed is required" }, { status: 400 });
	try {
		const row = await getWorld(db, seed);
		if (!row) return json({ error: "world not found" }, { status: 404 });
		return json({
			seed: row.seed,
			tick: row.tick,
			state: typeof row.state === "string" ? row.state : JSON.stringify(row.state),
			revision: row.revision,
			shared: row.shared,
			updatedAt: row.updatedAt
		});
	} catch (err) {
		console.error("chronicle: load world failed", err);
		return json({ error: "database unavailable" }, { status: 503 });
	}
};

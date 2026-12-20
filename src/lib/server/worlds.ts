// Server-side world storage on Chronicle's own table (schema-chronicle.ts),
// through the same drizzle database the rest of the fork uses.
//
// One row per seed: the full serialized world JSON plus its tick for
// cheap freshness checks. The browser keeps a localStorage copy as an
// offline fallback; when the database is unreachable the API answers
// 503 and the simulation simply carries on locally.
//
// Every function takes the db handle explicitly (routes pass the
// singleton from ./db) so this module stays loadable outside SvelteKit —
// ./db imports $app/env/private, which test runners cannot resolve.
//
// Server-only module: never import this from client code.

import { desc, eq } from "drizzle-orm";
import { deserializeWorld, serializeWorld, stepDays } from "#lib/sim";
import type { Database } from "./db";
import { chronicleWorlds } from "./schema-chronicle";

export interface StoredWorld {
	seed: string;
	tick: number;
	state: string;
	updatedAt: string;
}

export function databaseConfigured(): boolean {
	return Boolean(process.env.DATABASE_URL) || process.env.USE_MOCK === "true";
}

export async function getWorld(dbh: Database, seed: string): Promise<StoredWorld | null> {
	const rows = await dbh.select().from(chronicleWorlds).where(eq(chronicleWorlds.seed, seed)).limit(1);
	const row = rows[0];
	if (!row) return null;
	return { seed: row.seed, tick: row.tick, state: row.state, updatedAt: row.updatedAt.toISOString() };
}

export async function putWorld(dbh: Database, seed: string, tick: number, state: string): Promise<void> {
	await dbh
		.insert(chronicleWorlds)
		.values({ seed, tick, state })
		.onConflictDoUpdate({
			target: chronicleWorlds.seed,
			set: { tick, state, updatedAt: new Date() }
		});
}

/** Longest seed accepted from clients; mirrors the worlds API. */
export const MAX_SEED_LENGTH = 200;

/**
 * Remove one stored world. Returns false when no row had that seed, so a
 * repeated delete is a harmless no-op rather than an error.
 */
export async function deleteWorld(dbh: Database, seed: string): Promise<boolean> {
	const deleted = await dbh
		.delete(chronicleWorlds)
		.where(eq(chronicleWorlds.seed, seed))
		.returning({ seed: chronicleWorlds.seed });
	return deleted.length > 0;
}

export async function listWorlds(dbh: Database): Promise<Omit<StoredWorld, "state">[]> {
	const rows = await dbh
		.select({ seed: chronicleWorlds.seed, tick: chronicleWorlds.tick, updatedAt: chronicleWorlds.updatedAt })
		.from(chronicleWorlds)
		.orderBy(desc(chronicleWorlds.updatedAt))
		.limit(50);
	return rows.map((r) => ({ seed: r.seed, tick: r.tick, updatedAt: r.updatedAt.toISOString() }));
}

/**
 * How often the server advances stored worlds while nobody is playing:
 * one simulation day per real hour, so a 90-day season takes 90 hours
 * (under 4 real days) and a year 15. The scheduler pokes more often;
 * this interval decides whether a world has been idle long enough.
 */
export const WORLD_TICK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * The background tick: advance every stored world by one simulation day,
 * at most once per interval (60 minutes - one game day per real hour).
 *
 * A world whose row was written within the current interval - by an
 * earlier tick run, or by a player saving from the browser - is left
 * alone, so an active browser session takes over and the scheduler's
 * exact firing time does not matter. The simulation itself stays
 * deterministic; the wall clock only decides whether this interval has
 * been ticked yet.
 */
export async function tickAllWorldsOnce(
	dbh: Database,
	now: Date = new Date()
): Promise<{ ticked: number; alreadyTicked: number; failures: number }> {
	const rows = await dbh.select().from(chronicleWorlds);
	let ticked = 0;
	let alreadyTicked = 0;
	let failures = 0;
	for (const row of rows) {
		if (now.getTime() - row.updatedAt.getTime() < WORLD_TICK_INTERVAL_MS) {
			alreadyTicked++;
			continue;
		}
		try {
			const world = deserializeWorld(row.state);
			stepDays(world, 1);
			const state = serializeWorld(world);
			await dbh
				.insert(chronicleWorlds)
				.values({ seed: row.seed, tick: world.tick, state })
				.onConflictDoUpdate({
					target: chronicleWorlds.seed,
					set: { tick: world.tick, state, updatedAt: new Date() }
				});
			ticked++;
		} catch (err) {
			failures++;
			console.error(`chronicle: background tick failed for world ${row.seed}`, err);
		}
	}
	return { ticked, alreadyTicked, failures };
}

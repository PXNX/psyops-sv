// Server-side world storage on Chronicle's own table (schema-chronicle.ts),
// through the same drizzle database the rest of the fork uses.
//
// One row per seed: the full serialized world JSON plus its tick for
// cheap freshness checks. The browser keeps a localStorage copy as an
// offline fallback; when the database is unreachable the API answers
// 503 and the simulation simply carries on locally.
//
// Shared worlds (any human seat) are written only through `mutateWorld`:
// every writer updates the revision it read, so two players acting at once
// cannot overwrite each other - the loser retries on the fresh row.
//
// Every function takes the db handle explicitly (routes pass the
// singleton from ./db) so this module stays loadable outside SvelteKit —
// ./db imports $app/env/private, which test runners cannot resolve.
//
// Server-only module: never import this from client code.

import { and, desc, eq, sql } from "drizzle-orm";
import { deserializeWorld, hasHumanSeats, serializeWorld, stepDays, type World } from "#lib/sim";
import type { Database } from "./db";
import { chronicleWorlds } from "./schema-chronicle";

export interface StoredWorld {
	seed: string;
	tick: number;
	state: string;
	revision: number;
	shared: boolean;
	updatedAt: string;
}

export function databaseConfigured(): boolean {
	return Boolean(process.env.DATABASE_URL) || process.env.USE_MOCK === "true";
}

export async function getWorld(dbh: Database, seed: string): Promise<StoredWorld | null> {
	const rows = await dbh.select().from(chronicleWorlds).where(eq(chronicleWorlds.seed, seed)).limit(1);
	const row = rows[0];
	if (!row) return null;
	return {
		seed: row.seed,
		tick: row.tick,
		state: row.state,
		revision: row.revision,
		shared: row.shared,
		updatedAt: row.updatedAt.toISOString()
	};
}

/**
 * Whole-world save for unshared worlds (the browser's autosave and the old
 * API). Bumps the revision so a concurrent mutation still detects the write.
 */
export async function putWorld(dbh: Database, seed: string, tick: number, state: string): Promise<void> {
	await dbh
		.insert(chronicleWorlds)
		.values({ seed, tick, state })
		.onConflictDoUpdate({
			target: chronicleWorlds.seed,
			set: { tick, state, updatedAt: new Date(), revision: sql`${chronicleWorlds.revision} + 1` }
		});
}

/** Longest seed accepted from clients; mirrors the worlds API. */
export const MAX_SEED_LENGTH = 200;

/**
 * Remove one stored world. Returns false when nothing was removed, so a
 * repeated delete is a harmless no-op rather than an error. With `keepShared`
 * a world that players are seated in stays, even if they sat down just now.
 */
export async function deleteWorld(dbh: Database, seed: string, { keepShared = false } = {}): Promise<boolean> {
	const deleted = await dbh
		.delete(chronicleWorlds)
		.where(and(eq(chronicleWorlds.seed, seed), keepShared ? eq(chronicleWorlds.shared, false) : undefined))
		.returning({ seed: chronicleWorlds.seed });
	return deleted.length > 0;
}

export async function listWorlds(dbh: Database): Promise<Omit<StoredWorld, "state">[]> {
	const rows = await dbh
		.select({
			seed: chronicleWorlds.seed,
			tick: chronicleWorlds.tick,
			revision: chronicleWorlds.revision,
			shared: chronicleWorlds.shared,
			updatedAt: chronicleWorlds.updatedAt
		})
		.from(chronicleWorlds)
		.orderBy(desc(chronicleWorlds.updatedAt))
		.limit(50);
	return rows.map((r) => ({
		seed: r.seed,
		tick: r.tick,
		revision: r.revision,
		shared: r.shared,
		updatedAt: r.updatedAt.toISOString()
	}));
}

export type MutateOutcome<T> = { ok: true; result: T; world: World } | { ok: false; reason: "missing" | "conflict" };

/**
 * Read-modify-write a stored world under optimistic locking. The mutator runs
 * on a fresh deserialized copy; the write lands only if nobody else bumped
 * the revision in between, otherwise the whole thing retries on the new row.
 * Player actions, joins and background ticks all go through here.
 */
export async function mutateWorld<T>(
	dbh: Database,
	seed: string,
	mutate: (world: World) => T,
	attempts = 5
): Promise<MutateOutcome<T>> {
	for (let attempt = 0; attempt < attempts; attempt++) {
		const rows = await dbh.select().from(chronicleWorlds).where(eq(chronicleWorlds.seed, seed)).limit(1);
		const row = rows[0];
		if (!row) return { ok: false, reason: "missing" };
		const world = deserializeWorld(row.state);
		const result = mutate(world);
		const updated = await dbh
			.update(chronicleWorlds)
			.set({
				tick: world.tick,
				state: serializeWorld(world),
				revision: row.revision + 1,
				shared: hasHumanSeats(world),
				updatedAt: new Date()
			})
			.where(and(eq(chronicleWorlds.seed, seed), eq(chronicleWorlds.revision, row.revision)))
			.returning({ seed: chronicleWorlds.seed });
		if (updated.length > 0) return { ok: true, result, world };
	}
	return { ok: false, reason: "conflict" };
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
			const outcome = await mutateWorld(dbh, row.seed, (world) => stepDays(world, 1));
			if (outcome.ok) ticked++;
			else if (outcome.reason === "conflict") alreadyTicked++;
			else failures++;
		} catch (err) {
			failures++;
			console.error(`chronicle: background tick failed for world ${row.seed}`, err);
		}
	}
	return { ticked, alreadyTicked, failures };
}

// Server-side world storage on Chronicle's own table (schema-chronicle.ts),
// through the same drizzle database the rest of the fork uses.
//
// One row per seed: the full serialized world JSON plus its tick for
// cheap freshness checks. The browser keeps a localStorage copy as an
// offline fallback; when the database is unreachable the API answers
// 503 and the simulation simply carries on locally.
//
// Server-only module: never import this from client code.

import { desc, eq } from "drizzle-orm";
import { db, isMockMode } from "./db";
import { chronicleWorlds } from "./schema-chronicle";

export interface StoredWorld {
	seed: string;
	tick: number;
	state: string;
	updatedAt: string;
}

export function databaseConfigured(): boolean {
	return Boolean(process.env.DATABASE_URL) || isMockMode;
}

export async function getWorld(seed: string): Promise<StoredWorld | null> {
	const rows = await db.select().from(chronicleWorlds).where(eq(chronicleWorlds.seed, seed)).limit(1);
	const row = rows[0];
	if (!row) return null;
	return { seed: row.seed, tick: row.tick, state: row.state, updatedAt: row.updatedAt.toISOString() };
}

export async function putWorld(seed: string, tick: number, state: string): Promise<void> {
	await db
		.insert(chronicleWorlds)
		.values({ seed, tick, state })
		.onConflictDoUpdate({
			target: chronicleWorlds.seed,
			set: { tick, state, updatedAt: new Date() }
		});
}

export async function listWorlds(): Promise<Omit<StoredWorld, "state">[]> {
	const rows = await db
		.select({ seed: chronicleWorlds.seed, tick: chronicleWorlds.tick, updatedAt: chronicleWorlds.updatedAt })
		.from(chronicleWorlds)
		.orderBy(desc(chronicleWorlds.updatedAt))
		.limit(50);
	return rows.map((r) => ({ seed: r.seed, tick: r.tick, updatedAt: r.updatedAt.toISOString() }));
}

// Chronicle world storage, kept apart from the main schema like
// schema-investments.ts so the fork's tables land independently.
//
// One row per seed: the full serialized simulation state plus its tick
// for cheap freshness checks. The browser keeps a localStorage copy as
// an offline fallback; when the database is unreachable the API answers
// 503 and the simulation simply carries on locally.
//
// This is Chronicle's own database table on top of the psyops schema —
// the fork runs a single Postgres (DATABASE_URL) for both its game
// tables and its worlds.

import { integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const chronicleWorlds = pgTable("chronicle_worlds", {
	seed: text("seed").primaryKey(),
	tick: integer("tick").notNull(),
	/** The serialized world JSON, stored verbatim. */
	state: text("state").notNull(),
	updatedAt: timestamp("updated_at").defaultNow().notNull()
});

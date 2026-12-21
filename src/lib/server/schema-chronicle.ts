// Chronicle world storage, kept apart from the main schema like
// schema-investments.ts so the fork's tables land independently.
//
// One row per seed: the full serialized simulation state plus its tick
// for cheap freshness checks. The browser keeps a localStorage copy as
// an offline fallback; when the database is unreachable the API answers
// 503 and the simulation simply carries on locally.
//
// `revision` makes concurrent writers safe: an order, a background tick and
// a browser save all update only the revision they read, and a lost race
// retries on the fresh row instead of clobbering another player's action.
// `shared` marks a world with player seats, whose state belongs to the
// server - whole-world browser saves are refused for it.
//
// This is Chronicle's own database table on top of the psyops schema —
// the fork runs a single Postgres (DATABASE_URL) for both its game
// tables and its worlds.

import { boolean, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { states } from "./schema";

export const chronicleWorlds = pgTable("chronicle_worlds", {
	seed: text("seed").primaryKey(),
	tick: integer("tick").notNull(),
	/** The serialized world JSON, stored verbatim. */
	state: text("state").notNull(),
	/** Bumped on every write; optimistic locking for concurrent players. */
	revision: integer("revision").default(0).notNull(),
	/** True once a player holds a seat: the server owns the world. */
	shared: boolean("shared").default(false).notNull(),
	updatedAt: timestamp("updated_at").defaultNow().notNull()
});

/**
 * The bridge from a real PsyOps state to the Chronicle polity that simulates
 * it: one Chronicle polity may feed exactly one state, and a state has
 * exactly one source. The Chronicle world keeps running on its own seed; this
 * table only says whose civilian mood it is allowed to speak for.
 */
export const chronicleLinks = pgTable(
	"chronicle_links",
	{
		id: integer("id").generatedByDefaultAsIdentity().primaryKey(),
		/** The real state whose mood this Chronicle polity feeds. */
		stateId: integer("state_id")
			.notNull()
			.references(() => states.id, { onDelete: "cascade" }),
		/** Which stored Chronicle world (chronicle_worlds.seed). */
		worldSeed: text("world_seed").notNull(),
		/** Which polity inside that world (e.g. "pol1"). */
		polityId: text("polity_id").notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull()
	},
	(t) => ({
		stateIdx: uniqueIndex("idx_chronicle_link_state").on(t.stateId),
		seedPolityIdx: uniqueIndex("idx_chronicle_link_seed_polity").on(t.worldSeed, t.polityId)
	})
);

/** One influence factor behind a mood snapshot, stored for the state page. */
export interface StoredMoodFactor {
	key: string;
	label: string;
	value: number;
	blurb: string;
}

/**
 * The last civilian mood the Chronicle computed for a linked state. Written by
 * the background tick (one row per state), read by the state page and the
 * stability service - so neither has to deserialize a whole world to know how
 * the civilians feel. Rows survive the Chronicle going idle, which is why the
 * tick and updatedAt are kept: a stale mood is visible as stale.
 */
export const stateMoods = pgTable("state_moods", {
	stateId: integer("state_id")
		.primaryKey()
		.references(() => states.id, { onDelete: "cascade" }),
	worldSeed: text("world_seed").notNull(),
	polityId: text("polity_id").notNull(),
	/** 0-100 civilian mood from the Chronicle (see sim/mood.ts). */
	mood: integer("mood").notNull(),
	label: text("label").notNull(),
	factors: jsonb("factors").$type<StoredMoodFactor[]>().notNull(),
	/** The Chronicle tick the mood was read at. */
	tick: integer("tick").notNull(),
	updatedAt: timestamp("updated_at").defaultNow().notNull()
});

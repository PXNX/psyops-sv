// src/lib/server/schema-play.ts
// The live, minute-to-minute side of the game, kept apart from the main schema
// like schema-investments.ts: the event log and presence behind live updates,
// commander careers and daily directives, drills, battle orders, duels,
// forecasts, reactions and the weekly state effort.
//
// Everything in here is additive. Nothing in the main schema points at these
// tables, and the services reading them on existing pages fall back quietly
// when a table is missing, so the app keeps working on a database that has not
// been pushed yet.
import {
	bigint,
	boolean,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	varchar
} from "drizzle-orm/pg-core";
import type { DuelEnd, DuelState, DuelStatus } from "#lib/config/game/duels.config.js";
import { accounts, battleRounds, battles, states } from "./schema";

// ── Live updates ────────────────────────────────────────────────────────────

/**
 * What just happened, in order. Every server instance reads this log and hands
 * new rows to the players it holds a stream for, so an action on one instance
 * reaches players on all of them. Rows are pruned after a couple of days.
 */
export const liveEvents = pgTable(
	"live_events",
	{
		id: bigint("id", { mode: "number" }).generatedByDefaultAsIdentity().primaryKey(),
		/** Who should hear about it, e.g. "world", "battle:12" (live.config.ts). */
		topic: varchar("topic", { length: 80 }).notNull(),
		kind: varchar("kind", { length: 40 }).notNull(),
		actorId: text("actor_id").references(() => accounts.id, { onDelete: "cascade" }),
		payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull()
	},
	(t) => ({
		topicIdx: index("idx_live_events_topic").on(t.topic, t.id),
		createdIdx: index("idx_live_events_created").on(t.createdAt)
	})
);

/** Who is where right now. Kept fresh by the player's open live stream. */
export const livePresence = pgTable(
	"live_presence",
	{
		accountId: text("account_id")
			.notNull()
			.references(() => accounts.id, { onDelete: "cascade" }),
		topic: varchar("topic", { length: 80 }).notNull(),
		lastSeenAt: timestamp("last_seen_at").defaultNow().notNull()
	},
	(t) => ({
		pk: primaryKey({ columns: [t.accountId, t.topic] }),
		topicIdx: index("idx_live_presence_topic").on(t.topic, t.lastSeenAt)
	})
);

/** One reaction per player, subject and kind: applause, salutes, post reactions. */
export const liveReactions = pgTable(
	"live_reactions",
	{
		/** What is being reacted to, e.g. "article:12" or "salute:user-3:2026-12-21". */
		subject: varchar("subject", { length: 120 }).notNull(),
		accountId: text("account_id")
			.notNull()
			.references(() => accounts.id, { onDelete: "cascade" }),
		kind: varchar("kind", { length: 20 }).notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull()
	},
	(t) => ({ pk: primaryKey({ columns: [t.subject, t.accountId, t.kind] }) })
);

// ── Careers ─────────────────────────────────────────────────────────────────

/** A player's career: experience, streak, today's tally and duel record. */
export const commanderProgress = pgTable(
	"commander_progress",
	{
		accountId: text("account_id")
			.primaryKey()
			.references(() => accounts.id, { onDelete: "cascade" }),
		xp: integer("xp").default(0).notNull(),
		/** Days in a row on which every directive was completed. */
		streakDays: integer("streak_days").default(0).notNull(),
		bestStreak: integer("best_streak").default(0).notNull(),
		/** UTC day ("2026-12-21") the streak was last extended. */
		lastFullDay: varchar("last_full_day", { length: 10 }),
		/** UTC day `dayCounts` belongs to; a new day starts a fresh tally. */
		day: varchar("day", { length: 10 }),
		/** Actions already counted today, per kind, for the daily limits. */
		dayCounts: jsonb("day_counts").$type<Record<string, number>>().default({}).notNull(),
		duelRating: integer("duel_rating").default(1000).notNull(),
		duelWins: integer("duel_wins").default(0).notNull(),
		duelLosses: integer("duel_losses").default(0).notNull(),
		updatedAt: timestamp("updated_at").defaultNow().notNull()
	},
	(t) => ({
		xpIdx: index("idx_commander_progress_xp").on(t.xp),
		ratingIdx: index("idx_commander_progress_rating").on(t.duelRating)
	})
);

/** The three directives a player gets each UTC day. */
export const commanderDirectives = pgTable(
	"commander_directives",
	{
		accountId: text("account_id")
			.notNull()
			.references(() => accounts.id, { onDelete: "cascade" }),
		day: varchar("day", { length: 10 }).notNull(),
		slot: integer("slot").notNull(),
		directiveId: varchar("directive_id", { length: 40 }).notNull(),
		goal: integer("goal").notNull(),
		progress: integer("progress").default(0).notNull(),
		claimedAt: timestamp("claimed_at")
	},
	(t) => ({ pk: primaryKey({ columns: [t.accountId, t.day, t.slot] }) })
);

/**
 * One attempt at a drill. The server deals the seed, so the client can neither
 * pick an easy round nor report a score: the answer is checked against the seed
 * and the clock, once.
 */
export const drillRuns = pgTable(
	"drill_runs",
	{
		id: text("id").primaryKey(),
		accountId: text("account_id")
			.notNull()
			.references(() => accounts.id, { onDelete: "cascade" }),
		drillId: varchar("drill_id", { length: 40 }).notNull(),
		day: varchar("day", { length: 10 }).notNull(),
		seed: integer("seed").notNull(),
		/** Moves made so far, for drills answered step by step (the cipher). */
		moves: jsonb("moves").$type<string[]>().default([]).notNull(),
		/** 0-100 once finished, null while running. */
		score: integer("score"),
		durationMs: integer("duration_ms"),
		xp: integer("xp").default(0).notNull(),
		startedAt: timestamp("started_at").defaultNow().notNull(),
		finishedAt: timestamp("finished_at")
	},
	(t) => ({
		boardIdx: index("idx_drill_runs_board").on(t.drillId, t.day, t.score),
		playerIdx: index("idx_drill_runs_player").on(t.accountId, t.drillId, t.day)
	})
);

// ── Battle orders ───────────────────────────────────────────────────────────

/** One commander's sealed order for one coming round. */
export const battleOrders = pgTable(
	"battle_orders",
	{
		battleId: integer("battle_id")
			.notNull()
			.references(() => battles.id, { onDelete: "cascade" }),
		roundNumber: integer("round_number").notNull(),
		accountId: text("account_id")
			.notNull()
			.references(() => accounts.id, { onDelete: "cascade" }),
		side: varchar("side", { length: 10 }).notNull(),
		order: varchar("order_kind", { length: 10 }).notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull()
	},
	(t) => ({
		pk: primaryKey({ columns: [t.battleId, t.roundNumber, t.accountId] }),
		sideIdx: index("idx_battle_orders_side").on(t.battleId, t.roundNumber, t.side)
	})
);

/** What both sides turned out to have ordered, opened when the round is fought. */
export const battleRoundOrders = pgTable("battle_round_orders", {
	roundId: integer("round_id")
		.primaryKey()
		.references(() => battleRounds.id, { onDelete: "cascade" }),
	attackerOrder: varchar("attacker_order", { length: 10 }),
	defenderOrder: varchar("defender_order", { length: 10 }),
	attackerVotes: integer("attacker_votes").default(0).notNull(),
	defenderVotes: integer("defender_votes").default(0).notNull(),
	/** Damage multipliers in percent that the orders were worth. */
	attackerPercent: integer("attacker_percent").default(100).notNull(),
	defenderPercent: integer("defender_percent").default(100).notNull()
});

// ── Duels ───────────────────────────────────────────────────────────────────

/** A head-to-head skirmish on a scenario map between two players. */
export const duels = pgTable(
	"duels",
	{
		id: integer("id").generatedByDefaultAsIdentity().primaryKey(),
		/** Key into SCENARIO_BATTLES (seasons.config.ts). */
		scenarioId: varchar("scenario_id", { length: 40 }).notNull(),
		hostId: text("host_id")
			.notNull()
			.references(() => accounts.id, { onDelete: "cascade" }),
		guestId: text("guest_id").references(() => accounts.id, { onDelete: "cascade" }),
		/** A direct challenge: only this player may take the open seat. */
		invitedId: text("invited_id").references(() => accounts.id, { onDelete: "cascade" }),
		hostSide: varchar("host_side", { length: 40 }).notNull(),
		/** The board. `state.side` is always the side whose turn it is. */
		state: jsonb("state").$type<DuelState>().notNull(),
		/** open → active → finished, or cancelled before anyone joined. */
		status: varchar("status", { length: 12 }).$type<DuelStatus>().default("open").notNull(),
		/** How long a player has for one turn. */
		turnSeconds: integer("turn_seconds").notNull(),
		turnEndsAt: timestamp("turn_ends_at"),
		winnerId: text("winner_id").references(() => accounts.id, { onDelete: "set null" }),
		endReason: varchar("end_reason", { length: 20 }).$type<DuelEnd>(),
		/** The match opened from this one's rematch button. */
		rematchId: integer("rematch_id"),
		/** Bumped by every write; a page ignores a board older than the one it shows. */
		revision: integer("revision").default(0).notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at").defaultNow().notNull()
	},
	(t) => ({
		statusIdx: index("idx_duels_status").on(t.status, t.updatedAt),
		hostIdx: index("idx_duels_host").on(t.hostId),
		guestIdx: index("idx_duels_guest").on(t.guestId)
	})
);

// ── Forecasts and the weekly state effort ───────────────────────────────────

/** A player's call on how something will end: a battle, a bill, an election. */
export const forecasts = pgTable(
	"forecasts",
	{
		/** What is being called, e.g. "battle:12" or "proposal:4". */
		subject: varchar("subject", { length: 60 }).notNull(),
		accountId: text("account_id")
			.notNull()
			.references(() => accounts.id, { onDelete: "cascade" }),
		pick: varchar("pick", { length: 60 }).notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		settledAt: timestamp("settled_at"),
		correct: boolean("correct")
	},
	(t) => ({
		pk: primaryKey({ columns: [t.subject, t.accountId] }),
		playerIdx: index("idx_forecasts_player").on(t.accountId, t.createdAt)
	})
);

/** What the residents of a state achieved together in one week. */
export const stateEfforts = pgTable(
	"state_efforts",
	{
		stateId: integer("state_id")
			.notNull()
			.references(() => states.id, { onDelete: "cascade" }),
		/** ISO week ("2026-W52"). */
		week: varchar("week", { length: 8 }).notNull(),
		goal: integer("goal").notNull(),
		progress: integer("progress").default(0).notNull(),
		completedAt: timestamp("completed_at")
	},
	(t) => ({ pk: primaryKey({ columns: [t.stateId, t.week] }) })
);

/** One resident's share of the weekly effort, and whether they drew the bonus. */
export const stateEffortShares = pgTable(
	"state_effort_shares",
	{
		stateId: integer("state_id")
			.notNull()
			.references(() => states.id, { onDelete: "cascade" }),
		week: varchar("week", { length: 8 }).notNull(),
		accountId: text("account_id")
			.notNull()
			.references(() => accounts.id, { onDelete: "cascade" }),
		points: integer("points").default(0).notNull(),
		claimedAt: timestamp("claimed_at")
	},
	(t) => ({
		pk: primaryKey({ columns: [t.stateId, t.week, t.accountId] }),
		playerIdx: index("idx_state_effort_shares_player").on(t.accountId, t.week)
	})
);

export type LiveEventRow = typeof liveEvents.$inferSelect;
export type Duel = typeof duels.$inferSelect;
export type DrillRun = typeof drillRuns.$inferSelect;
export type CommanderProgressRow = typeof commanderProgress.$inferSelect;
export type CommanderDirectiveRow = typeof commanderDirectives.$inferSelect;

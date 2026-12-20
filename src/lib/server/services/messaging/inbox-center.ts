// src/lib/server/services/messaging/inbox-center.ts
// The inbox notification centre: filter parsing, chip counts and day groups,
// plus the reads and writes the inbox page shares with the header badge.

import { and, count, desc, eq, inArray } from "drizzle-orm";
import { dtgDate, dtgDayKey, dtgDaysAgo } from "#lib/utils/dtg.js";
import { inboxMessages } from "../../schema.js";
import type { Database } from "../../db.js";

/** Message kinds in chip order. Mirrors the inbox_message_type enum. */
export const INBOX_KINDS = ["medal_award", "system", "state_broadcast", "party_broadcast", "moderation"] as const;
export type InboxKind = (typeof INBOX_KINDS)[number];
/** `?filter=` value: everything, or one message kind. */
export type InboxFilter = "all" | InboxKind;

/** Newest messages rendered per filter view. */
export const INBOX_PAGE_SIZE = 50;

export function isInboxKind(value: string): value is InboxKind {
	return (INBOX_KINDS as readonly string[]).includes(value);
}

/** `?filter=` is user input: unknown or missing values fall back to "all". */
export function parseInboxFilter(value: string | null | undefined): InboxFilter {
	return value && isInboxKind(value) ? value : "all";
}

/** `?unread=1` turns the unread-only view on, on top of the kind filter. */
export function parseUnreadOnly(value: string | null | undefined): boolean {
	return value === "1" || value === "true";
}

export interface InboxCounts {
	/** Messages of every kind. */
	all: number;
	/** Unread messages of every kind. */
	unread: number;
	byKind: Record<InboxKind, number>;
	unreadByKind: Record<InboxKind, number>;
}

/** Fold a (kind, read) count breakdown into the totals the filter chips show. */
export function buildInboxCounts(
	rows: readonly { messageType: InboxKind; isRead: boolean; total: number }[]
): InboxCounts {
	const byKind = Object.fromEntries(INBOX_KINDS.map((kind) => [kind, 0])) as Record<InboxKind, number>;
	const unreadByKind = Object.fromEntries(INBOX_KINDS.map((kind) => [kind, 0])) as Record<InboxKind, number>;
	const counts: InboxCounts = { all: 0, unread: 0, byKind, unreadByKind };
	for (const row of rows) {
		counts.all += row.total;
		byKind[row.messageType] += row.total;
		if (!row.isRead) {
			counts.unread += row.total;
			unreadByKind[row.messageType] += row.total;
		}
	}
	return counts;
}

export interface InboxDayGroup<M> {
	/** UTC day key, "2026-11-12". */
	key: string;
	/** "Today", "Yesterday" or the NATO date ("12 NOV 2026"). */
	label: string;
	/** Unread messages in this day. */
	unread: number;
	messages: M[];
}

/**
 * Group messages by UTC day, newest group first (the input is newest first).
 * Today/Yesterday are relative to `now`; older days read as their NATO date.
 */
export function groupInboxByDay<M extends { sentAt: Date | string; isRead: boolean }>(
	messages: readonly M[],
	now: Date
): InboxDayGroup<M>[] {
	const groups = new Map<string, InboxDayGroup<M>>();
	for (const message of messages) {
		const key = dtgDayKey(message.sentAt);
		let group = groups.get(key);
		if (!group) {
			const daysAgo = dtgDaysAgo(message.sentAt, now);
			group = {
				key,
				label: daysAgo === 0 ? "Today" : daysAgo === 1 ? "Yesterday" : dtgDate(message.sentAt),
				unread: 0,
				messages: []
			};
			groups.set(key, group);
		}
		group.messages.push(message);
		if (!message.isRead) group.unread += 1;
	}
	return [...groups.values()];
}

export interface InboxTarget {
	messageType: InboxKind;
	stateId: number | null;
	partyId: number | null;
}

/**
 * The page a notice is about, when the message carries a usable reference:
 * state broadcasts point at their state, party broadcasts at their party.
 * inbox_messages has no generic url column, so every other kind has no target.
 */
export function inboxTarget(message: InboxTarget): string | null {
	if (message.messageType === "state_broadcast" && message.stateId != null) return `/state/${message.stateId}`;
	if (message.messageType === "party_broadcast" && message.partyId != null) return `/party/${message.partyId}`;
	return null;
}

/** One filter view of the inbox, plus the counts over the whole inbox. */
export async function loadInboxMessages(db: Database, userId: string, filter: InboxFilter, unreadOnly = false) {
	const recipient = eq(inboxMessages.recipientId, userId);
	const where = and(
		recipient,
		filter === "all" ? undefined : eq(inboxMessages.messageType, filter),
		unreadOnly ? eq(inboxMessages.isRead, false) : undefined
	);

	const [messages, countRows] = await Promise.all([
		db.query.inboxMessages.findMany({
			where,
			orderBy: [desc(inboxMessages.sentAt)],
			limit: INBOX_PAGE_SIZE,
			columns: {
				id: true,
				messageType: true,
				subject: true,
				content: true,
				isRead: true,
				sentAt: true,
				senderId: true,
				stateId: true,
				partyId: true
			},
			with: { sender: { columns: { id: true }, with: { profile: { columns: { name: true } } } } }
		}),
		db
			.select({ messageType: inboxMessages.messageType, isRead: inboxMessages.isRead, total: count() })
			.from(inboxMessages)
			.where(recipient)
			.groupBy(inboxMessages.messageType, inboxMessages.isRead)
	]);

	return { messages, counts: buildInboxCounts(countRows), truncated: messages.length >= INBOX_PAGE_SIZE };
}

/** Mark specific messages read; ids of another recipient are ignored. Returns how many changed. */
export async function markInboxRead(db: Database, userId: string, ids: readonly number[]): Promise<number> {
	if (ids.length === 0) return 0;
	const rows = await db
		.update(inboxMessages)
		.set({ isRead: true })
		.where(and(eq(inboxMessages.recipientId, userId), inArray(inboxMessages.id, [...ids])))
		.returning({ id: inboxMessages.id });
	return rows.length;
}

/** Mark every unread message of one recipient read. Returns how many changed. */
export async function markAllInboxRead(db: Database, userId: string): Promise<number> {
	const rows = await db
		.update(inboxMessages)
		.set({ isRead: true })
		.where(and(eq(inboxMessages.recipientId, userId), eq(inboxMessages.isRead, false)))
		.returning({ id: inboxMessages.id });
	return rows.length;
}

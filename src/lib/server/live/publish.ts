// src/lib/server/live/publish.ts
// Telling other players that something happened. Publishing is best effort: a
// lost notice only means a page refreshes a little later, so nothing in here
// may ever fail the action that triggered it.
import { lt } from "drizzle-orm";
import { LIVE, type LiveEvent } from "#lib/config/game/live.config.js";
import type { Database } from "../db";
import { liveEvents, livePresence, type LiveEventRow } from "../schema-play";

export interface LiveNotice {
	topic: string;
	kind: string;
	actorId?: string | null;
	data?: Record<string, unknown>;
}

type Wake = (events: LiveEvent[]) => void;
const wakers = new Set<Wake>();

/** The hub registers here so players on the same server hear without a delay. */
export function onPublished(wake: Wake): () => void {
	wakers.add(wake);
	return () => wakers.delete(wake);
}

export function toLiveEvent(row: LiveEventRow): LiveEvent {
	return {
		id: row.id,
		topic: row.topic,
		kind: row.kind,
		actorId: row.actorId,
		at: row.createdAt.toISOString(),
		data: row.payload
	};
}

let lastComplaint = 0;

/** Log a live-layer problem at most once a minute: it is never urgent. */
export function complain(what: string, err: unknown): void {
	const now = Date.now();
	if (now - lastComplaint < 60_000) return;
	lastComplaint = now;
	console.warn(`[live] ${what}:`, err instanceof Error ? err.message : err);
}

/** Write notices to the event log. Call it after the transaction committed. */
export async function publish(db: Database, notices: LiveNotice | LiveNotice[]): Promise<void> {
	const list = Array.isArray(notices) ? notices : [notices];
	if (list.length === 0) return;
	try {
		const rows = await db
			.insert(liveEvents)
			.values(
				list.map((notice) => ({
					topic: notice.topic,
					kind: notice.kind,
					actorId: notice.actorId ?? null,
					payload: notice.data ?? {}
				}))
			)
			.returning();
		const events = rows.map(toLiveEvent);
		for (const wake of wakers) wake(events);
		// Housekeeping rides along with one publish in a hundred.
		if (Math.random() < 0.01) await pruneLive(db);
	} catch (err) {
		complain("could not publish", err);
	}
}

/** Drop events and presence rows nobody will ask for again. */
export async function pruneLive(db: Database, now: Date = new Date()): Promise<void> {
	await Promise.all([
		db.delete(liveEvents).where(lt(liveEvents.createdAt, new Date(now.getTime() - LIVE.RETAIN_HOURS * 3_600_000))),
		db.delete(livePresence).where(lt(livePresence.lastSeenAt, new Date(now.getTime() - 10 * LIVE.PRESENCE_TTL_MS)))
	]);
}

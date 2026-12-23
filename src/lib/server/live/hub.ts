// src/lib/server/live/hub.ts
// One hub per server instance. It follows the shared event log while at least
// one player on this instance is listening, hands every new event to the
// streams that asked for its topic, and keeps the presence lists current.
//
// The log lives in the database because players are spread over several server
// instances that share nothing else. A notice published on this instance skips
// the wait (see onPublished); one from elsewhere arrives with the next poll.
import { and, asc, desc, gt, inArray } from "drizzle-orm";
import { isPresenceTopic, LIVE, type LiveEvent, type LivePresence } from "#lib/config/game/live.config.js";
import type { Database } from "../db";
import { liveEvents } from "../schema-play";
import { markGone, markPresent, readPresence, type LogoResolver } from "./presence";
import { complain, onPublished, toLiveEvent } from "./publish";

export interface LiveListener {
	accountId: string;
	topics: ReadonlySet<string>;
	/** False for players who prefer not to be seen: they still see others. */
	visible: boolean;
	onEvent: (event: LiveEvent) => void;
	onPresence: (presence: LivePresence) => void;
}

/**
 * Ids are handed out before a transaction commits, so a row can appear after
 * one with a higher id. Every poll looks back over this many ids and skips the
 * ones already delivered.
 */
const LOOKBACK = 60;
const SEEN_MAX = 2_000;

export class LiveHub {
	#listeners = new Set<LiveListener>();
	#cursor: number | null = null;
	#seen = new Set<number>();
	#lastPresence = new Map<string, string>();
	#pollTimer: ReturnType<typeof setTimeout> | null = null;
	#presenceTimer: ReturnType<typeof setInterval> | null = null;
	#beatTimer: ReturnType<typeof setInterval> | null = null;
	#polling: Promise<void> | null = null;
	#lastActivity = 0;
	#unhook: (() => void) | null = null;
	#starting: Promise<void> | null = null;
	/** Counts stops, so a read that was under way when everyone left is dropped. */
	#epoch = 0;

	constructor(
		private readonly db: Database,
		private readonly logoUrl: LogoResolver
	) {}

	get size(): number {
		return this.#listeners.size;
	}

	/** The newest event id this instance knows about. */
	get cursor(): number {
		return this.#cursor ?? 0;
	}

	/** Start listening. Resolves once events are flowing; returns the way out. */
	async join(listener: LiveListener): Promise<() => Promise<void>> {
		this.#listeners.add(listener);
		try {
			await this.#start();
			await this.#announce(listener);
		} catch (err) {
			complain("could not join", err);
		}
		let left = false;
		return async () => {
			if (left) return;
			left = true;
			this.#listeners.delete(listener);
			if (this.#listeners.size === 0) this.#stop();
			await this.#withdraw(listener);
		};
	}

	/**
	 * Events on these topics after `after`, oldest first. `complete` is false
	 * when more was missed than is worth replaying and the page should simply
	 * load its data again.
	 */
	async replay(topics: string[], after: number): Promise<{ events: LiveEvent[]; complete: boolean }> {
		if (topics.length === 0) return { events: [], complete: true };
		const rows = await this.db
			.select()
			.from(liveEvents)
			.where(and(inArray(liveEvents.topic, topics), gt(liveEvents.id, after)))
			.orderBy(asc(liveEvents.id))
			.limit(LIVE.REPLAY_MAX + 1);
		return { events: rows.slice(0, LIVE.REPLAY_MAX).map(toLiveEvent), complete: rows.length <= LIVE.REPLAY_MAX };
	}

	async newestId(): Promise<number> {
		const [row] = await this.db.select({ id: liveEvents.id }).from(liveEvents).orderBy(desc(liveEvents.id)).limit(1);
		return row?.id ?? 0;
	}

	async presence(topics: string[]): Promise<LivePresence[]> {
		return readPresence(this.db, topics.filter(isPresenceTopic), this.logoUrl);
	}

	async #start(): Promise<void> {
		this.#unhook ??= onPublished((events) => this.#deliver(events));
		if (this.#cursor === null) {
			this.#starting ??= this.#findCursor().finally(() => (this.#starting = null));
			await this.#starting;
		}
		if (this.#listeners.size === 0) return;
		this.#schedulePoll();
		this.#presenceTimer ??= setInterval(() => void this.#refreshPresence(), LIVE.PRESENCE_POLL_MS);
		this.#beatTimer ??= setInterval(() => void this.#beat(), LIVE.PRESENCE_BEAT_MS);
	}

	async #findCursor(): Promise<void> {
		const epoch = this.#epoch;
		const newest = await this.newestId();
		if (epoch !== this.#epoch) return;
		// Whatever is already in the log happened before anyone listened here.
		for (let id = Math.max(1, newest - LOOKBACK); id <= newest; id++) this.#seen.add(id);
		this.#cursor = newest;
	}

	#stop(): void {
		this.#epoch++;
		if (this.#pollTimer) clearTimeout(this.#pollTimer);
		if (this.#presenceTimer) clearInterval(this.#presenceTimer);
		if (this.#beatTimer) clearInterval(this.#beatTimer);
		this.#pollTimer = null;
		this.#presenceTimer = null;
		this.#beatTimer = null;
		this.#unhook?.();
		this.#unhook = null;
		// The next listener starts from whatever is newest then.
		this.#cursor = null;
		this.#seen.clear();
		this.#lastPresence.clear();
	}

	#schedulePoll(): void {
		if (this.#pollTimer || this.#listeners.size === 0) return;
		const quiet = Date.now() - this.#lastActivity > LIVE.IDLE_AFTER_MS;
		this.#pollTimer = setTimeout(
			() => {
				this.#pollTimer = null;
				void this.poll().finally(() => this.#schedulePoll());
			},
			quiet ? LIVE.POLL_IDLE_MS : LIVE.POLL_MS
		);
	}

	/** Read what is new in the log and pass it on. Concurrent calls share one read. */
	poll(): Promise<void> {
		this.#polling ??= this.#read().finally(() => (this.#polling = null));
		return this.#polling;
	}

	async #read(): Promise<void> {
		if (this.#cursor === null) return;
		const epoch = this.#epoch;
		try {
			const rows = await this.db
				.select()
				.from(liveEvents)
				.where(gt(liveEvents.id, this.#cursor - LOOKBACK))
				.orderBy(asc(liveEvents.id))
				.limit(500);
			if (rows.length === 0 || epoch !== this.#epoch) return;
			this.#cursor = Math.max(this.#cursor ?? 0, rows[rows.length - 1]!.id);
			this.#deliver(rows.map(toLiveEvent));
		} catch (err) {
			complain("could not read the event log", err);
		}
	}

	#deliver(events: LiveEvent[]): void {
		for (const event of events) {
			if (this.#seen.has(event.id)) continue;
			this.#seen.add(event.id);
			this.#lastActivity = Date.now();
			for (const listener of [...this.#listeners]) {
				if (listener.topics.has(event.topic)) listener.onEvent(event);
			}
		}
		if (this.#seen.size > SEEN_MAX) {
			this.#seen = new Set([...this.#seen].sort((a, b) => a - b).slice(-SEEN_MAX / 2));
		}
	}

	#presenceTopicsOf(listener: LiveListener): string[] {
		return [...listener.topics].filter(isPresenceTopic);
	}

	async #announce(listener: LiveListener): Promise<void> {
		const topics = this.#presenceTopicsOf(listener);
		if (topics.length === 0) return;
		if (listener.visible) await markPresent(this.db, listener.accountId, topics);
		await this.#refreshPresence(topics, listener);
	}

	async #withdraw(listener: LiveListener): Promise<void> {
		if (!listener.visible) return;
		// The same player may have the page open in a second tab on this instance.
		const still = new Set<string>();
		for (const other of this.#listeners) {
			if (other.accountId === listener.accountId && other.visible) {
				for (const topic of other.topics) still.add(topic);
			}
		}
		const gone = this.#presenceTopicsOf(listener).filter((topic) => !still.has(topic));
		if (gone.length === 0) return;
		try {
			await markGone(this.db, listener.accountId, gone);
			if (this.#listeners.size > 0) await this.#refreshPresence(gone);
		} catch (err) {
			complain("could not record a departure", err);
		}
	}

	async #beat(): Promise<void> {
		const topicsOf = new Map<string, Set<string>>();
		for (const listener of this.#listeners) {
			if (!listener.visible) continue;
			const topics = topicsOf.get(listener.accountId) ?? new Set<string>();
			for (const topic of this.#presenceTopicsOf(listener)) topics.add(topic);
			topicsOf.set(listener.accountId, topics);
		}
		try {
			for (const [accountId, topics] of topicsOf) await markPresent(this.db, accountId, [...topics]);
		} catch (err) {
			complain("could not refresh presence", err);
		}
	}

	/** Tell listeners who is there; a newcomer always gets the current list. */
	async #refreshPresence(only?: string[], newcomer?: LiveListener): Promise<void> {
		const topics = new Set<string>();
		for (const listener of this.#listeners) {
			for (const topic of this.#presenceTopicsOf(listener)) {
				if (!only || only.includes(topic)) topics.add(topic);
			}
		}
		if (topics.size === 0) return;
		try {
			for (const presence of await readPresence(this.db, [...topics], this.logoUrl)) {
				// Signed logo URLs change on every read; only people matter here.
				const fingerprint = `${presence.count}|${presence.people.map((person) => `${person.id}:${person.name}`).join(",")}`;
				const changed = this.#lastPresence.get(presence.topic) !== fingerprint;
				this.#lastPresence.set(presence.topic, fingerprint);
				for (const listener of [...this.#listeners]) {
					if (listener.topics.has(presence.topic) && (changed || listener === newcomer)) listener.onPresence(presence);
				}
			}
		} catch (err) {
			complain("could not read presence", err);
		}
	}
}

// src/lib/live.svelte.ts
// The browser's end of the live link. One stream per tab carries every topic
// the open page follows; components say what they want to hear with `onLive`
// and `presenceAt`, and the link opens, closes and catches up by itself.
import { untrack } from "svelte";
import { SvelteMap } from "svelte/reactivity";
import { browser } from "$app/env";
import { invalidate, invalidateAll } from "$app/navigation";
import {
	isPresenceTopic,
	LIVE,
	type LiveEvent,
	type LivePerson,
	type LivePresence
} from "#lib/config/game/live.config.js";

/**
 * idle: nothing to follow. connecting: first dial. live: hearing heartbeats.
 * retrying: dropped, dialling again. paused: the tab is hidden. polling: this
 * network blocks streams, so the page asks instead. offline: no network.
 */
export type LinkStatus = "idle" | "connecting" | "live" | "retrying" | "paused" | "polling" | "offline";

type Handler = (event: LiveEvent) => void;

const QUIET_KEY = "psyops:appear-offline";
const NOBODY: LivePresence = { topic: "", count: 0, people: [] };

class LiveClient {
	status = $state<LinkStatus>("idle");
	/** Prefer not to be listed as online. Stored on this device. */
	quiet = $state(false);
	/** World headlines heard since the page was opened, newest first. */
	headlines = $state.raw<LiveEvent[]>([]);
	#presence = new SvelteMap<string, LivePresence>();

	#following = new Map<string, number>();
	#handlers = new Map<string, Set<Handler>>();
	#resyncs = new Set<() => void>();
	#personal: string | null = null;

	#source: EventSource | null = null;
	#dialled = "";
	#lastId: number | null = null;
	#seen = new Set<number>();
	#lastHeard = 0;
	#failures = 0;
	#clockSkew = 0;
	#started = false;
	#syncTimer: ReturnType<typeof setTimeout> | undefined;
	#retryTimer: ReturnType<typeof setTimeout> | undefined;
	#hiddenTimer: ReturnType<typeof setTimeout> | undefined;
	#pollTimer: ReturnType<typeof setInterval> | undefined;

	/** Called once by the shell; everything else works through `follow`. */
	start(accountTopic: string | null): () => void {
		if (!browser) return () => {};
		this.#personal = accountTopic;
		this.#started = true;
		try {
			this.quiet = localStorage.getItem(QUIET_KEY) === "1";
		} catch {
			// Storage blocked: stay visible, which is the default.
		}
		const onVisibility = () => this.#onVisibility();
		const onOnline = () => this.#redial();
		const onOffline = () => {
			this.#hangUp();
			this.status = "offline";
		};
		// An open stream would keep the page out of the back/forward cache.
		const onHide = () => this.#hangUp();
		const onShow = (event: PageTransitionEvent) => event.persisted && this.#redial();
		document.addEventListener("visibilitychange", onVisibility);
		window.addEventListener("online", onOnline);
		window.addEventListener("offline", onOffline);
		window.addEventListener("pagehide", onHide);
		window.addEventListener("pageshow", onShow);
		const watchdog = setInterval(() => this.#watch(), 10_000);
		this.#sync();
		return () => {
			document.removeEventListener("visibilitychange", onVisibility);
			window.removeEventListener("online", onOnline);
			window.removeEventListener("offline", onOffline);
			window.removeEventListener("pagehide", onHide);
			window.removeEventListener("pageshow", onShow);
			clearInterval(watchdog);
			clearTimeout(this.#hiddenTimer);
			this.#started = false;
			this.#hangUp();
			this.status = "idle";
		};
	}

	/** Hear about a topic until the returned function is called. */
	follow(topic: string, handler?: Handler): () => void {
		if (!browser) return () => {};
		this.#following.set(topic, (this.#following.get(topic) ?? 0) + 1);
		if (handler) {
			const set = this.#handlers.get(topic) ?? new Set<Handler>();
			set.add(handler);
			this.#handlers.set(topic, set);
		}
		this.#scheduleSync();
		return () => {
			const left = (this.#following.get(topic) ?? 1) - 1;
			if (left <= 0) {
				this.#following.delete(topic);
				this.#presence.delete(topic);
			} else this.#following.set(topic, left);
			if (handler) this.#handlers.get(topic)?.delete(handler);
			this.#scheduleSync();
		};
	}

	/** Run when too much was missed to replay and data should be loaded again. */
	onResync(handler: () => void): () => void {
		this.#resyncs.add(handler);
		return () => this.#resyncs.delete(handler);
	}

	presence(topic: string): LivePresence {
		return this.#presence.get(topic) ?? NOBODY;
	}

	/** The server's clock, for countdowns two players must agree on. */
	now(): number {
		return Date.now() + this.#clockSkew;
	}

	setQuiet(quiet: boolean): void {
		this.quiet = quiet;
		try {
			localStorage.setItem(QUIET_KEY, quiet ? "1" : "0");
		} catch {
			// The choice just won't survive a reload.
		}
		this.#redial();
	}

	#wanted(): string {
		return [...this.#following.keys()]
			.filter((topic) => topic !== this.#personal)
			.sort()
			.slice(0, LIVE.MAX_TOPICS)
			.join(",");
	}

	/** Leaving one page and entering the next is one change, not two. */
	#scheduleSync(): void {
		clearTimeout(this.#syncTimer);
		this.#syncTimer = setTimeout(() => this.#sync(), 150);
	}

	#sync(): void {
		if (!this.#started || this.status === "paused" || this.status === "offline") return;
		if ((this.#source || this.#pollTimer) && this.#wanted() === this.#dialled) return;
		this.#dial();
	}

	#redial(): void {
		if (!this.#started) return;
		this.#hangUp();
		if (document.visibilityState === "hidden") {
			this.status = "paused";
			return;
		}
		this.#dial();
	}

	#hangUp(): void {
		clearTimeout(this.#retryTimer);
		clearInterval(this.#pollTimer);
		this.#pollTimer = undefined;
		this.#source?.close();
		this.#source = null;
	}

	#query(): URLSearchParams {
		const params = new URLSearchParams();
		const topics = this.#wanted();
		if (topics) params.set("topics", topics);
		if (this.#lastId !== null) params.set("after", String(this.#lastId));
		if (this.quiet) params.set("quiet", "1");
		return params;
	}

	#dial(): void {
		this.#hangUp();
		if (!navigator.onLine) {
			this.status = "offline";
			return;
		}
		this.#dialled = this.#wanted();
		if (this.#failures >= 3) return this.#startPolling();

		if (this.status !== "live") this.status = this.#failures > 0 ? "retrying" : "connecting";
		const source = new EventSource(`/api/live?${this.#query()}`);
		this.#source = source;
		this.#lastHeard = Date.now();

		source.addEventListener("hello", (event) => {
			this.#heard(event);
			this.#failures = 0;
			this.status = "live";
		});
		source.addEventListener("beat", (event) => this.#heard(event));
		source.addEventListener("live", (event) => {
			this.#heard(event);
			this.#receive(JSON.parse(event.data) as LiveEvent);
		});
		source.addEventListener("presence", (event) => {
			this.#heard(event);
			const presence = JSON.parse(event.data) as LivePresence;
			this.#presence.set(presence.topic, presence);
		});
		source.addEventListener("resync", (event) => {
			this.#heard(event);
			for (const handler of this.#resyncs) handler();
		});
		// The server hangs up regularly; spread the callbacks a little.
		source.addEventListener("bye", (event) => {
			this.#heard(event);
			source.close();
			this.#retryTimer = setTimeout(() => this.#dial(), Math.random() * 1_500);
		});
		source.addEventListener("error", () => {
			if (this.#source !== source) return;
			source.close();
			this.#failures++;
			this.status = "retrying";
			this.#retryTimer = setTimeout(
				() => this.#dial(),
				Math.min(15_000, 1_000 * 2 ** this.#failures) * (0.7 + Math.random() * 0.6)
			);
		});
	}

	#heard(event: MessageEvent): void {
		this.#lastHeard = Date.now();
		const id = Number(event.lastEventId);
		if (event.lastEventId !== "" && Number.isSafeInteger(id)) this.#lastId = Math.max(this.#lastId ?? 0, id);
		if (event.type === "hello") {
			const now = (JSON.parse(event.data) as { now?: number }).now;
			if (typeof now === "number") this.#clockSkew = now - Date.now();
		}
	}

	#receive(event: LiveEvent): void {
		// A reconnect may replay what already arrived.
		if (this.#seen.has(event.id)) return;
		this.#seen.add(event.id);
		if (this.#seen.size > 600) this.#seen = new Set([...this.#seen].slice(-300));
		if (event.topic === "world") this.headlines = [event, ...this.headlines].slice(0, 40);
		for (const handler of [...(this.#handlers.get(event.topic) ?? [])]) {
			try {
				handler(event);
			} catch (err) {
				console.error("live handler failed", err);
			}
		}
	}

	#watch(): void {
		if (this.#source && Date.now() - this.#lastHeard > LIVE.SILENCE_MS) {
			this.#failures++;
			this.status = "retrying";
			this.#dial();
		}
	}

	#onVisibility(): void {
		clearTimeout(this.#hiddenTimer);
		if (document.visibilityState === "hidden") {
			this.#hiddenTimer = setTimeout(() => {
				this.#hangUp();
				if (this.status !== "offline") this.status = "paused";
			}, LIVE.HIDDEN_CLOSE_MS);
		} else if (this.status === "paused" || (!this.#source && !this.#pollTimer)) {
			this.#failures = 0;
			this.#redial();
		}
	}

	/** Ask instead of listen, for networks that hold event streams back. */
	#startPolling(): void {
		this.status = "polling";
		let tries = 0;
		const ask = async () => {
			try {
				const response = await fetch(`/api/live?mode=poll&${this.#query()}`);
				if (response.status === 401) {
					this.#hangUp();
					this.status = "idle";
					return;
				}
				if (!response.ok) throw new Error(String(response.status));
				const answer = (await response.json()) as {
					cursor: number;
					events: LiveEvent[];
					complete: boolean;
					presence: LivePresence[];
				};
				for (const event of answer.events) this.#receive(event);
				for (const presence of answer.presence) this.#presence.set(presence.topic, presence);
				if (!answer.complete) for (const handler of this.#resyncs) handler();
				this.#lastId = Math.max(this.#lastId ?? 0, answer.cursor);
				this.status = "polling";
				// Try the real thing again once in a while.
				if (++tries >= 5) {
					this.#failures = 2;
					this.#dial();
				}
			} catch {
				this.status = "retrying";
			}
		};
		void ask();
		this.#pollTimer = setInterval(ask, LIVE.FALLBACK_POLL_MS);
	}
}

export const live = new LiveClient();

// ── Hooks for components ────────────────────────────────────────────────────

type MaybeTopic = string | null | undefined | false;

/** Hear events on one or more topics for as long as the component lives. */
export function onLive(topics: () => MaybeTopic | MaybeTopic[], handler: Handler): void {
	$effect(() => {
		const wanted = [topics()].flat().filter((topic): topic is string => !!topic);
		const stops = wanted.map((topic) => live.follow(topic, (event) => untrack(() => handler(event))));
		return () => stops.forEach((stop) => stop());
	});
}

/** Everyone on a presence topic, kept current. */
export function presenceAt(topic: () => MaybeTopic): { readonly count: number; readonly people: LivePerson[] } {
	$effect(() => {
		const wanted = topic();
		if (wanted && isPresenceTopic(wanted)) return live.follow(wanted);
	});
	const current = $derived.by(() => {
		const wanted = topic();
		return wanted ? live.presence(wanted) : NOBODY;
	});
	return {
		get count() {
			return current.count;
		},
		get people() {
			return current.people;
		}
	};
}

// ── Refreshing page data ────────────────────────────────────────────────────

const REFRESH_GAP_MS = 2_000;
const lastRefresh = new Map<string, number>();
const pendingRefresh = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Load page data again because something changed. A burst of events causes one
 * refresh, and the same data is never loaded more than once in two seconds.
 */
export function refreshSoon(dependency?: string): void {
	if (!browser) return;
	const key = dependency ?? "*";
	if (pendingRefresh.has(key)) return;
	const wait = Math.max(120, (lastRefresh.get(key) ?? 0) + REFRESH_GAP_MS - Date.now());
	pendingRefresh.set(
		key,
		setTimeout(() => {
			pendingRefresh.delete(key);
			lastRefresh.set(key, Date.now());
			void (dependency ? invalidate(dependency) : invalidateAll());
		}, wait)
	);
}

/** Reloading under someone's hands would undo what they are typing or choosing. */
function handsFull(): boolean {
	const active = document.activeElement;
	if (
		active?.matches("input:not([type=checkbox], [type=radio], [type=button]), textarea, select, [contenteditable=true]")
	)
		return true;
	return document.querySelector("dialog[open]") !== null;
}

let waitingRefresh: ReturnType<typeof setTimeout> | undefined;

/** Load the whole page's data again at the next moment it disturbs nobody. */
export function refreshPageGently(): void {
	if (!browser || waitingRefresh) return;
	if (!handsFull()) return refreshSoon();
	waitingRefresh = setTimeout(() => {
		waitingRefresh = undefined;
		refreshPageGently();
	}, 2_500);
}

export interface RefreshOptions {
	/** The `depends()` key to load again; all page data when left out. */
	dependency?: string;
	/** The signed-in player. Their own actions already refresh the page. */
	self?: string | null;
	/** Only refresh for some events. */
	when?: (event: LiveEvent) => boolean;
}

/** Keep the page's data current whenever something happens on a topic. */
export function refreshOnLive(topics: () => MaybeTopic | MaybeTopic[], options: RefreshOptions = {}): void {
	onLive(topics, (event) => {
		if (options.when && !options.when(event)) return;
		if (options.self && event.actorId === options.self && document.hasFocus()) return;
		refreshSoon(options.dependency);
	});
	$effect(() => live.onResync(() => refreshSoon(options.dependency)));
}

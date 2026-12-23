// src/lib/config/game/live.config.ts
// The vocabulary of the live layer, shared by the server that publishes events
// and the browser that shows them: which topics exist, how often things are
// checked, and how a world event reads on the wire.

export const LIVE = {
	/** How often a server looks for new events while somebody is listening. */
	POLL_MS: 1_500,
	/** The same when nothing has happened for a while. */
	POLL_IDLE_MS: 4_000,
	IDLE_AFTER_MS: 45_000,
	/** A heartbeat tells the browser the link is alive and how far the log is. */
	HEARTBEAT_MS: 15_000,
	/** The browser gives a silent link this long before it dials again. */
	SILENCE_MS: 40_000,
	/** Streams end on purpose before a serverless platform cuts them off. */
	STREAM_LIFETIME_MS: 270_000,
	/** A player counts as present for this long after their last sign of life. */
	PRESENCE_TTL_MS: 60_000,
	PRESENCE_BEAT_MS: 25_000,
	PRESENCE_POLL_MS: 8_000,
	/** Most names a presence list carries; the count is always complete. */
	PRESENCE_LIST_MAX: 24,
	/** Topics one stream may follow. */
	MAX_TOPICS: 12,
	/** Missed events replayed after a reconnect; beyond this the page reloads its data. */
	REPLAY_MAX: 150,
	/** Events are kept this long, for reconnects and the "recently" lists. */
	RETAIN_HOURS: 48,
	/** A hidden tab hangs up after this long and catches up when it returns. */
	HIDDEN_CLOSE_MS: 60_000,
	/** How often the browser asks when a network blocks the live stream. */
	FALLBACK_POLL_MS: 6_000,
	/** A sale worth this much makes the world news. */
	LARGE_TRADE: 25_000
} as const;

// ── Topics ──────────────────────────────────────────────────────────────────

/** Builders for every topic, so nobody assembles the strings by hand. */
export const liveTopic = {
	/** Headline events everybody hears about. */
	world: "world",
	/** Everyone who is signed in and looking at the game. */
	online: "online",
	globalChat: "chat:global",
	partyChat: (partyId: number) => `chat:party:${partyId}`,
	/** A player's private line: inbox, direct messages, challenges. */
	user: (accountId: string) => `user:${accountId}`,
	battle: (id: number) => `battle:${id}`,
	war: (id: number) => `war:${id}`,
	market: "market",
	state: (id: number) => `state:${id}`,
	region: (id: number) => `region:${id}`,
	/** Map pings between the residents of one state. */
	allies: (stateId: number) => `allies:${stateId}`,
	duels: "duels",
	duel: (id: number) => `duel:${id}`,
	article: (id: number) => `article:${id}`,
	drill: (id: string) => `drill:${id}`,
	/** A Chronicle world. Seeds are free text, so they travel encoded. */
	chronicle: (seed: string) =>
		`chronicle:${encodeURIComponent(seed)
			.replace(/[!'()*]/g, "_")
			.slice(0, 60)}`,
	/** Who else is on this page. */
	at: (path: string) => `at:${path}`
} as const;

export interface ParsedTopic {
	kind: string;
	id: string | null;
}

const TOPIC_PATTERN = /^[a-z]+(?::[A-Za-z0-9_\-.~%/:]{1,72})?$/;

/** Kinds that must carry a numeric id. */
const NUMERIC_KINDS = new Set(["battle", "war", "state", "region", "allies", "duel", "article"]);
const BARE_KINDS = new Set(["world", "online", "market", "duels"]);
const TEXT_KINDS = new Set(["user", "drill", "chronicle", "at", "chat"]);

/** Read a topic, or null when it is not one the game uses. */
export function parseTopic(topic: string): ParsedTopic | null {
	if (topic.length > 80 || !TOPIC_PATTERN.test(topic)) return null;
	const split = topic.indexOf(":");
	const kind = split < 0 ? topic : topic.slice(0, split);
	const id = split < 0 ? null : topic.slice(split + 1);
	if (BARE_KINDS.has(kind)) return id === null ? { kind, id } : null;
	if (id === null) return null;
	if (NUMERIC_KINDS.has(kind)) return /^\d{1,9}$/.test(id) ? { kind, id } : null;
	if (kind === "chat") return id === "global" || /^party:\d{1,9}$/.test(id) ? { kind, id } : null;
	return TEXT_KINDS.has(kind) ? { kind, id } : null;
}

/** Topics that record who is there. The rest only carry events. */
export function isPresenceTopic(topic: string): boolean {
	return topic === liveTopic.online || /^(?:at|chat|duel|chronicle):/.test(topic);
}

/**
 * Pages that show who else is looking at them. Private pages (messages, inbox,
 * settings, staff areas) are left out, so nobody can see that you are there.
 */
const SHARED_PAGES =
	/^\/(?:$|map|war|battle|region|state|market|bonds|armaments|domains|ops|intel|supply|training|production|civic|parliament|bloc|party|seasons|duels|chronicle|posts|newspaper|company|factory|fallen|drills|glossary)(?:\/|$)/;

/** The presence topic of a page, or null when it is private. */
export function pageTopic(pathname: string): string | null {
	const path = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
	if (!SHARED_PAGES.test(path)) return null;
	const topic = liveTopic.at(path);
	return parseTopic(topic) ? topic : null;
}

// ── Events ──────────────────────────────────────────────────────────────────

export interface LiveEvent {
	id: number;
	topic: string;
	kind: string;
	actorId: string | null;
	/** ISO time. */
	at: string;
	data: Record<string, unknown>;
}

export interface LivePerson {
	id: string;
	name: string;
	logo: string | null;
}

export interface LivePresence {
	topic: string;
	count: number;
	people: LivePerson[];
}

export type LiveTone = "neutral" | "good" | "bad" | "politics" | "gold";

export interface LiveLine {
	text: string;
	href: string | null;
	tone: LiveTone;
}

const str = (value: unknown, fallback: string) => (typeof value === "string" && value !== "" ? value : fallback);
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/**
 * How a world event reads on the wire. Returns null for kinds that are only a
 * signal to refresh something and have nothing to say.
 */
export function describeLiveEvent(event: Pick<LiveEvent, "kind" | "data">): LiveLine | null {
	const d = event.data;
	const href = typeof d.href === "string" ? d.href : null;
	const who = str(d.who, "A commander");
	const where = str(d.where, "the front");
	switch (event.kind) {
		case "war.declared":
			return { text: `${str(d.a, "A state")} declares war on ${str(d.b, "a rival")}`, href, tone: "bad" };
		case "war.ended":
			return {
				text: `The war between ${str(d.a, "two states")} and ${str(d.b, "its rival")} is over`,
				href,
				tone: "good"
			};
		case "battle.started":
			return { text: `Battle opens in ${where}: ${str(d.a, "the attacker")} moves in`, href, tone: "bad" };
		case "battle.round":
			return { text: `Round ${num(d.round)} fought in ${where}`, href, tone: "neutral" };
		case "battle.ended":
			return { text: `${str(d.winner, "The defender")} wins the battle of ${where}`, href, tone: "gold" };
		case "strike.launched":
			return { text: `${str(d.a, "Unknown forces")} launch a strike on ${where}`, href, tone: "bad" };
		case "sanction.imposed":
			return { text: `${str(d.a, "A state")} sanctions ${str(d.b, "a rival")}`, href, tone: "politics" };
		case "bill.tabled":
			return { text: `${who} tables a bill in ${where}: ${str(d.title, "untitled")}`, href, tone: "politics" };
		case "bill.decided":
			return {
				text: `${where} ${d.passed === true ? "passes" : "rejects"} ${str(d.title, "a bill")}`,
				href,
				tone: d.passed === true ? "good" : "politics"
			};
		case "election.result":
			return { text: `${str(d.winner, "A new leader")} wins the vote in ${where}`, href, tone: "politics" };
		case "article.published":
			return { text: `${str(d.paper, who)} prints "${str(d.title, "an untitled piece")}"`, href, tone: "neutral" };
		case "career.promoted":
			return { text: `${who} is promoted to ${str(d.rank, "a new rank")}`, href, tone: "gold" };
		case "duel.open":
			return {
				text: `${who} is looking for an opponent on ${str(d.map, "the skirmish table")}`,
				href,
				tone: "neutral"
			};
		case "duel.finished":
			return {
				text: `${str(d.winner, "A commander")} beats ${str(d.loser, "a rival")} on ${str(d.map, "the skirmish table")}`,
				href,
				tone: "gold"
			};
		case "drill.record":
			return { text: `${who} sets today's best in ${str(d.drill, "a drill")}: ${num(d.score)}`, href, tone: "gold" };
		case "effort.complete":
			return { text: `${where} completes its weekly effort`, href, tone: "good" };
		case "trade.large":
			return {
				text: `${num(d.quantity).toLocaleString("en-US")} ${str(d.item, "units")} change hands on the exchange`,
				href,
				tone: "neutral"
			};
		case "space.launch":
			return { text: `${str(d.a, "A state")} puts a satellite into orbit`, href, tone: "good" };
		default:
			return null;
	}
}

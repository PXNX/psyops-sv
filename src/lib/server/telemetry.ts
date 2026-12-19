// src/lib/server/telemetry.ts
// The web half of the shared telemetry contract with the Telegram bot.
//
// Every event is written as one structured JSON log line (so Vercel/container
// logs are queryable without an external vendor) and counted as an OTel metric.
// The bot emits the same event names from bot/bot/util/telemetry.py with
// `source: "telegram_bot"`; web events use `source: "web"` unless an auth route
// explicitly marks the `telegram_bot` login flow.
//
// Keep identifiers limited to account/telegram ids — never emails, usernames,
// tokens or other personal data.

import { metrics, trace, type Attributes, type Counter, type Histogram } from "@opentelemetry/api";

export const SERVICE_NAME = "psyops-sv";
export type TelemetrySource = "web" | "telegram_bot";

export type EventAttributeValue = string | number | boolean;
export type EventAttributes = Record<string, EventAttributeValue | undefined>;

const METER_NAME = "psyops-sv";

let eventsCounter: Counter | undefined;
let durationHistogram: Histogram | undefined;

function getEventsCounter(): Counter {
	eventsCounter ??= metrics.getMeter(METER_NAME).createCounter("app.events.total", {
		description: "Domain events emitted by the web app and the Telegram bot"
	});
	return eventsCounter;
}

function getDurationHistogram(): Histogram {
	durationHistogram ??= metrics.getMeter(METER_NAME).createHistogram("app.duration.milliseconds", {
		description: "Durations of requests, jobs and other tracked operations"
	});
	return durationHistogram;
}

function asAttributes(attributes: EventAttributes): Attributes {
	return Object.fromEntries(Object.entries(attributes).filter(([, value]) => value !== undefined)) as Attributes;
}

/** Attach identifiers to the current OTel span, if tracing is active. */
export function setSpanAttributes(attributes: EventAttributes): void {
	const span = trace.getActiveSpan();
	if (span?.isRecording()) span.setAttributes(asAttributes(attributes));
}

/**
 * Record a domain event. Writes a structured JSON log line and increments the
 * `app.events.total` counter. Events share their names with the bot so a user
 * journey (bot /login -> web session -> bot premium purchase) is queryable.
 */
export function trackEvent(name: string, attributes: EventAttributes = {}): void {
	observeEvent(name, attributes);
	const { source = "web", ...rest } = attributes;
	const context = trace.getActiveSpan()?.spanContext();
	const hasTrace = context && context.traceId !== "00000000000000000000000000000000" && context.traceFlags > 0;

	const record = {
		timestamp: new Date().toISOString(),
		event: name,
		source,
		"service.name": SERVICE_NAME,
		...(hasTrace ? { trace_id: context.traceId, span_id: context.spanId } : {}),
		...asAttributes(rest)
	};

	console.info(JSON.stringify(record));
	getEventsCounter().add(1, { event: name, source });
}

/** Record an operation duration (used for HTTP requests and scheduled jobs). */
export function recordDuration(name: string, milliseconds: number, attributes: EventAttributes = {}): void {
	if (name === "http.server.request") {
		observeRequest(
			String(attributes.route ?? "unmatched"),
			String(attributes.method ?? ""),
			Number(attributes.status ?? 0),
			milliseconds
		);
	}
	getDurationHistogram().record(milliseconds, asAttributes(attributes));
}

/** Increment a named counter, e.g. for rate-limit rejections. */
export function incrementCounter(name: string, value = 1, attributes: EventAttributes = {}): void {
	if (name === "app.rate_limit.rejected") observeRateLimit(value, attributes);
	const counter = metrics.getMeter(METER_NAME).createCounter(name);
	counter.add(value, asAttributes(attributes));
}

// ---------------------------------------------------------------------------
// In-process metrics registry
//
// OTel metrics leave the process, so nothing on the admin dashboard could read
// them back. This registry aggregates the same events in memory for a live view
// of one server instance. Every map is capped and every latency series is a
// fixed-size bucket array, so memory stays O(1) per key and O(limits) overall no
// matter how many distinct routes or jobs a long-lived process sees.
// ---------------------------------------------------------------------------

export const TELEMETRY_REGISTRY_LIMITS = {
	routes: 100,
	cronJobs: 32,
	authProviders: 16,
	rateLimitRoutes: 50,
	recentEntries: 50
} as const;

/** Upper bounds of the cumulative latency buckets, in milliseconds. */
const LATENCY_BUCKETS_MS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000] as const;
const SLOW_REQUEST_MS = 1000;

interface RouteStats {
	route: string;
	requests: number;
	errors: number;
	clientErrors: number;
	totalMs: number;
	maxMs: number;
	/** Cumulative counts: buckets[i] = requests that took at most LATENCY_BUCKETS_MS[i]. */
	buckets: number[];
	lastStatus: number;
	lastSeen: number;
}

interface CronStats {
	job: string;
	runs: number;
	failures: number;
	lastOutcome: "ok" | "error";
	lastDurationMs: number;
	lastRunAt: string;
}

interface AuthStats {
	provider: string;
	success: number;
	failure: number;
	lastFailureAt: string;
	lastReason: string;
}

interface RecentRequest {
	at: string;
	route: string;
	method: string;
	status: number;
	durationMs: number;
}

interface RecentError {
	at: string;
	route: string;
	method: string;
	status: number | null;
	kind: string | null;
	durationMs: number | null;
}

/** Fixed-capacity FIFO: a full buffer overwrites its oldest entry. */
class RingBuffer<T> {
	private readonly items: (T | undefined)[];
	private cursor = 0;
	private size = 0;

	constructor(private readonly capacity: number) {
		this.items = new Array<T | undefined>(capacity).fill(undefined);
	}

	push(item: T): void {
		this.items[this.cursor] = item;
		this.cursor = (this.cursor + 1) % this.capacity;
		this.size = Math.min(this.size + 1, this.capacity);
	}

	/** Oldest entry first. */
	toArray(): T[] {
		const start = this.size < this.capacity ? 0 : this.cursor;
		const out: T[] = [];
		for (let i = 0; i < this.size; i++) {
			const item = this.items[(start + i) % this.capacity];
			if (item !== undefined) out.push(item);
		}
		return out;
	}
}

function createState() {
	return {
		startedAt: Date.now(),
		routes: new Map<string, RouteStats>(),
		cron: new Map<string, CronStats>(),
		auth: new Map<string, AuthStats>(),
		rateLimit: new Map<string, number>(),
		rateLimitTotal: 0,
		slowRequests: new RingBuffer<RecentRequest>(TELEMETRY_REGISTRY_LIMITS.recentEntries),
		recentErrors: new RingBuffer<RecentError>(TELEMETRY_REGISTRY_LIMITS.recentEntries),
		evictedKeys: 0
	};
}

let state = createState();

/** Clear the registry. Tests call this between cases; production never does. */
export function resetTelemetryRegistry(): void {
	state = createState();
}

function nowIso(): string {
	return new Date().toISOString();
}

/**
 * Get or create a map entry, evicting the least recently seen key at the cap.
 * LRU (not "drop new keys") so a burst of one-off routes cannot freeze the
 * dashboard on stale data.
 */
function boundedEntry<K, V>(map: Map<K, V>, key: K, limit: number, create: () => V): V {
	const existing = map.get(key);
	if (existing !== undefined) {
		map.delete(key);
		map.set(key, existing);
		return existing;
	}
	if (map.size >= limit) {
		const oldest = map.keys().next().value;
		if (oldest !== undefined) map.delete(oldest);
		state.evictedKeys++;
	}
	const value = create();
	map.set(key, value);
	return value;
}

/** Upper bound of the bucket holding the quantile; clamped to the observed max. */
function estimateQuantile(requests: number, buckets: number[], maxMs: number, quantile: number): number {
	if (requests === 0) return 0;
	const target = quantile * requests;
	for (let i = 0; i < LATENCY_BUCKETS_MS.length; i++) {
		if (buckets[i] >= target) return Math.min(LATENCY_BUCKETS_MS[i], Math.round(maxMs));
	}
	return Math.round(maxMs);
}

function observeRequest(route: string, method: string, status: number, durationMs: number): void {
	const ms = Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;
	const stats = boundedEntry(state.routes, route, TELEMETRY_REGISTRY_LIMITS.routes, () => ({
		route,
		requests: 0,
		errors: 0,
		clientErrors: 0,
		totalMs: 0,
		maxMs: 0,
		buckets: new Array<number>(LATENCY_BUCKETS_MS.length).fill(0),
		lastStatus: 0,
		lastSeen: 0
	}));

	stats.requests++;
	stats.totalMs += ms;
	stats.maxMs = Math.max(stats.maxMs, ms);
	stats.lastStatus = status;
	stats.lastSeen = Date.now();
	if (status >= 500) stats.errors++;
	else if (status >= 400) stats.clientErrors++;

	const bucket = LATENCY_BUCKETS_MS.findIndex((bound) => ms <= bound);
	if (bucket !== -1) {
		for (let i = bucket; i < stats.buckets.length; i++) stats.buckets[i]++;
	}

	if (ms >= SLOW_REQUEST_MS) {
		state.slowRequests.push({ at: nowIso(), route, method, status, durationMs: Math.round(ms) });
	}
	if (status >= 500) {
		state.recentErrors.push({
			at: nowIso(),
			route,
			method,
			status,
			kind: null,
			durationMs: Math.round(ms)
		});
	}
}

function observeEvent(name: string, attributes: EventAttributes): void {
	if (name === "cron.run") {
		const job = String(attributes.job ?? "unknown");
		const outcome = attributes.outcome === "ok" ? "ok" : "error";
		const stats = boundedEntry(state.cron, job, TELEMETRY_REGISTRY_LIMITS.cronJobs, () => ({
			job,
			runs: 0,
			failures: 0,
			lastOutcome: "ok" as "ok" | "error",
			lastDurationMs: 0,
			lastRunAt: ""
		}));
		stats.runs++;
		if (outcome === "error") stats.failures++;
		stats.lastOutcome = outcome;
		stats.lastDurationMs = Math.round(Number(attributes.duration_ms ?? 0));
		stats.lastRunAt = nowIso();
		return;
	}

	if (name === "auth.login.success" || name === "auth.login.failure") {
		const provider = String(attributes.provider ?? "unknown");
		const stats = boundedEntry(state.auth, provider, TELEMETRY_REGISTRY_LIMITS.authProviders, () => ({
			provider,
			success: 0,
			failure: 0,
			lastFailureAt: "",
			lastReason: ""
		}));
		if (name === "auth.login.success") {
			stats.success++;
		} else {
			stats.failure++;
			stats.lastFailureAt = nowIso();
			stats.lastReason = String(attributes.reason ?? "");
		}
		return;
	}

	if (name === "app.error") {
		state.recentErrors.push({
			at: nowIso(),
			route: String(attributes.route ?? "unmatched"),
			method: String(attributes.method ?? ""),
			status: null,
			kind: String(attributes.kind ?? "unknown"),
			durationMs: null
		});
	}
}

function observeRateLimit(value: number, attributes: EventAttributes): void {
	state.rateLimitTotal += value;
	const route = String(attributes.route ?? "unmatched");
	const current = state.rateLimit.get(route);
	if (current === undefined && state.rateLimit.size >= TELEMETRY_REGISTRY_LIMITS.rateLimitRoutes) {
		// The total still counts the rejection; only the per-route breakdown is capped.
		return;
	}
	state.rateLimit.set(route, (current ?? 0) + value);
}

/** Plain, serializable view of the registry for the admin dashboard. */
export function getTelemetrySnapshot() {
	const routes = [...state.routes.values()]
		.map((stats) => ({
			route: stats.route,
			requests: stats.requests,
			errors: stats.errors,
			clientErrors: stats.clientErrors,
			errorRate: stats.requests > 0 ? stats.errors / stats.requests : 0,
			avgMs: stats.requests > 0 ? Math.round((stats.totalMs / stats.requests) * 10) / 10 : 0,
			p50Ms: estimateQuantile(stats.requests, stats.buckets, stats.maxMs, 0.5),
			p95Ms: estimateQuantile(stats.requests, stats.buckets, stats.maxMs, 0.95),
			p99Ms: estimateQuantile(stats.requests, stats.buckets, stats.maxMs, 0.99),
			maxMs: Math.round(stats.maxMs),
			lastStatus: stats.lastStatus,
			lastSeen: stats.lastSeen > 0 ? new Date(stats.lastSeen).toISOString() : null
		}))
		.sort((a, b) => b.p95Ms - a.p95Ms || b.requests - a.requests);

	let requests = 0;
	let errors = 0;
	let clientErrors = 0;
	let totalMs = 0;
	let maxMs = 0;
	const aggregateBuckets = new Array<number>(LATENCY_BUCKETS_MS.length).fill(0);
	for (const stats of state.routes.values()) {
		requests += stats.requests;
		errors += stats.errors;
		clientErrors += stats.clientErrors;
		totalMs += stats.totalMs;
		maxMs = Math.max(maxMs, stats.maxMs);
		for (let i = 0; i < aggregateBuckets.length; i++) aggregateBuckets[i] += stats.buckets[i];
	}

	const auth = [...state.auth.values()].sort((a, b) => b.failure - a.failure || a.provider.localeCompare(b.provider));

	return {
		startedAt: new Date(state.startedAt).toISOString(),
		uptimeMs: Date.now() - state.startedAt,
		evictedKeys: state.evictedKeys,
		limits: {
			...TELEMETRY_REGISTRY_LIMITS,
			slowRequestMs: SLOW_REQUEST_MS,
			latencyBucketsMs: [...LATENCY_BUCKETS_MS]
		},
		totals: {
			requests,
			errors,
			clientErrors,
			errorRate: requests > 0 ? errors / requests : 0,
			avgMs: requests > 0 ? Math.round((totalMs / requests) * 10) / 10 : 0,
			p50Ms: estimateQuantile(requests, aggregateBuckets, maxMs, 0.5),
			p95Ms: estimateQuantile(requests, aggregateBuckets, maxMs, 0.95),
			p99Ms: estimateQuantile(requests, aggregateBuckets, maxMs, 0.99),
			maxMs: Math.round(maxMs),
			routes: state.routes.size
		},
		routes,
		cron: [...state.cron.values()].sort((a, b) => b.lastRunAt.localeCompare(a.lastRunAt) || a.job.localeCompare(b.job)),
		auth,
		authTotals: {
			success: auth.reduce((sum, entry) => sum + entry.success, 0),
			failure: auth.reduce((sum, entry) => sum + entry.failure, 0)
		},
		rateLimit: {
			total: state.rateLimitTotal,
			routes: [...state.rateLimit.entries()]
				.map(([route, rejections]) => ({ route, rejections }))
				.sort((a, b) => b.rejections - a.rejections)
		},
		slowRequests: state.slowRequests.toArray().reverse(),
		recentErrors: state.recentErrors.toArray().reverse()
	};
}

import { beforeEach, describe, it, expect } from "@rstest/core";
import {
	TELEMETRY_REGISTRY_LIMITS,
	getTelemetrySnapshot,
	incrementCounter,
	recordDuration,
	resetTelemetryRegistry,
	setSpanAttributes,
	trackEvent
} from "../telemetry.js";

function captureInfo<T>(run: () => T): string[] {
	const lines: string[] = [];
	const original = console.info;
	console.info = (message: string) => {
		lines.push(message);
	};
	try {
		run();
	} finally {
		console.info = original;
	}
	return lines;
}

describe("server telemetry", () => {
	it("writes one structured JSON line per event", () => {
		const lines = captureInfo(() =>
			trackEvent("premium.granted", {
				account_id: "acc_123",
				days: 30,
				method: "stars",
				source: "telegram_bot"
			})
		);

		expect(lines.length).toBe(1);
		const record = JSON.parse(lines[0]);
		expect(record.event).toBe("premium.granted");
		// The bot emitter uses the same value, so both paths are queryable.
		expect(record.source).toBe("telegram_bot");
		expect(record.account_id).toBe("acc_123");
		expect(record.days).toBe(30);
		expect(record.method).toBe("stars");
		expect(record["service.name"]).toBe("psyops-sv");
		expect(typeof record.timestamp).toBe("string");
	});

	it("defaults to the web source and drops undefined attributes", () => {
		const lines = captureInfo(() =>
			trackEvent("auth.login.success", {
				provider: "telegram",
				account_id: undefined,
				is_new_user: false
			})
		);

		const record = JSON.parse(lines[0]);
		expect(record.source).toBe("web");
		expect("account_id" in record).toBe(false);
		expect(record.is_new_user).toBe(false);
	});

	it("records durations and span attributes without throwing when OTel is unconfigured", () => {
		expect(() => {
			recordDuration("http.server.request", 12.5, { method: "GET", status: 200 });
			setSpanAttributes({ "app.account.id": "acc_123" });
		}).not.toThrow();
	});
});

describe("telemetry registry", () => {
	beforeEach(() => resetTelemetryRegistry());

	it("aggregates request counts, errors and latency per route", () => {
		recordDuration("http.server.request", 10, { route: "/market", method: "GET", status: 200 });
		recordDuration("http.server.request", 30, { route: "/market", method: "GET", status: 200 });
		recordDuration("http.server.request", 1200, { route: "/market", method: "POST", status: 500 });

		const snapshot = getTelemetrySnapshot();
		const route = snapshot.routes.find((entry) => entry.route === "/market");
		expect(route).toBeDefined();
		expect(route?.requests).toBe(3);
		expect(route?.errors).toBe(1);
		expect(route?.maxMs).toBe(1200);
		expect(Math.round((route?.errorRate ?? 0) * 100)).toBe(33);
		// Bucketed estimate: two of three requests land below 50 ms.
		expect(route?.p50Ms).toBe(50);
		// The slow request is in the 2.5 s bucket, clamped to the observed max.
		expect(route?.p95Ms).toBe(1200);
		expect(snapshot.totals.requests).toBe(3);
		expect(snapshot.totals.errors).toBe(1);
	});

	it("tracks the last outcome and duration per cron job", () => {
		captureInfo(() => {
			trackEvent("cron.run", { job: "battles", outcome: "ok", duration_ms: 42 });
			trackEvent("cron.run", { job: "battles", outcome: "error", duration_ms: 900 });
		});

		const job = getTelemetrySnapshot().cron.find((entry) => entry.job === "battles");
		expect(job?.runs).toBe(2);
		expect(job?.failures).toBe(1);
		expect(job?.lastOutcome).toBe("error");
		expect(job?.lastDurationMs).toBe(900);
	});

	it("counts auth successes and failures per provider", () => {
		captureInfo(() => {
			trackEvent("auth.login.success", { provider: "telegram" });
			trackEvent("auth.login.failure", { provider: "telegram", reason: "invalid_signature" });
			trackEvent("auth.login.failure", { provider: "google", reason: "state_mismatch" });
		});

		const snapshot = getTelemetrySnapshot();
		expect(snapshot.authTotals).toEqual({ success: 1, failure: 2 });
		const telegram = snapshot.auth.find((entry) => entry.provider === "telegram");
		expect(telegram?.success).toBe(1);
		expect(telegram?.failure).toBe(1);
		expect(telegram?.lastReason).toBe("invalid_signature");
	});

	it("counts rate-limit rejections per route", () => {
		incrementCounter("app.rate_limit.rejected", 1, { route: "/auth/login" });
		incrementCounter("app.rate_limit.rejected", 2, { route: "/auth/login" });

		const snapshot = getTelemetrySnapshot();
		expect(snapshot.rateLimit.total).toBe(3);
		expect(snapshot.rateLimit.routes).toEqual([{ route: "/auth/login", rejections: 3 }]);
	});

	it("caps the number of tracked routes and evicts the least recently seen", () => {
		const limit = TELEMETRY_REGISTRY_LIMITS.routes;
		for (let i = 0; i < limit + 20; i++) {
			recordDuration("http.server.request", 10, { route: `/route-${i}`, status: 200 });
		}

		const snapshot = getTelemetrySnapshot();
		expect(snapshot.routes.length).toBe(limit);
		expect(snapshot.evictedKeys).toBe(20);
		expect(snapshot.routes.some((entry) => entry.route === `/route-${limit + 19}`)).toBe(true);
		expect(snapshot.routes.some((entry) => entry.route === "/route-0")).toBe(false);
	});

	it("keeps only the latest slow requests in a bounded ring", () => {
		const limit = TELEMETRY_REGISTRY_LIMITS.recentEntries;
		for (let i = 0; i < limit + 10; i++) {
			recordDuration("http.server.request", 1500 + i, { route: `/slow-${i}`, status: 200 });
		}

		const snapshot = getTelemetrySnapshot();
		expect(snapshot.slowRequests.length).toBe(limit);
		// Newest first, and the oldest entries were overwritten.
		expect(snapshot.slowRequests[0]?.route).toBe(`/slow-${limit + 9}`);
		expect(snapshot.slowRequests.some((entry) => entry.route === "/slow-0")).toBe(false);
	});
});

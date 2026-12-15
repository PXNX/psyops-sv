// scripts/e2e-smoke-api.ts - end-to-end checks against the app in mock mode.
//
// Boots a mock dev server (or reuses E2E_URL) and walks the flows a user and a
// scheduler actually hit: the shell and its session, page content, redirects,
// the Chronicle world store, the guarded cron routes, push subscriptions,
// telemetry and the client-side data payloads.
//
//   bun run test:e2e
//   E2E_URL=http://localhost:5173 bun run test:e2e
import { spawn } from "node:child_process";
import { createWorld, serializeWorld } from "../src/lib/sim/index";

const port = 5198;
let base = process.env.E2E_URL ?? "";
let server: ReturnType<typeof Bun.spawn> | undefined;

let passed = 0;
const failures: string[] = [];

function group(name: string) {
	console.log(`\n── ${name} ${"─".repeat(Math.max(0, 56 - name.length))}`);
}

async function test(name: string, fn: () => Promise<void>) {
	const started = performance.now();
	try {
		await fn();
		passed++;
		console.log(`ok    ${name} (${Math.round(performance.now() - started)}ms)`);
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		failures.push(`${name}: ${message}`);
		console.log(`FAIL  ${name}: ${message}`);
	}
}

function assert(condition: unknown, message: string): asserts condition {
	if (!condition) throw new Error(message);
}

async function waitFor(url: string, timeoutMs: number) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			await fetch(url, { redirect: "manual" });
			return;
		} catch {
			await Bun.sleep(500);
		}
	}
	throw new Error(`Server at ${url} did not come up within ${timeoutMs / 1000}s`);
}

async function request(path: string, init?: RequestInit) {
	return fetch(base + path, { redirect: "manual", ...init });
}

async function expectStatus(path: string, expected: number | ((status: number) => boolean), init?: RequestInit) {
	const res = await request(path, init);
	const ok = typeof expected === "number" ? res.status === expected : expected(res.status);
	assert(ok, `${path}: expected ${typeof expected === "number" ? expected : "an allowed"} status, got ${res.status}`);
	return res;
}

async function expectHtml(path: string, marker: RegExp) {
	const res = await expectStatus(path, 200);
	const type = res.headers.get("content-type") ?? "";
	assert(type.includes("text/html"), `${path}: expected html, got ${type}`);
	assert(res.headers.get("x-request-id"), `${path}: missing x-request-id header`);
	const html = await res.text();
	assert(marker.test(html), `${path}: page does not contain ${marker}`);
	return html;
}

async function expectJson<T = unknown>(
	path: string,
	expected: number | ((status: number) => boolean),
	init?: RequestInit
): Promise<T> {
	const res = await expectStatus(path, expected, init);
	const type = res.headers.get("content-type") ?? "";
	assert(type.includes("application/json"), `${path}: expected json, got ${type}`);
	return (await res.json()) as T;
}

const postJson = (body: unknown): RequestInit => ({
	method: "POST",
	headers: { "content-type": "application/json" },
	body: JSON.stringify(body)
});

if (!base) {
	base = `http://localhost:${port}`;
	server = Bun.spawn(["bun", "x", "vite", "dev", "--port", String(port), "--strictPort"], {
		env: { ...process.env, USE_MOCK: "true" },
		stdout: "ignore",
		stderr: "ignore"
	});
}

try {
	await waitFor(base, 120_000);

	group("Shell and session");
	await test("the prefilled admin lands on a rendered dashboard", async () => {
		const html = await expectHtml("/", /Situation briefing/);
		assert(html.includes("Dashboard"), "dashboard title missing");
	});

	await test("the dock is a short list of entry points", async () => {
		const html = await expectHtml("/", /aria-label="Main"/);
		const dock = html.match(/<nav[^>]*aria-label="Main"[\s\S]*?<\/nav>/)?.[0] ?? "";
		const links = [...dock.matchAll(/href="(\/[^"]*)"/g)].map((match) => match[1]);
		assert(links.length >= 5 && links.length <= 8, `dock has ${links.length} links: ${links.join(", ")}`);
		assert(links.includes("/chronicle") && links.includes("/map"), "core entry points missing");
	});

	await test("/chronicles redirects to /chronicle", async () => {
		const res = await expectStatus("/chronicles", (status) => status >= 300 && status < 400);
		assert(
			(res.headers.get("location") ?? "").endsWith("/chronicle"),
			`unexpected location ${res.headers.get("location")}`
		);
	});

	await test("unknown routes answer 404", async () => {
		await expectStatus("/this-page-does-not-exist", 404);
	});

	group("Pages");
	await test("key pages render with their own content", async () => {
		const pages: Array<[string, RegExp]> = [
			["/posts", /Latest dispatches|Posts/],
			["/market", /Market/],
			["/chat", /Chat|Comms/],
			["/state", /States/],
			["/region", /Regions/],
			["/supply", /Supply/],
			["/settings", /Appearance/],
			["/seasons", /Scenario Seasons/],
			["/inbox", /Inbox/],
			["/chronicle", /Chronicle sections/],
			["/chronicle?tab=powers", /Polities &amp; their councils/],
			["/chronicle?tab=history", /Recorded events per year/],
			["/chronicle?tab=economy", /Science/]
		];
		for (const [path, marker] of pages) await expectHtml(path, marker);
	});

	group("Chronicle world store");
	const seed = `e2e-${Date.now()}`;
	const world = createWorld("e2e-world");
	const state = serializeWorld(world);
	await test("a world round-trips through the server store", async () => {
		const stored = await expectJson<{ ok: boolean; seed: string; tick: number }>(
			"/api/worlds",
			200,
			postJson({ seed, tick: world.tick, state })
		);
		assert(
			stored.ok && stored.seed === seed && stored.tick === world.tick,
			`unexpected store reply ${JSON.stringify(stored)}`
		);

		const listed = await expectJson<{ worlds: Array<{ seed: string; tick: number }> }>("/api/worlds", 200);
		assert(
			listed.worlds.some((row) => row.seed === seed),
			"stored world missing from the list"
		);

		const loaded = await expectJson<{ seed: string; tick: number; state: string }>(
			`/api/worlds/${encodeURIComponent(seed)}`,
			200
		);
		assert(loaded.state === state, "state did not round-trip verbatim");
		assert(loaded.tick === world.tick, `tick ${loaded.tick} != ${world.tick}`);
	});

	await test("storing the same seed again replaces the row", async () => {
		await expectJson("/api/worlds", 200, postJson({ seed, tick: world.tick + 1, state }));
		const loaded = await expectJson<{ tick: number }>(`/api/worlds/${encodeURIComponent(seed)}`, 200);
		assert(loaded.tick === world.tick + 1, `upsert left tick ${loaded.tick}`);
	});

	await test("unknown worlds answer 404", async () => {
		await expectJson("/api/worlds/no-such-world", 404);
	});

	await test("bad world payloads are rejected with 400", async () => {
		await expectJson("/api/worlds", 400, postJson({ seed: "", tick: 1, state: "{}" }));
		await expectJson("/api/worlds", 400, postJson({ seed: "x", tick: -1, state: "{}" }));
		await expectJson("/api/worlds", 400, postJson({ seed: "x", tick: 1, state: "not json" }));
		await expectJson("/api/worlds", 400, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: "{not json"
		});
	});

	group("Cron");
	await test("the background tick runs and reports a job result", async () => {
		const result = await expectJson<{ success: boolean; job: string; failures: number }>(
			"/api/cron/chronicle-tick",
			200
		);
		assert(result.success && result.job === "chronicle-tick", `unexpected tick reply ${JSON.stringify(result)}`);
		assert(typeof result.failures === "number", "tick reply has no failures count");
	});

	group("Push notifications");
	const endpoint = `https://e2e.invalid/${Date.now()}`;
	await test("the VAPID public key is served", async () => {
		const key = await expectJson<{ publicKey: string }>("/api/push/vapid-public-key", 200);
		assert(typeof key.publicKey === "string" && key.publicKey.length > 20, "empty VAPID key");
	});

	await test("invalid subscriptions are rejected, valid ones accepted and removed", async () => {
		await expectJson("/api/push/subscribe", 400, postJson({}));
		await expectJson(
			"/api/push/subscribe",
			200,
			postJson({ subscription: { endpoint, keys: { p256dh: "x", auth: "y" } } })
		);
		await expectJson("/api/push/unsubscribe", 400, postJson({}));
		await expectJson("/api/push/unsubscribe", 200, postJson({ endpoint }));
	});

	group("Telemetry and client data");
	await test("page activity is recorded", async () => {
		const reply = await expectJson<{ ok: boolean }>(
			"/api/telemetry/activity",
			200,
			postJson({ pageKey: "chronicle", seconds: 3, hits: 1 })
		);
		assert(reply.ok, "telemetry did not confirm");
	});

	await test("client-side navigation data is served", async () => {
		const res = await expectStatus("/posts/__data.json", 200);
		const type = res.headers.get("content-type") ?? "";
		assert(type.includes("application/json"), `expected json, got ${type}`);
		const body = (await res.json()) as { type?: string };
		assert(body.type === "data", `unexpected data payload ${JSON.stringify(body).slice(0, 120)}`);
	});

	group("Travel");
	await test("arriving without a journey answers a clean 400", async () => {
		const reply = await expectJson<{ success: boolean; error: string }>("/api/travel/arrive", 400, { method: "POST" });
		assert(reply.success === false, "arrive did not report failure");
	});
} finally {
	server?.kill();
}

console.log(`\n${passed}/${passed + failures.length} e2e checks passed`);
if (failures.length > 0) {
	console.log(failures.map((failure) => `  - ${failure}`).join("\n"));
	process.exit(1);
}

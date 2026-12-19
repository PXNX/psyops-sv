// scripts/e2e-smoke-api.ts — lightweight e2e smoke against mock mode.
// Boots a mock dev server, signs in through mock auto-auth, and verifies key
// pages and API routes respond without server errors.
//
//   bun run test:e2e
//   E2E_URL=http://localhost:5173 bun run test:e2e
const port = 5198;
let base = process.env.E2E_URL;
let server: ReturnType<typeof Bun.spawn> | undefined;

async function waitFor(url: string, timeoutMs: number, proc?: ReturnType<typeof Bun.spawn>) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		if (proc && proc.exitCode !== null) {
			const stderr = await new Response(proc.stderr as ReadableStream).text();
			throw new Error(
				`Dev server exited with code ${proc.exitCode} before ${url} was reachable:\n${stderr.slice(-2000)}`
			);
		}
		try {
			await fetch(url, { redirect: "manual" });
			return;
		} catch {
			await Bun.sleep(500);
		}
	}
	throw new Error(`Server at ${url} did not come up within ${timeoutMs / 1000}s`);
}

type Expectation = {
	/** Exact status, a predicate, or (default) anything that is not a server error. */
	status?: number | ((s: number) => boolean);
	/** Substrings the response body must contain. */
	body?: string[];
};

async function check(path: string, init?: RequestInit, expect: Expectation = {}) {
	const started = performance.now();
	const res = await fetch(base + path, { redirect: "manual", ...init });
	const ms = Math.round(performance.now() - started);
	const text = await res.text();
	const statusOk =
		typeof expect.status === "function"
			? expect.status(res.status)
			: expect.status == null
				? res.status < 500
				: res.status === expect.status;
	const missing = (expect.body ?? []).filter((needle) => !text.includes(needle));
	return { ok: statusOk && missing.length === 0, status: res.status, ms, path, missing };
}

if (!base) {
	base = `http://localhost:${port}`;
	server = Bun.spawn(["bun", "--smol", "x", "vite", "dev", "--port", String(port), "--strictPort"], {
		env: { ...process.env, USE_MOCK: "true" },
		stdout: "ignore",
		stderr: "pipe"
	});
}

const checks: Array<{ ok: boolean; status: number; ms: number; path: string; missing?: string[] }> = [];
try {
	await waitFor(base, 120_000, server);
	// Warm up and establish mock session cookie.
	await fetch(base + "/", { redirect: "manual" });

	// The home page renders the authenticated console shell: the dock nav is
	// there, not just a 200.
	checks.push(await check("/", undefined, { body: ['aria-label="Main"', 'href="/market"'] }));

	const pagePaths = [
		"/posts",
		"/seasons",
		"/chat",
		"/inbox",
		"/market",
		"/training",
		"/state",
		"/region",
		"/supply",
		"/battle/1"
	];
	for (const path of pagePaths) checks.push(await check(path));

	// There is no /api/health route in src/routes, so the real answer is
	// SvelteKit's 404. Asserting it exactly (rather than "not a 500") also
	// fails if a route appears but errors.
	checks.push(await check("/api/health", undefined, { status: 404 }));
	// The sign-in page's status probe: mock auto-auth always has a session.
	checks.push(await check("/api/auth/status", undefined, { status: 200, body: ['"authenticated":true'] }));
	// The cron guard (src/lib/server/cron-auth.ts, enforced in hooks.server.ts)
	// admits Vercel's bearer secret or a signed-in admin. The mock session *is*
	// an admin, so mock mode lets the request through and an unknown job 404s;
	// a 403 would mean the guard rejected it. The rejection paths are unit
	// tested in cron-auth.test.ts - mock mode cannot produce them because it
	// always signs in as admin.
	checks.push(await check("/api/cron/no-such-job", undefined, { status: 404 }));

	let failed = 0;
	for (const c of checks) {
		if (!c.ok) failed++;
		const detail = c.missing?.length ? ` (missing: ${c.missing.join(", ")})` : "";
		console.log(`${c.ok ? "ok  " : "FAIL"} ${c.status} ${String(c.ms).padStart(5)}ms ${c.path}${detail}`);
	}
	console.log(`\n${checks.length - failed}/${checks.length} e2e smoke checks passed`);
	process.exit(failed ? 1 : 0);
} finally {
	server?.kill();
}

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

async function check(path: string, init?: RequestInit, expectStatus = (s: number) => s < 500) {
	const started = performance.now();
	const res = await fetch(base + path, { redirect: "manual", ...init });
	const ms = Math.round(performance.now() - started);
	const ok = expectStatus(res.status);
	return { ok, status: res.status, ms, path };
}

if (!base) {
	base = `http://localhost:${port}`;
	server = Bun.spawn(["bun", "--smol", "x", "vite", "dev", "--port", String(port), "--strictPort"], {
		env: { ...process.env, USE_MOCK: "true" },
		stdout: "ignore",
		stderr: "pipe"
	});
}

const checks: Array<{ ok: boolean; status: number; ms: number; path: string }> = [];
try {
	await waitFor(base, 120_000, server);
	// Warm up and establish mock session cookie.
	await fetch(base + "/", { redirect: "manual" });

	const pagePaths = [
		"/",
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

	// API endpoints that should be reachable in mock mode without server error.
	const apiPaths = ["/api/health", "/api/cron"];
	for (const path of apiPaths) checks.push(await check(path, undefined, (s) => s < 500 || s === 401 || s === 404));

	let failed = 0;
	for (const c of checks) {
		if (!c.ok) failed++;
		console.log(`${c.ok ? "ok  " : "FAIL"} ${c.status} ${String(c.ms).padStart(5)}ms ${c.path}`);
	}
	console.log(`\n${checks.length - failed}/${checks.length} e2e smoke checks passed`);
	process.exit(failed ? 1 : 0);
} finally {
	server?.kill();
}

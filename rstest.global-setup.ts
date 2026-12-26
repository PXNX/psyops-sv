// rstest.global-setup.ts
// Gives every test run its own folder for mock database snapshots (see
// createMockDb in src/lib/server/mock-db.ts). The first test file that needs the
// database builds it and saves a snapshot, every later file restores that instead of
// pushing the schema and seeding again. Nothing is reused between runs: the seed
// depends on the current time, so a snapshot must not outlive the run.
import { mkdir, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";

const ROOT = join(process.cwd(), "node_modules", ".cache", "mock-db");
/** Folders older than this were left behind by a run that was killed. */
const STALE_MS = 60 * 60 * 1000;

let dir: string | undefined;

export async function setup() {
	await mkdir(ROOT, { recursive: true });
	for (const name of await readdir(ROOT)) {
		const path = join(ROOT, name);
		const info = await stat(path).catch(() => null);
		if (info && Date.now() - info.mtimeMs > STALE_MS) await rm(path, { recursive: true, force: true });
	}
	dir = await mkdtemp(join(ROOT, "run-"));
	process.env.MOCK_DB_SNAPSHOT_DIR = dir;
}

export async function teardown() {
	if (dir) await rm(dir, { recursive: true, force: true });
}

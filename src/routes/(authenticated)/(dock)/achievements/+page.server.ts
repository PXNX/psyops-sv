// The achievements page is just the shared progression snapshot: the collector
// gathers the stats, the pure catalogue scores them, the page renders them.
import { db } from "#lib/server/db.js";
import { playerProgress } from "#lib/server/services/progress.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;
	return playerProgress(db, account.id);
};

import { db } from "#lib/server/db.js";
import { drillStandings } from "#lib/server/services/drills.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, depends }) => {
	depends("app:drills");
	return { standings: await drillStandings(db, locals.account!.id) };
};

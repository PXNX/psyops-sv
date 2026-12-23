// The career every profile page shows, on its own so the pages need not know.
import { db } from "#lib/server/db.js";
import { serviceRecord } from "#lib/server/services/salutes.js";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ params, locals, depends }) => {
	depends("app:service");
	return { service: await serviceRecord(db, params.id, locals.account?.id ?? null) };
};

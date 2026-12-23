import { getLogoUrl } from "#lib/server/backblaze.js";
import { db } from "#lib/server/db.js";
import { duelLobby } from "#lib/server/services/duels.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, depends }) => {
	depends("app:duels");
	return { lobby: await duelLobby(db, locals.account!.id, getLogoUrl) };
};

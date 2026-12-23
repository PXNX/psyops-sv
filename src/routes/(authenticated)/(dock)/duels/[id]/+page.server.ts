import { error } from "@sveltejs/kit";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { db } from "#lib/server/db.js";
import { duelView, settleClock } from "#lib/server/services/duels.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, depends }) => {
	depends("app:duel");
	const id = Number(params.id);
	if (!Number.isSafeInteger(id) || id <= 0) error(404, "Match not found");
	let duel = await duelView(db, id, getLogoUrl);
	if (!duel) error(404, "Match not found");
	if (duel.turnEndsAt && Date.parse(duel.turnEndsAt) < Date.now()) {
		await settleClock(db, id);
		duel = (await duelView(db, id, getLogoUrl)) ?? duel;
	}
	return { duel };
};

// src/routes/(authenticated)/(dock)/seasons/+page.server.ts
import { fail } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { joinSeason, listSeasons } from "#lib/server/service/seasons.js";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;
	return { seasons: await listSeasons(account.id, db) };
};

export const actions: Actions = {
	join: async ({ request, locals }) => {
		const account = locals.account!;
		const seasonId = String((await request.formData()).get("seasonId") ?? "");
		if (!(await joinSeason(account.id, seasonId, db))) return fail(400, { error: "Unknown scenario" });
		return { success: true };
	}
};

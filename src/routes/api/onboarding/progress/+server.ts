// src/routes/api/onboarding/progress/+server.ts
// Live checklist state for the interactive onboarding sheet.
import { error, json } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";
import { getOnboardingProgress } from "#lib/server/service/onboarding-progress.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.account) throw error(401, "Unauthorized");
	return json(await getOnboardingProgress(locals.account.id, db));
};

// src/routes/(authenticated)/(dock)/user/richest/+server.ts
// The leaderboard now sits beside each player's own balance sheet.
import { redirect } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ locals }) => {
	if (!locals.account) redirect(302, "/auth/login?next=/user/richest");
	redirect(307, `/user/${locals.account.id}/networth#richest`);
};

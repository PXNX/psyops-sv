// src/routes/(authenticated)/(dock)/user/richest/+page.server.ts
// The server-wide net worth ranking. Names link to profiles, not balance sheets.
import { db } from "#lib/server/db.js";
import { richestRanking } from "#lib/server/services/economy/net-worth.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
	const ranking = await richestRanking(db);
	const viewerId = locals.account!.id;
	const totals = ranking.map((p) => p.total).sort((a, b) => a - b);
	const mid = Math.floor(totals.length / 2);
	let median = 0;
	if (totals.length > 0) {
		median = totals.length % 2 === 1 ? totals[mid] : Math.round((totals[mid - 1] + totals[mid]) / 2);
	}

	return {
		players: ranking.slice(0, 50),
		viewerId,
		viewerRank: ranking.findIndex((p) => p.id === viewerId) + 1,
		viewerTotal: ranking.find((p) => p.id === viewerId)?.total ?? 0,
		totalPlayers: ranking.length,
		totalWealth: ranking.reduce((sum, p) => sum + p.total, 0),
		medianWealth: median
	};
};

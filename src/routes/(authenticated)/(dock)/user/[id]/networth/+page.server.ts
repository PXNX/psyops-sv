// src/routes/(authenticated)/(dock)/user/[id]/networth/+page.server.ts
// A player's balance sheet: cash, shares, stockpiles and bonds, priced at
// what they would fetch today, next to the richest players on the server.
import { db } from "#lib/server/db.js";
import { accounts, userProfiles } from "#lib/server/schema.js";
import { eq } from "drizzle-orm";
import { error, redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { netWorth, richestRanking } from "#lib/server/services/economy/net-worth.js";

export const load: PageServerLoad = async ({ params, locals }) => {
	// Only your own balance sheet is yours to open; other players lead to their profile.
	if (params.id !== locals.account!.id) redirect(302, `/user/${params.id}`);
	const [account] = await db
		.select({ id: accounts.id, email: accounts.email })
		.from(accounts)
		.where(eq(accounts.id, params.id))
		.limit(1);
	if (!account) throw error(404, "User not found");

	const [[profile], worth, ranking] = await Promise.all([
		db.select({ name: userProfiles.name }).from(userProfiles).where(eq(userProfiles.accountId, params.id)).limit(1),
		netWorth(db, params.id),
		richestRanking(db)
	]);

	// The full ranking already had to be priced for the board, so slicing it is
	// free and gives an exact rank even outside the visible top 50.
	const viewerIndex = ranking.findIndex((player) => player.id === params.id);
	const totals = ranking.map((player) => player.total).sort((a, b) => a - b);
	const mid = Math.floor(totals.length / 2);
	const medianWealth =
		totals.length === 0 ? 0 : totals.length % 2 === 1 ? totals[mid] : Math.round((totals[mid - 1] + totals[mid]) / 2);

	return {
		userId: params.id,
		userName: profile?.name || account.email.split("@")[0]!,
		worth,
		players: ranking.slice(0, 50),
		rank: viewerIndex + 1 || null,
		totalPlayers: ranking.length,
		totalWealth: ranking.reduce((sum, player) => sum + player.total, 0),
		medianWealth,
		leader: ranking[0] ?? null,
		ahead: viewerIndex > 0 ? ranking[viewerIndex - 1] : null,
		behind: viewerIndex >= 0 && viewerIndex < ranking.length - 1 ? ranking[viewerIndex + 1] : null
	};
};

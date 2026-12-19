import { eq, inArray, sql } from "drizzle-orm";
import { db } from "#lib/server/db.js";
import { accounts, userPageActivity, userProfiles } from "#lib/server/schema.js";
import { getTelemetrySnapshot } from "#lib/server/telemetry.js";
import type { PageServerLoad } from "./$types";

const PAGE_LABELS: Record<string, string> = {
	overview: "Overview",
	map: "Map",
	intel: "Intel",
	ops: "Ops",
	supply: "Supply",
	posts: "Posts",
	comms: "Comms",
	market: "Market",
	bonds: "Bonds",
	armaments: "Armaments",
	civic: "Civic/Patronage",
	training: "Training/Forces",
	domains: "Domains",
	production: "Production",
	seasons: "Seasons",
	profile: "Profile",
	admin: "Admin",
	auth: "Auth",
	other: "Other"
};

export const load: PageServerLoad = async () => {
	// Runtime health comes from the in-process registry, so it is read before the
	// database work and still returned when the player-activity queries fail.
	const runtime = getTelemetrySnapshot();
	try {
		const today = new Date().toISOString().slice(0, 10);
		const since7 = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
		const since30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

		const totals = await db
			.select({
				pageKey: userPageActivity.pageKey,
				seconds: sql<number>`coalesce(sum(${userPageActivity.seconds}), 0)::int`,
				hits: sql<number>`coalesce(sum(${userPageActivity.hits}), 0)::int`,
				users: sql<number>`count(distinct ${userPageActivity.userId})::int`
			})
			.from(userPageActivity)
			.groupBy(userPageActivity.pageKey);
		const last7 = await db
			.select({
				day: userPageActivity.day,
				seconds: sql<number>`coalesce(sum(${userPageActivity.seconds}), 0)::int`,
				hits: sql<number>`coalesce(sum(${userPageActivity.hits}), 0)::int`,
				users: sql<number>`count(distinct ${userPageActivity.userId})::int`
			})
			.from(userPageActivity)
			.where(sql`${userPageActivity.day} >= ${since7}`)
			.groupBy(userPageActivity.day)
			.orderBy(userPageActivity.day);
		const topRows = await db
			.select({
				userId: userPageActivity.userId,
				seconds: sql<number>`coalesce(sum(${userPageActivity.seconds}), 0)::int`,
				hits: sql<number>`coalesce(sum(${userPageActivity.hits}), 0)::int`
			})
			.from(userPageActivity)
			.where(sql`${userPageActivity.day} >= ${since30}`)
			.groupBy(userPageActivity.userId)
			.orderBy(sql`sum(${userPageActivity.seconds}) desc`)
			.limit(25);
		const todayStats = await db
			.select({
				seconds: sql<number>`coalesce(sum(${userPageActivity.seconds}), 0)::int`,
				hits: sql<number>`coalesce(sum(${userPageActivity.hits}), 0)::int`,
				users: sql<number>`count(distinct ${userPageActivity.userId})::int`
			})
			.from(userPageActivity)
			.where(sql`${userPageActivity.day} = ${today}`);
		const recentRaw = await db
			.select({
				userId: userPageActivity.userId,
				pageKey: userPageActivity.pageKey,
				seconds: userPageActivity.seconds,
				hits: userPageActivity.hits
			})
			.from(userPageActivity)
			.where(sql`${userPageActivity.day} >= ${since30}`);
		const breakdownMap = new Map<string, { userId: string; pageKey: string; seconds: number; hits: number }>();
		for (const r of recentRaw as any[]) {
			const uid = String(r?.userId ?? "");
			const pk = String(r?.pageKey ?? "other");
			if (!uid) continue;
			const k = uid + "|" + pk;
			const prev = breakdownMap.get(k);
			const sec = Number(r?.seconds ?? 0) || 0;
			const hit = Number(r?.hits ?? 0) || 0;
			if (prev) {
				prev.seconds += sec;
				prev.hits += hit;
			} else breakdownMap.set(k, { userId: uid, pageKey: pk, seconds: sec, hits: hit });
		}
		const recentRows = Array.from(breakdownMap.values())
			.sort((a, b) => b.seconds - a.seconds)
			.slice(0, 400);

		const userIds = topRows.map((r) => r.userId);
		const userMap = new Map<string, { id: string; name: string | null; email: string | null }>();
		if (userIds.length > 0) {
			// One batched lookup for the whole leaderboard instead of a query per row.
			const userRows = await db
				.select({ id: accounts.id, email: accounts.email, name: userProfiles.name })
				.from(accounts)
				.leftJoin(userProfiles, eq(userProfiles.accountId, accounts.id))
				.where(inArray(accounts.id, userIds));
			for (const row of userRows) {
				userMap.set(row.id, { id: row.id, name: row.name ?? null, email: row.email ?? null });
			}
		}

		const totalSeconds = totals.reduce((s, r) => s + Number(r.seconds), 0);
		const totalHits = totals.reduce((s, r) => s + Number(r.hits), 0);

		const byUser: Record<string, { pageKey: string; label: string; seconds: number; hits: number }[]> = {};
		for (const r of recentRows) {
			const arr = byUser[r.userId] ?? (byUser[r.userId] = []);
			arr.push({
				pageKey: r.pageKey,
				label: PAGE_LABELS[r.pageKey] ?? r.pageKey,
				seconds: Number(r.seconds),
				hits: Number(r.hits)
			});
		}

		return {
			today,
			runtime,
			summary: {
				totalSeconds,
				totalHits,
				activeToday: Number(todayStats[0]?.users ?? 0),
				secondsToday: Number(todayStats[0]?.seconds ?? 0),
				hitsToday: Number(todayStats[0]?.hits ?? 0)
			},
			totals: totals
				.map((r) => ({
					pageKey: r.pageKey,
					seconds: Number(r.seconds),
					hits: Number(r.hits),
					users: Number(r.users),
					label: PAGE_LABELS[r.pageKey] ?? r.pageKey,
					avgSecondsPerHit: Number(r.hits) > 0 ? Math.round(Number(r.seconds) / Number(r.hits)) : 0
				}))
				.sort((a, b) => b.seconds - a.seconds),
			last7: last7.map((r) => ({
				day: String(r.day),
				seconds: Number(r.seconds),
				hits: Number(r.hits),
				users: Number(r.users)
			})),
			topUsers: topRows.map((r) => {
				const u = userMap.get(r.userId);
				return {
					userId: r.userId,
					name: u?.name ?? null,
					email: u?.email ?? null,
					seconds: Number(r.seconds),
					hits: Number(r.hits),
					avgSecondsPerHit: Number(r.hits) > 0 ? Math.round(Number(r.seconds) / Number(r.hits)) : 0,
					breakdown: (byUser[r.userId] ?? []).sort((a, b) => b.seconds - a.seconds)
				};
			})
		};
	} catch (e) {
		console.error("[admin/telemetry] load error", e);
		return {
			today: new Date().toISOString().slice(0, 10),
			runtime,
			summary: { totalSeconds: 0, totalHits: 0, activeToday: 0, secondsToday: 0, hitsToday: 0 },
			totals: [],
			last7: [],
			topUsers: []
		};
	}
};

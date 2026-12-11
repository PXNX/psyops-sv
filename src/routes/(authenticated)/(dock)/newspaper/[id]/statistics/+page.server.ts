// src/routes/(authenticated)/(dock)/newspaper/[id]/statistics/+page.server.ts
import { db } from "#lib/server/db.js";
import {
	journalists,
	newspapers,
	newspaperSubscriptions,
	articles,
	articleViews,
	upvotes
} from "#lib/server/schema.js";
import { error } from "@sveltejs/kit";
import { and, eq, gte, sql, desc } from "drizzle-orm";
import type { PageServerLoad } from "./$types";

/** One point per UTC day, so a chart has a continuous 30-day window. */
function fillDays(rows: { date: string; count: number }[], days: number) {
	const keyOf = (value: string | Date) =>
		value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10);
	const byDate = new Map<string, number>(rows.map((row) => [keyOf(row.date), row.count]));
	const today = new Date();
	today.setUTCHours(0, 0, 0, 0);
	const series: { date: string; count: number }[] = [];
	for (let i = days - 1; i >= 0; i--) {
		const day = new Date(today);
		day.setUTCDate(day.getUTCDate() - i);
		const key = day.toISOString().slice(0, 10);
		series.push({ date: key, count: byDate.get(key) ?? 0 });
	}
	return series;
}

export const load: PageServerLoad = async ({ params, locals }) => {
	const newspaperId = parseInt(params.id);
	const account = locals.account;

	if (!account) {
		throw error(401, "Unauthorized");
	}
	if (!Number.isInteger(newspaperId)) {
		throw error(404, "Newspaper not found");
	}

	// Only the people who run the paper see its numbers.
	const membership = await db.query.journalists.findFirst({
		where: and(eq(journalists.userId, account.id), eq(journalists.newspaperId, newspaperId))
	});
	if (!membership || (membership.rank !== "owner" && membership.rank !== "editor")) {
		throw error(403, "Only newspaper owners and editors can view statistics");
	}

	const newspaper = await db.query.newspapers.findFirst({
		where: eq(newspapers.id, newspaperId)
	});
	if (!newspaper) {
		throw error(404, "Newspaper not found");
	}

	// The charts cover the last 30 UTC days (today included); the headline totals cover all time.
	const thirtyDaysAgo = new Date();
	thirtyDaysAgo.setUTCHours(0, 0, 0, 0);
	thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 29);

	const articleTotalsPromise = (async () => {
		const articleIds = await db.select({ id: articles.id }).from(articles).where(eq(articles.newspaperId, newspaperId));
		const articleIdList = articleIds.map((a) => a.id);

		if (articleIdList.length === 0) {
			return {
				totalArticles: 0,
				totalViews: 0,
				totalLikes: 0,
				viewsOverTime: [] as { date: string; count: number }[]
			};
		}

		const [viewCountResult, likeCountResult, viewsOverTime] = await Promise.all([
			// Get total views using inArray instead of ANY
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(articleViews)
				.where(
					sql`${articleViews.articleId} IN (${sql.join(
						articleIdList.map((id) => sql`${id}`),
						sql`, `
					)})`
				)
				.execute(),
			// Get total likes using inArray instead of ANY
			db
				.select({ count: sql<number>`count(*)::int` })
				.from(upvotes)
				.where(
					sql`${upvotes.articleId} IN (${sql.join(
						articleIdList.map((id) => sql`${id}`),
						sql`, `
					)})`
				)
				.execute(),
			// Get views over time (last 30 days)
			db
				.select({
					date: sql<string>`DATE(${articleViews.viewedAt})`,
					count: sql<number>`count(*)::int`
				})
				.from(articleViews)
				.where(
					and(
						sql`${articleViews.articleId} IN (${sql.join(
							articleIdList.map((id) => sql`${id}`),
							sql`, `
						)})`,
						gte(articleViews.viewedAt, thirtyDaysAgo)
					)
				)
				.groupBy(sql`DATE(${articleViews.viewedAt})`)
				.orderBy(sql`DATE(${articleViews.viewedAt})`)
				.execute()
		]);

		return {
			totalArticles: articleIdList.length,
			totalViews: viewCountResult[0]?.count || 0,
			totalLikes: likeCountResult[0]?.count || 0,
			viewsOverTime
		};
	})();

	// One subquery per article, reused in the select and the ordering.
	const viewCount = sql<number>`(SELECT count(*)::int FROM ${articleViews} WHERE ${articleViews.articleId} = ${articles.id})`;
	const likeCount = sql<number>`(SELECT count(*)::int FROM ${upvotes} WHERE ${upvotes.articleId} = ${articles.id})`;

	const [[subscriberCount], subscriberGrowth, articleTotals, articleStats] = await Promise.all([
		// Get total subscriber count
		db
			.select({ count: sql<number>`count(*)::int` })
			.from(newspaperSubscriptions)
			.where(eq(newspaperSubscriptions.newspaperId, newspaperId)),
		db
			.select({
				date: sql<string>`DATE(${newspaperSubscriptions.subscribedAt})`,
				count: sql<number>`count(*)::int`
			})
			.from(newspaperSubscriptions)
			.where(
				and(
					eq(newspaperSubscriptions.newspaperId, newspaperId),
					gte(newspaperSubscriptions.subscribedAt, thirtyDaysAgo)
				)
			)
			.groupBy(sql`DATE(${newspaperSubscriptions.subscribedAt})`)
			.orderBy(sql`DATE(${newspaperSubscriptions.subscribedAt})`),
		articleTotalsPromise,
		// Get article performance stats, best first
		db
			.select({
				id: articles.id,
				title: articles.title,
				createdAt: articles.createdAt,
				views: viewCount,
				likes: likeCount
			})
			.from(articles)
			.where(eq(articles.newspaperId, newspaperId))
			.orderBy(desc(viewCount))
			.limit(10)
	]);

	// Turn the daily sign-ups into the running total the masthead shows.
	const totalSubscribers = subscriberCount?.count || 0;
	const subscriberDaily = fillDays(subscriberGrowth, 30);
	const newSubscribers30d = subscriberDaily.reduce((sum, day) => sum + day.count, 0);
	let cumulative = totalSubscribers - newSubscribers30d;
	const subscriberSeries = subscriberDaily.map((day) => {
		cumulative += day.count;
		return { date: day.date, count: cumulative };
	});

	const viewsSeries = fillDays(articleTotals.viewsOverTime, 30);
	const views30d = viewsSeries.reduce((sum, day) => sum + day.count, 0);
	const peakViewsDay = viewsSeries.reduce((peak, day) => (day.count > peak.count ? day : peak), {
		date: "",
		count: 0
	});

	return {
		newspaper: {
			id: newspaper.id,
			name: newspaper.name
		},
		stats: {
			totalSubscribers,
			newSubscribers30d,
			totalViews: articleTotals.totalViews,
			totalLikes: articleTotals.totalLikes,
			totalArticles: articleTotals.totalArticles,
			subscriberGrowth: subscriberSeries,
			viewsOverTime: viewsSeries,
			views30d,
			peakViewsDay,
			topArticles: articleStats.map((article) => ({
				id: article.id,
				title: article.title,
				publishDate: article.createdAt,
				views: article.views,
				likes: article.likes
			}))
		}
	};
};

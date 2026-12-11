// src/routes/(authenticated)/(dock)/user/[id]/articles/+page.server.ts
import { db } from "#lib/server/db.js";
import { articles, newspapers, upvotes, accounts, userProfiles, files } from "#lib/server/schema.js";
import { eq, desc, asc, count, and, ilike, inArray, sql } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { getLogoUrl, getSignedDownloadUrl } from "#lib/server/backblaze.js";
import { coverImage, excerpt, readingMinutes } from "#lib/server/services/content/article-text.js";

const PAGE_SIZE = 20;

export const load: PageServerLoad = async ({ params, url, locals }) => {
	const userId = params.id; // This is a string (text type in DB)

	const sortBy: "date" | "rating" = url.searchParams.get("sort") === "rating" ? "rating" : "date";
	const sortOrder: "asc" | "desc" = url.searchParams.get("order") === "asc" ? "asc" : "desc";
	const searchQuery = url.searchParams.get("q") || "";
	const currentPage = Number(url.searchParams.get("page") || "1");

	if (!Number.isInteger(currentPage) || currentPage < 1) {
		error(400, "Invalid page number");
	}

	// Build where conditions
	const whereConditions = [eq(articles.authorId, userId)];
	if (searchQuery) {
		// Case-insensitive; % and _ in the query match literally.
		whereConditions.push(ilike(articles.title, `%${searchQuery.replace(/[\\%_]/g, "\\$&")}%`));
	}

	// Calculate offset
	const offset = (currentPage - 1) * PAGE_SIZE;

	// For date sorting, we can do it in the database
	// For rating sorting, we need to fetch all matching articles and sort in memory
	const articlesPromise = (async () => {
		if (sortBy === "date") {
			// Simple date sorting in database
			const pageArticles = await db
				.select({
					id: articles.id,
					title: articles.title,
					createdAt: articles.createdAt,
					newspaperId: articles.newspaperId,
					newspaperName: newspapers.name,
					newspaperLogoId: newspapers.logo
				})
				.from(articles)
				.leftJoin(newspapers, eq(articles.newspaperId, newspapers.id))
				.where(and(...whereConditions))
				.orderBy(sortOrder === "asc" ? asc(articles.createdAt) : desc(articles.createdAt))
				.limit(PAGE_SIZE)
				.offset(offset);

			// Get upvote counts for the final articles
			if (pageArticles.length === 0) return [];
			const articleIds = pageArticles.map((a) => a.id);

			const upvoteCounts = await db
				.select({
					articleId: upvotes.articleId,
					count: count()
				})
				.from(upvotes)
				.where(inArray(upvotes.articleId, articleIds))
				.groupBy(upvotes.articleId);

			const upvoteMap = new Map(upvoteCounts.map((uc) => [uc.articleId, Number(uc.count)]));
			return pageArticles.map((article) => ({
				...article,
				upvoteCount: upvoteMap.get(article.id) || 0
			}));
		}

		// For rating sort, get all matching articles (for this page + sorting)
		// We'll fetch more than needed and sort by upvote count
		const allArticles = await db
			.select({
				id: articles.id,
				title: articles.title,
				createdAt: articles.createdAt,
				newspaperId: articles.newspaperId,
				newspaperName: newspapers.name,
				newspaperLogoId: newspapers.logo
			})
			.from(articles)
			.leftJoin(newspapers, eq(articles.newspaperId, newspapers.id))
			.where(and(...whereConditions))
			.orderBy(desc(articles.createdAt)); // Default ordering

		if (allArticles.length === 0) return [];

		// Get upvote counts for all articles
		const allArticleIds = allArticles.map((a) => a.id);
		const upvoteCounts = await db
			.select({
				articleId: upvotes.articleId,
				count: count()
			})
			.from(upvotes)
			.where(inArray(upvotes.articleId, allArticleIds))
			.groupBy(upvotes.articleId);

		const upvoteMap = new Map(upvoteCounts.map((uc) => [uc.articleId, Number(uc.count)]));

		// Add upvote counts and sort
		const articlesWithCounts = allArticles.map((article) => ({
			...article,
			upvoteCount: upvoteMap.get(article.id) || 0
		}));

		// Sort by upvote count
		articlesWithCounts.sort((a, b) => {
			const diff = a.upvoteCount - b.upvoteCount;
			return sortOrder === "asc" ? diff : -diff;
		});

		// Paginate after sorting
		return articlesWithCounts.slice(offset, offset + PAGE_SIZE);
	})();

	// User lookup, total count and the article page are independent reads, so run them in parallel
	const [userAccount, totalCountResult, articlesData, authoredStats, publicationRows, upvoteTotalResult] =
		await Promise.all([
			// Get user info with profile (404 as soon as the lookup misses)
			db.query.accounts
				.findFirst({
					where: eq(accounts.id, userId),
					with: {
						profile: {
							with: {
								logoFile: true
							}
						}
					}
				})
				.then((u) => u ?? error(404, "User not found")),
			// Get total count
			db
				.select({ count: count() })
				.from(articles)
				.where(and(...whereConditions)),
			articlesPromise,
			// All-time portfolio figures, independent of the current search/page.
			db
				.select({ total: count(), first: sql<Date | null>`min(${articles.createdAt})` })
				.from(articles)
				.where(eq(articles.authorId, userId)),
			// Newspapers this author has published in, with a piece count each.
			db
				.select({
					newspaperId: newspapers.id,
					name: newspapers.name,
					logo: newspapers.logo,
					count: count()
				})
				.from(articles)
				.innerJoin(newspapers, eq(articles.newspaperId, newspapers.id))
				.where(eq(articles.authorId, userId))
				.groupBy(newspapers.id, newspapers.name, newspapers.logo)
				.orderBy(desc(count())),
			// Every upvote the author has received, all time.
			db
				.select({ total: count() })
				.from(upvotes)
				.innerJoin(articles, eq(upvotes.articleId, articles.id))
				.where(eq(articles.authorId, userId))
		]);

	const totalArticles = totalCountResult[0]?.count || 0;

	// Get user's logo if available
	let userLogo: string | null = null;
	if (userAccount.profile?.logoFile?.key) {
		userLogo = await getSignedDownloadUrl(userAccount.profile.logoFile.key);
	}

	const publications = await Promise.all(
		publicationRows.map(async (row) => ({
			id: row.newspaperId,
			name: row.name,
			logo: await getLogoUrl(row.logo),
			count: Number(row.count)
		}))
	);
	// PGlite hands raw min() aggregates back as strings, Postgres as Dates.
	const firstRaw = authoredStats[0]?.first ?? null;
	const firstValue = firstRaw as unknown as string | Date;
	const firstPublishedAt = firstRaw
		? new Date(firstValue instanceof Date ? firstValue.getTime() : firstValue)
		: null;

	// Bodies only for the articles on this page, for excerpts.
	const bodies = articlesData.length
		? await db
				.select({ id: articles.id, content: articles.content })
				.from(articles)
				.where(
					inArray(
						articles.id,
						articlesData.map((a) => a.id)
					)
				)
		: [];
	const bodyOf = new Map(bodies.map((b) => [b.id, b.content]));

	const articlesWithUpvotes = await Promise.all(
		articlesData.map(async (article) => {
			const body = bodyOf.get(article.id);
			return {
				id: article.id,
				title: article.title,
				excerpt: excerpt(body, 160),
				cover: coverImage(body),
				minutes: readingMinutes(body),
				createdAt: article.createdAt.toISOString(),
				newspaperId: article.newspaperId,
				newspaperName: article.newspaperName,
				newspaperLogo: article.newspaperId ? await getLogoUrl(article.newspaperLogoId) : null,
				upvoteCount: article.upvoteCount
			};
		})
	);

	return {
		user: {
			id: userAccount.id,
			name: userAccount.profile?.name || null,
			logo: userLogo
		},
		articles: articlesWithUpvotes,
		totalArticles,
		portfolio: {
			total: Number(authoredStats[0]?.total ?? 0),
			firstPublishedAt: firstPublishedAt ? firstPublishedAt.toISOString() : null,
			upvotes: Number(upvoteTotalResult[0]?.total ?? 0),
			publications
		},
		currentPage,
		pageSize: PAGE_SIZE,
		sortBy,
		sortOrder,
		searchQuery,
		isOwnProfile: locals.account?.id === userId
	};
};

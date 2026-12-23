// src/routes/(authenticated)/(fullscreen)/posts/new/+page.server.ts
import { reportArticle } from "#lib/server/live/news.js";
import { db } from "#lib/server/db.js";
import { journalists, newspapers, files, articles, polls, userProfiles } from "#lib/server/schema.js";
import { and, eq } from "drizzle-orm";
import { fail, redirect } from "@sveltejs/kit";
import type { PageServerLoad, Actions } from "./$types";
import { getSignedDownloadUrl } from "#lib/server/backblaze.js";
import { notifyNewspaperSubscribers } from "#lib/server/services/push-notification.service.js";
import { SCHEMA_LIMITS } from "#lib/config/validation/schema-limits.js";
import { sanitizeArticleHtml } from "#lib/utils/safe-html.js";

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;

	// Query newspapers where the user is a journalist
	const userNewspapers = await db
		.select({
			id: newspapers.id,
			name: newspapers.name,
			logoFileId: newspapers.logo,
			logoKey: files.key,
			rank: journalists.rank
		})
		.from(journalists)
		.innerJoin(newspapers, eq(journalists.newspaperId, newspapers.id))
		.leftJoin(files, eq(newspapers.logo, files.id))
		.where(eq(journalists.userId, account.id));

	// Get signed URLs for logos
	const newspapersWithUrls = await Promise.all(
		userNewspapers.map(async (n) => ({
			id: n.id,
			name: n.name,
			logo: n.logoKey ? await getSignedDownloadUrl(n.logoKey) : null,
			rank: n.rank
		}))
	);

	return {
		newspapers: newspapersWithUrls
	};
};

export const actions: Actions = {
	publish: async ({ locals, request }) => {
		const account = locals.account!;

		const formData = await request.formData();
		const title = formData.get("title")?.toString().trim();
		const content = formData.get("content")?.toString();
		const newspaperId = formData.get("newspaperId")?.toString();

		if (!title || !content) {
			return fail(400, { error: "Title and content are required" });
		}

		if (title.length > SCHEMA_LIMITS.ARTICLE_TITLE_MAX) {
			return fail(400, {
				error: `Title must be ${SCHEMA_LIMITS.ARTICLE_TITLE_MAX} characters or less`
			});
		}

		if (content.length < SCHEMA_LIMITS.MIN_CONTENT_LENGTH) {
			return fail(400, { error: `Please write at least ${SCHEMA_LIMITS.MIN_CONTENT_LENGTH} characters of content` });
		}

		if (content.length > SCHEMA_LIMITS.ARTICLE_CONTENT_MAX) {
			return fail(400, { error: `Content must be ${SCHEMA_LIMITS.ARTICLE_CONTENT_MAX} characters or less` });
		}

		// Store only safe markup: external images are fine, scripts and
		// javascript:/data: URLs are not.
		const safeContent = sanitizeArticleHtml(content);

		// If newspaperId provided, verify user is a journalist
		if (newspaperId && !Number.isInteger(Number(newspaperId))) {
			return fail(400, { error: "Unknown newspaper" });
		}

		if (newspaperId) {
			const journalist = await db
				.select()
				.from(journalists)
				.where(and(eq(journalists.userId, account.id), eq(journalists.newspaperId, parseInt(newspaperId))))
				.limit(1);

			if (journalist.length === 0) {
				return fail(403, { error: "You are not authorized to publish for this newspaper" });
			}
		}

		let articleId: number;

		try {
			const [article] = await db
				.insert(articles)
				.values({
					title,
					content: safeContent,
					authorId: account.id,
					newspaperId: newspaperId ? parseInt(newspaperId) : null
				})
				.returning();

			articleId = article.id;

			const pollQuestion = String(formData.get("pollQuestion") ?? "").trim();
			const pollOptions = String(formData.get("pollOptions") ?? "")
				.split("\n")
				.map((o) => o.trim())
				.filter(Boolean);
			if (pollQuestion && pollOptions.length >= 2) {
				await db.insert(polls).values({
					articleId,
					question: pollQuestion.slice(0, 200),
					options: pollOptions.slice(0, 10).map((o) => o.slice(0, 200)),
					createdBy: account.id
				});
			}

			let paper: string | null = null;
			// Send push notifications to newspaper subscribers
			if (newspaperId) {
				const newspaper = await db
					.select({ name: newspapers.name })
					.from(newspapers)
					.where(eq(newspapers.id, parseInt(newspaperId)))
					.limit(1);

				if (newspaper.length > 0) {
					paper = newspaper[0].name;
					// Send notifications asynchronously - don't wait for it
					notifyNewspaperSubscribers({
						newspaperId: parseInt(newspaperId),
						newspaperName: newspaper[0].name,
						articleId: article.id,
						articleTitle: article.title
					}).catch((error) => {
						console.error("Failed to send push notifications:", error);
					});
				}
			}
			const [author] = await db
				.select({ name: userProfiles.name })
				.from(userProfiles)
				.where(eq(userProfiles.accountId, account.id))
				.limit(1);
			await reportArticle(db, { id: articleId, title, paper, who: author?.name ?? null }, account.id);
		} catch (error) {
			console.error("Failed to create article:", error);
			return fail(500, { error: "Failed to create article" });
		}

		// Forward the user to the newly created post.
		// Note: redirect() throws, so it must live outside the try/catch above,
		// otherwise the redirect would be swallowed by the catch block.
		throw redirect(303, `/posts/${articleId}`);
	}
};

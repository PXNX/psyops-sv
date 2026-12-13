// src/lib/server/service/aide.ts
// The aide-de-camp: a short, friendly briefing on what needs the player's
// attention and what happened while they were away. The away part reads the
// shared activity log plus inbox and authored posts since the last briefing.
import { and, count, desc, eq, gt } from "drizzle-orm";
import type { Database } from "#lib/server/db.js";
import { FACTORY_FINANCE } from "#lib/config/index.js";
import {
	activityLog,
	articles,
	factoryWorkers,
	inboxMessages,
	militaryUnits,
	productionQueue,
	residences,
	seasonParticipations,
	userProfiles
} from "#lib/server/schema.js";

export interface AideSuggestion {
	id: string;
	title: string;
	detail: string;
	href: string;
}

export interface AwayEntry {
	kind: string;
	summary: string;
	at: string;
}

export interface AideBriefing {
	greeting: string;
	suggestions: AideSuggestion[];
	away: {
		since: string;
		entries: AwayEntry[];
		messages: number;
		posts: number;
		total: number;
	};
}

/** Record a small, human-readable thing that happened to a player. */
export async function recordActivity(userId: string, kind: string, summary: string, tx: Database): Promise<void> {
	await tx.insert(activityLog).values({ userId, kind, summary });
}

/** Mark this visit as briefed, so the next one reports only newer activity. */
export async function markAideSeen(userId: string, tx: Database): Promise<void> {
	await tx
		.update(userProfiles)
		.set({ lastSeenAt: new Date(), updatedAt: new Date() })
		.where(eq(userProfiles.accountId, userId));
}

function greeting(): string {
	const hour = new Date().getUTCHours();
	if (hour < 6) return "Working the night shift, commander?";
	if (hour < 12) return "Good morning, commander.";
	if (hour < 18) return "Good afternoon, commander.";
	return "Good evening, commander.";
}

function recentSuggestion(
	id: string,
	title: string,
	detail: string,
	href: string,
	condition: boolean,
	list: AideSuggestion[]
): void {
	if (condition) list.push({ id, title, detail, href });
}

/** Build the briefing. Pure with respect to the database — no writes. */
export async function getAideBriefing(userId: string, database: Database): Promise<AideBriefing> {
	const [profile] = await database
		.select({ lastSeenAt: userProfiles.lastSeenAt, createdAt: userProfiles.createdAt })
		.from(userProfiles)
		.where(eq(userProfiles.accountId, userId))
		.limit(1);

	// Cap the lookback so a returning player gets a digest, not a novel.
	const earliest = profile?.createdAt ?? new Date(Date.now() - 30 * 86_400_000);
	const sinceDate = profile?.lastSeenAt ?? earliest;
	const since = sinceDate.getTime() < earliest.getTime() ? earliest : sinceDate;

	const [
		activityRows,
		activityCounts,
		messageCounts,
		postCounts,
		residenceRows,
		jobRows,
		queueRows,
		unitRows,
		unreadRows,
		articleRows
	] = await Promise.all([
		database
			.select({ kind: activityLog.kind, summary: activityLog.summary, createdAt: activityLog.createdAt })
			.from(activityLog)
			.where(and(eq(activityLog.userId, userId), gt(activityLog.createdAt, since)))
			.orderBy(desc(activityLog.createdAt))
			.limit(8),
		database
			.select({ value: count() })
			.from(activityLog)
			.where(and(eq(activityLog.userId, userId), gt(activityLog.createdAt, since))),
		database
			.select({ value: count() })
			.from(inboxMessages)
			.where(and(eq(inboxMessages.recipientId, userId), gt(inboxMessages.sentAt, since))),
		database
			.select({ value: count() })
			.from(articles)
			.where(and(eq(articles.authorId, userId), gt(articles.createdAt, since))),
		database.select({ id: residences.id }).from(residences).where(eq(residences.userId, userId)).limit(1),
		database
			.select({ lastWorked: factoryWorkers.lastWorked })
			.from(factoryWorkers)
			.where(eq(factoryWorkers.userId, userId))
			.limit(1),
		database
			.select({
				productType: productionQueue.productType,
				quantity: productionQueue.quantity,
				completesAt: productionQueue.completesAt
			})
			.from(productionQueue)
			.where(eq(productionQueue.userId, userId)),
		database
			.select({ id: militaryUnits.id, isTraining: militaryUnits.isTraining })
			.from(militaryUnits)
			.where(eq(militaryUnits.ownerId, userId)),
		database
			.select({ id: inboxMessages.id })
			.from(inboxMessages)
			.where(and(eq(inboxMessages.recipientId, userId), eq(inboxMessages.isRead, false)))
			.limit(1),
		database.select({ id: articles.id }).from(articles).where(eq(articles.authorId, userId)).limit(1)
	]);

	const seasonRows = await database
		.select({ id: seasonParticipations.id })
		.from(seasonParticipations)
		.where(eq(seasonParticipations.userId, userId))
		.limit(1);
	const suggestions: AideSuggestion[] = [];
	const lastWorked = jobRows[0]?.lastWorked;
	const shiftFinished =
		!!lastWorked && Date.now() - new Date(lastWorked).getTime() >= FACTORY_FINANCE.SHIFT_DURATION_MS;
	const finishedProduction = queueRows.some((row) => new Date(row.completesAt).getTime() <= Date.now());
	const finishedTraining = unitRows.some((row) => row.isTraining);

	recentSuggestion(
		"home",
		"Choose a home region",
		"A state needs a capital before it needs an army.",
		"/welcome/region",
		residenceRows.length === 0,
		suggestions
	);
	recentSuggestion(
		"wage",
		"Collect your wages",
		"A finished shift is money left on the table.",
		"/production",
		shiftFinished,
		suggestions
	);
	recentSuggestion(
		"factory",
		"Take a factory job",
		"Wages pay for the first production batches.",
		"/production",
		jobRows.length === 0 && residenceRows.length > 0,
		suggestions
	);
	recentSuggestion(
		"production",
		"Collect finished production",
		"The line has been quiet — clear it and queue the next batch.",
		"/production",
		finishedProduction,
		suggestions
	);
	recentSuggestion(
		"training",
		"Train a formation",
		"Every state starts with a single battalion.",
		"/training",
		unitRows.length === 0 && residenceRows.length > 0,
		suggestions
	);
	recentSuggestion(
		"inbox",
		"Read your dispatches",
		"There are unread messages in your inbox.",
		"/inbox",
		unreadRows.length > 0,
		suggestions
	);
	recentSuggestion(
		"post",
		"Publish your first dispatch",
		"The world only knows what you print.",
		"/posts/new",
		articleRows.length === 0,
		suggestions
	);
	recentSuggestion(
		"season",
		"Enter a scenario",
		"Putin vs. the West and other fictional seasons are open.",
		"/seasons",
		seasonRows.length === 0,
		suggestions
	);
	recentSuggestion(
		"map",
		"Survey the world",
		"A quiet minute on the map is never wasted.",
		"/map",
		suggestions.length === 0,
		suggestions
	);

	const messages = messageCounts[0]?.value ?? 0;
	const posts = postCounts[0]?.value ?? 0;
	const activities = activityCounts[0]?.value ?? 0;

	return {
		greeting: greeting(),
		suggestions: suggestions.slice(0, 4),
		away: {
			since: since.toISOString(),
			entries: activityRows.map((row) => ({
				kind: row.kind,
				summary: row.summary,
				at: row.createdAt.toISOString()
			})),
			messages,
			posts,
			total: activities + messages + posts
		}
	};
}

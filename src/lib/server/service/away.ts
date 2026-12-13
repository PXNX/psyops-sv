// src/lib/server/service/away.ts
// Away mode: a caretaker finishes the work that was already in progress, and
// one digest is delivered to the inbox when the player comes back.
import { and, count, desc, eq, gt, isNotNull, lte, sql } from "drizzle-orm";
import type { Database } from "#lib/server/db.js";
import {
	activityLog,
	articles,
	awayDigests,
	type AwayDigestDetails,
	inboxMessages,
	militaryUnits,
	productInventory,
	productionQueue,
	userProfiles
} from "#lib/server/schema.js";
import { recordActivity } from "#lib/server/service/aide.js";
import { awayHeading } from "#lib/utils/aide.js";

export interface AwayStatus {
	active: boolean;
	until: string | null;
	lastDigest: { summary: string; details: AwayDigestDetails; deliveredAt: string } | null;
}

export async function getAwayStatus(userId: string, database: Database): Promise<AwayStatus> {
	const [profile] = await database
		.select({ awayUntil: userProfiles.awayUntil })
		.from(userProfiles)
		.where(eq(userProfiles.accountId, userId))
		.limit(1);
	const [digest] = await database
		.select()
		.from(awayDigests)
		.where(eq(awayDigests.userId, userId))
		.orderBy(desc(awayDigests.deliveredAt))
		.limit(1);

	return {
		active: !!profile?.awayUntil && profile.awayUntil.getTime() > Date.now(),
		until: profile?.awayUntil?.toISOString() ?? null,
		lastDigest: digest
			? {
					summary: digest.summary,
					details: digest.details,
					deliveredAt: digest.deliveredAt.toISOString()
				}
			: null
	};
}

/** Enable away mode for `days` (1–30), or switch it off with null. */
export async function setAwayMode(
	userId: string,
	days: number | null,
	database: Database,
	now = new Date()
): Promise<AwayStatus> {
	if (days !== null && (!Number.isInteger(days) || days < 1 || days > 30)) {
		throw new Error("Away mode must be between 1 and 30 days");
	}

	const until = days === null ? null : new Date(now.getTime() + days * 86_400_000);
	const [profile] = await database
		.select({ awayUntil: userProfiles.awayUntil, lastSeenAt: userProfiles.lastSeenAt })
		.from(userProfiles)
		.where(eq(userProfiles.accountId, userId))
		.limit(1);

	// Cancelling early still delivers whatever happened while away.
	if (days === null && profile?.awayUntil && profile.awayUntil.getTime() > now.getTime()) {
		await deliverAwayDigest(userId, database, now);
	}

	await database
		.update(userProfiles)
		.set({ awayUntil: until, lastSeenAt: days === null ? now : (profile?.lastSeenAt ?? now), updatedAt: now })
		.where(eq(userProfiles.accountId, userId));

	if (until)
		await recordActivity(userId, "away", `Away mode enabled until ${until.toISOString().slice(0, 10)}.`, database);
	return getAwayStatus(userId, database);
}

/** Finish training and collect production that was already done — no new spending. */
export async function runAwayCaretaker(
	userId: string,
	database: Database,
	now = new Date()
): Promise<{ trainings: number; production: string | null }> {
	const finished = await database
		.update(militaryUnits)
		.set({ isTraining: false, trainingStartedAt: null, trainingCompletesAt: null, updatedAt: now })
		.where(
			and(
				eq(militaryUnits.ownerId, userId),
				eq(militaryUnits.isTraining, true),
				sql`${militaryUnits.trainingCompletesAt} <= ${now}`
			)
		)
		.returning({ id: militaryUnits.id });
	if (finished.length) {
		await recordActivity(
			userId,
			"training",
			`${finished.length} formation(s) passed out while you were away.`,
			database
		);
	}

	// Deleting the queue row is the claim: the page load and the premium
	// automation use the same pattern, so a batch can only be credited once.
	const result: { production: string | null } = { production: null };
	await database.transaction(async (tx) => {
		const [done] = await tx
			.delete(productionQueue)
			.where(and(eq(productionQueue.userId, userId), lte(productionQueue.completesAt, now)))
			.returning();
		if (!done) return;
		const [existing] = await tx
			.select({ id: productInventory.id })
			.from(productInventory)
			.where(and(eq(productInventory.userId, userId), eq(productInventory.productType, done.productType)));
		if (existing) {
			await tx
				.update(productInventory)
				.set({ quantity: sql`${productInventory.quantity} + ${done.quantity}`, updatedAt: now })
				.where(eq(productInventory.id, existing.id));
		} else {
			await tx.insert(productInventory).values({ userId, productType: done.productType, quantity: done.quantity });
		}
		result.production = `Collected ${done.quantity} × ${done.productType.replaceAll("_", " ")}.`;
	});
	if (result.production) await recordActivity(userId, "production", result.production, database);

	return { trainings: finished.length, production: result.production };
}

/** Write and deliver the digest for one returning player. */
export async function deliverAwayDigest(userId: string, database: Database, now = new Date()): Promise<boolean> {
	const [profile] = await database
		.select({ awayUntil: userProfiles.awayUntil, lastSeenAt: userProfiles.lastSeenAt })
		.from(userProfiles)
		.where(eq(userProfiles.accountId, userId))
		.limit(1);
	if (!profile?.awayUntil) return false;

	const periodStart = profile.lastSeenAt ?? new Date(now.getTime() - 7 * 86_400_000);
	const [activityCount, messageCount, postCount, highlights] = await Promise.all([
		database
			.select({ value: count() })
			.from(activityLog)
			.where(
				and(eq(activityLog.userId, userId), gt(activityLog.createdAt, periodStart), lte(activityLog.createdAt, now))
			),
		database
			.select({ value: count() })
			.from(inboxMessages)
			.where(and(eq(inboxMessages.recipientId, userId), gt(inboxMessages.sentAt, periodStart))),
		database
			.select({ value: count() })
			.from(articles)
			.where(and(eq(articles.authorId, userId), gt(articles.createdAt, periodStart))),
		database
			.select({ summary: activityLog.summary })
			.from(activityLog)
			.where(
				and(eq(activityLog.userId, userId), gt(activityLog.createdAt, periodStart), lte(activityLog.createdAt, now))
			)
			.orderBy(desc(activityLog.createdAt))
			.limit(5)
	]);

	const details: AwayDigestDetails = {
		activities: activityCount[0]?.value ?? 0,
		messages: messageCount[0]?.value ?? 0,
		posts: postCount[0]?.value ?? 0,
		highlights: highlights.map((h) => h.summary)
	};
	const total = details.activities + details.messages + details.posts;
	const summary = awayHeading(total);

	await database.insert(awayDigests).values({ userId, periodStart, periodEnd: now, summary, details });
	await database.insert(inboxMessages).values({
		recipientId: userId,
		senderId: "system",
		messageType: "system",
		subject: "🪖 While you were away",
		content: `${summary}\n\n${details.highlights.map((h) => `• ${h}`).join("\n") || "No notable activity."}\n\nYour aide has the full briefing.`,
		isRead: false
	});
	await database
		.update(userProfiles)
		.set({ awayUntil: null, lastSeenAt: now, updatedAt: now })
		.where(eq(userProfiles.accountId, userId));
	return true;
}

/** Cron entry point: caretaker for everyone away, digests for those who returned. */
export async function runAwayMode(database: Database, now = new Date()): Promise<{ away: number; delivered: number }> {
	const away = await database
		.select({ accountId: userProfiles.accountId })
		.from(userProfiles)
		.where(and(isNotNull(userProfiles.awayUntil), gt(userProfiles.awayUntil, now)));
	for (const member of away) await runAwayCaretaker(member.accountId, database, now);

	const returned = await database
		.select({ accountId: userProfiles.accountId })
		.from(userProfiles)
		.where(and(isNotNull(userProfiles.awayUntil), lte(userProfiles.awayUntil, now)));
	let delivered = 0;
	for (const member of returned) if (await deliverAwayDigest(member.accountId, database, now)) delivered++;

	return { away: away.length, delivered };
}

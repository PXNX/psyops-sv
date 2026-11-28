// src/lib/server/service/decorations.ts
// Cosmetic decorations earned automatically from a player's career. All
// criteria are cheap existence checks so the daily job stays predictable.
import { and, eq } from "drizzle-orm";
import type { Database } from "#lib/server/db.js";
import {
	DECORATIONS,
	DECORATION_IDS,
	type Decoration,
	type DecorationId
} from "#lib/config/index.js";
import {
	accounts,
	activityLog,
	articles,
	awayDigests,
	battleParticipants,
	factoryWorkers,
	journalists,
	militaryUnits,
	partyMembers,
	presidents,
	ministers,
	productInventory,
	productionQueue,
	userDecorations,
	userMedals,
	userTravels
} from "#lib/server/schema.js";
import { recordActivity } from "#lib/server/service/aide.js";

export interface DecorationView extends Decoration {
	earned: boolean;
	earnedAt: string | null;
}

async function earnedCriteria(userId: string, database: Database, now = new Date()): Promise<DecorationId[]> {
	const exists = async (query: Promise<unknown[]>) => (await query).length > 0;
	const [profile] = await database
		.select({ createdAt: accounts.createdAt })
		.from(accounts)
		.where(eq(accounts.id, userId))
		.limit(1);

	const checks: Record<DecorationId, () => Promise<boolean>> = {
		first_shift: () =>
			exists(
				database
					.select({ id: activityLog.id })
					.from(activityLog)
					.where(and(eq(activityLog.userId, userId), eq(activityLog.kind, "factory")))
					.limit(1)
			),
		first_batch: async () =>
			(await exists(
				database
					.select({ id: productionQueue.id })
					.from(productionQueue)
					.where(eq(productionQueue.userId, userId))
					.limit(1)
			)) ||
			(await exists(
				database
					.select({ id: productInventory.id })
					.from(productInventory)
					.where(eq(productInventory.userId, userId))
					.limit(1)
			)),
		first_formation: () =>
			exists(
				database
					.select({ id: militaryUnits.id })
					.from(militaryUnits)
					.where(eq(militaryUnits.ownerId, userId))
					.limit(1)
			),
		first_dispatch: () =>
			exists(
				database.select({ id: articles.id }).from(articles).where(eq(articles.authorId, userId)).limit(1)
			),
		first_medal: () =>
			exists(
				database.select({ id: userMedals.id }).from(userMedals).where(eq(userMedals.userId, userId)).limit(1)
			),
		first_battle: () => battleFor(userId, database),
		traveller: () =>
			exists(
				database
					.select({ id: userTravels.id })
					.from(userTravels)
					.where(and(eq(userTravels.userId, userId), eq(userTravels.status, "completed")))
					.limit(1)
			),
		newsroom: () =>
			exists(
				database.select({ id: journalists.id }).from(journalists).where(eq(journalists.userId, userId)).limit(1)
			),
		organiser: () =>
			exists(
				database
					.select({ id: partyMembers.id })
					.from(partyMembers)
					.where(eq(partyMembers.userId, userId))
					.limit(1)
			),
		office_holder: async () =>
			(await exists(
				database.select({ id: presidents.id }).from(presidents).where(eq(presidents.userId, userId)).limit(1)
			)) ||
			(await exists(
				database.select({ id: ministers.id }).from(ministers).where(eq(ministers.userId, userId)).limit(1)
			)),
		caretaker: () =>
			exists(
				database
					.select({ id: awayDigests.id })
					.from(awayDigests)
					.where(eq(awayDigests.userId, userId))
					.limit(1)
			),
		veteran: async () =>
			!!profile && now.getTime() - new Date(profile.createdAt).getTime() >= 90 * 86_400_000
	};

	const earned: DecorationId[] = [];
	for (const id of DECORATION_IDS) {
		try {
			if (await checks[id]()) earned.push(id);
		} catch (err) {
			console.error(`Decoration check ${id} failed for ${userId}:`, err);
		}
	}
	return earned;
}

/** A player took part in a battle if any of their units was a participant. */
async function battleFor(userId: string, database: Database): Promise<boolean> {
	const rows = await database
		.select({ id: battleParticipants.id })
		.from(battleParticipants)
		.innerJoin(militaryUnits, eq(battleParticipants.unitId, militaryUnits.id))
		.where(eq(militaryUnits.ownerId, userId))
		.limit(1);
	return rows.length > 0;
}

/** Grant newly earned decorations. Idempotent thanks to the unique index. */
export async function evaluateDecorations(
	userId: string,
	database: Database,
	now = new Date()
): Promise<DecorationId[]> {
	const earned = await earnedCriteria(userId, database, now);
	const granted: DecorationId[] = [];
	for (const id of earned) {
		const inserted = await database
			.insert(userDecorations)
			.values({ userId, decorationId: id, earnedAt: now })
			.onConflictDoNothing()
			.returning({ id: userDecorations.id });
		if (inserted.length) {
			granted.push(id);
			await recordActivity(userId, "decoration", `Earned the ${DECORATIONS[id].label} decoration.`, database);
		}
	}
	return granted;
}

/** Cabinet contents: every decoration, earned ones first with their date. */
export async function listDecorations(userId: string, database: Database): Promise<DecorationView[]> {
	const rows = await database
		.select({ decorationId: userDecorations.decorationId, earnedAt: userDecorations.earnedAt })
		.from(userDecorations)
		.where(eq(userDecorations.userId, userId));
	const byId = new Map(rows.map((row) => [row.decorationId, row.earnedAt]));
	return DECORATION_IDS.map((id) => ({
		...DECORATIONS[id],
		earned: byId.has(id),
		earnedAt: byId.get(id)?.toISOString() ?? null
	})).sort((a, b) => Number(b.earned) - Number(a.earned));
}

/** Cron entry point: refresh cabinets for every player with an account. */
export async function runDecorationSweep(database: Database, now = new Date()): Promise<{ players: number; granted: number }> {
	const accountsRows = await database.select({ id: accounts.id }).from(accounts);
	let granted = 0;
	for (const account of accountsRows) granted += (await evaluateDecorations(account.id, database, now)).length;
	return { players: accountsRows.length, granted };
}

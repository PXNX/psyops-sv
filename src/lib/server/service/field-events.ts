// src/lib/server/service/field-events.ts
// One short, optional interruption a day at most. Some choices move a small
// amount of money, stock or karma; the rest are pure story.
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import type { Database } from "#lib/server/db.js";
import { FIELD_EVENTS, type FieldEvent, type FieldEventChoice } from "#lib/config/index.js";
import { fieldEvents, inboxMessages, resourceInventory, userProfiles, userWallets } from "#lib/server/schema.js";
import { recordActivity } from "#lib/server/service/aide.js";

export interface PendingEvent {
	id: number;
	eventId: string;
	title: string;
	body: string;
	choices: FieldEventChoice[];
	createdAt: string;
}

const DAILY_CHANCE = 0.25;

function toPending(row: typeof fieldEvents.$inferSelect): PendingEvent {
	return {
		id: row.id,
		eventId: row.eventId,
		title: row.title,
		body: row.body,
		choices: row.choices,
		createdAt: row.createdAt.toISOString()
	};
}

export async function getPendingEvent(userId: string, database: Database): Promise<PendingEvent | null> {
	const [row] = await database
		.select()
		.from(fieldEvents)
		.where(and(eq(fieldEvents.userId, userId), isNull(fieldEvents.resolvedAt)))
		.orderBy(desc(fieldEvents.createdAt))
		.limit(1);
	return row ? toPending(row) : null;
}

function weightedPick(candidates: FieldEvent[], rng: () => number): FieldEvent {
	const total = candidates.reduce((sum, event) => sum + event.weight, 0);
	let roll = rng() * total;
	for (const event of candidates) {
		roll -= event.weight;
		if (roll < 0) return event;
	}
	return candidates[candidates.length - 1];
}

/** Offer an event to one player. Never stacks, never repeats the last few. */
export async function rollFieldEventFor(
	userId: string,
	database: Database,
	rng: () => number = Math.random
): Promise<PendingEvent | null> {
	if (await getPendingEvent(userId, database)) return null;
	if (rng() >= DAILY_CHANCE) return null;

	const recent = await database
		.select({ eventId: fieldEvents.eventId })
		.from(fieldEvents)
		.where(eq(fieldEvents.userId, userId))
		.orderBy(desc(fieldEvents.createdAt))
		.limit(8);
	const seen = new Set(recent.map((row) => row.eventId));
	const candidates = FIELD_EVENTS.filter((event) => !seen.has(event.id));
	if (!candidates.length) return null;
	const event = weightedPick(candidates, rng);

	const [row] = await database
		.insert(fieldEvents)
		.values({
			userId,
			eventId: event.id,
			title: event.title,
			body: event.body,
			choices: event.choices
		})
		.returning();
	await database.insert(inboxMessages).values({
		recipientId: userId,
		senderId: "system",
		messageType: "system",
		subject: `✉️ ${event.title}`,
		content: `${event.body}\n\nOpen your aide-de-camp to choose what happens next.`,
		isRead: false
	});
	return toPending(row);
}

export interface ResolveResult {
	success: boolean;
	outcome?: string;
	error?: string;
}

/** Apply a choice's small effect once, then close the event. */
export async function resolveFieldEvent(
	userId: string,
	eventRowId: number,
	choiceId: string,
	database: Database,
	now = new Date()
): Promise<ResolveResult> {
	const [row] = await database
		.select()
		.from(fieldEvents)
		.where(and(eq(fieldEvents.id, eventRowId), eq(fieldEvents.userId, userId), isNull(fieldEvents.resolvedAt)))
		.limit(1);
	if (!row) return { success: false, error: "That event is already closed" };

	const choice = row.choices.find((c) => c.id === choiceId);
	if (!choice) return { success: false, error: "Unknown choice" };

	if (choice.effect?.kind === "currency") {
		const amount = choice.effect.amount;
		const [wallet] = await database
			.update(userWallets)
			.set({ balance: sql`${userWallets.balance} + ${amount}`, updatedAt: now })
			.where(and(eq(userWallets.userId, userId), amount < 0 ? gte(userWallets.balance, -amount) : sql`true`))
			.returning({ balance: userWallets.balance });
		if (!wallet) {
			if (amount >= 0) {
				await database.insert(userWallets).values({ userId, balance: amount, updatedAt: now });
			} else {
				return { success: false, error: "You cannot afford that choice" };
			}
		}
	} else if (choice.effect?.kind === "resource" && choice.effect.resource) {
		const resource = choice.effect.resource;
		const amount = choice.effect.amount;
		const [rowAffected] = await database
			.update(resourceInventory)
			.set({ quantity: sql`${resourceInventory.quantity} + ${amount}`, updatedAt: now })
			.where(
				and(
					eq(resourceInventory.userId, userId),
					eq(resourceInventory.resourceType, resource as never),
					amount < 0 ? gte(resourceInventory.quantity, -amount) : sql`true`
				)
			)
			.returning({ id: resourceInventory.id });
		if (!rowAffected) {
			if (amount >= 0) {
				await database.insert(resourceInventory).values({ userId, resourceType: resource as never, quantity: amount });
			} else {
				return { success: false, error: `Not enough ${resource.replaceAll("_", " ")}` };
			}
		}
	} else if (choice.effect?.kind === "karma") {
		await database
			.update(userProfiles)
			.set({ karma: sql`greatest(0, ${userProfiles.karma} + ${choice.effect.amount})`, updatedAt: now })
			.where(eq(userProfiles.accountId, userId));
	}

	await database
		.update(fieldEvents)
		.set({ resolvedAt: now, choiceId, outcome: choice.outcome })
		.where(eq(fieldEvents.id, row.id));
	await recordActivity(userId, "event", choice.outcome, database);
	return { success: true, outcome: choice.outcome };
}

/** Cron entry point: offer at most one pending event per player. */
export async function runFieldEvents(
	database: Database,
	rng: () => number = Math.random
): Promise<{ offered: number }> {
	const players = await database.select({ id: userProfiles.accountId }).from(userProfiles);
	let offered = 0;
	for (const player of players) if (await rollFieldEventFor(player.id, database, rng)) offered++;
	return { offered };
}

// src/lib/server/services/military/war-diplomacy.service.ts
//
// Ceasefire offers between the two main belligerents of a war. One offer is
// on the table at a time: the opposing president can accept it (the war ends
// in a white peace with its own end reason), decline it (a short cooldown
// follows) or let it expire; the proposer can withdraw it.
//
// Pure rules live in config/game/war.config.ts; the war page renders the
// offers and calls these functions from its form actions.

import { and, desc, eq, ne } from "drizzle-orm";
import type { Database } from "../../db";
import { presidents, warCeasefires, wars } from "../../schema";
import { WAR_CONFIG, ceasefireCooldownLeft } from "#lib/config/index.js";

export class DiplomacyError extends Error {}

export interface CeasefireOfferResult {
	proposal: typeof warCeasefires.$inferSelect;
	/** President of the state that should see (and can answer) the offer. */
	counterpartUserId: string | null;
}

export interface CeasefireAnswerResult {
	accepted: boolean;
	proposal: typeof warCeasefires.$inferSelect;
	counterpartUserId: string | null;
}

async function presidencyOf(db: Database, userId: string) {
	const [row] = await db.select().from(presidents).where(eq(presidents.userId, userId));
	return row ?? null;
}

/** The other main belligerent, or null if the state is not in the war. */
function opposingState(war: typeof wars.$inferSelect, stateId: number): number | null {
	if (stateId === war.attackerId) return war.defenderId;
	if (stateId === war.defenderId) return war.attackerId;
	return null;
}

/** Expire a stale pending offer and return the open one, if any. */
async function openOffer(db: Database, warId: number, now: Date) {
	const [pending] = await db
		.select()
		.from(warCeasefires)
		.where(and(eq(warCeasefires.warId, warId), eq(warCeasefires.status, "pending")))
		.orderBy(desc(warCeasefires.createdAt));
	if (!pending) return null;
	if (pending.expiresAt > now) return pending;
	await db.update(warCeasefires).set({ status: "expired", respondedAt: now }).where(eq(warCeasefires.id, pending.id));
	return null;
}

/** Offer a ceasefire to the other side. The proposer's president is the user. */
export async function proposeCeasefire(
	db: Database,
	userId: string,
	warId: number,
	message: string | null
): Promise<CeasefireOfferResult> {
	const [war] = await db.select().from(wars).where(eq(wars.id, warId));
	if (!war || war.status !== "active") throw new DiplomacyError("This war is already over.");
	const presidency = await presidencyOf(db, userId);
	if (!presidency) throw new DiplomacyError("Only a president can offer a ceasefire.");
	const target = opposingState(war, presidency.stateId);
	if (!target) throw new DiplomacyError("Only the president of a warring state can offer a ceasefire.");

	const now = new Date();
	if (await openOffer(db, warId, now)) throw new DiplomacyError("A ceasefire offer is already on the table.");

	const [declined] = await db
		.select()
		.from(warCeasefires)
		.where(and(eq(warCeasefires.warId, warId), eq(warCeasefires.status, "declined")))
		.orderBy(desc(warCeasefires.respondedAt));
	const cooldown = ceasefireCooldownLeft(declined?.respondedAt, now);
	if (cooldown > 0)
		throw new DiplomacyError(`The last offer was declined; wait ${cooldown} more hour${cooldown === 1 ? "" : "s"}.`);

	const text = (message ?? "").trim().slice(0, WAR_CONFIG.CEASEFIRE_MESSAGE_MAX) || null;
	const [proposal] = await db
		.insert(warCeasefires)
		.values({
			warId,
			proposedByStateId: presidency.stateId,
			proposedBy: userId,
			targetStateId: target,
			message: text,
			expiresAt: new Date(now.getTime() + WAR_CONFIG.CEASEFIRE_HOURS * 3_600_000)
		})
		.returning();
	const [counterpart] = await db
		.select({ userId: presidents.userId })
		.from(presidents)
		.where(eq(presidents.stateId, target));
	return { proposal: proposal!, counterpartUserId: counterpart?.userId ?? null };
}

/** Accept or decline an open offer as the target state's president. */
export async function answerCeasefire(
	db: Database,
	userId: string,
	proposalId: number,
	accept: boolean
): Promise<CeasefireAnswerResult> {
	const [proposal] = await db.select().from(warCeasefires).where(eq(warCeasefires.id, proposalId));
	if (!proposal || proposal.status !== "pending") throw new DiplomacyError("That offer is no longer open.");
	const now = new Date();
	if (proposal.expiresAt <= now) {
		await db.update(warCeasefires).set({ status: "expired", respondedAt: now }).where(eq(warCeasefires.id, proposalId));
		throw new DiplomacyError("That offer has expired.");
	}
	const presidency = await presidencyOf(db, userId);
	if (!presidency || presidency.stateId !== proposal.targetStateId)
		throw new DiplomacyError("Only the target state's president can answer this offer.");

	const [counterpart] = await db
		.select({ userId: presidents.userId })
		.from(presidents)
		.where(eq(presidents.stateId, proposal.proposedByStateId));

	if (accept) {
		const answered = await db.transaction(async (tx) => {
			const [war] = await tx
				.update(wars)
				.set({ status: "ended", endedAt: now, endedReason: "ceasefire" })
				.where(and(eq(wars.id, proposal.warId), eq(wars.status, "active")))
				.returning({ id: wars.id });
			if (!war) throw new DiplomacyError("This war is already over.");
			const [updated] = await tx
				.update(warCeasefires)
				.set({ status: "accepted", respondedBy: userId, respondedAt: now })
				.where(eq(warCeasefires.id, proposalId))
				.returning();
			await tx
				.update(warCeasefires)
				.set({ status: "withdrawn", respondedAt: now })
				.where(
					and(
						eq(warCeasefires.warId, proposal.warId),
						eq(warCeasefires.status, "pending"),
						ne(warCeasefires.id, proposalId)
					)
				);
			return updated!;
		});
		return { accepted: true, proposal: answered, counterpartUserId: counterpart?.userId ?? null };
	}

	const [declined] = await db
		.update(warCeasefires)
		.set({ status: "declined", respondedBy: userId, respondedAt: now })
		.where(eq(warCeasefires.id, proposalId))
		.returning();
	return { accepted: false, proposal: declined!, counterpartUserId: counterpart?.userId ?? null };
}

/** Take an open offer back. Only the state that made it may do this. */
export async function withdrawCeasefire(db: Database, userId: string, proposalId: number) {
	const [proposal] = await db.select().from(warCeasefires).where(eq(warCeasefires.id, proposalId));
	if (!proposal || proposal.status !== "pending") throw new DiplomacyError("That offer is no longer open.");
	if (proposal.proposedBy !== userId) throw new DiplomacyError("Only the state that offered it can withdraw it.");
	const [updated] = await db
		.update(warCeasefires)
		.set({ status: "withdrawn", respondedAt: new Date() })
		.where(eq(warCeasefires.id, proposalId))
		.returning();
	return updated!;
}

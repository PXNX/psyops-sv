// src/lib/server/services/progress.ts
// One player's progression snapshot: a fixed set of aggregate queries (COUNT /
// SUM, never per-row loops) feeding the pure achievement catalogue. Read-only.
import { and, count, countDistinct, eq, isNull } from "drizzle-orm";
import type { Database } from "#lib/server/db.js";
import {
	articles,
	battleParticipants,
	chatMessages,
	companies,
	electionVotes,
	factories,
	governors,
	journalists,
	militaryUnits,
	ministers,
	parliamentMembers,
	partyMembers,
	politicalParties,
	presidents,
	residences,
	userMedals,
	userProfiles,
	userWallets
} from "#lib/server/schema.js";
import { stateBonds } from "../schema-investments";
import { evaluateAchievements, type AchievementProgress, type PlayerStats } from "#lib/config/achievements.js";

export type { AchievementProgress, PlayerStats };

export interface PlayerProgress {
	stats: PlayerStats;
	achievements: AchievementProgress[];
}

/** Read a one-row COUNT/SUM select. Drivers may hand back a bigint as string. */
function total(rows: { value: unknown }[]): number {
	return Number(rows[0]?.value ?? 0);
}

/**
 * Collect everything the achievement catalogue scores for one account.
 *
 * Every stat is a single aggregate over an indexed user column, so the whole
 * snapshot is one parallel round of counts - no rows are loaded or walked.
 */
export async function playerProgress(db: Database, accountId: string): Promise<PlayerProgress> {
	const [
		profileRows,
		residenceRows,
		partyRows,
		foundedPartyRows,
		journalistRows,
		articleRows,
		chatRows,
		walletRows,
		bondRows,
		unitRows,
		battleRows,
		factoryRows,
		presidentRows,
		governorRows,
		ministerRows,
		parliamentRows,
		electionVoteRows,
		medalRows
	] = await Promise.all([
		db
			.select({ name: userProfiles.name, bio: userProfiles.bio, logo: userProfiles.logo, karma: userProfiles.karma })
			.from(userProfiles)
			.where(eq(userProfiles.accountId, accountId))
			.limit(1),
		db.select({ value: count() }).from(residences).where(eq(residences.userId, accountId)),
		db.select({ value: count() }).from(partyMembers).where(eq(partyMembers.userId, accountId)),
		db.select({ value: count() }).from(politicalParties).where(eq(politicalParties.founderId, accountId)),
		db.select({ value: count() }).from(journalists).where(eq(journalists.userId, accountId)),
		db.select({ value: count() }).from(articles).where(eq(articles.authorId, accountId)),
		db
			.select({ value: count() })
			.from(chatMessages)
			.where(and(eq(chatMessages.senderId, accountId), eq(chatMessages.isDeleted, false))),
		db.select({ value: userWallets.balance }).from(userWallets).where(eq(userWallets.userId, accountId)).limit(1),
		db
			.select({ value: count() })
			.from(stateBonds)
			.where(and(eq(stateBonds.userId, accountId), isNull(stateBonds.redeemedAt))),
		db.select({ value: count() }).from(militaryUnits).where(eq(militaryUnits.ownerId, accountId)),
		db
			.select({ value: countDistinct(battleParticipants.battleId) })
			.from(battleParticipants)
			.innerJoin(militaryUnits, eq(battleParticipants.unitId, militaryUnits.id))
			.where(eq(militaryUnits.ownerId, accountId)),
		db
			.select({ value: count() })
			.from(factories)
			.innerJoin(companies, eq(factories.companyId, companies.id))
			.where(eq(companies.ownerId, accountId)),
		db.select({ value: count() }).from(presidents).where(eq(presidents.userId, accountId)),
		db.select({ value: count() }).from(governors).where(eq(governors.userId, accountId)),
		db.select({ value: count() }).from(ministers).where(eq(ministers.userId, accountId)),
		db.select({ value: count() }).from(parliamentMembers).where(eq(parliamentMembers.userId, accountId)),
		db.select({ value: count() }).from(electionVotes).where(eq(electionVotes.voterId, accountId)),
		db.select({ value: count() }).from(userMedals).where(eq(userMedals.userId, accountId))
	]);

	const profile = profileRows[0];
	const stats: PlayerStats = {
		// A profile counts as complete once it says who the player is: a chosen
		// name, a bio and an uploaded logo (the default placeholder is "New user").
		profileComplete:
			!!profile &&
			profile.name.trim() !== "" &&
			profile.name !== "New user" &&
			!!profile.bio?.trim() &&
			profile.logo != null,
		hasResidence: total(residenceRows) > 0,
		partyMember: total(partyRows) > 0,
		partyFounded: total(foundedPartyRows) > 0,
		newspaperMember: total(journalistRows) > 0,
		posts: total(articleRows),
		chatMessages: total(chatRows),
		karma: Number(profile?.karma ?? 0),
		balance: Number(walletRows[0]?.value ?? 0),
		bondsHeld: total(bondRows),
		unitsOwned: total(unitRows),
		battlesFought: total(battleRows),
		factoriesOwned: total(factoryRows),
		officesHeld: total(presidentRows) + total(governorRows) + total(ministerRows) + total(parliamentRows),
		electionVotes: total(electionVoteRows),
		medals: total(medalRows)
	};

	return { stats, achievements: evaluateAchievements(stats) };
}

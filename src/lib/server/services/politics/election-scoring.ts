// Election scoring: turns the world's current mood into effective votes.
// Read-only and free of SvelteKit virtual imports so it can be unit tested.
import { and, eq, gte, inArray } from "drizzle-orm";
import type { Database } from "#lib/server/db.js";
import {
	companies,
	electionVotes,
	partyMembers,
	politicalParties,
	presidents,
	regions,
	residences,
	stateEffects,
	userWallets
} from "#lib/server/schema.js";
import {
	ideologyLean,
	partyAppeal,
	tallyElectionVotes,
	type IdeologyLean,
	type OligarchVote,
	type PartyAppealFactors
} from "#lib/config/index.js";
import { regionOpinion } from "./civic.service.js";

export interface ElectionInput {
	electionId: number;
	stateId: number;
	now?: Date;
}

/** Who can be counted as part of the state's electorate. */
async function residentUserIds(db: Database, stateId: number): Promise<string[]> {
	const rows = await db
		.select({ userId: residences.userId })
		.from(residences)
		.innerJoin(regions, eq(residences.regionId, regions.id))
		.where(eq(regions.stateId, stateId));
	return [...new Set(rows.map((r) => r.userId))];
}

/**
 * Everything that shapes an election *before* any ballot is counted. Shared by
 * the official tally and the public campaign outlook, so both read the same
 * world. This deliberately never touches `electionVotes`: the outlook must not
 * leak the secret ballot.
 */
export async function electionSignals(db: Database, stateId: number, now = new Date()) {
	const parties = await db.select().from(politicalParties).where(eq(politicalParties.stateId, stateId));
	if (!parties.length) return null;

	const voters = await residentUserIds(db, stateId);

	// Public mood: mean civic opinion across the state's regions.
	const stateRegions = await db
		.select({ id: regions.id, economy: regions.economy })
		.from(regions)
		.where(eq(regions.stateId, stateId));
	const opinions = stateRegions.length
		? await Promise.all(stateRegions.map((r) => regionOpinion(db, r.id, now)))
		: [50];
	const reputation = opinions.length ? opinions.reduce((a, b) => a + b, 0) / opinions.length : 50;
	const economy = stateRegions.length
		? stateRegions.reduce((sum, r) => sum + Math.max(0, Math.min(100, (r.economy ?? 0) * 10)), 0) / stateRegions.length
		: 50;

	// Propaganda for and against the state's current order.
	const effects = await db
		.select({ kind: stateEffects.kind, magnitude: stateEffects.magnitude })
		.from(stateEffects)
		.where(and(eq(stateEffects.stateId, stateId), gte(stateEffects.expiresAt, now)));
	const propagandaFor = effects.filter((e) => e.kind === "morale_boost").reduce((s, e) => s + e.magnitude, 0);
	const propagandaAgainst = effects.filter((e) => e.kind === "morale_shaken").reduce((s, e) => s + e.magnitude, 0);

	// President and party goodwill: the leader's own reputation plus their party standing.
	const [president] = await db.select().from(presidents).where(eq(presidents.stateId, stateId));
	let presidentApproval: number | null = null;
	if (president) {
		const residence = await db
			.select({ regionId: residences.regionId })
			.from(residences)
			.where(eq(residences.userId, president.userId))
			.limit(1);
		if (residence[0]) presidentApproval = await regionOpinion(db, residence[0].regionId, now);
	}
	const partyIds = parties.map((p) => p.id);
	const membership = await db
		.select({ partyId: partyMembers.partyId, userId: partyMembers.userId, role: partyMembers.role })
		.from(partyMembers)
		.where(inArray(partyMembers.partyId, partyIds));
	const memberCountByParty = new Map<number, number>();
	for (const row of membership) memberCountByParty.set(row.partyId, (memberCountByParty.get(row.partyId) ?? 0) + 1);
	const maxMembers = Math.max(1, ...memberCountByParty.values());

	// The dominant political orientation of the electorate follows the largest party.
	const largestParty = [...parties].sort(
		(a, b) => (memberCountByParty.get(b.id) ?? 0) - (memberCountByParty.get(a.id) ?? 0)
	)[0];
	const orientation: IdeologyLean = ideologyLean(largestParty?.ideology ?? "centrist");

	const appealByParty = new Map<number, number>();
	const factorsByParty = new Map<number, PartyAppealFactors>();
	for (const party of parties) {
		const goodwill = ((memberCountByParty.get(party.id) ?? 0) / maxMembers) * 100;
		const factors: PartyAppealFactors = {
			ideology: party.ideology,
			orientation,
			reputation,
			presidentApproval: membership.some((m) => m.partyId === party.id && m.role === "leader")
				? presidentApproval
				: null,
			economy,
			goodwill,
			presidentGoodwill: goodwill,
			propagandaFor,
			propagandaAgainst
		};
		factorsByParty.set(party.id, factors);
		appealByParty.set(party.id, partyAppeal(factors));
	}

	// Oligarchs: residents with money or companies. Their wealth sets their weight,
	// their party membership sets their loyalty.
	const wallets = voters.length
		? await db
				.select({ userId: userWallets.userId, balance: userWallets.balance })
				.from(userWallets)
				.where(inArray(userWallets.userId, voters))
		: [];
	const ownedCompanies = voters.length
		? await db.select({ userId: companies.ownerId }).from(companies).where(inArray(companies.ownerId, voters))
		: [];
	const companyCount = new Map<string, number>();
	for (const c of ownedCompanies) companyCount.set(c.userId, (companyCount.get(c.userId) ?? 0) + 1);
	const partyByUser = new Map<string, number>();
	for (const m of membership) if (!partyByUser.has(m.userId)) partyByUser.set(m.userId, m.partyId);

	const oligarchs: OligarchVote[] = voters.map((userId) => {
		const balance = wallets.find((w) => w.userId === userId)?.balance ?? 0;
		const weight = 1 + Math.log10(balance + 10) + (companyCount.get(userId) ?? 0) * 0.5;
		return { userId, partyId: partyByUser.get(userId) ?? null, weight };
	});

	return {
		parties,
		partyIds,
		voterCount: voters.length,
		reputation,
		economy,
		propagandaFor,
		propagandaAgainst,
		presidentApproval,
		orientation,
		appealByParty,
		factorsByParty,
		oligarchs
	};
}

/** Effective vote tally: half cast ballots, half oligarch weight. */
export async function effectiveVotesByParty(db: Database, input: ElectionInput): Promise<Record<number, number>> {
	const signals = await electionSignals(db, input.stateId, input.now);
	if (!signals) return {};

	const votes = await db.select().from(electionVotes).where(eq(electionVotes.electionId, input.electionId));
	const citizenVotesByParty: Record<number, number> = {};
	for (const vote of votes) citizenVotesByParty[vote.partyId] = (citizenVotesByParty[vote.partyId] ?? 0) + 1;

	return tallyElectionVotes({
		citizenVotesByParty,
		oligarchs: signals.oligarchs,
		appealByParty: signals.appealByParty,
		partyIds: signals.partyIds
	});
}

export interface CampaignOutlookParty {
	id: number;
	name: string;
	ideology: string | null;
	appeal: number;
	share: number;
	seats: number;
	drivers: {
		reputation: number;
		economy: number;
		goodwill: number;
		presidentApproval: number | null;
		hasPresident: boolean;
		propagandaFor: number;
		propagandaAgainst: number;
	};
}

export interface CampaignOutlook {
	mood: { reputation: number; economy: number; presidentApproval: number | null; orientation: IdeologyLean };
	propagandaFor: number;
	propagandaAgainst: number;
	electorate: number;
	parties: CampaignOutlookParty[];
}

/** Largest-remainder apportionment so projected seats always sum to `seats`. */
export function apportion(shares: { id: number; share: number }[], seats: number): Map<number, number> {
	const result = new Map<number, number>();
	if (!shares.length || seats <= 0) return result;
	const total = shares.reduce((s, x) => s + x.share, 0) || 1;
	const exact = shares.map((x) => ({ id: x.id, value: (x.share / total) * seats }));
	for (const x of exact) result.set(x.id, Math.floor(x.value));
	let left = seats - [...result.values()].reduce((a, b) => a + b, 0);
	for (const x of [...exact].sort((a, b) => (b.value % 1) - (a.value % 1))) {
		if (left-- <= 0) break;
		result.set(x.id, (result.get(x.id) ?? 0) + 1);
	}
	return result;
}

/**
 * Public campaign outlook. Uses the same mood and appeal signals as the real
 * tally, but never reads cast ballots — so it cannot reveal the secret vote.
 */
export async function campaignOutlook(
	db: Database,
	stateId: number,
	totalSeats: number,
	now = new Date()
): Promise<CampaignOutlook | null> {
	const signals = await electionSignals(db, stateId, now);
	if (!signals) return null;

	// With no ballots counted yet, the weighted oligarch/appeal allocation is
	// the projection. It gives relative strength without touching vote rows.
	const projected = tallyElectionVotes({
		citizenVotesByParty: {},
		oligarchs: signals.oligarchs,
		appealByParty: signals.appealByParty,
		partyIds: signals.partyIds
	});
	const total = Object.values(projected).reduce((a, b) => a + b, 0) || 1;
	const seats = apportion(
		signals.partyIds.map((id) => ({ id, share: projected[id] ?? 0 })),
		totalSeats
	);

	return {
		mood: {
			reputation: Math.round(signals.reputation),
			economy: Math.round(signals.economy),
			presidentApproval: signals.presidentApproval == null ? null : Math.round(signals.presidentApproval),
			orientation: signals.orientation
		},
		propagandaFor: Math.round(signals.propagandaFor),
		propagandaAgainst: Math.round(signals.propagandaAgainst),
		electorate: signals.voterCount,
		parties: signals.parties.map((party) => {
			const factors = signals.factorsByParty.get(party.id)!;
			return {
				id: party.id,
				name: party.name,
				ideology: party.ideology,
				appeal: Math.round(signals.appealByParty.get(party.id) ?? 0),
				share: Math.round(((projected[party.id] ?? 0) / total) * 1000) / 10,
				seats: seats.get(party.id) ?? 0,
				drivers: {
					reputation: Math.round(factors.reputation),
					economy: Math.round(factors.economy),
					goodwill: Math.round(factors.goodwill),
					presidentApproval: factors.presidentApproval == null ? null : Math.round(factors.presidentApproval),
					hasPresident: factors.presidentApproval != null,
					propagandaFor: Math.round(factors.propagandaFor),
					propagandaAgainst: Math.round(factors.propagandaAgainst)
				}
			};
		})
	};
}

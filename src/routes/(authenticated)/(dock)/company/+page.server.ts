// src/routes/company/+page.server.ts
import { db } from "#lib/server/db.js";
import {
	accounts,
	companies,
	companyShares,
	factories,
	factoryWorkers,
	regions,
	states,
	userProfiles,
	partyMembers,
	politicalParties
} from "#lib/server/schema.js";
import { eq, count, inArray } from "drizzle-orm";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { sharePrices } from "#lib/server/services/economy/dividends.js";
import { companySector } from "./sector.js";
import type { PageServerLoad } from "./$types";

async function countWorkers(factoryIds: number[]) {
	const counts = await Promise.all(
		factoryIds.map((id) => db.select({ count: count() }).from(factoryWorkers).where(eq(factoryWorkers.factoryId, id)))
	);
	return counts.reduce((sum, [workerCount]) => sum + (workerCount?.count || 0), 0);
}

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;

	// The register itself and the state filter are independent.
	const [allCompanies, allStates] = await Promise.all([
		db
			.select({
				id: companies.id,
				name: companies.name,
				logo: companies.logo,
				foundedAt: companies.foundedAt,
				ownerId: companies.ownerId,
				ownerName: userProfiles.name,
				ownerLogoId: userProfiles.logo
			})
			.from(companies)
			.leftJoin(accounts, eq(companies.ownerId, accounts.id))
			.leftJoin(userProfiles, eq(companies.ownerId, userProfiles.accountId)),
		// Get all states for the filter, with their coat of arms for the dropdown.
		(async () => {
			const rows = await db
				.select({ id: states.id, name: states.name, logo: states.logo })
				.from(states)
				.orderBy(states.name);
			return Promise.all(rows.map(async (s) => ({ id: s.id, name: s.name, logo: await getLogoUrl(s.logo) })));
		})()
	]);

	// Current party (abbreviation + color) for each owner, for the party tag next to their name.
	const ownerIds = Array.from(new Set(allCompanies.map((c) => c.ownerId)));
	const partyByOwnerIdPromise = (async () => {
		const partyByOwnerId = new Map<string, { abbreviation: string | null; color: string }>();
		if (ownerIds.length > 0) {
			const membershipRows = await db
				.select({
					userId: partyMembers.userId,
					abbreviation: politicalParties.abbreviation,
					color: politicalParties.color
				})
				.from(partyMembers)
				.innerJoin(politicalParties, eq(partyMembers.partyId, politicalParties.id))
				.where(inArray(partyMembers.userId, ownerIds));

			for (const row of membershipRows) {
				partyByOwnerId.set(row.userId, { abbreviation: row.abbreviation, color: row.color });
			}
		}
		return partyByOwnerId;
	})();

	// Per-company stats: factories (with their type, which gives the sector),
	// owner avatar, worker count and the states the company operates in.
	const statsPromise = Promise.all(
		allCompanies.map(async (company) => {
			const [companyFactories, logoUrl, ownerAvatar] = await Promise.all([
				db
					.select({
						id: factories.id,
						factoryType: factories.factoryType,
						regionId: factories.regionId,
						stateId: regions.stateId,
						stateName: states.name
					})
					.from(factories)
					.innerJoin(regions, eq(factories.regionId, regions.id))
					.innerJoin(states, eq(regions.stateId, states.id))
					.where(eq(factories.companyId, company.id)),
				getLogoUrl(company.logo),
				getLogoUrl(company.ownerLogoId)
			]);

			// Get worker count
			const totalWorkers = await countWorkers(companyFactories.map((f) => f.id));

			// Get unique states
			const uniqueStates = Array.from(
				new Map(
					companyFactories.filter((f) => f.stateId).map((f) => [f.stateId, { id: f.stateId!, name: f.stateName! }])
				).values()
			);

			return {
				company,
				logoUrl,
				ownerAvatar,
				factoryCount: companyFactories.length,
				totalWorkers,
				uniqueStates,
				sector: companySector(companyFactories.map((f) => f.factoryType))
			};
		})
	);

	// One query for every company's share issue; the quote is then resolved in
	// one call of the same service the market and dividends use.
	const [partyByOwnerId, shareRows, stats] = await Promise.all([
		partyByOwnerIdPromise,
		db
			.select({
				companyId: companyShares.companyId,
				totalShares: companyShares.totalShares,
				ipoPrice: companyShares.ipoPrice,
				listedAt: companyShares.listedAt
			})
			.from(companyShares),
		statsPromise
	]);

	const sharesByCompany = new Map(shareRows.map((s) => [s.companyId, s]));
	const prices = await sharePrices(
		db,
		shareRows.map((s) => s.companyId)
	);

	const directory = stats.map(({ company, logoUrl, ownerAvatar, factoryCount, totalWorkers, uniqueStates, sector }) => {
		const share = sharesByCompany.get(company.id);
		const sharePrice = share ? (prices.get(company.id) ?? Number(share.ipoPrice)) : null;

		return {
			id: company.id,
			name: company.name,
			logo: logoUrl,
			foundedAt: company.foundedAt.toISOString(),
			ownerId: company.ownerId,
			ownerName: company.ownerName || null,
			ownerAvatar,
			ownerPartyAbbreviation: partyByOwnerId.get(company.ownerId)?.abbreviation ?? null,
			ownerPartyColor: partyByOwnerId.get(company.ownerId)?.color ?? null,
			factoryCount,
			workerCount: totalWorkers,
			states: uniqueStates,
			sector,
			isPublic: !!share,
			isListed: !!share?.listedAt,
			sharePrice,
			marketCap: share && sharePrice !== null ? Math.round(sharePrice * share.totalShares) : null
		};
	});

	// The viewer's own firm is pinned first in the directory.
	const userCompany = directory.find((c) => c.ownerId === account.id) ?? null;

	return {
		userCompany,
		companies: directory,
		states: allStates
	};
};

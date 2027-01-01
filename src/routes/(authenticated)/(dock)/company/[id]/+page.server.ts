// src/routes/company/[id]/+page.server.ts
import { db } from "#lib/server/db.js";
import {
	accounts,
	companies,
	companyBudgets,
	companyShares,
	companyEditCooldown,
	shareHoldings,
	shareListings,
	shareTransactions,
	factories,
	factoryWorkers,
	files,
	regions,
	states,
	residences,
	resourceInventory,
	productInventory,
	userWallets,
	userProfiles,
	transactionHistory,
	partyMembers,
	politicalParties
} from "#lib/server/schema.js";
import { eq, and, desc, count, sum, sql, inArray, gte } from "drizzle-orm";
import { error, fail } from "@sveltejs/kit";
import { debitWallet, InsufficientFundsError } from "#lib/server/money.js";
import {
	ECONOMY_CONFIG,
	STOCKS,
	factoryEbitda,
	ipoSharePrice,
	listingDueAt,
	productivityFactor,
	strikeOutputFactor
} from "#lib/config/index.js";
import { regionCivilianEmployments } from "#lib/server/services/economy/civilian-work.js";
import { getRegionName } from "#lib/utils/formatting.js";
import { getEmbargoReason } from "#lib/server/embargo.js";
import { getLogoUrl, getSignedDownloadUrl, uploadFileFromForm } from "#lib/server/backblaze.js";
import { sendNotificationIfEnabled } from "#lib/server/services/push-notification.service.js";
import { superValidate, message, type Infer, type SuperValidated } from "sveltekit-superforms";
import { valibot } from "sveltekit-superforms/adapters/valibot";
import { editCompanySchema, declareDividendSchema, dividendPolicySchema } from "./schema";
import {
	DividendError,
	declareDividend,
	dividendCooldownEndsAt,
	dividendHolders,
	dividendOverview,
	setDividendPolicy
} from "#lib/server/services/economy/dividends.js";
import { companyEarnings } from "#lib/server/services/economy/earnings.js";
import { StockError, buyShares, cancelShareListing, listShares } from "#lib/server/services/economy/stock-market.js";
import { takeFirstTimeDetail } from "#lib/server/services/politics/first-time.js";
import { loadCandles, loadLastPricesBefore } from "../../market/price-history.server.js";
import { buildSeries, DAY, HOUR } from "../../market/series.js";
import type { PageServerLoad, Actions } from "./$types";

// Edit cost/cooldown for the "Edit Company" bottom sheet — ported as-is from the
// former company/[id]/edit route (not sourced from COOLDOWNS_CONFIG, which has a
// different, unrelated COMPANY_EDIT_HOURS value).
const COMPANY_EDIT_COST = 10000;
const COMPANY_EDIT_COOLDOWN_HOURS = 48;

export const load: PageServerLoad = async ({ params, locals }) => {
	const account = locals.account!;
	const companyId = parseInt(params.id);

	// Get company details with owner info and headquarters region/state
	const [company] = await db
		.select({
			id: companies.id,
			name: companies.name,
			logo: companies.logo,
			description: companies.description,
			foundedAt: companies.foundedAt,
			ownerId: companies.ownerId,
			ownerEmail: accounts.email,
			regionId: companies.regionId,
			stateId: regions.stateId,
			stateName: states.name
		})
		.from(companies)
		.innerJoin(accounts, eq(companies.ownerId, accounts.id))
		.leftJoin(regions, eq(companies.regionId, regions.id))
		.leftJoin(states, eq(regions.stateId, states.id))
		.where(eq(companies.id, companyId));

	if (!company) {
		throw error(404, "Company not found");
	}

	// Check if current user is the owner
	const isOwner = company.ownerId === account.id;

	// Data for the "Edit Company" bottom sheet — only needed for the owner.
	const companyEditPromise = (async () => {
		let editForm: SuperValidated<Infer<typeof editCompanySchema>> | null = null;
		let isCompanyEditOnCooldown = false;
		let companyEditCooldownEndsAt: string | null = null;

		if (isOwner) {
			const [cooldown, form] = await Promise.all([
				db.query.companyEditCooldown.findFirst({
					where: eq(companyEditCooldown.userId, account.id)
				}),
				superValidate(
					{
						name: company.name,
						description: company.description ?? ""
					},
					valibot(editCompanySchema)
				)
			]);
			editForm = form;

			if (cooldown) {
				const cooldownEnd = new Date(cooldown.lastEditAt);
				cooldownEnd.setHours(cooldownEnd.getHours() + COMPANY_EDIT_COOLDOWN_HOURS);
				if (new Date() < cooldownEnd) {
					isCompanyEditOnCooldown = true;
					companyEditCooldownEndsAt = cooldownEnd.toISOString();
				}
			}
		}

		return { editForm, isCompanyEditOnCooldown, companyEditCooldownEndsAt };
	})();

	// Everything below only depends on the company row, so fetch it in parallel.
	const [
		[ownerProfile],
		[ownerParty],
		residence,
		embargoReason,
		[existingBudget],
		companyFactories,
		[ownerWallet],
		[shares],
		{ editForm, isCompanyEditOnCooldown, companyEditCooldownEndsAt }
	] = await Promise.all([
		// Get owner profile name and logo
		db.query.userProfiles.findMany({
			where: (profiles, { eq }) => eq(profiles.accountId, company.ownerId),
			columns: { name: true },
			with: {
				logoFile: { columns: { key: true } }
			}
		}),
		// Owner's current party (abbreviation + color), for the party tag next to their name.
		db
			.select({ abbreviation: politicalParties.abbreviation, color: politicalParties.color })
			.from(partyMembers)
			.innerJoin(politicalParties, eq(partyMembers.partyId, politicalParties.id))
			.where(eq(partyMembers.userId, company.ownerId)),
		// Owner's current residence region, offered as the headquarters to set (mirrors
		// how factories are always placed in the owner's residence region).
		isOwner
			? db.query.residences.findFirst({
					where: eq(residences.userId, account.id),
					with: { region: { with: { state: true } } }
				})
			: undefined,
		getEmbargoReason(company.stateId, account.id),
		// Get company budget
		db.select().from(companyBudgets).where(eq(companyBudgets.companyId, companyId)),
		// Get company's factories with detailed info
		db
			.select({
				id: factories.id,
				name: factories.name,
				factoryType: factories.factoryType,
				resourceOutput: factories.resourceOutput,
				productOutput: factories.productOutput,
				maxWorkers: factories.maxWorkers,
				workerWage: factories.workerWage,
				strikeActive: factories.strikeActive,
				strikeSeverity: factories.strikeSeverity,
				demandedWage: factories.demandedWage,
				uninterruptedShifts: factories.uninterruptedShifts,
				productionRate: factories.productionRate,
				regionId: factories.regionId,
				stateId: regions.stateId,
				stateName: states.name
			})
			.from(factories)
			.innerJoin(regions, eq(factories.regionId, regions.id))
			.innerJoin(states, eq(regions.stateId, states.id))
			.where(eq(factories.companyId, companyId)),
		// Get owner's wallet balance (for depositing into budget)
		db.select({ balance: userWallets.balance }).from(userWallets).where(eq(userWallets.userId, company.ownerId)),
		// --- Stock market ---
		db
			.select({
				id: companyShares.id,
				companyId: companyShares.companyId,
				totalShares: companyShares.totalShares,
				founderLockedShares: companyShares.founderLockedShares,
				ipoPrice: companyShares.ipoPrice,
				ipoAt: companyShares.ipoAt,
				listAt: companyShares.listAt,
				listedAt: companyShares.listedAt,
				lastDividendAt: companyShares.lastDividendAt,
				dividendPayoutRatio: companyShares.dividendPayoutRatio,
				dividendReserve: companyShares.dividendReserve
			})
			.from(companyShares)
			.where(eq(companyShares.companyId, companyId)),
		companyEditPromise
	]);

	let residenceRegion: { id: number; name: string; stateName: string | null } | null = null;
	if (residence) {
		residenceRegion = {
			id: residence.region.id,
			name: getRegionName(residence.region.id),
			stateName: residence.region.state?.name ?? null
		};
	}

	// OPTIMIZATION: Get all workers for all factories in ONE query
	const factoryIds = companyFactories.map((f) => f.id);
	const [budget, allWorkers] = await Promise.all([
		// Create budget if it doesn't exist
		existingBudget ??
			db
				.insert(companyBudgets)
				.values({
					companyId,
					balance: 0,
					totalDeposited: 0,
					totalSpent: 0
				})
				.returning()
				.then(([created]) => created),
		factoryIds.length > 0
			? db
					.select({
						factoryId: factoryWorkers.factoryId,
						userId: factoryWorkers.userId,
						lastWorked: factoryWorkers.lastWorked
					})
					.from(factoryWorkers)
					.where(inArray(factoryWorkers.factoryId, factoryIds))
			: []
	]);

	// Group workers by factory in memory (fast)
	const workersByFactory = Object.groupBy(allWorkers, (worker) => worker.factoryId);

	// Calculate pending resources for each factory (all in memory, no DB calls)
	const factoriesWithDetails = companyFactories.map((factory) => {
		const workers = workersByFactory[factory.id] || [];
		const workerCount = workers.length;

		// Get the most recent lastWorked time
		const lastWorked = workers.reduce(
			(latest, w) => {
				if (!w.lastWorked) return latest;
				if (!latest) return w.lastWorked;
				return w.lastWorked > latest ? w.lastWorked : latest;
			},
			null as Date | null
		);

		const wage = Number(factory.workerWage);
		const outputFactor = strikeOutputFactor(factory.strikeSeverity) * productivityFactor(factory.uninterruptedShifts);
		const finance = factoryEbitda({
			good: factory.productOutput ?? factory.resourceOutput,
			outputUnits: factory.productionRate * outputFactor,
			wageCost: wage
		});
		return {
			...factory,
			workerCount,
			lastWorked: lastWorked?.toISOString() || null,
			onStrike: factory.strikeActive,
			ebitda: finance.ebitda
		};
	});

	// Calculate aggregate statistics (all in memory)
	const payrollUserIds = [...new Set(allWorkers.map((w) => w.userId))];
	const payrollProfiles = payrollUserIds.length
		? await db
				.select({ id: userProfiles.accountId, name: userProfiles.name })
				.from(userProfiles)
				.where(inArray(userProfiles.accountId, payrollUserIds))
		: [];
	const payrollNames = new Map(payrollProfiles.map((p) => [p.id, p.name]));
	const factoryNameById = new Map(companyFactories.map((f) => [f.id, f.name]));
	const payroll = allWorkers.map((w) => ({
		userId: w.userId,
		name: payrollNames.get(w.userId) ?? null,
		factoryId: w.factoryId,
		factoryName: factoryNameById.get(w.factoryId) ?? "—"
	}));

	const totalWorkers = factoriesWithDetails.reduce((sum, f) => sum + f.workerCount, 0);
	const totalWageCost = factoriesWithDetails.reduce((sum, f) => sum + Number(f.workerWage) * f.workerCount, 0);
	// Operating earnings across all works, before financing, tax and depreciation.
	const ebitda = factoriesWithDetails.reduce((sum, f) => sum + f.ebitda, 0);

	// Calculate resource production breakdown by type
	const resourceProduction = factoriesWithDetails.reduce(
		(acc, factory) => {
			const output = factory.resourceOutput || factory.productOutput;
			if (output) {
				if (!acc[output]) {
					acc[output] = {
						type: output,
						factoryCount: 0,
						totalWorkers: 0,
						productionRate: 0
					};
				}
				acc[output].factoryCount += 1;
				acc[output].totalWorkers += factory.workerCount;
				acc[output].productionRate += factory.productionRate * factory.workerCount;
			}
			return acc;
		},
		{} as Record<string, any>
	);

	// Get unique states and regions
	const uniqueStates = Array.from(
		new Map(
			companyFactories.filter((f) => f.stateId).map((f) => [f.stateId, { id: f.stateId!, name: f.stateName! }])
		).values()
	);

	const uniqueRegions = Array.from(new Map(companyFactories.map((f) => [f.regionId, { id: f.regionId }])).values());

	// Civilians available for work in every region the company operates in,
	// in one batched pass instead of one fan-out per region.
	const companyRegionIds = uniqueRegions.map((r) => r.id);
	const employment = await regionCivilianEmployments(db, companyRegionIds);
	const civilianWorkforce = [...employment.values()].reduce((sum, e) => sum + e.available, 0);

	// Calculate how many shifts can be funded with current budget
	const shiftsAffordable = totalWageCost > 0 ? Math.floor(Number(budget.balance) / totalWageCost) : 0;

	const ownerBalance = ownerWallet ? Number(ownerWallet.balance) : 0;

	let myHolding = 0;
	let listings: Array<{
		id: number;
		sellerId: string;
		sellerName: string | null;
		sellerAvatar: string | null;
		quantity: number;
		pricePerUnit: number;
		isMine: boolean;
	}> = [];
	let topHolders: Array<{
		userId: string;
		name: string | null;
		avatar: string | null;
		quantity: number;
		percent: number;
	}> = [];
	let floatOutstanding = 0;
	let dividends: {
		overview: Awaited<ReturnType<typeof dividendOverview>>;
		holderCount: number;
		heldShares: number;
		myShares: number;
		cooldownEndsAt: string | null;
		payoutRatio: number;
		reserve: number;
		declareForm: SuperValidated<Infer<typeof declareDividendSchema>> | null;
		policyForm: SuperValidated<Infer<typeof dividendPolicySchema>> | null;
	} | null = null;

	if (shares) {
		const [overview, holders, declareForm, policyForm] = await Promise.all([
			dividendOverview(db, companyId, account.id),
			dividendHolders(db, companyId),
			isOwner ? superValidate({ perShare: 1 }, valibot(declareDividendSchema), { id: "dividend" }) : null,
			isOwner
				? superValidate(
						{ ratioPercent: shares.dividendPayoutRatio, reserve: Number(shares.dividendReserve) },
						valibot(dividendPolicySchema),
						{ id: "dividendPolicy" }
					)
				: null
		]);
		dividends = {
			overview,
			holderCount: holders.length,
			heldShares: holders.reduce((n, h) => n + h.shares, 0),
			myShares: holders.find((h) => h.userId === account.id)?.shares ?? 0,
			cooldownEndsAt: dividendCooldownEndsAt(shares.lastDividendAt, new Date())?.toISOString() ?? null,
			payoutRatio: shares.dividendPayoutRatio,
			reserve: Number(shares.dividendReserve),
			declareForm,
			policyForm
		};

		const [[myHoldingRow], rawListings, holderRows] = await Promise.all([
			db
				.select({ quantity: shareHoldings.quantity })
				.from(shareHoldings)
				.where(and(eq(shareHoldings.companyId, companyId), eq(shareHoldings.userId, account.id))),
			db
				.select({
					id: shareListings.id,
					sellerId: shareListings.sellerId,
					quantity: shareListings.quantity,
					pricePerUnit: shareListings.pricePerUnit
				})
				.from(shareListings)
				.where(eq(shareListings.companyId, companyId))
				.orderBy(shareListings.pricePerUnit, shareListings.id),
			db
				.select({ userId: shareHoldings.userId, quantity: shareHoldings.quantity })
				.from(shareHoldings)
				.where(and(eq(shareHoldings.companyId, companyId), sql`${shareHoldings.quantity} > 0`))
				.orderBy(desc(shareHoldings.quantity))
				.limit(10)
		]);
		myHolding = myHoldingRow?.quantity ?? 0;

		floatOutstanding = rawListings.reduce((sum, l) => sum + l.quantity, 0);

		// Only the cheapest offer you can actually buy is shown; your own offers
		// stay visible so you can withdraw them.
		const bestOtherListingId = rawListings.find((l) => l.sellerId !== account.id)?.id ?? null;
		const shownListings = rawListings.filter((l) => l.sellerId === account.id || l.id === bestOtherListingId);

		const holderIds = Array.from(
			new Set([...holderRows.map((h) => h.userId), ...shownListings.map((l) => l.sellerId)])
		);
		const profiles =
			holderIds.length > 0
				? await db.query.userProfiles.findMany({
						where: (profiles, { inArray }) => inArray(profiles.accountId, holderIds),
						columns: { accountId: true, name: true, logo: true }
					})
				: [];
		const nameByUserId = new Map(profiles.map((p) => [p.accountId, p.name]));
		const avatarByUserId = new Map(
			await Promise.all(profiles.map(async (p) => [p.accountId, await getLogoUrl(p.logo)] as const))
		);

		listings = shownListings.map((l) => ({
			id: l.id,
			sellerId: l.sellerId,
			sellerName: nameByUserId.get(l.sellerId) ?? null,
			sellerAvatar: avatarByUserId.get(l.sellerId) ?? null,
			quantity: l.quantity,
			pricePerUnit: Number(l.pricePerUnit),
			isMine: l.sellerId === account.id
		}));

		topHolders = holderRows.map((h) => ({
			userId: h.userId,
			name: nameByUserId.get(h.userId) ?? null,
			avatar: avatarByUserId.get(h.userId) ?? null,
			quantity: h.quantity,
			percent: Math.round((h.quantity / shares.totalShares) * 1000) / 10
		}));
	}

	// Share price history: every trade writes a `stock:<id>` row to the same
	// table the market charts use.
	const stockKey = `stock:${companyId}`;
	const chartEnd = Date.now();
	const chartStart = chartEnd - 30 * DAY;
	const [candles, opening] = await Promise.all([
		loadCandles(new Date(chartStart), 12 * 3600, stockKey).then((m) => m.get(stockKey) ?? []),
		loadLastPricesBefore(new Date(chartStart), stockKey).then((m) => m.get(stockKey) ?? null)
	]);

	return {
		company: {
			...company,
			ownerName: ownerProfile?.name || null,
			logo: await getLogoUrl(company.logo),
			ownerLogo: ownerProfile?.logoFile?.key ? await getSignedDownloadUrl(ownerProfile.logoFile.key) : null,
			ownerPartyAbbreviation: ownerParty?.abbreviation ?? null,
			ownerPartyColor: ownerParty?.color ?? null,
			foundedAt: company.foundedAt.toISOString(),
			regionName: company.regionId ? getRegionName(company.regionId) : null
		},
		isOwner,
		residenceRegion,
		embargoReason,
		factories: factoriesWithDetails,
		payroll,
		totalWorkers,
		totalWageCost,
		ebitda,
		resourceProduction: Object.values(resourceProduction),
		uniqueStates,
		uniqueRegions,
		budget: {
			balance: Number(budget.balance),
			totalDeposited: Number(budget.totalDeposited),
			totalSpent: Number(budget.totalSpent)
		},
		shiftsAffordable,
		ownerBalance,
		civilianWorkforce,
		shares: shares
			? {
					totalShares: shares.totalShares,
					founderLockedShares: shares.founderLockedShares,
					ipoPrice: Number(shares.ipoPrice),
					ipoAt: shares.ipoAt.toISOString(),
					listAt: shares.listAt.toISOString(),
					listedAt: shares.listedAt?.toISOString() ?? null,
					isListed: shares.listedAt !== null
				}
			: null,
		// The price a filing IPO will get, derived from what the company owns.
		ipoQuote: shares
			? null
			: {
					price: ipoSharePrice(Number(budget.balance), companyFactories.length, ECONOMY_CONFIG.IPO_TOTAL_SHARES),
					cash: Number(budget.balance),
					factories: companyFactories.length,
					factoryValue: STOCKS.FACTORY_BOOK_VALUE,
					listingHours: STOCKS.LISTING_HOURS
				},
		myHolding,
		listings,
		topHolders,
		floatOutstanding,
		// Market capitalization: every issued share at the current quote.
		marketCap: shares
			? Math.round((dividends?.overview.sharePrice ?? Number(shares.ipoPrice)) * shares.totalShares)
			: null,
		dividends,
		earnings: await companyEarnings(db, companyId),
		stockChart: {
			series: buildSeries(candles, opening, chartStart, chartEnd, 12 * HOUR),
			start: chartStart,
			end: chartEnd,
			last: candles.at(-1)?.close ?? opening ?? (shares ? Number(shares.ipoPrice) : 0)
		},
		dividendConfig: {
			cooldownHours: ECONOMY_CONFIG.DIVIDEND_COOLDOWN_HOURS,
			minPerShare: ECONOMY_CONFIG.DIVIDEND_MIN_PER_SHARE,
			minTotal: ECONOMY_CONFIG.DIVIDEND_MIN_TOTAL,
			yieldWindowDays: ECONOMY_CONFIG.DIVIDEND_YIELD_WINDOW_DAYS
		},
		ipoConfig: {
			totalShares: ECONOMY_CONFIG.IPO_TOTAL_SHARES,
			founderLockedPercent: ECONOMY_CONFIG.IPO_FOUNDER_LOCKED_PERCENT,
			minPrice: ECONOMY_CONFIG.MIN_SHARE_PRICE
		},
		// Data for the "Edit Company" bottom sheet
		editForm,
		companyEditCost: COMPANY_EDIT_COST,
		companyEditCooldownHours: COMPANY_EDIT_COOLDOWN_HOURS,
		isCompanyEditOnCooldown,
		companyEditCooldownEndsAt,
		// Claimed on load so the field note is shown exactly once, to the owner.
		firstCompanyDetail: isOwner ? await takeFirstTimeDetail(db, account.id, "company") : false
	};
};

export const actions: Actions = {
	// The owner can let a player worker go; that frees a shift for a civilian.
	fireWorker: async ({ request, locals, params }) => {
		const account = locals.account!;
		const companyId = parseInt(params.id);
		const form = await request.formData();
		const workerId = String(form.get("userId") ?? "");
		if (!workerId) return fail(400, { error: "Choose a worker." });

		const [company] = await db
			.select({ id: companies.id, ownerId: companies.ownerId })
			.from(companies)
			.where(eq(companies.id, companyId))
			.limit(1);
		if (!company) return fail(404, { error: "Company not found" });
		if (company.ownerId !== account.id) return fail(403, { error: "Only the owner can dismiss workers." });

		const [worker] = await db
			.select({ userId: factoryWorkers.userId, factoryId: factoryWorkers.factoryId })
			.from(factoryWorkers)
			.innerJoin(factories, eq(factoryWorkers.factoryId, factories.id))
			.where(and(eq(factoryWorkers.userId, workerId), eq(factories.companyId, companyId)))
			.limit(1);
		if (!worker) return fail(404, { error: "That worker is not on your payroll." });

		await db.delete(factoryWorkers).where(eq(factoryWorkers.userId, workerId));
		return { success: true, message: "Worker dismissed." };
	},

	// Headquarter the company in the owner's current residence region, tying it
	// to that region's state (embargo checks; cosmetic otherwise).
	setHeadquarters: async ({ params, locals }) => {
		const account = locals.account!;
		const companyId = parseInt(params.id);

		const [company] = await db
			.select({ ownerId: companies.ownerId })
			.from(companies)
			.where(eq(companies.id, companyId));
		if (!company || company.ownerId !== account.id) {
			return fail(403, { error: "Only the company owner can set its headquarters" });
		}

		const residence = await db.query.residences.findFirst({ where: eq(residences.userId, account.id) });
		if (!residence) {
			return fail(400, { error: "You need a residence to headquarter your company there" });
		}

		await db.update(companies).set({ regionId: residence.regionId }).where(eq(companies.id, companyId));

		return { success: true, message: "Company headquarters updated" };
	},

	// Collect produced resources from all factories
	// Deposit money from owner's wallet into company budget
	depositBudget: async ({ params, locals, request }) => {
		const account = locals.account!;
		const companyId = parseInt(params.id);
		const formData = await request.formData();
		const amount = Number(formData.get("amount"));

		if (!Number.isSafeInteger(amount) || amount < 1) {
			return fail(400, { error: "Deposit amount must be at least 1" });
		}

		// Verify ownership
		const [company] = await db
			.select({ ownerId: companies.ownerId })
			.from(companies)
			.where(eq(companies.id, companyId));

		if (!company || company.ownerId !== account.id) {
			return fail(403, { error: "Not authorized" });
		}

		// Debit and credit in one transaction; the wallet check rides on the debit itself.
		try {
			await db.transaction(async (tx) => {
				await debitWallet(tx, account.id, amount);
				const [credited] = await tx
					.update(companyBudgets)
					.set({
						balance: sql`${companyBudgets.balance} + ${amount}`,
						totalDeposited: sql`${companyBudgets.totalDeposited} + ${amount}`,
						updatedAt: new Date()
					})
					.where(eq(companyBudgets.companyId, companyId))
					.returning({ id: companyBudgets.id });
				if (!credited) throw new Error("Company budget not found");
			});
		} catch (err) {
			if (err instanceof InsufficientFundsError) return fail(400, { error: "Insufficient funds in your wallet" });
			throw err;
		}

		return {
			success: true,
			amount,
			message: `Deposited ${amount.toLocaleString()} to company budget`
		};
	},

	// Fund wages for workers
	fundWages: async ({ params, locals, request }) => {
		const account = locals.account!;
		const companyId = parseInt(params.id);
		const formData = await request.formData();
		const shifts = Number(formData.get("shifts"));

		if (!Number.isSafeInteger(shifts) || shifts < 1 || shifts > 1000) {
			return fail(400, { error: "Must fund at least 1 shift" });
		}

		// Verify ownership
		const [company] = await db
			.select({ ownerId: companies.ownerId })
			.from(companies)
			.where(eq(companies.id, companyId));

		if (!company || company.ownerId !== account.id) {
			return fail(403, { error: "Not authorized" });
		}

		// Get company budget
		const [budget] = await db.select().from(companyBudgets).where(eq(companyBudgets.companyId, companyId));

		if (!budget) {
			return fail(400, { error: "Company budget not found" });
		}

		// Get company factories
		const companyFactories = await db
			.select({
				id: factories.id,
				workerWage: factories.workerWage
			})
			.from(factories)
			.where(eq(factories.companyId, companyId));

		if (companyFactories.length === 0) {
			return fail(400, { error: "No factories found" });
		}

		// OPTIMIZATION: Get all workers in one query
		const factoryIds = companyFactories.map((f) => f.id);
		const allWorkers = await db
			.select({
				factoryId: factoryWorkers.factoryId,
				userId: factoryWorkers.userId
			})
			.from(factoryWorkers)
			.where(inArray(factoryWorkers.factoryId, factoryIds));

		if (allWorkers.length === 0) {
			return fail(400, { error: "No workers employed" });
		}

		// Group by factory and calculate total cost
		const workersByFactory = Object.groupBy(allWorkers, (worker) => worker.factoryId);

		let totalWageCost = 0;
		const factoryWages: { factoryId: number; workers: { userId: string }[]; wage: number }[] = [];

		for (const factory of companyFactories) {
			const workers = workersByFactory[factory.id] || [];
			const workerCount = workers.length;
			const factoryCost = Number(factory.workerWage) * workerCount;
			totalWageCost += factoryCost;

			if (workerCount > 0) {
				factoryWages.push({
					factoryId: factory.id,
					workers,
					wage: Number(factory.workerWage)
				});
			}
		}

		const totalCost = Math.round(totalWageCost * shifts);

		// Check if budget has enough balance
		if (Number(budget.balance) < totalCost) {
			return fail(400, {
				error: `Insufficient company budget. Need ${totalCost.toLocaleString()}, have ${Number(budget.balance).toLocaleString()}`
			});
		}

		// Use a transaction for atomicity; the debit re-checks the balance so two
		// concurrent payrolls can't overdraw the budget.
		const paid = await db.transaction(async (tx) => {
			const [debited] = await tx
				.update(companyBudgets)
				.set({
					balance: sql`${companyBudgets.balance} - ${totalCost}`,
					totalSpent: sql`${companyBudgets.totalSpent} + ${totalCost}`,
					updatedAt: new Date()
				})
				.where(and(eq(companyBudgets.companyId, companyId), gte(companyBudgets.balance, totalCost)))
				.returning({ id: companyBudgets.id });
			if (!debited) return false;

			// OPTIMIZATION: Batch pay all workers by calculating total per user
			const totalWagesByUser: Record<string, number> = {};
			for (const { workers, wage } of factoryWages) {
				const totalWage = wage * shifts;
				for (const worker of workers) {
					totalWagesByUser[worker.userId] = (totalWagesByUser[worker.userId] || 0) + totalWage;
				}
			}

			// Pay all users (could be further optimized with a bulk update if your DB supports it)
			const uniqueUserIds = Object.keys(totalWagesByUser);
			for (const userId of uniqueUserIds) {
				await tx
					.update(userWallets)
					.set({
						balance: sql`${userWallets.balance} + ${Math.round(totalWagesByUser[userId]!)}`,
						updatedAt: new Date()
					})
					.where(eq(userWallets.userId, userId));
			}

			// Update last worked time for all factories
			await tx
				.update(factoryWorkers)
				.set({ lastWorked: new Date() })
				.where(inArray(factoryWorkers.factoryId, factoryIds));
			return true;
		});
		if (!paid) return fail(400, { error: "Insufficient company budget" });

		return {
			success: true,
			shifts,
			totalCost,
			message: `Successfully funded ${shifts} shift${shifts > 1 ? "s" : ""} for ${totalCost.toLocaleString()} currency`
		};
	},

	// Take the company public: issue a fixed share count, lock the founder's
	// controlling block and price the float from the company's own book value.
	// The float is created by the listing cron after the 72-hour window.
	goPublic: async ({ params, locals }) => {
		const account = locals.account!;
		const companyId = parseInt(params.id);

		const [company] = await db
			.select({ ownerId: companies.ownerId })
			.from(companies)
			.where(eq(companies.id, companyId));
		if (!company || company.ownerId !== account.id) {
			return fail(403, { error: "Only the company owner can take it public" });
		}

		const [existing] = await db.select().from(companyShares).where(eq(companyShares.companyId, companyId));
		if (existing) {
			return fail(400, { error: "Company is already public" });
		}

		const [[budget], factoryRows] = await Promise.all([
			db
				.select({ balance: companyBudgets.balance })
				.from(companyBudgets)
				.where(eq(companyBudgets.companyId, companyId)),
			db.select({ id: factories.id }).from(factories).where(eq(factories.companyId, companyId))
		]);

		const totalShares = ECONOMY_CONFIG.IPO_TOTAL_SHARES;
		const founderLockedShares = Math.ceil((totalShares * ECONOMY_CONFIG.IPO_FOUNDER_LOCKED_PERCENT) / 100);
		const now = new Date();
		const issuePrice = ipoSharePrice(Number(budget?.balance ?? 0), factoryRows.length, totalShares);
		const listAt = listingDueAt(now, now);

		await db.transaction(async (tx) => {
			await tx.insert(companyShares).values({
				companyId,
				totalShares,
				founderLockedShares,
				ipoPrice: issuePrice,
				ipoAt: now,
				listAt,
				listedAt: null
			});

			await tx.insert(shareHoldings).values({
				companyId,
				userId: account.id,
				quantity: founderLockedShares
			});
		});

		return {
			success: true,
			message: `Company is public: ${totalShares.toLocaleString()} shares priced at $${issuePrice.toLocaleString()}/share. Trading opens in ${STOCKS.LISTING_HOURS} hours.`
		};
	},

	// List shares for sale. The founder can never list below their locked block.
	createShareListing: async ({ params, locals, request }) => {
		const account = locals.account!;
		const form = await request.formData();
		try {
			await listShares(db, {
				userId: account.id,
				companyId: parseInt(params.id),
				quantity: parseInt(form.get("quantity") as string),
				pricePerUnit: parseInt(form.get("pricePerUnit") as string)
			});
			return { success: true, message: "Share listing created" };
		} catch (err) {
			if (err instanceof StockError) return fail(400, { error: err.message });
			throw err;
		}
	},

	// Cancel one of your own share listings, returning the shares to your holding.
	removeShareListing: async ({ locals, request }) => {
		const account = locals.account!;
		const listingId = parseInt((await request.formData()).get("listingId") as string);
		try {
			await cancelShareListing(db, { userId: account.id, listingId });
			return { success: true, message: "Listing removed" };
		} catch (err) {
			if (err instanceof StockError) return fail(400, { error: err.message });
			throw err;
		}
	},

	// Buy shares from another shareholder's listing.
	buyShareListing: async ({ locals, request }) => {
		const account = locals.account!;
		const form = await request.formData();
		try {
			return await buyShares(db, {
				userId: account.id,
				listingId: parseInt(form.get("listingId") as string),
				quantity: parseInt(form.get("quantity") as string)
			});
		} catch (err) {
			if (err instanceof StockError) return fail(400, { error: err.message });
			throw err;
		}
	},

	// Pay a dividend per share from the company budget to every shareholder.
	declareDividend: async ({ params, locals, request }) => {
		const account = locals.account!;
		const form = await superValidate(request, valibot(declareDividendSchema), { id: "dividend" });
		if (!form.valid) return message(form, "Please fix the validation errors", { status: 400 });

		try {
			const result = await declareDividend(db, {
				companyId: parseInt(params.id),
				userId: account.id,
				perShare: form.data.perShare
			});
			return message(
				form,
				`Paid $${result.total.toLocaleString()} to ${result.recipients} shareholder${result.recipients === 1 ? "" : "s"}`
			);
		} catch (err) {
			if (err instanceof DividendError) return message(form, err.message, { status: 400 });
			throw err;
		}
	},

	// Set (or switch off, with 0%) the automatic dividend policy.
	setDividendPolicy: async ({ params, locals, request }) => {
		const account = locals.account!;
		const form = await superValidate(request, valibot(dividendPolicySchema), { id: "dividendPolicy" });
		if (!form.valid) return message(form, "Please fix the validation errors", { status: 400 });

		try {
			await setDividendPolicy(db, {
				companyId: parseInt(params.id),
				userId: account.id,
				ratioPercent: form.data.ratioPercent,
				reserve: form.data.reserve
			});
			return message(form, "Dividend policy saved");
		} catch (err) {
			if (err instanceof DividendError) return message(form, err.message, { status: 400 });
			throw err;
		}
	},

	// Update company details from the "Edit Company" bottom sheet (ported from the
	// former company/[id]/edit route, same cost/cooldown gating and validation).
	update: async ({ request, params, locals }) => {
		const account = locals.account!;
		const companyId = parseInt(params.id);
		const form = await superValidate(request, valibot(editCompanySchema));

		if (!form.valid) {
			return message(form, "Please fix the validation errors", { status: 400 });
		}

		const { name, description, logo } = form.data;

		// Get company and verify ownership
		const company = await db.query.companies.findFirst({
			where: eq(companies.id, companyId)
		});

		if (!company) {
			return message(form, "Company not found", { status: 404 });
		}

		if (company.ownerId !== account.id) {
			return message(form, "Only the company owner can edit the company", { status: 403 });
		}

		// Check cooldown
		const cooldown = await db.query.companyEditCooldown.findFirst({
			where: eq(companyEditCooldown.userId, account.id)
		});

		if (cooldown) {
			const cooldownEnd = new Date(cooldown.lastEditAt);
			cooldownEnd.setHours(cooldownEnd.getHours() + COMPANY_EDIT_COOLDOWN_HOURS);

			if (cooldownEnd > new Date()) {
				const minutesLeft = Math.ceil((cooldownEnd.getTime() - Date.now()) / (1000 * 60));
				const hoursLeft = Math.floor(minutesLeft / 60);
				const remainingMinutes = minutesLeft % 60;

				const timeMessage =
					hoursLeft > 0
						? `${hoursLeft} hour${hoursLeft > 1 ? "s" : ""} and ${remainingMinutes} minute${remainingMinutes !== 1 ? "s" : ""}`
						: `${minutesLeft} minute${minutesLeft !== 1 ? "s" : ""}`;

				return message(form, `Please wait ${timeMessage} before editing again`, { status: 400 });
			}
		}

		// Check user has sufficient funds
		const [userWallet] = await db.select().from(userWallets).where(eq(userWallets.userId, account.id)).limit(1);

		if (!userWallet || Number(userWallet.balance) < COMPANY_EDIT_COST) {
			return message(form, "Insufficient funds to edit company", { status: 400 });
		}

		// Check if new name conflicts with another company
		if (name !== company.name) {
			const existingCompany = await db.query.companies.findFirst({
				where: and(eq(companies.name, name), sql`${companies.id} != ${companyId}`)
			});

			if (existingCompany) {
				return message(form, "A company with this name already exists", { status: 400 });
			}
		}

		try {
			let logoFileId: number | null = company.logo;

			// Upload new logo if provided
			if (logo) {
				const logoUploadResult = await uploadFileFromForm(logo);

				if (!logoUploadResult.success) {
					return message(form, "Failed to upload logo", { status: 500 });
				}

				// Create file record in database
				const [fileRecord] = await db
					.insert(files)
					.values({
						key: logoUploadResult.key,
						fileName: logo.name,
						contentType: "image/webp",
						sizeBytes: logo.size,
						uploadedBy: account.id
					})
					.returning();
				logoFileId = fileRecord.id;
			}

			// Use a transaction for atomicity
			await db.transaction(async (tx) => {
				// Deduct cost from user's wallet (re-checked atomically)
				await debitWallet(tx, account.id, COMPANY_EDIT_COST);

				// Update company
				await tx
					.update(companies)
					.set({
						name,
						logo: logoFileId,
						description: description || null
					})
					.where(eq(companies.id, companyId));

				// Update or create cooldown
				if (cooldown) {
					await tx
						.update(companyEditCooldown)
						.set({
							lastEditAt: new Date()
						})
						.where(eq(companyEditCooldown.userId, account.id));
				} else {
					await tx.insert(companyEditCooldown).values({
						userId: account.id,
						lastEditAt: new Date()
					});
				}
			});

			return message(form, "Company updated successfully!");
		} catch (err) {
			if (err instanceof InsufficientFundsError) {
				return message(form, "Insufficient funds to edit company", { status: 400 });
			}
			console.error("Update company error:", err);
			return message(form, "Failed to update company", { status: 500 });
		}
	}
};

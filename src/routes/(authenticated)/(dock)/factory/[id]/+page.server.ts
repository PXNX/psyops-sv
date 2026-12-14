// src/routes/factory/[id]/+page.server.ts
import { db } from "#lib/server/db.js";
import {
	companies,
	companyBudgets,
	factories,
	factoryCreationCooldown,
	factoryWorkers,
	files,
	regions,
	stateEnergy,
	states,
	userProfiles,
	userWallets
} from "#lib/server/schema.js";
import { getSignedDownloadUrl } from "#lib/server/backblaze.js";
import { calculateShiftStatus, collectWages, startWorkShift } from "#lib/server/service/factoryWork.js";
import { wageUpdateFields } from "#lib/server/services/economy/strikes.js";
import { getEmbargoReason } from "#lib/server/embargo.js";
import { error, fail } from "@sveltejs/kit";
import { and, desc, eq, gte, isNull, lte, or, sql, TransactionRollbackError } from "drizzle-orm";
import { debitWallet, InsufficientFundsError } from "#lib/server/money.js";
import {
	FACTORY_FINANCE,
	canStrike,
	expansionCost,
	expansionDueAt,
	factoryEbitda,
	fairWage,
	goodValue,
	productivityFactor,
	strikeOutputFactor,
	strikeSeverity
} from "#lib/config/index.js";
import { regionsCivilianNeeds } from "#lib/server/services/civilians/supply.js";
import { regionCivilianEmployment } from "#lib/server/services/economy/civilian-work.js";
import type { Actions, PageServerLoad } from "./$types";
import { superValidate, message, type Infer, type SuperValidated } from "sveltekit-superforms";
import { valibot } from "sveltekit-superforms/adapters/valibot";
import { editFactorySchema } from "./schema";

// Config for the "Edit Factory" bottom sheet.
const FACTORY_EDIT_COST = 5000;
const FACTORY_EDIT_COOLDOWN_HOURS = 24;

export const load: PageServerLoad = async ({ params, locals }) => {
	const account = locals.account!;
	const factoryId = parseInt(params.id);

	if (isNaN(factoryId)) {
		throw error(404, "Factory not found");
	}

	// Get factory details with relations
	const [factory] = await db
		.select({
			id: factories.id,
			name: factories.name,
			factoryType: factories.factoryType,
			resourceOutput: factories.resourceOutput,
			productOutput: factories.productOutput,
			maxWorkers: factories.maxWorkers,
			workerWage: factories.workerWage,
			productionRate: factories.productionRate,
			efficiency: factories.efficiency,
			quality: factories.quality,
			shiftsCompleted: factories.shiftsCompleted,
			expansionPosts: factories.expansionPosts,
			expansionCompletesAt: factories.expansionCompletesAt,
			minimumWage: factories.minimumWage,
			strikeActive: factories.strikeActive,
			strikeSeverity: factories.strikeSeverity,
			demandedWage: factories.demandedWage,
			lastStrikeAt: factories.lastStrikeAt,
			uninterruptedShifts: factories.uninterruptedShifts,
			createdAt: factories.createdAt,
			companyId: factories.companyId,
			companyName: companies.name,
			companyLogo: companies.logo,
			ownerId: companies.ownerId,
			regionId: factories.regionId,
			population: regions.population,
			education: regions.education,
			terrain: regions.terrain,
			infrastructure: regions.infrastructure,
			economy: regions.economy,
			hospitals: regions.hospitals,
			stateName: states.name,
			stateId: regions.stateId
		})
		.from(factories)
		.innerJoin(companies, eq(factories.companyId, companies.id))
		.innerJoin(regions, eq(factories.regionId, regions.id))
		.innerJoin(states, eq(regions.stateId, states.id))
		.where(eq(factories.id, factoryId));

	if (!factory) {
		throw error(404, "Factory not found");
	}

	const isOwner = factory.ownerId === account.id;

	// Data for the "Edit Factory" bottom sheet — only needed for the company owner.
	const factoryEditPromise = (async () => {
		if (!isOwner) {
			return {
				editForm: null as SuperValidated<Infer<typeof editFactorySchema>> | null,
				wageStats: {
					highestInRegion: null as number | null,
					averageInRegion: null as number | null,
					factoriesPayingMore: 0,
					totalFactoriesInRegion: 0
				},
				isOnCooldown: false,
				cooldownEndsAt: null as string | null
			};
		}

		const [cooldown, regionalWages, form] = await Promise.all([
			db.query.factoryCreationCooldown.findFirst({
				where: eq(factoryCreationCooldown.userId, account.id)
			}),
			db
				.select({ wage: factories.workerWage })
				.from(factories)
				.where(and(eq(factories.regionId, factory.regionId), sql`${factories.id} != ${factoryId}`))
				.orderBy(desc(factories.workerWage))
				.limit(10),
			superValidate(
				{
					name: factory.name,
					workerWage: Number(factory.workerWage)
				},
				valibot(editFactorySchema)
			)
		]);

		let isOnCooldown = false;
		let cooldownEndsAt: string | null = null;
		if (cooldown) {
			const cooldownEnd = new Date(cooldown.lastCreationAt);
			cooldownEnd.setHours(cooldownEnd.getHours() + FACTORY_EDIT_COOLDOWN_HOURS);
			if (cooldownEnd > new Date()) {
				isOnCooldown = true;
				cooldownEndsAt = cooldownEnd.toISOString();
			}
		}

		const highestInRegion = regionalWages.length > 0 ? Number(regionalWages[0].wage) : null;
		const averageInRegion =
			regionalWages.length > 0
				? Math.round(regionalWages.reduce((sum, f) => sum + Number(f.wage), 0) / regionalWages.length)
				: null;
		const factoriesPayingMore = regionalWages.filter((f) => Number(f.wage) > Number(factory.workerWage)).length;

		return {
			editForm: form,
			wageStats: {
				highestInRegion,
				averageInRegion,
				factoriesPayingMore,
				totalFactoriesInRegion: regionalWages.length + 1
			},
			isOnCooldown,
			cooldownEndsAt
		};
	})();

	// Everything below only depends on the factory, so fetch it in parallel
	const [
		embargoReason,
		[companyBudget],
		companyLogoUrl,
		[workerCount],
		[currentUserJob],
		stateEnergyData,
		[wallet],
		factoryEditData,
		owner,
		hardship,
		peerWages,
		employment
	] = await Promise.all([
		// Check whether an embargo between the company's headquarters state and the
		// viewer's state blocks starting a new shift here.
		(async () => {
			const [companyHq] = await db
				.select({ stateId: regions.stateId })
				.from(companies)
				.leftJoin(regions, eq(companies.regionId, regions.id))
				.where(eq(companies.id, factory.companyId));
			return getEmbargoReason(companyHq?.stateId ?? null, account.id);
		})(),
		// Get company budget
		db
			.select({
				balance: companyBudgets.balance
			})
			.from(companyBudgets)
			.where(eq(companyBudgets.companyId, factory.companyId)),
		// Get company logo URL if available
		(async (): Promise<string | null> => {
			if (!factory.companyLogo) return null;
			const logoFile = await db.query.files.findFirst({
				where: eq(files.id, factory.companyLogo)
			});
			return logoFile ? getSignedDownloadUrl(logoFile.key) : null;
		})(),
		// Get current workers count
		db
			.select({
				count: sql<number>`count(*)::int`
			})
			.from(factoryWorkers)
			.where(eq(factoryWorkers.factoryId, factoryId)),
		// Check if current user is working here
		db
			.select({
				id: factoryWorkers.id,
				factoryId: factoryWorkers.factoryId,
				lastWorked: factoryWorkers.lastWorked,
				wageAtShiftStart: factoryWorkers.wageAtShiftStart
			})
			.from(factoryWorkers)
			.where(eq(factoryWorkers.userId, account.id)),
		// Get state energy
		(async () => {
			if (!factory.stateId) return null;
			const [energy] = await db.select().from(stateEnergy).where(eq(stateEnergy.stateId, factory.stateId));
			return energy;
		})(),
		db.select().from(userWallets).where(eq(userWallets.userId, account.id)),
		factoryEditPromise,
		// The company owner, shown on the works card.
		(async () => {
			const [profile] = await db
				.select({ name: userProfiles.name, logoKey: files.key })
				.from(userProfiles)
				.leftJoin(files, eq(userProfiles.logo, files.id))
				.where(eq(userProfiles.accountId, factory.ownerId));
			return {
				id: factory.ownerId,
				name: profile?.name ?? null,
				avatar: profile?.logoKey ? await getSignedDownloadUrl(profile.logoKey) : null
			};
		})(),
		// Civilian hardship and neighbouring wages are what workers compare their pay with.
		regionsCivilianNeeds(db, [factory.regionId]).then((needs) => needs.get(factory.regionId)?.hardship ?? 0),
		db
			.select({ wage: factories.workerWage })
			.from(factories)
			.where(and(eq(factories.regionId, factory.regionId), sql`${factories.id} != ${factoryId}`)),
		regionCivilianEmployment(db, factory.regionId)
	]);

	const canAffordWage = companyBudget ? companyBudget.balance >= factory.workerWage : false;

	const civilianAvailable = employment.available;
	const peerWage = peerWages.length
		? Math.round(peerWages.reduce((sum, row) => sum + Number(row.wage), 0) / peerWages.length)
		: null;
	const demandedWage = fairWage({
		paidWage: Number(factory.workerWage),
		peerWage,
		hardship,
		companyBudget: companyBudget?.balance ?? 0,
		workerCount: workerCount.count
	});
	const gap = strikeSeverity(Number(factory.workerWage), demandedWage);
	const eligible = canStrike(factory.lastStrikeAt);
	const strikeLevel = factory.strikeActive
		? "active"
		: !eligible
			? "cooldown"
			: gap >= 15
				? "high"
				: gap > 0
					? "elevated"
					: "low";
	const cooldownEndsAt = eligible
		? null
		: new Date(new Date(factory.lastStrikeAt!).getTime() + FACTORY_FINANCE.STRIKE_MIN_INTERVAL_DAYS * 86_400_000);

	// Calculate shift status
	const shiftStatus = currentUserJob?.lastWorked
		? calculateShiftStatus(currentUserJob.lastWorked)
		: { canWork: true, isCurrentlyWorking: false, shiftProgress: 0, shiftEndsAt: null, hoursRemaining: 0 };

	const isWorkingHere = currentUserJob?.factoryId === factoryId;

	// Format output display
	const output = factory.resourceOutput
		? {
				type: "resource" as const,
				name: factory.resourceOutput,
				amount: factory.productionRate
			}
		: factory.productOutput
			? {
					type: "product" as const,
					name: factory.productOutput,
					amount: factory.productionRate
				}
			: null;

	const wage = Number(factory.workerWage);
	const outputFactor = strikeOutputFactor(factory.strikeSeverity) * productivityFactor(factory.uninterruptedShifts);
	const expansion = {
		posts: FACTORY_FINANCE.EXPANSION_POSTS,
		cost: expansionCost(FACTORY_FINANCE.EXPANSION_POSTS),
		hours: FACTORY_FINANCE.EXPANSION_HOURS,
		pendingPosts: factory.expansionPosts ?? 0,
		completesAt: factory.expansionCompletesAt?.toISOString() ?? null
	};

	return {
		factory,
		owner,
		output,
		strike: {
			active: factory.strikeActive,
			severity: factory.strikeSeverity,
			demandedWage: factory.demandedWage,
			minimumWage: factory.minimumWage,
			livingWage: FACTORY_FINANCE.LIVING_WAGE
		},
		productivity: {
			shifts: factory.uninterruptedShifts,
			bonusPercent: Math.round((productivityFactor(factory.uninterruptedShifts) - 1) * 100)
		},
		finance: factoryEbitda({
			good: factory.productOutput ?? factory.resourceOutput,
			outputUnits: factory.productionRate * outputFactor,
			wageCost: wage
		}),
		expansion,
		canAffordExpansion: (companyBudget?.balance ?? 0) >= expansion.cost,
		workers: workerCount.count,
		maxWorkers: factory.maxWorkers,
		workforce: {
			available: civilianAvailable,
			employed: employment.employed,
			labour: employment.labour,
			education: factory.education ?? 0
		},
		strikeRisk: {
			level: strikeLevel,
			severity: gap,
			fairWage: demandedWage,
			eligible,
			cooldownEndsAt: cooldownEndsAt?.toISOString() ?? null
		},
		currentUserJob,
		isWorkingHere,
		canWork: shiftStatus.canWork,
		isCurrentlyWorking: shiftStatus.isCurrentlyWorking && isWorkingHere,
		shiftProgress: isWorkingHere ? shiftStatus.shiftProgress : 0,
		shiftEndsAt: isWorkingHere ? shiftStatus.shiftEndsAt?.toISOString() || null : null,
		stateEnergy: stateEnergyData,
		wallet: wallet || { balance: 10000 },
		isOwner,
		companyLogoUrl,
		companyBudget: companyBudget?.balance || 0,
		canAffordWage,
		lockedWage: isWorkingHere && currentUserJob?.wageAtShiftStart ? currentUserJob.wageAtShiftStart : null,
		embargoReason,
		// Edit Factory bottom sheet data (only populated for the company owner)
		editForm: factoryEditData.editForm,
		wageStats: factoryEditData.wageStats,
		isFactoryEditOnCooldown: factoryEditData.isOnCooldown,
		factoryEditCooldownEndsAt: factoryEditData.cooldownEndsAt,
		factoryEditCost: FACTORY_EDIT_COST,
		factoryEditCooldownHours: FACTORY_EDIT_COOLDOWN_HOURS,
		userBalance: Number(wallet?.balance ?? 0),
		canAffordFactoryEdit: Number(wallet?.balance ?? 0) >= FACTORY_EDIT_COST
	};
};

export const actions: Actions = {
	startShift: async ({ params, locals }) => {
		const account = locals.account!;
		const factoryId = parseInt(params.id);

		if (isNaN(factoryId)) {
			return fail(400, { error: "Invalid factory ID" });
		}

		const result = await startWorkShift(account.id, factoryId);

		if (!result.success) {
			return fail(400, { error: result.error });
		}

		return { success: true, message: result.message };
	},

	collectPayment: async ({ params, locals }) => {
		const account = locals.account!;
		const factoryId = parseInt(params.id);

		if (isNaN(factoryId)) {
			return fail(400, { error: "Invalid factory ID" });
		}

		const result = await collectWages(account.id, factoryId);

		if (!result.success) {
			return fail(400, {
				error: result.error,
				companyBankrupt: result.companyBankrupt,
				owedAmount: result.owedAmount,
				companyBalance: result.companyBalance
			});
		}

		return {
			success: true,
			message: result.message,
			earned: result.earned,
			grossWage: result.grossWage,
			taxPaid: result.taxPaid,
			resourcesProduced: result.resourcesProduced
		};
	},

	// Pay the company treasury to add posts; the cron brings them online after
	// the works period instead of instantly enlarging the floor.
	expandFactory: async ({ params, locals }) => {
		const account = locals.account!;
		const factoryId = parseInt(params.id);
		const [factory] = await db
			.select({
				name: factories.name,
				ownerId: companies.ownerId,
				companyId: factories.companyId,
				expansionPosts: factories.expansionPosts,
				expansionCompletesAt: factories.expansionCompletesAt
			})
			.from(factories)
			.innerJoin(companies, eq(factories.companyId, companies.id))
			.where(eq(factories.id, factoryId));

		if (!factory) return fail(404, { error: "Factory not found" });
		if (factory.ownerId !== account.id) return fail(403, { error: "Only the company owner can expand the factory" });
		if (factory.expansionPosts && factory.expansionCompletesAt && factory.expansionCompletesAt > new Date()) {
			return fail(400, { error: "An expansion is already under way" });
		}

		const posts = FACTORY_FINANCE.EXPANSION_POSTS;
		const cost = expansionCost(posts);
		const [budget] = await db
			.select({ balance: companyBudgets.balance })
			.from(companyBudgets)
			.where(eq(companyBudgets.companyId, factory.companyId));
		if (!budget || Number(budget.balance) < cost) {
			return fail(400, { error: `The company needs ${cost.toLocaleString()} to expand` });
		}

		const dueAt = expansionDueAt();
		// Both writes are guarded, so a double submit or a drained budget rolls back cleanly.
		const started = await db
			.transaction(async (tx) => {
				const [claimed] = await tx
					.update(factories)
					.set({ expansionPosts: posts, expansionCompletesAt: dueAt })
					.where(
						and(
							eq(factories.id, factoryId),
							or(isNull(factories.expansionCompletesAt), lte(factories.expansionCompletesAt, new Date()))
						)
					)
					.returning({ id: factories.id });
				if (!claimed) return "busy" as const;
				const [debited] = await tx
					.update(companyBudgets)
					.set({
						balance: sql`${companyBudgets.balance} - ${cost}`,
						totalSpent: sql`${companyBudgets.totalSpent} + ${cost}`,
						updatedAt: new Date()
					})
					.where(and(eq(companyBudgets.companyId, factory.companyId), gte(companyBudgets.balance, cost)))
					.returning({ id: companyBudgets.id });
				if (!debited) {
					tx.rollback();
				}
				return "ok" as const;
			})
			.catch((err) => {
				if (err instanceof TransactionRollbackError) return "poor" as const;
				throw err;
			});
		if (started === "busy") return fail(400, { error: "An expansion is already under way" });
		if (started === "poor") return fail(400, { error: `The company needs ${cost.toLocaleString()} to expand` });

		return {
			success: true,
			message: `${posts} new posts are being built at ${factory.name} for ${cost.toLocaleString()} — online in ${FACTORY_FINANCE.EXPANSION_HOURS} hours`
		};
	},

	updateFactory: async ({ request, params, locals }) => {
		const account = locals.account!;
		const factoryId = parseInt(params.id);
		const form = await superValidate(request, valibot(editFactorySchema));

		if (isNaN(factoryId)) {
			return message(form, "Invalid factory ID", { status: 400 });
		}

		if (!form.valid) {
			return message(form, "Please fix the validation errors", { status: 400 });
		}

		const { name, workerWage } = form.data;
		let strikeUpdate: ReturnType<typeof wageUpdateFields> = {};

		// Get factory and verify ownership
		const factory = await db.query.factories.findFirst({
			where: eq(factories.id, factoryId),
			with: {
				company: true
			}
		});

		if (!factory) {
			return message(form, "Factory not found", { status: 404 });
		}

		if (factory.company.ownerId !== account.id) {
			return message(form, "Only the company owner can edit the factory", { status: 403 });
		}

		// A resolved strike fixes a floor; meeting a live demand ends the strike.
		const resolved = wageUpdateFields(workerWage, {
			strikeActive: factory.strikeActive,
			demandedWage: factory.demandedWage,
			minimumWage: factory.minimumWage
		});
		if (resolved === null) {
			const floor = Math.max(factory.minimumWage ?? 0, factory.demandedWage ?? 0);
			return message(form, `The agreed minimum wage is ${floor.toLocaleString()}`, { status: 400 });
		}
		strikeUpdate = resolved;

		// Check cooldown
		const cooldown = await db.query.factoryCreationCooldown.findFirst({
			where: eq(factoryCreationCooldown.userId, account.id)
		});

		if (cooldown) {
			const cooldownEnd = new Date(cooldown.lastCreationAt);
			cooldownEnd.setHours(cooldownEnd.getHours() + FACTORY_EDIT_COOLDOWN_HOURS);

			if (cooldownEnd > new Date()) {
				const minutesLeft = Math.ceil((cooldownEnd.getTime() - Date.now()) / (1000 * 60));
				return message(form, `Please wait ${minutesLeft} minutes before editing again`, { status: 400 });
			}
		}

		// Check user wallet has sufficient funds
		const [wallet] = await db.select().from(userWallets).where(eq(userWallets.userId, account.id));

		if (!wallet || Number(wallet.balance) < FACTORY_EDIT_COST) {
			return message(form, "Insufficient funds to edit factory", { status: 400 });
		}

		// Check if new name conflicts with another factory in the same company
		if (name !== factory.name) {
			const existingFactory = await db.query.factories.findFirst({
				where: and(
					eq(factories.companyId, factory.companyId),
					eq(factories.name, name),
					sql`${factories.id} != ${factoryId}`
				)
			});

			if (existingFactory) {
				return message(form, "A factory with this name already exists in your company", { status: 400 });
			}
		}

		try {
			// Use a transaction for atomicity
			await db.transaction(async (tx) => {
				// Deduct cost from user wallet (re-checked atomically)
				await debitWallet(tx, account.id, FACTORY_EDIT_COST);

				// Update factory
				await tx
					.update(factories)
					.set({
						name,
						workerWage,
						...strikeUpdate
					})
					.where(eq(factories.id, factoryId));

				// Update or create cooldown
				if (cooldown) {
					await tx
						.update(factoryCreationCooldown)
						.set({
							lastCreationAt: new Date()
						})
						.where(eq(factoryCreationCooldown.userId, account.id));
				} else {
					await tx.insert(factoryCreationCooldown).values({
						userId: account.id,
						lastCreationAt: new Date()
					});
				}
			});

			return message(form, "Factory updated successfully!");
		} catch (err) {
			if (err instanceof InsufficientFundsError) {
				return message(form, "Insufficient funds to edit factory", { status: 400 });
			}
			console.error("Update factory error:", err);
			return message(form, "Failed to update factory", { status: 500 });
		}
	}
};

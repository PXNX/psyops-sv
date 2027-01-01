// src/routes/(authenticated)/(dock)/user/[id]/+page.server.ts
import { db } from "#lib/server/db.js";
import { netWorth as netWorthFor } from "#lib/server/services/economy/net-worth.js";
import { dividendYieldPercent, dividendYields } from "#lib/server/services/economy/dividends.js";
import { regionOpinion } from "#lib/server/services/politics/civic.service.js";
import { portfolioReturns } from "#lib/server/services/economy/returns.js";
import { karmaWithMedals } from "#lib/server/services/content/karma.js";
import { recordRename } from "#lib/server/services/history/renames.js";
import {
	accounts,
	partyMembers,
	residences,
	articles,
	upvotes,
	regions,
	states,
	politicalParties,
	userMedals,
	presidents,
	ministers,
	governors,
	newspapers,
	journalists,
	companies,
	generalReports,
	userProfiles,
	userWallets,
	blocs,
	blocLeaders,
	blocDiplomats,
	blocLeaderElections,
	blocLeaderCandidates,
	companyShares,
	shareTransactions,
	factories,
	newspaperSubscriptions
} from "#lib/server/schema.js";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { fail } from "@sveltejs/kit";
import { eq, count, and, gte, inArray, desc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { getRegionName, regionCoatUrl } from "#lib/utils/formatting.js";
import { sendMedalNotification } from "#lib/server/service/inbox.js";
import { getBirthdayInfo, collectBirthdayRewards } from "#lib/server/service/birthday.js";
import { isPremiumActive, PREMIUM_PLANS } from "#lib/config/index.js";
import { giftPremium as giftPremiumService } from "#lib/server/service/premium.js";
import { superValidate, message } from "sveltekit-superforms";
import { valibot } from "sveltekit-superforms/adapters/valibot";
import { updateProfileSchema } from "./schema";
import { PROFILE_EDIT_CONFIG } from "#lib/config/features/party.config.js";
import { getContext } from "#lib/server/context.js";

export const load: PageServerLoad = async ({ params, locals }) => {
	// Query account with its profile
	const user = await db.query.accounts.findFirst({
		where: eq(accounts.id, params.id),
		with: {
			profile: true
		}
	});

	if (!user) {
		return {
			userNotFound: true as const,
			userId: params.id,
			premiumPlans: Object.values(PREMIUM_PLANS)
		};
	}

	const account = locals.account!;
	const isOwnProfile = account.id === params.id;

	// Everything below only depends on the user/account or on one earlier lookup,
	// so independent chains run concurrently instead of as one long waterfall.

	// The residence row is read once and shared: the profile card shows it, and
	// the bloc appointment check needs the home region it points at.
	const residencePromise = db
		.select({
			id: residences.id,
			movedInAt: residences.movedInAt,
			regionChangedAt: residences.regionChangedAt,
			regionId: residences.regionId,
			homeRegionId: residences.homeRegionId,
			homeRegionChangedAt: residences.homeRegionChangedAt,
			stateId: states.id,
			stateName: states.name,
			stateLogo: states.logo,
			stateBlocId: states.blocId
		})
		.from(residences)
		.leftJoin(regions, eq(residences.regionId, regions.id))
		.leftJoin(states, eq(regions.stateId, states.id))
		.where(eq(residences.userId, params.id))
		.limit(1);

	// Get user's home (citizenship/residence) region
	const homeRegionPromise = (async () => {
		const [residenceRow] = await residencePromise;
		if (!residenceRow?.homeRegionId) return null;

		// Usually a player's home region is where they live; then the row above
		// already has everything and no second read is needed.
		if (residenceRow.homeRegionId === residenceRow.regionId) {
			return {
				regionId: residenceRow.regionId,
				stateId: residenceRow.stateId,
				stateName: residenceRow.stateName,
				stateLogo: residenceRow.stateLogo,
				stateBlocId: residenceRow.stateBlocId,
				homeRegionChangedAt: residenceRow.homeRegionChangedAt
			};
		}

		const [homeRegionResult] = await db
			.select({
				regionId: regions.id,
				stateId: states.id,
				stateName: states.name,
				stateLogo: states.logo,
				stateBlocId: states.blocId
			})
			.from(regions)
			.leftJoin(states, eq(regions.stateId, states.id))
			.where(eq(regions.id, residenceRow.homeRegionId))
			.limit(1);
		return homeRegionResult ? { ...homeRegionResult, homeRegionChangedAt: residenceRow.homeRegionChangedAt } : null;
	})();

	// Check if current user is a president (for appointment ability)
	const currentUserPresidencyPromise = db.query.presidents.findFirst({
		where: eq(presidents.userId, account.id),
		with: { state: { columns: { blocId: true } } }
	});

	// Check if user is in a party, then fetch its state and logo URL
	const partyPromise = (async () => {
		const [partyMembership] = await db
			.select({
				partyId: partyMembers.partyId,
				role: partyMembers.role,
				joinedAt: partyMembers.joinedAt,
				partyName: politicalParties.name,
				partyAbbreviation: politicalParties.abbreviation,
				partyColor: politicalParties.color,
				partyLogo: politicalParties.logo,
				partyIdeology: politicalParties.ideology,
				stateName: states.name
			})
			.from(partyMembers)
			.leftJoin(politicalParties, eq(partyMembers.partyId, politicalParties.id))
			.leftJoin(states, eq(politicalParties.stateId, states.id))
			.where(eq(partyMembers.userId, params.id))
			.limit(1);
		if (!partyMembership) return null;

		const partyLogoUrl = await getLogoUrl(partyMembership.partyLogo);

		return {
			id: partyMembership.partyId,
			name: partyMembership.partyName,
			abbreviation: partyMembership.partyAbbreviation,
			color: partyMembership.partyColor,
			logo: partyLogoUrl,
			ideology: partyMembership.partyIdeology,
			role: partyMembership.role,
			stateName: partyMembership.stateName || null,
			joinedAt: partyMembership.joinedAt
		};
	})();

	// Check if user is a president, then get the state logo URL and, when the
	// state belongs to a bloc, that bloc (linked next to the state on the profile).
	const presidencyPromise = (async () => {
		const presidency = await db.query.presidents.findFirst({
			where: eq(presidents.userId, params.id),
			with: {
				state: {
					with: {
						bloc: true
					}
				}
			}
		});
		const presidencyBlocRow = presidency?.state.bloc ?? null;
		const [presidencyLogoUrl, presidencyBlocLogo] = await Promise.all([
			getLogoUrl(presidency?.state?.logo),
			getLogoUrl(presidencyBlocRow?.logo)
		]);
		const presidencyBloc = presidencyBlocRow
			? {
					id: presidencyBlocRow.id,
					name: presidencyBlocRow.name,
					color: presidencyBlocRow.color,
					logo: presidencyBlocLogo
				}
			: null;
		return { presidency, presidencyLogoUrl, presidencyBloc };
	})();

	// Get available ministries if current user is president and viewing someone else
	const availableMinistriesPromise = (async (): Promise<string[]> => {
		const currentUserPresidency = await currentUserPresidencyPromise;
		if (!currentUserPresidency || isOwnProfile) return [];

		// Get all occupied ministries in this state
		const occupiedMinistries = await db.query.ministers.findMany({
			where: eq(ministers.stateId, currentUserPresidency.stateId),
			columns: { ministry: true }
		});

		const allMinistries = ["economy", "defense", "foreign_affairs"] as const;

		const occupied = occupiedMinistries.map((m) => m.ministry);
		return allMinistries.filter((m) => !occupied.includes(m));
	})();

	// Bloc leadership: a president can appoint a citizen of a fellow member state of
	// their own bloc as bloc leader or as one of up to two diplomats.
	const blocAppointmentPromise = (async () => {
		const [currentUserPresidency, homeRegionData] = await Promise.all([
			currentUserPresidencyPromise,
			homeRegionPromise
		]);
		const viewerBlocId = currentUserPresidency?.state.blocId ?? null;
		const targetBlocId = homeRegionData?.stateBlocId ?? null;
		const canAppointBlocLeadership = !!viewerBlocId && viewerBlocId === targetBlocId && !isOwnProfile;

		let availableBlocRoles: string[] = [];
		let viewerBlocName: string | null = null;
		if (canAppointBlocLeadership && viewerBlocId) {
			const [viewerBloc, [diplomatCountResult], { activeElection, alreadyNominated }] = await Promise.all([
				db.query.blocs.findFirst({ where: eq(blocs.id, viewerBlocId) }),
				db.select({ count: count() }).from(blocDiplomats).where(eq(blocDiplomats.blocId, viewerBlocId)),
				// Bloc leader is now elected by member-state presidents; a president can only
				// nominate a candidate while the current cycle's nomination/voting window is open.
				(async () => {
					const activeElection = await db.query.blocLeaderElections.findFirst({
						where: and(eq(blocLeaderElections.blocId, viewerBlocId), eq(blocLeaderElections.status, "active"))
					});
					const alreadyNominated = activeElection
						? await db.query.blocLeaderCandidates.findFirst({
								where: and(
									eq(blocLeaderCandidates.electionId, activeElection.id),
									eq(blocLeaderCandidates.candidateUserId, params.id)
								)
							})
						: null;
					return { activeElection, alreadyNominated };
				})()
			]);
			viewerBlocName = viewerBloc?.name ?? null;

			availableBlocRoles = [
				...(activeElection && !alreadyNominated ? ["leader"] : []),
				...((diplomatCountResult?.count ?? 0) < 2 ? ["diplomat"] : [])
			];
		}

		return { viewerBlocId, canAppointBlocLeadership, availableBlocRoles, viewerBlocName };
	})();

	// Every company the viewed user owns (companies.ownerId, any number of rows) and
	// every newspaper they own or write for (one journalists row per newspaper,
	// rank owner/editor/author), each with logo and one key figure.
	const organizationsPromise = (async () => {
		const [journalistRecords, ownedCompanies] = await Promise.all([
			db.query.journalists.findMany({
				where: eq(journalists.userId, params.id),
				with: { newspaper: { columns: { id: true, name: true, logo: true } } }
			}),
			db.query.companies.findMany({
				where: eq(companies.ownerId, params.id),
				columns: { id: true, name: true, logo: true, foundedAt: true },
				orderBy: (c, { asc }) => [asc(c.foundedAt), asc(c.id)]
			})
		]);

		const companyIds = ownedCompanies.map((c) => c.id);
		const newspaperIds = journalistRecords.map((j) => j.newspaperId);

		const [shareRows, lastTrades, factoryCounts, subscriberCounts, companyLogos, newspaperLogos] = await Promise.all([
			companyIds.length > 0
				? db
						.select({
							companyId: companyShares.companyId,
							totalShares: companyShares.totalShares,
							ipoPrice: companyShares.ipoPrice
						})
						.from(companyShares)
						.where(inArray(companyShares.companyId, companyIds))
				: [],
			// Latest trade per listed company: its per-share price is the current quote.
			companyIds.length > 0
				? db
						.selectDistinctOn([shareTransactions.companyId], {
							companyId: shareTransactions.companyId,
							quantity: shareTransactions.quantity,
							totalPrice: shareTransactions.totalPrice
						})
						.from(shareTransactions)
						.where(inArray(shareTransactions.companyId, companyIds))
						.orderBy(shareTransactions.companyId, desc(shareTransactions.completedAt), desc(shareTransactions.id))
				: [],
			companyIds.length > 0
				? db
						.select({ companyId: factories.companyId, count: count() })
						.from(factories)
						.where(inArray(factories.companyId, companyIds))
						.groupBy(factories.companyId)
				: [],
			newspaperIds.length > 0
				? db
						.select({ newspaperId: newspaperSubscriptions.newspaperId, count: count() })
						.from(newspaperSubscriptions)
						.where(inArray(newspaperSubscriptions.newspaperId, newspaperIds))
						.groupBy(newspaperSubscriptions.newspaperId)
				: [],
			Promise.all(ownedCompanies.map((c) => getLogoUrl(c.logo))),
			Promise.all(journalistRecords.map((j) => getLogoUrl(j.newspaper.logo)))
		]);

		const sharesByCompany = new Map(shareRows.map((r) => [r.companyId, r]));
		const lastTradeByCompany = new Map(lastTrades.map((t) => [t.companyId, t]));
		const factoriesByCompany = new Map(factoryCounts.map((f) => [f.companyId, f.count]));
		const subscribersByNewspaper = new Map(subscriberCounts.map((s) => [s.newspaperId, s.count]));
		const dividendsByCompany = await dividendYields(
			db,
			shareRows.map((r) => r.companyId)
		);

		const rankOrder = { owner: 0, editor: 1, author: 2 } as const;

		const returns = await portfolioReturns(db, params.id);
		const returnsByCompany = new Map(returns.map((r) => [r.companyId, r]));
		return {
			returns,
			companies: ownedCompanies.map((c, i) => {
				const shares = sharesByCompany.get(c.id);
				const trade = lastTradeByCompany.get(c.id);
				const sharePrice = shares
					? trade && trade.quantity > 0
						? Math.round(Number(trade.totalPrice) / trade.quantity)
						: Number(shares.ipoPrice)
					: null;
				return {
					id: c.id,
					name: c.name,
					logo: companyLogos[i] ?? null,
					foundedAt: c.foundedAt,
					factoryCount: factoriesByCompany.get(c.id) ?? 0,
					sharePrice,
					marketValue: shares && sharePrice !== null ? sharePrice * shares.totalShares : null,
					dividendYield: dividendYieldPercent(dividendsByCompany.get(c.id)?.paidPerShare ?? 0, sharePrice),
					roiPercent: returnsByCompany.get(c.id)?.roiPercent ?? null,
					totalReturn: returnsByCompany.get(c.id)?.gain ?? null
				};
			}),
			newspapers: journalistRecords
				.map((j, i) => ({
					newspaperId: j.newspaper.id,
					name: j.newspaper.name,
					logo: newspaperLogos[i] ?? null,
					rank: j.rank,
					joinedAt: j.joinedAt,
					subscribers: subscribersByNewspaper.get(j.newspaperId) ?? 0
				}))
				.sort((a, b) => rankOrder[a.rank] - rankOrder[b.rank] || a.joinedAt.getTime() - b.joinedAt.getTime())
		};
	})();

	// Get newspapers owned by current user (for add author feature)
	const ownedNewspapersPromise = (async (): Promise<Array<{ id: number; name: string }>> => {
		if (isOwnProfile) return [];
		const journalistRecords = await db.query.journalists.findMany({
			where: and(eq(journalists.userId, account.id), eq(journalists.rank, "owner")),
			with: {
				newspaper: { columns: { id: true, name: true } }
			}
		});

		return journalistRecords.map((j) => ({
			id: j.newspaper.id,
			name: j.newspaper.name
		}));
	})();

	// Data for the "Edit Profile" bottom sheet — only needed when viewing your own profile.
	const profileEditPromise = (async () => {
		if (!isOwnProfile) {
			return {
				editForm: null,
				userBalance: 0,
				canAffordProfileEdit: false,
				isProfileEditOnCooldown: false,
				profileEditCooldownEndsAt: null
			};
		}

		const [wallet, editForm] = await Promise.all([
			db.query.userWallets.findFirst({
				where: eq(userWallets.userId, account.id),
				columns: { balance: true }
			}),
			superValidate(
				{
					name: user.profile?.name || account.email.split("@")[0],
					bio: user.profile?.bio || ""
				},
				valibot(updateProfileSchema)
			)
		]);
		const userBalance = Number(wallet?.balance ?? 0);

		let profileEditCooldownEndsAt: string | null = null;
		if (user.profile?.updatedAt) {
			const cooldownEnd = new Date(user.profile.updatedAt);
			cooldownEnd.setHours(cooldownEnd.getHours() + PROFILE_EDIT_CONFIG.COOLDOWN_HOURS);
			if (new Date() < cooldownEnd) profileEditCooldownEndsAt = cooldownEnd.toISOString();
		}

		return {
			editForm,
			userBalance,
			canAffordProfileEdit: userBalance >= PROFILE_EDIT_CONFIG.COST,
			isProfileEditOnCooldown: profileEditCooldownEndsAt !== null,
			profileEditCooldownEndsAt
		};
	})();

	// Medals for the ribbon bar on the profile (display only).
	const medalsPromise = db.query.userMedals.findMany({
		where: eq(userMedals.userId, params.id),
		with: { state: { columns: { name: true } } },
		orderBy: (m, { desc }) => [desc(m.awardedAt)]
	});

	const [
		[residence],
		homeRegionData,
		[articleCountResult],
		[upvoteCountResult],
		party,
		logoUrl,
		{ presidency, presidencyLogoUrl, presidencyBloc },
		governorship,
		ministries,
		currentUserPresidency,
		availableMinistries,
		{ viewerBlocId, canAppointBlocLeadership, availableBlocRoles, viewerBlocName },
		targetBlocLeadership,
		targetBlocDiplomacies,
		birthdayInfo,
		ownedNewspapers,
		organizations,
		{ editForm, userBalance, canAffordProfileEdit, isProfileEditOnCooldown, profileEditCooldownEndsAt }
	] = await Promise.all([
		// Get user's current residence
		residencePromise,
		homeRegionPromise,
		// Get article count
		db.select({ count: count() }).from(articles).where(eq(articles.authorId, params.id)),
		// Total upvotes received across all of the user's articles.
		db
			.select({ count: count() })
			.from(upvotes)
			.innerJoin(articles, eq(upvotes.articleId, articles.id))
			.where(eq(articles.authorId, params.id)),
		partyPromise,
		// Get user logo URL if exists
		getLogoUrl(user.profile?.logo),
		presidencyPromise,
		// Check if user is a governor
		db.query.governors.findFirst({
			where: eq(governors.userId, params.id),
			with: {
				region: {
					columns: { stateId: true },
					with: {
						state: { columns: { name: true } }
					}
				}
			}
		}),
		// Get all ministries user holds
		db.query.ministers.findMany({
			where: eq(ministers.userId, params.id),
			with: {
				state: { columns: { name: true } }
			}
		}),
		currentUserPresidencyPromise,
		availableMinistriesPromise,
		blocAppointmentPromise,
		// Bloc leadership positions this user holds (across any bloc)
		db.query.blocLeaders
			.findFirst({
				where: eq(blocLeaders.userId, params.id),
				with: { bloc: { columns: { name: true, logo: true } } }
			})
			.then(async (l) => (l ? { ...l, logoUrl: await getLogoUrl(l.bloc.logo) } : l)),
		db.query.blocDiplomats
			.findMany({
				where: eq(blocDiplomats.userId, params.id),
				with: { bloc: { columns: { name: true, logo: true } } }
			})
			.then((rows) => Promise.all(rows.map(async (d) => ({ ...d, logoUrl: await getLogoUrl(d.bloc.logo) })))),
		// Account birthday (creation anniversary) reward status.
		getBirthdayInfo(params.id, user.createdAt),
		ownedNewspapersPromise,
		organizationsPromise,
		profileEditPromise
	]);

	const profileEditCost: number = PROFILE_EDIT_CONFIG.COST;
	const reputation = residence?.regionId ? Math.round(await regionOpinion(db, residence.regionId)) : null;
	// The ribbon already loaded every medal, so karma adds them up from those
	// rows instead of reading the same table again.
	const medals = await medalsPromise;
	const karmaScore = await karmaWithMedals(db, params.id, user.profile?.karma ?? 0, medals);

	// The profile shows the headline; the subpage breaks it down.
	const netWorth = await netWorthFor(db, params.id);

	return {
		userNotFound: false as const,
		user: {
			id: user.id,
			email: user.email,
			role: user.role,
			name: user.profile?.name,
			logo: logoUrl,
			bio: user.profile?.bio,
			createdAt: user.createdAt,
			isPremium: isPremiumActive(user.profile?.premiumUntil)
		},
		party,
		residence: residence
			? {
					id: residence.id,
					movedInAt: residence.movedInAt,
					regionChangedAt: residence.regionChangedAt,
					region: {
						id: residence.regionId,
						name: getRegionName(residence.regionId),
						logo: regionCoatUrl(residence.regionId, 64),
						state: {
							id: residence.stateId,
							name: residence.stateName,
							logo: residence.stateLogo
						}
					}
				}
			: null,
		homeRegion: homeRegionData
			? {
					id: homeRegionData.regionId,
					name: getRegionName(homeRegionData.regionId),
					logo: regionCoatUrl(homeRegionData.regionId, 64),
					changedAt: homeRegionData.homeRegionChangedAt,
					state: {
						id: homeRegionData.stateId,
						name: homeRegionData.stateName,
						logo: homeRegionData.stateLogo
					}
				}
			: null,
		articleCount: articleCountResult?.count || 0,
		upvoteCount: upvoteCountResult?.count || 0,
		karma: karmaScore.total,
		reputation,
		netWorth,
		isOwnProfile,
		editForm,
		profileEditCost,
		userBalance,
		canAffordProfileEdit,
		isProfileEditOnCooldown,
		profileEditCooldownEndsAt,
		// Party citizenship is based on the user's home region. Independent regions
		// (no state) can only create a party (which forms a state); regions inside a
		// state can browse and join existing parties.
		isIndependentRegion: homeRegionData ? !homeRegionData.stateId : true,
		presidency: presidency
			? {
					stateId: presidency.stateId,
					stateName: presidency.state.name,
					stateLogo: presidencyLogoUrl,
					electedAt: presidency.electedAt,
					term: presidency.term,
					bloc: presidencyBloc
				}
			: null,
		governorship: governorship
			? {
					regionId: governorship.regionId,
					regionName: getRegionName(governorship.regionId),
					stateId: governorship.region.stateId,
					stateName: governorship.region.state?.name,
					appointedAt: governorship.appointedAt,
					term: governorship.term
				}
			: null,
		ministries: ministries.map((m) => ({
			id: m.id,
			ministry: m.ministry,
			stateId: m.stateId,
			stateName: m.state.name,
			appointedAt: m.appointedAt
		})),
		canAppointMinister: !!currentUserPresidency && account.id !== params.id,
		availableMinistries,
		currentUserPresidency: currentUserPresidency
			? {
					stateId: currentUserPresidency.stateId
				}
			: null,
		blocLeadership: targetBlocLeadership
			? {
					id: targetBlocLeadership.id,
					blocId: targetBlocLeadership.blocId,
					blocName: targetBlocLeadership.bloc.name,
					blocLogo: targetBlocLeadership.logoUrl,
					appointedAt: targetBlocLeadership.appointedAt
				}
			: null,
		blocDiplomacies: targetBlocDiplomacies.map((d) => ({
			id: d.id,
			blocId: d.blocId,
			blocName: d.bloc.name,
			blocLogo: d.logoUrl,
			appointedAt: d.appointedAt
		})),
		canAppointBlocLeadership,
		availableBlocRoles,
		viewerBlocId,
		viewerBlocName,
		ownedNewspapers,
		organizations,
		account,
		birthdayInfo,
		medals: medals.map((m) => ({
			id: m.id,
			medalType: m.medalType,
			reason: m.reason,
			awardedAt: m.awardedAt,
			stateName: m.state?.name ?? null
		})),
		citizenship: homeRegionData?.stateId
			? { id: homeRegionData.stateId, name: homeRegionData.stateName, logo: await getLogoUrl(homeRegionData.stateLogo) }
			: null,
		premiumPlans: Object.values(PREMIUM_PLANS)
	};
};

export const actions: Actions = {
	updateProfile: async ({ request, params, locals }) => {
		const account = locals.account!;
		const form = await superValidate(request, valibot(updateProfileSchema));

		if (account.id !== params.id) {
			return message(form, "You can only edit your own profile", { status: 403 });
		}

		if (!form.valid) {
			return message(form, "Please fix the validation errors", { status: 400 });
		}

		const { name, bio, logo } = form.data;

		const wallet = await db.query.userWallets.findFirst({
			where: eq(userWallets.userId, account.id)
		});
		const userBalance = Number(wallet?.balance ?? 0);

		if (userBalance < PROFILE_EDIT_CONFIG.COST) {
			return message(
				form,
				`Insufficient funds. You need ${PROFILE_EDIT_CONFIG.COST.toLocaleString()} currency to edit your profile.`,
				{ status: 400 }
			);
		}

		const existingProfile = await db.query.userProfiles.findFirst({
			where: eq(userProfiles.accountId, account.id)
		});

		if (existingProfile?.updatedAt) {
			const cooldownEnd = new Date(existingProfile.updatedAt);
			cooldownEnd.setHours(cooldownEnd.getHours() + PROFILE_EDIT_CONFIG.COOLDOWN_HOURS);
			if (new Date() < cooldownEnd) {
				const minutesRemaining = Math.ceil((cooldownEnd.getTime() - Date.now()) / (1000 * 60));
				return message(form, `You must wait ${minutesRemaining} more minute(s) before editing your profile again.`, {
					status: 400
				});
			}
		}

		try {
			await db.transaction(async (tx) => {
				await tx
					.update(userWallets)
					.set({
						balance: userBalance - PROFILE_EDIT_CONFIG.COST,
						updatedAt: new Date()
					})
					.where(eq(userWallets.userId, account.id));

				const fileService = getContext().services.file;
				const logoFileId = await fileService.replaceLogoInTransaction(
					tx,
					logo,
					account.id,
					existingProfile?.logo || null
				);

				if (existingProfile) {
					await tx
						.update(userProfiles)
						.set({
							name,
							bio: bio || null,
							...(logoFileId ? { logo: logoFileId } : {}),
							updatedAt: new Date()
						})
						.where(eq(userProfiles.accountId, account.id));
				} else {
					await tx.insert(userProfiles).values({
						accountId: account.id,
						name,
						bio: bio || null,
						logo: logoFileId || null
					});
				}

				await recordRename(tx, {
					entityType: "user",
					entityId: account.id,
					oldName: existingProfile?.name ?? account.email.split("@")[0],
					newName: name,
					changedBy: account.id
				});
			});

			return message(form, "Profile updated successfully");
		} catch (error) {
			console.error("Profile update error:", error);
			return message(form, "Failed to update profile", { status: 500 });
		}
	},

	giftPremium: async ({ request, params, locals }) => {
		const account = locals.account!;
		if (account.id === params.id) {
			return fail(400, { error: "You cannot gift premium to yourself" });
		}
		const planId = (await request.formData()).get("planId") as string;
		const result = await giftPremiumService(account.id, params.id, planId);
		if (!result.success) {
			return fail(400, { error: result.error });
		}
		return { success: true, message: "Premium membership gifted!" };
	},

	collectBirthday: async ({ params, locals }) => {
		const account = locals.account!;
		// Only the profile owner can collect their own birthday reward
		if (account.id !== params.id) {
			return fail(403, { error: "You can only collect your own birthday reward" });
		}
		const user = await db.query.accounts.findFirst({ where: eq(accounts.id, params.id) });
		if (!user) return fail(404, { error: "User not found" });
		try {
			const result = await collectBirthdayRewards(params.id, user.createdAt);
			if (!result.ok) {
				return fail(400, { error: "No birthday reward available to collect" });
			}
			return {
				success: true,
				message: `Happy Birthday! You collected ${result.totalReward.toLocaleString()} currency!`
			};
		} catch (err) {
			console.error("Error collecting birthday reward:", err);
			return fail(500, { error: "Failed to collect birthday reward" });
		}
	},
	awardMedal: async ({ request, params, locals }) => {
		const account = locals.account!;

		// Check if user is a president
		const presidency = await db.query.presidents.findFirst({
			where: eq(presidents.userId, account.id)
		});

		if (!presidency) {
			return fail(403, { error: "Only presidents can award medals" });
		}

		// Check if already awarded this month
		const startOfMonth = new Date();
		startOfMonth.setDate(1);
		startOfMonth.setHours(0, 0, 0, 0);

		const existingAward = await db.query.userMedals.findFirst({
			where: and(eq(userMedals.awardedBy, account.id), gte(userMedals.awardedAt, startOfMonth))
		});

		if (existingAward) {
			return fail(400, { error: "You can only award one medal per month" });
		}

		// Cannot award to self
		if (account.id === params.id) {
			return fail(400, { error: "Cannot award medal to yourself" });
		}

		const formData = await request.formData();
		const medalType = formData.get("medalType") as string;
		const reason = formData.get("reason") as string;

		if (!medalType || !reason) {
			return fail(400, { error: "Medal type and reason are required" });
		}

		if (!["honor", "valor", "excellence", "service", "leadership"].includes(medalType)) {
			return fail(400, { error: "Invalid medal type" });
		}

		if (reason.length < 10 || reason.length > 500) {
			return fail(400, { error: "Reason must be between 10 and 500 characters" });
		}

		try {
			await db.insert(userMedals).values({
				userId: params.id,
				stateId: presidency.stateId,
				medalType: medalType as any,
				reason,
				awardedBy: account.id
			});

			await sendMedalNotification({
				recipientId: params.id,
				awarderId: account.id,
				medalType,
				reason,
				stateId: presidency.stateId
			});

			return { success: true, message: "Medal awarded." };
		} catch (error) {
			console.error("Error awarding medal:", error);
			return fail(500, { error: "Failed to award medal" });
		}
	},

	appointMinister: async ({ request, params, locals }) => {
		const account = locals.account!;

		// Check if user is a president
		const presidency = await db.query.presidents.findFirst({
			where: eq(presidents.userId, account.id)
		});

		if (!presidency) {
			return fail(403, { error: "Only presidents can appoint ministers" });
		}

		// Cannot appoint self
		if (account.id === params.id) {
			return fail(400, { error: "Cannot appoint yourself as minister" });
		}

		const formData = await request.formData();
		const ministry = formData.get("ministry") as string;

		if (!ministry) {
			return fail(400, { error: "Ministry is required" });
		}

		const validMinistries = ["economy", "defense", "foreign_affairs"];

		if (!validMinistries.includes(ministry)) {
			return fail(400, { error: "Invalid ministry" });
		}

		// Check if ministry is already occupied
		const existingMinister = await db.query.ministers.findFirst({
			where: and(eq(ministers.stateId, presidency.stateId), eq(ministers.ministry, ministry as any))
		});

		if (existingMinister) {
			return fail(400, { error: "This ministry is already occupied" });
		}

		// Check if user is a citizen (residence) of the state
		const userResidence = await db
			.select({
				homeRegionId: residences.homeRegionId,
				homeStateId: regions.stateId
			})
			.from(residences)
			.leftJoin(regions, eq(residences.homeRegionId, regions.id))
			.where(eq(residences.userId, params.id))
			.limit(1);

		if (userResidence[0]?.homeStateId !== presidency.stateId) {
			return fail(400, { error: "User must be a citizen of your state to be appointed" });
		}

		try {
			await db.insert(ministers).values({
				userId: params.id,
				stateId: presidency.stateId,
				ministry: ministry as any
			});

			return { success: true, message: `Successfully appointed as ${ministry.replace("_", " ")} minister` };
		} catch (error) {
			console.error("Error appointing minister:", error);
			return fail(500, { error: "Failed to appoint minister" });
		}
	},

	dismissMinister: async ({ request, params, locals }) => {
		const account = locals.account!;

		// Check if user is a president
		const presidency = await db.query.presidents.findFirst({
			where: eq(presidents.userId, account.id)
		});

		if (!presidency) {
			return fail(403, { error: "Only presidents can dismiss ministers" });
		}

		const formData = await request.formData();
		const ministerId = parseInt(formData.get("ministerId") as string);

		// Verify the minister belongs to the president's state
		const minister = await db.query.ministers.findFirst({
			where: eq(ministers.id, ministerId)
		});

		if (!minister || minister.stateId !== presidency.stateId) {
			return fail(403, { error: "Invalid minister" });
		}

		try {
			await db.delete(ministers).where(eq(ministers.id, ministerId));

			return { success: true, message: "Minister dismissed successfully" };
		} catch (error) {
			console.error("Error dismissing minister:", error);
			return fail(500, { error: "Failed to dismiss minister" });
		}
	},

	appointBlocLeadership: async ({ request, params, locals }) => {
		const account = locals.account!;

		// Any president whose state belongs to a bloc can appoint that bloc's
		// leadership, mirroring the loose "any member-state president" model
		// already used for editing a bloc.
		const presidency = await db.query.presidents.findFirst({
			where: eq(presidents.userId, account.id),
			with: { state: true }
		});

		if (!presidency || !presidency.state.blocId) {
			return fail(403, { error: "Only presidents of a bloc member state can appoint bloc leadership" });
		}

		const blocId = presidency.state.blocId;

		if (account.id === params.id) {
			return fail(400, { error: "Cannot appoint yourself" });
		}

		const formData = await request.formData();
		const role = formData.get("role") as string;

		if (!["leader", "diplomat"].includes(role)) {
			return fail(400, { error: "Invalid role" });
		}

		// Target must be a citizen of a state in the same bloc
		const targetResidence = await db
			.select({ homeStateBlocId: states.blocId })
			.from(residences)
			.leftJoin(regions, eq(residences.homeRegionId, regions.id))
			.leftJoin(states, eq(regions.stateId, states.id))
			.where(eq(residences.userId, params.id))
			.limit(1);

		if (targetResidence[0]?.homeStateBlocId !== blocId) {
			return fail(400, { error: "User must be a citizen of a member state of your bloc to be appointed" });
		}

		try {
			if (role === "leader") {
				const activeElection = await db.query.blocLeaderElections.findFirst({
					where: and(eq(blocLeaderElections.blocId, blocId), eq(blocLeaderElections.status, "active"))
				});

				if (!activeElection) {
					return fail(400, {
						error: "Nominations only open during the 2-day voting window before a bloc leader election"
					});
				}

				const [inserted] = await db
					.insert(blocLeaderCandidates)
					.values({ electionId: activeElection.id, candidateUserId: params.id, nominatedBy: account.id })
					.onConflictDoNothing()
					.returning();

				if (!inserted) {
					return fail(400, { error: "This citizen has already been nominated" });
				}

				return { success: true, message: "Successfully nominated as a bloc leader candidate" };
			}

			const [diplomatCountResult] = await db
				.select({ count: count() })
				.from(blocDiplomats)
				.where(eq(blocDiplomats.blocId, blocId));

			if ((diplomatCountResult?.count ?? 0) >= 2) {
				return fail(400, { error: "This bloc already has two diplomats" });
			}

			await db.insert(blocDiplomats).values({ userId: params.id, blocId });

			return { success: true, message: "Successfully appointed as diplomat" };
		} catch (error) {
			console.error("Error appointing bloc leadership:", error);
			return fail(500, { error: "Failed to appoint bloc leadership" });
		}
	},

	dismissBlocLeadership: async ({ request, locals }) => {
		const account = locals.account!;

		const presidency = await db.query.presidents.findFirst({
			where: eq(presidents.userId, account.id),
			with: { state: true }
		});

		if (!presidency || !presidency.state.blocId) {
			return fail(403, { error: "Only presidents of a bloc member state can dismiss bloc leadership" });
		}

		const blocId = presidency.state.blocId;

		const formData = await request.formData();
		const role = formData.get("role") as string;
		const id = parseInt(formData.get("id") as string);

		try {
			if (role === "diplomat") {
				const diplomat = await db.query.blocDiplomats.findFirst({ where: eq(blocDiplomats.id, id) });
				if (!diplomat || diplomat.blocId !== blocId) {
					return fail(403, { error: "Invalid diplomat" });
				}
				await db.delete(blocDiplomats).where(eq(blocDiplomats.id, id));
			} else {
				return fail(400, { error: "Invalid role" });
			}

			return { success: true, message: "Bloc leadership position dismissed" };
		} catch (error) {
			console.error("Error dismissing bloc leadership:", error);
			return fail(500, { error: "Failed to dismiss bloc leadership" });
		}
	},

	reportAccount: async ({ request, params, locals }) => {
		const account = locals.account!;

		// Cannot report self
		if (account.id === params.id) {
			return fail(400, { error: "Cannot report yourself" });
		}

		const formData = await request.formData();
		const reason = formData.get("reason") as string;
		const violationType = formData.get("violationType") as string;

		if (!reason || reason.length < 10) {
			return fail(400, { error: "Please provide a detailed reason (at least 10 characters)" });
		}

		if (reason.length > 500) {
			return fail(400, { error: "Reason must be less than 500 characters" });
		}

		const validViolationTypes = [
			"insult",
			"spam",
			"pornography",
			"hate_speech",
			"graphic_violence",
			"privacy_violation",
			"other"
		];

		if (!validViolationTypes.includes(violationType)) {
			return fail(400, { error: "Invalid violation type" });
		}

		try {
			await db.insert(generalReports).values({
				targetType: "account",
				targetId: params.id,
				reporterId: account.id,
				reason,
				violationType: violationType as any,
				status: "pending"
			});

			return {
				success: true,
				message: "Report submitted successfully. Thank you for helping keep our community safe."
			};
		} catch (error) {
			console.error("Error submitting report:", error);
			return fail(500, { error: "Failed to submit report" });
		}
	},

	addAuthor: async ({ request, params, locals }) => {
		const account = locals.account!;

		// Cannot add self
		if (account.id === params.id) {
			return fail(400, { error: "Cannot add yourself as an author" });
		}

		const formData = await request.formData();
		const newspaperId = parseInt(formData.get("newspaperId") as string);
		const rank = formData.get("rank") as string;

		if (!newspaperId) {
			return fail(400, { error: "Newspaper is required" });
		}

		const validRanks = ["author", "editor"];
		if (!validRanks.includes(rank)) {
			return fail(400, { error: "Invalid rank" });
		}

		// Verify ownership
		const ownership = await db.query.journalists.findFirst({
			where: and(
				eq(journalists.newspaperId, newspaperId),
				eq(journalists.userId, account.id),
				eq(journalists.rank, "owner")
			)
		});

		if (!ownership) {
			return fail(403, { error: "You don't own this newspaper" });
		}

		// Check if user is already an author/editor
		const existingJournalist = await db.query.journalists.findFirst({
			where: and(eq(journalists.newspaperId, newspaperId), eq(journalists.userId, params.id))
		});

		if (existingJournalist) {
			return fail(400, { error: "This user is already a journalist at this newspaper" });
		}

		try {
			await db.insert(journalists).values({
				userId: params.id,
				newspaperId,
				rank: rank as any
			});

			return { success: true, message: `Successfully added as ${rank}` };
		} catch (error) {
			console.error("Error adding author:", error);
			return fail(500, { error: "Failed to add author" });
		}
	}
};

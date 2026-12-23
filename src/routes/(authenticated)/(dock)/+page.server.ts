import { db } from "#lib/server/db.js";
import {
	residences,
	userTravels,
	regions,
	states,
	broadcasts,
	partyMembers,
	politicalParties,
	journalists,
	userWallets,
	battles,
	wars
} from "#lib/server/schema.js";
import { and, count, desc, eq, or } from "drizzle-orm";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { activeLeaflets } from "#lib/server/services/military/state-effects.js";
import { getBirthdayInfo, collectBirthdayRewards } from "#lib/server/service/birthday.js";
import { fetchFeed } from "#lib/server/services/content/feed.js";
import { playerProgress } from "#lib/server/services/progress.js";
import { fail } from "@sveltejs/kit";
import { WAR_CONFIG } from "#lib/config/index.js";
import { playNow } from "#lib/server/services/play-now.js";
import { deleteWorld, getWorld, MAX_SEED_LENGTH } from "#lib/server/worlds.js";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, parent }) => {
	const account = locals.account;
	// The authenticated layout redirects anonymous visitors to the login page.
	// Page loads run in parallel with layouts, so leave before the floating
	// lookups below ever dereference the missing account (they used to reject
	// unhandled and take the whole server process down).
	if (!account) return;
	// Profile and unread count are already loaded by the authenticated layout.
	const layout = parent();

	// Every lookup below only depends on the account or on one earlier lookup,
	// so independent chains run concurrently instead of as one long waterfall
	// of sequential DB round trips.
	const residenceChain = (async () => {
		const primaryResidence = await db.query.residences.findFirst({
			where: eq(residences.userId, account.id)
		});

		// Resolve the region the user currently lives in and its controlling state.
		let region: typeof regions.$inferSelect | undefined;
		let homeState: typeof states.$inferSelect | undefined;
		if (primaryResidence) {
			region = await db.query.regions.findFirst({
				where: eq(regions.id, primaryResidence.regionId)
			});
			if (region?.stateId) {
				homeState = await db.query.states.findFirst({
					where: eq(states.id, region.stateId)
				});
			}
		}
		return { primaryResidence, region, homeState };
	})();

	// Party broadcast (visible to members of the user's party)
	const partyBroadcastPromise = (async () => {
		const membership = await db.query.partyMembers.findFirst({
			where: eq(partyMembers.userId, account.id)
		});
		if (!membership) return null;
		return db.query.broadcasts.findFirst({
			where: and(
				eq(broadcasts.broadcastType, "party"),
				eq(broadcasts.partyId, membership.partyId),
				eq(broadcasts.isActive, true)
			),
			orderBy: [desc(broadcasts.createdAt)],
			with: {
				issuer: { with: { profile: true } },
				party: true
			}
		});
	})();

	// Progression snapshot: the same aggregate pass the achievements page uses,
	// shared here for the milestones card and the next-steps checklist.
	const progressPromise = playerProgress(db, account.id);
	const playPromise = playNow(db, account.id);

	// --- Personal at-a-glance stats and the latest dispatches ---
	// These are the numbers a player actually comes back to check: money,
	// their groups, and what's been printed recently.
	const personalPromise = (async () => {
		const [wallet, membership, journalistRows, feed, unreadInbox] = await Promise.all([
			db.select({ balance: userWallets.balance }).from(userWallets).where(eq(userWallets.userId, account.id)).limit(1),
			db
				.select({ partyId: partyMembers.partyId, partyName: politicalParties.name })
				.from(partyMembers)
				.leftJoin(politicalParties, eq(partyMembers.partyId, politicalParties.id))
				.where(eq(partyMembers.userId, account.id))
				.limit(1),
			db.select({ id: journalists.id }).from(journalists).where(eq(journalists.userId, account.id)),
			fetchFeed(account.id, { limit: 3 }),
			layout.then((d) => d.unreadInbox)
		]);

		return {
			balance: wallet[0]?.balance ?? 0,
			party: membership[0] ? { id: membership[0].partyId, name: membership[0].partyName } : null,
			newspaperCount: journalistRows.length,
			recentArticles: feed.articles.slice(0, 3),
			unreadInbox
		};
	})();

	const [
		profile,
		birthdayInfo,
		activeTravel,
		systemBroadcast,
		{ primaryResidence, region, homeState },
		partyBroadcast,
		personal,
		progress
	] = await Promise.all([
		layout.then((d) => d.profile ?? undefined),
		// Account birthday (creation anniversary) reward status.
		getBirthdayInfo(account.id, account.createdAt),
		db.query.userTravels.findFirst({
			where: and(eq(userTravels.userId, account.id), eq(userTravels.status, "in_progress"))
		}),
		// System broadcast (visible to everyone)
		db.query.broadcasts.findFirst({
			where: and(eq(broadcasts.broadcastType, "system"), eq(broadcasts.isActive, true)),
			orderBy: [desc(broadcasts.createdAt)],
			with: { issuer: { with: { profile: true } } }
		}),
		residenceChain,
		partyBroadcastPromise,
		personalPromise,
		progressPromise
	]);

	// State broadcast (visible to residents of the user's state)
	const stateBroadcastPromise = homeState
		? db.query.broadcasts.findFirst({
				where: and(
					eq(broadcasts.broadcastType, "state"),
					eq(broadcasts.stateId, homeState.id),
					eq(broadcasts.isActive, true)
				),
				orderBy: [desc(broadcasts.createdAt)],
				with: {
					issuer: { with: { profile: true } },
					state: true
				}
			})
		: Promise.resolve(null);

	// Bloc broadcast (visible to residents of a state belonging to a bloc)
	const blocBroadcastPromise = homeState?.blocId
		? db.query.broadcasts.findFirst({
				where: and(
					eq(broadcasts.broadcastType, "bloc"),
					eq(broadcasts.blocId, homeState.blocId),
					eq(broadcasts.isActive, true)
				),
				orderBy: [desc(broadcasts.createdAt)],
				with: {
					issuer: { with: { profile: true } },
					bloc: true
				}
			})
		: Promise.resolve(null);

	// --- Ongoing battles in user's region ---
	const ongoingBattlesPromise = (async () => {
		if (!primaryResidence) return [];

		const regionBattles = await db.query.battles.findMany({
			where: and(eq(battles.regionId, primaryResidence.regionId), eq(battles.status, "ongoing")),
			with: {
				attackerState: true,
				defenderState: true
			},
			orderBy: [desc(battles.startedAt)]
		});

		return regionBattles.map((b) => ({
			id: b.id,
			regionId: b.regionId,
			attackerState: { id: b.attackerStateId, name: b.attackerState.name },
			defenderState: { id: b.defenderStateId, name: b.defenderState.name },
			phase: b.phase,
			terrain: b.terrain,
			startedAt: b.startedAt
		}));
	})();

	// --- Active wars involving the region's controlling state (or its bloc) ---
	const activeWarsPromise = (async () => {
		if (!homeState) return [];

		const stateId = homeState.id;
		const blocId = homeState.blocId;

		const warConditions = [eq(wars.attackerId, stateId), eq(wars.defenderId, stateId)];
		if (blocId) {
			warConditions.push(eq(wars.attackerBlocId, blocId), eq(wars.defenderBlocId, blocId));
		}

		const warRows = await db.query.wars.findMany({
			where: and(eq(wars.status, "active"), or(...warConditions)),
			with: {
				attacker: true,
				defender: true,
				attackerBloc: true,
				defenderBloc: true,
				battles: true
			},
			orderBy: [desc(wars.declaredAt)]
		});

		return Promise.all(
			warRows.map(async (w) => {
				const isDefending = w.defenderId === stateId || (blocId != null && w.defenderBlocId === blocId);
				const [attackerLogo, defenderLogo] = await Promise.all([
					getLogoUrl(w.attacker.logo),
					getLogoUrl(w.defender.logo)
				]);
				return {
					id: w.id,
					declaredAt: w.declaredAt,
					side: (isDefending ? "defender" : "attacker") as "attacker" | "defender",
					attacker: {
						id: w.attacker.id,
						name: w.attacker.name,
						logo: attackerLogo
					},
					defender: {
						id: w.defender.id,
						name: w.defender.name,
						logo: defenderLogo
					},
					attackerBloc: w.attackerBloc
						? { id: w.attackerBloc.id, name: w.attackerBloc.name, color: w.attackerBloc.color }
						: null,
					defenderBloc: w.defenderBloc
						? { id: w.defenderBloc.id, name: w.defenderBloc.name, color: w.defenderBloc.color }
						: null,
					totalBattles: w.battles.length,
					ongoingBattles: w.battles.filter((b) => b.status === "ongoing").length,
					exhaustion: w.exhaustion,
					exhaustionLimit: WAR_CONFIG.EXHAUSTION_LIMIT
				};
			})
		);
	})();

	// --- State snapshot for the current region ---
	const stateSnapshotPromise = (async () => {
		if (!homeState) return null;
		return {
			id: homeState.id,
			name: homeState.name,
			logo: await getLogoUrl(homeState.logo),
			population: homeState.population ?? 0,
			rating: homeState.rating ?? 0,
			capitulated: homeState.capitulated,
			blocId: homeState.blocId
		};
	})();

	// --- Enemy leaflets dropped over the user's state (psyops) ---
	const leafletsPromise = (async () => {
		if (!homeState) return [];
		const rows = await activeLeaflets(db, homeState.id);
		const sources = rows.filter((r) => r.attributed).map((r) => r.sourceStateId);
		const names = sources.length
			? await db.query.states.findMany({
					where: (s, { inArray }) => inArray(s.id, sources),
					columns: { id: true, name: true }
				})
			: [];
		return rows.slice(0, 2).map((r) => ({
			id: r.id,
			message: r.message ?? "",
			// Signed only when traced back to its sender.
			from: r.attributed ? (names.find((n) => n.id === r.sourceStateId)?.name ?? null) : null,
			droppedAt: r.launchedAt
		}));
	})();

	// --- The Chronicle's stored worlds: a cross-link between the two halves.
	// Best effort: the dashboard must render even when the table is missing.
	const chronicleWorldsPromise = (async () => {
		try {
			const { listWorlds } = await import("#lib/server/worlds.js");
			return (await listWorlds(db)).slice(0, 3);
		} catch {
			return [];
		}
	})();

	const globalConflictPromise = Promise.all([
		db.select({ value: count() }).from(wars).where(eq(wars.status, "active")),
		db.select({ value: count() }).from(battles).where(eq(battles.status, "ongoing")),
		db.select({ value: count() }).from(states),
		db.select({ value: count() }).from(regions)
	]).then(([warsRows, battleRows, stateRows, regionRows]) => ({
		activeWars: warsRows[0]?.value ?? 0,
		ongoingBattles: battleRows[0]?.value ?? 0,
		totalStates: stateRows[0]?.value ?? 0,
		totalRegions: regionRows[0]?.value ?? 0
	}));

	const [stateBroadcast, blocBroadcast, ongoingBattles, activeWars, stateSnapshot, leaflets, globalConflict] =
		await Promise.all([
			stateBroadcastPromise,
			blocBroadcastPromise,
			ongoingBattlesPromise,
			activeWarsPromise,
			stateSnapshotPromise,
			leafletsPromise,
			globalConflictPromise
		]);
	const chronicleWorlds = await chronicleWorldsPromise;
	const play = await playPromise;

	return {
		account: {
			id: account.id,
			email: account.email,
			role: account.role,
			profile
		},
		userLocation: region ? { regionId: region.id, stateId: region.stateId } : null,
		stateSnapshot,
		activeTravel,
		systemBroadcast,
		stateBroadcast,
		partyBroadcast,
		blocBroadcast,
		ongoingBattles,
		activeWars,
		leaflets,
		chronicleWorlds,
		play,
		birthdayInfo,
		globalConflict,
		progress,
		personal: {
			...personal,
			isPremium: !!profile?.premiumUntil && profile.premiumUntil > new Date()
		}
	};
};

export const actions: Actions = {
	collectBirthday: async ({ locals }) => {
		const account = locals.account!;
		try {
			const result = await collectBirthdayRewards(account.id, account.createdAt);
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

	// Remove one of the Chronicle's stored worlds. The dock layout already
	// guarantees a signed-in account; the seed is the row's only key.
	deleteWorld: async ({ request, locals }) => {
		const form = await request.formData();
		const seed = form.get("seed");
		if (typeof seed !== "string" || seed.trim() === "" || seed.length > MAX_SEED_LENGTH) {
			return fail(400, { error: "A valid world seed is required" });
		}
		try {
			// Other players live in a shared world: only an administrator may end it.
			const deleted = await deleteWorld(db, seed, { keepShared: locals.account?.role !== "admin" });
			if (!deleted && (await getWorld(db, seed))) {
				return fail(403, { error: "Players are seated in this world, so it stays." });
			}
			return {
				success: true,
				message: deleted ? `World "${seed}" deleted` : `World "${seed}" was already gone`
			};
		} catch (err) {
			console.error("chronicle: delete world failed", err);
			return fail(500, { error: "Failed to delete the world. Try again." });
		}
	}
};

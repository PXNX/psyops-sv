// src/routes/(authenticated)/(dock)/war/+page.server.ts
// The war room index: every active conflict, the viewer's own first, with both
// sides, fronts, the battle score, last activity and live exhaustion - plus the
// recently finished wars and how they ended.
import { desc, eq, inArray, sql } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import { battles, blocs, states, wars } from "#lib/server/schema.js";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { viewerSide } from "#lib/server/services/military/recon.js";
import { WAR_END_REASON_LABELS, type WarEndReason } from "#lib/server/services/military/war-resolution.service.js";
import { WAR_CONFIG, exhaustionAt, orderWarsForSide, warSideFor } from "#lib/config/index.js";

/** How many ended wars the board keeps on show. */
const FINISHED_LIMIT = 12;

type Side = "attacker" | "defender";

export const load: PageServerLoad = async ({ locals }) => {
	const now = new Date();
	const [activeRows, finishedRows, side] = await Promise.all([
		db.select().from(wars).where(eq(wars.status, "active")).orderBy(desc(wars.declaredAt)),
		db.select().from(wars).where(eq(wars.status, "ended")).orderBy(desc(wars.endedAt)).limit(FINISHED_LIMIT),
		viewerSide(db, locals.account!.id)
	]);

	const ordered = orderWarsForSide(activeRows, side);
	const me = side ? { stateId: side.stateId, blocId: side.blocId } : null;
	const all = [...ordered, ...finishedRows];
	if (!all.length) {
		return {
			activeWars: [],
			finishedWars: [],
			me,
			stats: { active: 0, mine: 0, ongoingBattles: 0, fronts: 0, finished: 0 }
		};
	}

	const warIds = all.map((w) => w.id);
	const mainStateIds = [...new Set(all.flatMap((w) => [w.attackerId, w.defenderId]))];
	// A surrender can name a coalition member, so resolve those states too.
	const stateIds = [
		...new Set([...mainStateIds, ...all.flatMap((w) => (w.surrenderedBy != null ? [w.surrenderedBy] : []))])
	];
	const blocIds = [
		...new Set(all.flatMap((w) => [w.attackerBlocId, w.defenderBlocId]).filter((id): id is number => id != null))
	];

	// One query per table for every war on the board: no per-war round trips.
	const [stateRows, blocRows, battleRows] = await Promise.all([
		db
			.select({ id: states.id, name: states.name, logo: states.logo, blocId: states.blocId })
			.from(states)
			.where(inArray(states.id, stateIds)),
		blocIds.length
			? db.select({ id: blocs.id, name: blocs.name, color: blocs.color }).from(blocs).where(inArray(blocs.id, blocIds))
			: Promise.resolve([]),
		db
			.select({
				warId: battles.warId,
				total: sql<number>`count(*)::int`,
				ongoing: sql<number>`count(*) filter (where ${battles.status} = 'ongoing')::int`,
				attackerWon: sql<number>`count(*) filter (where ${battles.status} = 'attacker_won')::int`,
				defenderWon: sql<number>`count(*) filter (where ${battles.status} = 'defender_won')::int`,
				fronts: sql<number>`count(distinct ${battles.regionId})::int`,
				lastActivity: sql<Date | null>`max(coalesce(${battles.endedAt}, ${battles.startedAt}))`
			})
			.from(battles)
			.where(inArray(battles.warId, warIds))
			.groupBy(battles.warId)
	]);

	const stateById = new Map(stateRows.map((s) => [s.id, s]));
	const blocById = new Map(blocRows.map((b) => [b.id, b]));
	const statsByWar = new Map(battleRows.map((b) => [b.warId, b]));

	// Flags for the two main belligerents, one lookup per distinct state.
	const logoByState = new Map<number, string | null>();
	await Promise.all(
		mainStateIds.map(async (id) => logoByState.set(id, await getLogoUrl(stateById.get(id)?.logo ?? null)))
	);

	const describeSide = (stateId: number, blocId: number | null) => {
		const state = stateById.get(stateId);
		const bloc = blocId != null ? blocById.get(blocId) : null;
		return {
			state: { id: stateId, name: state?.name ?? "Unknown", logo: logoByState.get(stateId) ?? null },
			bloc: bloc ? { id: bloc.id, name: bloc.name, color: bloc.color } : null
		};
	};

	const activeWars = ordered.map((w) => {
		const stats = statsByWar.get(w.id);
		return {
			id: w.id,
			declaredAt: w.declaredAt,
			attacker: describeSide(w.attackerId, w.attackerBlocId),
			defender: describeSide(w.defenderId, w.defenderBlocId),
			battles: stats?.total ?? 0,
			ongoingBattles: stats?.ongoing ?? 0,
			fronts: stats?.fronts ?? 0,
			attackerWon: stats?.attackerWon ?? 0,
			defenderWon: stats?.defenderWon ?? 0,
			lastActivity: stats?.lastActivity ?? w.declaredAt,
			exhaustion: exhaustionAt(w.declaredAt, now),
			exhaustionLimit: WAR_CONFIG.EXHAUSTION_LIMIT,
			mySide: side ? warSideFor(w, side) : null
		};
	});

	// Which coalition a surrendering state belonged to, bloc members included.
	const sideOfState = (w: (typeof all)[number], stateId: number | null): Side | null => {
		if (stateId == null) return null;
		const state = stateById.get(stateId);
		if (!state) return null;
		if (state.id === w.attackerId || (w.attackerBlocId != null && state.blocId === w.attackerBlocId)) return "attacker";
		if (state.id === w.defenderId || (w.defenderBlocId != null && state.blocId === w.defenderBlocId)) return "defender";
		return null;
	};

	const finishedWars = finishedRows.map((w) => {
		const stats = statsByWar.get(w.id);
		const loserSide = sideOfState(w, w.surrenderedBy);
		// A surrender or capitulation is a decisive result for the other side;
		// exhaustion, a stalemate or a negotiated ceasefire change nothing.
		const winnerSide: Side | "draw" =
			loserSide === "attacker" ? "defender" : loserSide === "defender" ? "attacker" : "draw";
		return {
			id: w.id,
			declaredAt: w.declaredAt,
			endedAt: w.endedAt,
			attacker: describeSide(w.attackerId, w.attackerBlocId),
			defender: describeSide(w.defenderId, w.defenderBlocId),
			battles: stats?.total ?? 0,
			fronts: stats?.fronts ?? 0,
			attackerWon: stats?.attackerWon ?? 0,
			defenderWon: stats?.defenderWon ?? 0,
			endedReason: w.endedReason ? WAR_END_REASON_LABELS[w.endedReason as WarEndReason] : "Ended",
			endedReasonKey: w.endedReason ?? null,
			loser: loserSide
				? {
						side: loserSide,
						name: stateById.get(w.surrenderedBy!)?.name ?? "Unknown"
					}
				: null,
			winnerSide,
			mySide: side ? warSideFor(w, side) : null
		};
	});

	return {
		activeWars,
		finishedWars,
		me,
		stats: {
			active: activeWars.length,
			mine: activeWars.filter((w) => w.mySide !== null).length,
			ongoingBattles: activeWars.reduce((n, w) => n + w.ongoingBattles, 0),
			fronts: activeWars.reduce((n, w) => n + w.fronts, 0),
			finished: finishedWars.length
		}
	};
};

// src/routes/(authenticated)/(dock)/war/+page.server.ts
// The war room index: every active conflict, the viewer's own first, with both
// sides, battle tallies, last activity and live exhaustion.
import { desc, eq, inArray, sql } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import { battles, blocs, states, wars } from "#lib/server/schema.js";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { viewerSide } from "#lib/server/services/military/recon.js";
import { WAR_CONFIG, exhaustionAt, orderWarsForSide, warSideFor } from "#lib/config/index.js";

export const load: PageServerLoad = async ({ locals }) => {
	const now = new Date();
	const [rows, side] = await Promise.all([
		db.select().from(wars).where(eq(wars.status, "active")).orderBy(desc(wars.declaredAt)),
		viewerSide(db, locals.account!.id)
	]);

	const ordered = orderWarsForSide(rows, side);
	const me = side ? { stateId: side.stateId, blocId: side.blocId } : null;
	if (!ordered.length) {
		return { wars: [], me, stats: { active: 0, mine: 0, ongoingBattles: 0 } };
	}

	const warIds = ordered.map((w) => w.id);
	const stateIds = [...new Set(ordered.flatMap((w) => [w.attackerId, w.defenderId]))];
	const blocIds = [
		...new Set(ordered.flatMap((w) => [w.attackerBlocId, w.defenderBlocId]).filter((id): id is number => id != null))
	];

	// One query per table for every war on the board: no per-war round trips.
	const [stateRows, blocRows, battleRows] = await Promise.all([
		db.select({ id: states.id, name: states.name, logo: states.logo }).from(states).where(inArray(states.id, stateIds)),
		blocIds.length
			? db.select({ id: blocs.id, name: blocs.name, color: blocs.color }).from(blocs).where(inArray(blocs.id, blocIds))
			: Promise.resolve([]),
		db
			.select({
				warId: battles.warId,
				total: sql<number>`count(*)::int`,
				ongoing: sql<number>`count(*) filter (where ${battles.status} = 'ongoing')::int`,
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
	await Promise.all(stateIds.map(async (id) => logoByState.set(id, await getLogoUrl(stateById.get(id)?.logo ?? null))));

	const describeSide = (stateId: number, blocId: number | null) => {
		const state = stateById.get(stateId);
		const bloc = blocId != null ? blocById.get(blocId) : null;
		return {
			state: { id: stateId, name: state?.name ?? "Unknown", logo: logoByState.get(stateId) ?? null },
			bloc: bloc ? { id: bloc.id, name: bloc.name, color: bloc.color } : null
		};
	};

	const list = ordered.map((w) => {
		const stats = statsByWar.get(w.id);
		return {
			id: w.id,
			declaredAt: w.declaredAt,
			attacker: describeSide(w.attackerId, w.attackerBlocId),
			defender: describeSide(w.defenderId, w.defenderBlocId),
			battles: stats?.total ?? 0,
			ongoingBattles: stats?.ongoing ?? 0,
			lastActivity: stats?.lastActivity ?? w.declaredAt,
			exhaustion: exhaustionAt(w.declaredAt, now),
			exhaustionLimit: WAR_CONFIG.EXHAUSTION_LIMIT,
			mySide: side ? warSideFor(w, side) : null
		};
	});

	return {
		wars: list,
		me,
		stats: {
			active: list.length,
			mine: list.filter((w) => w.mySide !== null).length,
			ongoingBattles: list.reduce((n, w) => n + w.ongoingBattles, 0)
		}
	};
};

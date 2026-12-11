// src/routes/(authenticated)/(dock)/ops/commando/+page.server.ts
// Kommando missions: the teams a player may command, the rival regions in
// reach, what each mission costs, and the state's mission history. Rules and
// persistence live in services/military/special-operations.ts.
import { fail } from "@sveltejs/kit";
import { and, count, eq, gt, inArray, notInArray } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import { militaryUnits, stateProductInventory, stateTreasury, states } from "#lib/server/schema.js";
import { isCommandoMission } from "#lib/config/index.js";
import {
	CommandoError,
	commandoTargets,
	commandoUnits,
	launchMission,
	missionHistory
} from "#lib/server/services/military/special-operations.js";
import { opsAuthority } from "#lib/server/services/military/covert-ops.js";
import { sideOf, viewerSide } from "#lib/server/services/military/recon.js";
import { getRegionName } from "#lib/utils/formatting.js";

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;
	const now = new Date();
	const [authority, resident, units] = await Promise.all([
		opsAuthority(db, account.id),
		viewerSide(db, account.id),
		commandoUnits(db, account.id, now)
	]);
	const stateId = authority?.stateId ?? units[0]?.stateId ?? resident?.stateId ?? null;
	if (!stateId) {
		return { state: null, authority: null, units: [], targets: [], history: [], stores: null, canCommand: false };
	}
	const [stateRow, targets, history, treasury, products] = await Promise.all([
		db.select({ id: states.id, name: states.name }).from(states).where(eq(states.id, stateId)),
		commandoTargets(db, stateId, now),
		missionHistory(db, stateId),
		db.select({ balance: stateTreasury.balance }).from(stateTreasury).where(eq(stateTreasury.stateId, stateId)),
		db
			.select({ type: stateProductInventory.productType, quantity: stateProductInventory.quantity })
			.from(stateProductInventory)
			.where(
				and(
					eq(stateProductInventory.stateId, stateId),
					inArray(stateProductInventory.productType, ["explosives", "ammunition"])
				)
			)
	]);
	// The garrison of each region in reach, counted exactly as mission
	// resolution counts it (living hostile units stationed there), so the
	// planner can show the same live odds the roll will use.
	const regionIds = targets.flatMap((t) => t.regions.map((r) => r.regionId));
	const garrisons = regionIds.length
		? await (async () => {
				const side = await sideOf(db, stateId);
				return db
					.select({ regionId: militaryUnits.regionId, n: count() })
					.from(militaryUnits)
					.where(
						and(
							inArray(militaryUnits.regionId, regionIds),
							gt(militaryUnits.health, 0),
							notInArray(militaryUnits.stateId, side.stateIds)
						)
					)
					.groupBy(militaryUnits.regionId);
			})()
		: [];
	const garrisonByRegion = new Map(garrisons.map((g) => [g.regionId, Number(g.n)]));
	return {
		state: { id: stateId, name: stateRow[0]?.name ?? "Unknown state" },
		authority: authority ? { role: authority.role } : null,
		units,
		targets: targets.map((t) => ({
			...t,
			regions: t.regions.map((r) => ({
				...r,
				name: getRegionName(r.regionId),
				garrison: garrisonByRegion.get(r.regionId) ?? 0
			}))
		})),
		history,
		stores: {
			treasury: treasury[0]?.balance ?? 0,
			explosives: products.find((p) => p.type === "explosives")?.quantity ?? 0,
			ammunition: products.find((p) => p.type === "ammunition")?.quantity ?? 0
		},
		canCommand: units.length > 0
	};
};

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export const actions: Actions = {
	launch: async ({ request, locals }) => {
		const form = await request.formData();
		const unitId = parseInt(str(form.get("unitId")), 10) || undefined;
		const regionId = parseInt(str(form.get("regionId")), 10) || undefined;
		const kind = str(form.get("kind"));
		if (!unitId || !regionId || !isCommandoMission(kind)) {
			return fail(400, { error: "Pick a team, a mission and a target." });
		}
		try {
			const result = await launchMission(db, { userId: locals.account!.id, unitId, kind, regionId });
			return { outcome: result };
		} catch (err) {
			if (err instanceof CommandoError) return fail(400, { error: err.message });
			throw err;
		}
	}
};

import type { PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import { regions } from "#lib/server/schema.js";
import { eq } from "drizzle-orm";
import { convoyAuthority, convoyLedger } from "#lib/server/services/military/convoys.js";
import { regionSupply } from "#lib/server/services/military/logistics.js";
import { getRegionName, regionCoatUrl } from "#lib/utils/formatting.js";

export const load: PageServerLoad = async ({ locals }) => {
	try {
		const account = locals.account!;
		const now = new Date();
		const authority = await convoyAuthority(db, account.id);
		const stateId = authority?.stateId ?? null;
		if (!stateId) {
			return { authority: null, stateId: null, regions: [], convoys: [], summary: null };
		}

		const stateRegions = await db
			.select({
				id: regions.id,
				stateId: regions.stateId,
				terrain: regions.terrain,
				infrastructure: regions.infrastructure
			})
			.from(regions)
			.where(eq(regions.stateId, stateId));

		const snapshots = await Promise.all(stateRegions.map((r) => regionSupply(db, r.id, now)));
		const rows = snapshots
			.map((s) => {
				const r = stateRegions.find((x) => x.id === s.regionId)!;
				return {
					id: r.id,
					name: getRegionName(r.id),
					coat: regionCoatUrl(r.id),
					terrain: r.terrain ?? "plains",
					infrastructure: r.infrastructure ?? 0,
					capacity: s.capacity,
					demand: s.demand,
					disruption: s.disruption,
					blockadeStrength: s.blockadeStrength,
					factor: s.factor,
					reasons: s.reasons,
					routes: s.routes,
					hub: s.hub
				};
			})
			.sort((a, b) => a.factor - b.factor || b.demand - a.demand);

		const convoys = (await convoyLedger(db, stateId, 20)).map((c) => ({
			id: c.id,
			originRegionId: c.originRegionId,
			targetRegionId: c.targetRegionId,
			cargo: c.cargo,
			outcome: c.outcome,
			interceptionChance: c.interceptionChance,
			travelHours: c.travelHours,
			cost: c.cost,
			createdAt: c.createdAt.toISOString()
		}));

		const totalDemand = rows.reduce((s, r) => s + r.demand, 0);
		const avgFactor = rows.length ? rows.reduce((s, r) => s + r.factor, 0) / rows.length : 1;
		const vulnerable = rows.filter((r) => r.factor < 0.75).length;
		const seaLift = rows.filter((r) => r.routes.seaCapacity > 0).length;

		return {
			authority: { stateId, role: authority.role },
			stateId,
			summary: { totalDemand, avgFactor, vulnerable, seaLift, regions: rows.length },
			regions: rows,
			convoys
		};
	} catch (e) {
		console.error("SUPPLY LOAD ERROR", e);
		throw e;
	}
};

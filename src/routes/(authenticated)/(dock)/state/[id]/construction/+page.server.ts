// src/routes/(authenticated)/(dock)/state/[id]/construction/+page.server.ts
import { error, fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import { eq, and, asc, inArray } from "drizzle-orm";
import { regions, states, stateBuildings, userProfiles } from "#lib/server/schema.js";
import { getRegionName } from "#lib/utils/formatting.js";
import { canProposeIn } from "#lib/server/services/politics/construction-access.js";
import { BUILDING_TEMPLATES, isBuildingType } from "#lib/config/index.js";
import { completePendingConstructions } from "#lib/server/services/politics/construction.service.js";
import {
	HousingError,
	housingSummary,
	rentAuthority,
	setRent as setRentPolicy
} from "#lib/server/services/economy/housing.js";

export const load: PageServerLoad = async ({ params, locals }) => {
	const stateId = parseInt(params.id);

	const state = await db.query.states.findFirst({
		where: eq(states.id, stateId)
	});

	if (!state) {
		throw error(404, "State not found");
	}

	// Flip anything whose construction time has already elapsed before we
	// read the list below, so it shows up as completed rather than pending.
	await completePendingConstructions(db, { stateId });

	const pending = await db.query.stateBuildings.findMany({
		where: and(eq(stateBuildings.stateId, stateId), eq(stateBuildings.isUnderConstruction, true)),
		orderBy: asc(stateBuildings.constructionCompletesAt)
	});

	const regionRows = await db
		.select({
			id: regions.id,
			infrastructure: regions.infrastructure,
			education: regions.education,
			hospitals: regions.hospitals,
			economy: regions.economy,
			fortifications: regions.fortifications,
			radar: regions.radar,
			grid: regions.grid,
			storage: regions.storage,
			connectivity: regions.connectivity,
			housing: regions.housing,
			airbase: regions.airbase
		})
		.from(regions)
		.where(eq(regions.stateId, stateId))
		.orderBy(asc(regions.id));

	const builderIds = [...new Set(pending.map((b) => b.builtBy))];
	const builders = builderIds.length
		? await db.query.userProfiles.findMany({
				where: inArray(userProfiles.accountId, builderIds)
			})
		: [];
	const builderNameByAccountId = new Map(builders.map((b) => [b.accountId, b.name]));

	const levelOf = new Map(regionRows.map((r) => [r.id, r]));
	const pendingConstructions = pending.map((building) => ({
		toLevel: isBuildingType(building.buildingType)
			? (levelOf.get(building.regionId)?.[BUILDING_TEMPLATES[building.buildingType].stat] ?? 0) + 1
			: undefined,
		id: building.id,
		name: building.name,
		type: building.buildingType,
		regionId: building.regionId,
		regionName: getRegionName(building.regionId),
		builtByName: builderNameByAccountId.get(building.builtBy) ?? "Unknown",
		startedAt: building.constructionStartedAt,
		completesAt: building.constructionCompletesAt
	}));

	return {
		state: { id: state.id, name: state.name },
		canPropose: await canProposeIn(db, locals.account!.id, stateId),
		canSetRent: await rentAuthority(db, locals.account!.id, stateId),
		housing: await housingSummary(db, stateId, locals.account!.id),
		pendingConstructions,
		regions: regionRows.map((r) => ({ ...r, name: getRegionName(r.id) }))
	};
};

export const actions: Actions = {
	setRent: async ({ request, locals, params }) => {
		const account = locals.account!;
		const stateId = parseInt(params.id);
		if (!(await rentAuthority(db, account.id, stateId)))
			return fail(403, { error: "Only the president or economy minister can set the rent." });
		const rent = Number((await request.formData()).get("rent"));
		try {
			const value = await setRentPolicy(db, stateId, rent);
			return { success: true, message: `Rent set to ${value} per household per day.` };
		} catch (e) {
			return fail(400, { error: e instanceof HousingError ? e.message : "Could not set the rent." });
		}
	}
};

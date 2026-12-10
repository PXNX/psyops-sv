// The energy desk: site new plants, read the regional grid and set the
// refined-fuel policy. All rules live in config/services; this file only
// checks authority, assembles the view and forwards the two forms.
import { error, fail } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import { powerPlants, regions, stateResourceInventory, stateTreasury, states } from "#lib/server/schema.js";
import {
	BATTERY_PARK,
	GRID_CENTRALIZATION,
	PLANT_CONSTRUCTION,
	PLANT_GRID_REQUIRED,
	POWER_PLANT_TYPES,
	POWER_PLANTS,
	POWER_TRADE,
	effectiveStorage,
	gridAttackExposure,
	gridBuildCostFactor,
	gridCentralization,
	gridEfficiency,
	gridUpgradeCost,
	importedPartsCost,
	plantOutput,
	plantSiting,
	regionTerrain,
	sitingProblems,
	type PowerPlantType
} from "#lib/config/index.js";
import { getRegionName } from "#lib/utils/formatting.js";
import {
	buildBatteryPark,
	completePendingPlants,
	EnergyError,
	energyAuthority,
	ensureEnergyRow,
	regionalPower,
	setFuelShares,
	setPowerTrade,
	startPlantConstruction,
	upgradeGridCentralization
} from "#lib/server/services/economy/energy.js";
import { blockadeEffectsOn } from "#lib/server/services/military/naval.js";
import { gridDegradation } from "#lib/server/services/military/state-effects.js";
import { stateSeries } from "#lib/server/services/snapshot-history.js";

export const load: PageServerLoad = async ({ params, locals }) => {
	const account = locals.account!;
	const stateId = parseInt(params.id);
	const authority = await energyAuthority(db, account.id);
	if (!authority || authority.stateId !== stateId)
		error(403, "Only the president or economy minister can run the energy desk.");

	const [state] = await db.select().from(states).where(eq(states.id, stateId)).limit(1);
	if (!state) error(404, "State not found");

	// A visit also matures any plant whose construction time has elapsed.
	await completePendingPlants(db, { stateId });

	const regionRows = await db.select().from(regions).where(eq(regions.stateId, stateId));
	const [treasury] = await db.select().from(stateTreasury).where(eq(stateTreasury.stateId, stateId)).limit(1);
	const [energy, resources, plants, blockade] = await Promise.all([
		ensureEnergyRow(db, stateId),
		db.select().from(stateResourceInventory).where(eq(stateResourceInventory.stateId, stateId)),
		db.select().from(powerPlants).where(eq(powerPlants.stateId, stateId)),
		blockadeEffectsOn(db, stateId)
	]);
	const stockpile = Object.fromEntries(resources.map((r) => [r.resourceType, r.quantity]));
	const blockaded = blockade.tradeFactor < 1;
	const balance = Number(treasury?.balance ?? 0);
	const regional = await regionalPower(db, stateId);
	const regionalById = new Map(regional.regions.map((r) => [r.id, r]));
	const gridSpec = gridCentralization(energy.gridCentralization);

	const regionViews = regionRows.map((r) => {
		// The shared deterministic derivation covers the 1,038 map regions,
		// which are seeded with coordinates but no explicit ground cover.
		const siteTerrain = regionTerrain({ id: r.id, terrain: r.terrain, infrastructure: r.infrastructure });
		const site = {
			latitude: Number(r.latitude),
			terrain: siteTerrain,
			grid: r.grid ?? 0,
			storage: effectiveStorage(r)
		};
		const previews = POWER_PLANT_TYPES.map((type) => {
			const recipe = PLANT_CONSTRUCTION[type];
			const partsCost = Math.round(
				importedPartsCost(type, blockaded) * gridBuildCostFactor(energy.gridCentralization)
			);
			const problems = sitingProblems(type, site);
			if (balance < partsCost) problems.push(`Treasury short by ${(partsCost - balance).toLocaleString()}.`);
			for (const [resource, units] of Object.entries(recipe.domestic)) {
				if ((stockpile[resource] ?? 0) < (units ?? 0))
					problems.push(`${(units ?? 0) - (stockpile[resource] ?? 0)} more ${resource} needed.`);
			}
			return {
				type,
				label: POWER_PLANTS[type].label,
				icon: POWER_PLANTS[type].icon,
				output: plantOutput(type, site),
				factor: plantSiting(type, site).factor,
				notes: plantSiting(type, site).notes,
				days: recipe.days,
				partsCost,
				gridRequired: PLANT_GRID_REQUIRED[type],
				problems
			};
		});
		return {
			id: r.id,
			name: getRegionName(r.id),
			latitude: Number(r.latitude),
			terrain: siteTerrain,
			grid: r.grid ?? 0,
			storage: r.storage ?? 0,
			batteryParks: r.batteryParks ?? 0,
			generation: regionalById.get(r.id)?.generation ?? 0,
			demand: regionalById.get(r.id)?.demand ?? 0,
			served: Math.round(regionalById.get(r.id)?.pooled.local ?? 0),
			imported: Math.round(regionalById.get(r.id)?.pooled.imported ?? 0),
			shortage: Math.round(regionalById.get(r.id)?.pooled.shortage ?? 0),
			previews
		};
	});

	const regionById = new Map(regionRows.map((r) => [r.id, r]));
	const history = await stateSeries(stateId, 90);
	return {
		history,
		state: { id: state.id, name: state.name },
		role: authority.role,
		blockaded,
		treasury: balance,
		energy: {
			totalProduction: energy.totalProduction,
			usedProduction: energy.usedProduction,
			civilianShare: energy.civilianShare,
			militaryShare: energy.militaryShare,
			exportShare: energy.exportShare,
			civilianFuel: energy.civilianFuel,
			militaryFuel: energy.militaryFuel,
			exportedFuel: energy.exportedFuel,
			fuelFactor: energy.fuelFactor,
			maintenanceFactor: energy.maintenanceFactor,
			gridCentralization: energy.gridCentralization,
			gridLabel: gridSpec.label,
			gridTransfer: gridSpec.transferPerRegion,
			gridLoss: gridSpec.loss,
			gridEfficiency: gridEfficiency(energy.gridCentralization),
			gridAttackExposure: gridAttackExposure(energy.gridCentralization),
			gridAttack: await gridDegradation(db, stateId),
			nextGridCost: gridUpgradeCost(energy.gridCentralization),
			powerTrade: energy.powerTrade,
			importedPower: energy.importedPower,
			exportedPower: energy.exportedPower,
			lastEnergyTickAt: energy.lastEnergyTickAt
		},
		gridLevels: GRID_CENTRALIZATION,
		batteryPark: BATTERY_PARK,
		powerPrices: POWER_TRADE,
		regional: {
			generation: Math.round(regional.pooled.generation),
			served: Math.round(regional.pooled.served),
			shortage: Math.round(regional.pooled.shortage),
			transferred: Math.round(regional.pooled.transferred),
			loss: Math.round(regional.pooled.loss),
			curtailed: Math.round(regional.pooled.curtailed)
		},
		regions: regionViews,
		plants: plants.map((p) => ({
			id: p.id,
			name: p.name,
			plantType: p.plantType,
			label: POWER_PLANTS[p.plantType]?.label ?? p.plantType,
			icon: POWER_PLANTS[p.plantType]?.icon ?? "⚡",
			output: p.powerOutput,
			regionId: p.regionId,
			regionName: p.regionId ? getRegionName(p.regionId) : null,
			underConstruction: p.isUnderConstruction,
			operational: p.isOperational,
			completesAt: p.constructionCompletesAt
		})),
		resources: resources.map((r) => ({ resourceType: r.resourceType, quantity: r.quantity })),
		siteCount: regionById.size
	};
};

export const actions: Actions = {
	buildPlant: async ({ request, locals, params }) => {
		const account = locals.account!;
		const stateId = parseInt(params.id);
		const authority = await energyAuthority(db, account.id);
		if (!authority || authority.stateId !== stateId) return fail(403, { error: "Not authorised." });

		const form = await request.formData();
		const regionId = Number(form.get("regionId"));
		const plantType = String(form.get("plantType")) as PowerPlantType;
		const name = String(form.get("name") ?? "");
		if (!POWER_PLANT_TYPES.includes(plantType)) return fail(400, { error: "Unknown plant type." });

		try {
			const result = await startPlantConstruction(
				db,
				{ stateId, regionId, plantType, name, builtBy: account.id },
				new Date()
			);
			return { success: true, message: `${name.trim()} is under construction (~${result.output} MW when finished).` };
		} catch (e) {
			return fail(400, { error: e instanceof EnergyError ? e.message : "Could not start construction." });
		}
	},

	upgradeGrid: async ({ locals, params }) => {
		const account = locals.account!;
		const stateId = parseInt(params.id);
		const authority = await energyAuthority(db, account.id);
		if (!authority || authority.stateId !== stateId) return fail(403, { error: "Not authorised." });
		try {
			const result = await upgradeGridCentralization(db, stateId, account.id);
			return { success: true, message: `Grid upgraded to ${gridCentralization(result.level).label}.` };
		} catch (e) {
			return fail(400, { error: e instanceof EnergyError ? e.message : "Could not upgrade the grid." });
		}
	},

	buildBattery: async ({ request, locals, params }) => {
		const account = locals.account!;
		const stateId = parseInt(params.id);
		const authority = await energyAuthority(db, account.id);
		if (!authority || authority.stateId !== stateId) return fail(403, { error: "Not authorised." });
		const regionId = Number((await request.formData()).get("regionId"));
		try {
			const result = await buildBatteryPark(db, { stateId, regionId, builtBy: account.id });
			return { success: true, message: `Battery park built (${result.parks} in that region).` };
		} catch (e) {
			return fail(400, { error: e instanceof EnergyError ? e.message : "Could not build the battery park." });
		}
	},

	toggleTrade: async ({ request, locals, params }) => {
		const account = locals.account!;
		const stateId = parseInt(params.id);
		const authority = await energyAuthority(db, account.id);
		if (!authority || authority.stateId !== stateId) return fail(403, { error: "Not authorised." });
		const enabled = String((await request.formData()).get("enabled") ?? "") === "true";
		await setPowerTrade(db, stateId, enabled);
		return { success: true, message: enabled ? "Electricity trade enabled." : "Electricity trade disabled." };
	},

	setPolicy: async ({ request, locals, params }) => {
		const account = locals.account!;
		const stateId = parseInt(params.id);
		const authority = await energyAuthority(db, account.id);
		if (!authority || authority.stateId !== stateId) return fail(403, { error: "Not authorised." });

		const form = await request.formData();
		const shares = {
			civilian: Number(form.get("civilian")),
			military: Number(form.get("military")),
			export: Number(form.get("export"))
		};
		try {
			await setFuelShares(db, stateId, shares);
			return { success: true, message: "Refined-fuel policy updated." };
		} catch (e) {
			return fail(400, { error: e instanceof EnergyError ? e.message : "Could not change the policy." });
		}
	}
};

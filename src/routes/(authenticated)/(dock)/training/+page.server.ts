// src/routes/(authenticated)/(dock)/training/+page.server.ts
import { fail, redirect } from "@sveltejs/kit";
import type { PageServerLoad, Actions } from "./$types";

import {
	militaryUnits,
	resourceInventory,
	productInventory,
	userWallets,
	residences,
	states,
	regions,
	blocs,
	militaryUnitTypeEnum,
	userTravels,
	battles,
	battleParticipants
} from "#lib/server/schema.js";
import { eq, and, ne, sql } from "drizzle-orm";
import { db } from "#lib/server/db.js";
import {
	MILITARY_UNIT_TEMPLATES,
	type MilitaryUnitTemplate,
	EXERCISE_CONFIG,
	SUSTAINMENT,
	REINFORCE,
	calculateExerciseExperienceGain,
	recoveryGain,
	aircraftOf,
	adjustUnitIndustry,
	militaryIndustryGate,
	EMPTY_MILITARY_INDUSTRY
} from "#lib/config/index.js";
import { manpowerCheck, regionManpower, reserveManpower } from "#lib/server/services/military/manpower.js";
import { SustainmentError, reinforceUnit } from "#lib/server/services/military/sustainment.js";
import { UpgradeError, upgradeUnit } from "#lib/server/services/military/upgrades.js";
import { fleetLoad, fleetActions } from "#lib/server/services/military/fleet-page.js";
import { stationFor } from "#lib/server/services/military/airbases.js";
import { SEA_UNIT_ORDER_HINT, isDrillYardUnit } from "#lib/server/services/military/recruitment.js";
import { commandoStatus } from "#lib/server/services/military/special-forces.js";
import { commanderActions, commanderPageLoad } from "#lib/server/services/military/commander-page.js";
import { stateMilitaryIndustry } from "#lib/server/services/military/military-industry.js";
import { recordActivity } from "#lib/server/service/aide.js";

type ResourceType =
	| "iron"
	| "copper"
	| "steel"
	| "gunpowder"
	| "wood"
	| "coal"
	| "oil"
	| "gas"
	| "uranium"
	| "rare_earth"
	| "silicon"
	| "fuel"
	| "enriched_uranium";
type ProductType =
	| "rifles"
	| "ammunition"
	| "artillery"
	| "vehicles"
	| "explosives"
	| "chips"
	| "electronics"
	| "machine_tools"
	| "fab_equipment";

// Standardized unit names - no NATO variety, just consistent naming
const unitTypeNames: Record<string, string> = {
	air_defence: "Air Defence Battalion",
	armor: "Armored Battalion",
	mechanized: "Mechanized Battalion",
	artillery: "Artillery Battalion",
	infantry: "Infantry Battalion",
	marine: "Marine Battalion",
	paratrooper: "Paratrooper Battalion",
	mountaineer: "Mountaineer Battalion",
	commando: "Kommandoeinheit",
	bomber_squadron: "Bomber Squadron",
	fighter_squadron: "Fighter Squadron",
	frigate: "Frigate",
	submarine: "Submarine",
	carrier: "Aircraft Carrier",
	landing_ship: "Landing Ship"
};

function generateUnitName(unitType: string, existingUnits: any[]): string {
	const baseName = unitTypeNames[unitType] || "Battalion";

	const usedNumbers = existingUnits
		.filter((u) => u.unitType === unitType)
		.map((u) => {
			const match = u.name.match(/^(\d+)(st|nd|rd|th)/);
			return match ? parseInt(match[1]) : 0;
		});

	let number = 1;
	while (usedNumbers.includes(number)) {
		number++;
	}

	const suffix = number === 1 ? "st" : number === 2 ? "nd" : number === 3 ? "rd" : "th";
	return `${number}${suffix} ${baseName}`;
}

async function getUserResidence(userId: string) {
	const [residence] = await db
		.select({
			regionId: residences.regionId,
			stateId: states.id,
			stateName: states.name,
			blocId: blocs.id,
			blocName: blocs.name,
			blocColor: blocs.color
		})
		.from(residences)
		.leftJoin(regions, eq(residences.regionId, regions.id))
		.leftJoin(states, eq(regions.stateId, states.id))
		.leftJoin(blocs, eq(states.blocId, blocs.id))
		.where(eq(residences.userId, userId))
		.limit(1);

	if (!residence) {
		throw redirect(303, "/welcome/region");
	}

	return residence;
}

async function getUserInventory(userId: string) {
	const [resources, products, [wallet]] = await Promise.all([
		db.select().from(resourceInventory).where(eq(resourceInventory.userId, userId)),
		db.select().from(productInventory).where(eq(productInventory.userId, userId)),
		db.select().from(userWallets).where(eq(userWallets.userId, userId)).limit(1)
	]);
	const resourceMap = Object.fromEntries(resources.map((r) => [r.resourceType, r.quantity]));
	const productMap = Object.fromEntries(products.map((p) => [p.productType, p.quantity]));

	return {
		currency: wallet?.balance || 0,
		resources: resourceMap,
		products: productMap
	};
}

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;

	// All lookups are independent; getUserResidence still redirects if there is no residence
	const [residence, inventory, activeTravel, units, navy, officerData, deployedRows, contestedRows] = await Promise.all(
		[
			getUserResidence(account.id),
			getUserInventory(account.id),
			db.query.userTravels.findFirst({
				where: and(eq(userTravels.userId, account.id), eq(userTravels.status, "in_progress"))
			}),
			db
				.select({
					id: militaryUnits.id,
					name: militaryUnits.name,
					unitType: militaryUnits.unitType,
					groupId: militaryUnits.groupId,
					stateId: militaryUnits.stateId,
					regionId: militaryUnits.regionId,
					regionStateId: regions.stateId,
					organization: militaryUnits.organization,
					health: militaryUnits.health,
					supplyLevel: militaryUnits.supplyLevel,
					fuel: militaryUnits.fuel,
					experience: militaryUnits.experience,
					isTraining: militaryUnits.isTraining,
					trainingStartedAt: militaryUnits.trainingStartedAt,
					trainingCompletesAt: militaryUnits.trainingCompletesAt,
					isExercising: militaryUnits.isExercising,
					exerciseStartedAt: militaryUnits.exerciseStartedAt,
					exerciseCompletesAt: militaryUnits.exerciseCompletesAt,
					createdAt: militaryUnits.createdAt
				})
				.from(militaryUnits)
				.leftJoin(regions, eq(militaryUnits.regionId, regions.id))
				.where(eq(militaryUnits.ownerId, account.id))
				.orderBy(militaryUnits.createdAt),
			fleetLoad(account.id),
			commanderPageLoad(account.id).catch(() => ({
				officers: [],
				trainings: [],
				groups: [],
				units: [],
				formationTemplates: []
			})),
			// Units deployed in a battle that has not ended do not rest.
			db
				.select({ unitId: battleParticipants.unitId })
				.from(battleParticipants)
				.innerJoin(battles, eq(battleParticipants.battleId, battles.id))
				.innerJoin(militaryUnits, eq(battleParticipants.unitId, militaryUnits.id))
				.where(and(eq(militaryUnits.ownerId, account.id), ne(battles.phase, "ended"))),
			// Regions where a battle is still running: their garrisons are under attack.
			db.select({ regionId: battles.regionId }).from(battles).where(ne(battles.phase, "ended"))
		]
	);

	const deployed = new Set(deployedRows.map((row) => row.unitId));
	const contested = new Set(contestedRows.map((row) => row.regionId));
	const roster = units.map((unit) => ({
		...unit,
		inBattle: deployed.has(unit.id),
		underAttack: contested.has(unit.regionId),
		// What the next sustainment tick restores, or null while the unit cannot rest.
		recovery:
			!unit.isTraining && !unit.isExercising && !deployed.has(unit.id) && !contested.has(unit.regionId)
				? recoveryGain(unit, {
						hours: SUSTAINMENT.TICK_HOURS,
						foreign: unit.regionStateId !== unit.stateId
					})
				: null
	}));

	const isIndependentRegion = !residence.stateId;
	const isTraveling = !!activeTravel;
	// These three only depend on the residence, so fetch them together
	// instead of as three sequential round trips.
	const [availableManpower, commando, militaryIndustry] = await Promise.all([
		regionManpower(db, residence.regionId),
		// The Kommandoeinheit is capped state-wide and needs a war; the
		// recruitment office shows why, and the train action checks it again.
		residence.stateId ? commandoStatus(db, residence.stateId) : null,
		// Every factory in the state's regions counts, whoever owns it. The
		// office shows the bonus and the gates; the action enforces them again.
		residence.stateId ? stateMilitaryIndustry(db, residence.stateId) : EMPTY_MILITARY_INDUSTRY
	]);

	return {
		// The fleet console used to be its own page; it is now the Navy tab.
		navy,
		officers: officerData.officers,
		commanderTrainings: officerData.trainings,
		unitGroups: officerData.groups,
		officerUnits: officerData.units,
		formationTemplates: officerData.formationTemplates,
		units: roster,
		templates: MILITARY_UNIT_TEMPLATES,
		availableManpower,
		exerciseConfig: EXERCISE_CONFIG,
		residence: {
			regionId: residence.regionId,
			stateId: residence.stateId,
			stateName: residence.stateName,
			bloc: residence.blocId
				? {
						id: residence.blocId,
						name: residence.blocName,
						color: residence.blocColor
					}
				: null
		},
		inventory,
		isIndependentRegion,
		isTraveling,
		commando,
		militaryIndustry
	};
};

// Equipment worn out during an exercise costs a fraction of the unit's build cost.
type EquipmentCost = {
	currencyCost: number;
	ironCost: number;
	steelCost: number;
	gunpowderCost: number;
	riflesCost: number;
	ammunitionCost: number;
	artilleryCost: number;
	vehiclesCost: number;
	explosivesCost: number;
};

function getExerciseEquipmentCost(template: MilitaryUnitTemplate): EquipmentCost {
	const factor = EXERCISE_CONFIG.EQUIPMENT_COST_FACTOR;
	const scale = (value: number | undefined) => Math.floor((value ?? 0) * factor);
	return {
		currencyCost: scale(template.currencyCost),
		ironCost: scale(template.ironCost),
		steelCost: scale(template.steelCost),
		gunpowderCost: scale(template.gunpowderCost),
		riflesCost: scale(template.riflesCost),
		ammunitionCost: scale(template.ammunitionCost),
		artilleryCost: scale(template.artilleryCost),
		vehiclesCost: scale(template.vehiclesCost),
		explosivesCost: scale(template.explosivesCost)
	};
}

async function checkResourceAvailability(userId: string, template: MilitaryUnitTemplate) {
	const [wallet] = await db.select().from(userWallets).where(eq(userWallets.userId, userId)).limit(1);

	if (!wallet || wallet.balance < template.currencyCost) {
		return { valid: false, error: "Insufficient currency" };
	}

	const resourceChecks = [
		{
			type: "iron" as ResourceType,
			required: template.ironCost,
			table: resourceInventory,
			typeCol: resourceInventory.resourceType
		},
		{
			type: "steel" as ResourceType,
			required: template.steelCost,
			table: resourceInventory,
			typeCol: resourceInventory.resourceType
		},
		{
			type: "gunpowder" as ResourceType,
			required: template.gunpowderCost,
			table: resourceInventory,
			typeCol: resourceInventory.resourceType
		}
	];

	const productChecks = [
		{
			type: "rifles" as ProductType,
			required: template.riflesCost,
			table: productInventory,
			typeCol: productInventory.productType
		},
		{
			type: "ammunition" as ProductType,
			required: template.ammunitionCost,
			table: productInventory,
			typeCol: productInventory.productType
		},
		{
			type: "artillery" as ProductType,
			required: template.artilleryCost,
			table: productInventory,
			typeCol: productInventory.productType
		},
		{
			type: "vehicles" as ProductType,
			required: template.vehiclesCost,
			table: productInventory,
			typeCol: productInventory.productType
		},
		{
			type: "explosives" as ProductType,
			required: template.explosivesCost,
			table: productInventory,
			typeCol: productInventory.productType
		}
	];

	for (const { type, required, table, typeCol } of [...resourceChecks, ...productChecks]) {
		if (required === 0) continue;

		const [item] = await db
			.select()
			.from(table)
			.where(and(eq(table.userId, userId), eq(typeCol, type)))
			.limit(1);

		if (required && (!item || item.quantity < required)) {
			return { valid: false, error: `Insufficient ${type}` };
		}
	}

	return { valid: true };
}

async function deductResources(
	tx: any,
	userId: string,
	template: {
		currencyCost: number;
		ironCost?: number;
		steelCost?: number;
		gunpowderCost?: number;
		riflesCost?: number;
		ammunitionCost?: number;
		artilleryCost?: number;
		vehiclesCost?: number;
		explosivesCost?: number;
	}
) {
	// Deduct currency
	await tx
		.update(userWallets)
		.set({
			balance: sql`${userWallets.balance} - ${template.currencyCost}`,
			updatedAt: new Date()
		})
		.where(eq(userWallets.userId, userId));

	// Deduct resources (typed like the availability checks above so the
	// mixed resource/product inventory tables stay discriminated)
	const deductions = [
		{
			table: resourceInventory,
			type: "iron" as ResourceType,
			amount: template.ironCost,
			typeCol: resourceInventory.resourceType
		},
		{
			table: resourceInventory,
			type: "steel" as ResourceType,
			amount: template.steelCost,
			typeCol: resourceInventory.resourceType
		},
		{
			table: resourceInventory,
			type: "gunpowder" as ResourceType,
			amount: template.gunpowderCost,
			typeCol: resourceInventory.resourceType
		},
		{
			table: productInventory,
			type: "rifles" as ProductType,
			amount: template.riflesCost,
			typeCol: productInventory.productType
		},
		{
			table: productInventory,
			type: "ammunition" as ProductType,
			amount: template.ammunitionCost,
			typeCol: productInventory.productType
		},
		{
			table: productInventory,
			type: "artillery" as ProductType,
			amount: template.artilleryCost,
			typeCol: productInventory.productType
		},
		{
			table: productInventory,
			type: "vehicles" as ProductType,
			amount: template.vehiclesCost,
			typeCol: productInventory.productType
		},
		{
			table: productInventory,
			type: "explosives" as ProductType,
			amount: template.explosivesCost,
			typeCol: productInventory.productType
		}
	];

	for (const { table, type, amount, typeCol } of deductions) {
		if (!amount) continue;

		await tx
			.update(table)
			.set({
				quantity: sql`${table.quantity} - ${amount}`,
				updatedAt: new Date()
			})
			.where(and(eq(table.userId, userId), eq(typeCol, type)));
	}
}

/** Shared by the single-unit and the selected-units exercise actions. */
async function beginExercise(
	accountId: string,
	unitId: number
): Promise<{ success: boolean; error?: string; message?: string }> {
	const [unit] = await db
		.select()
		.from(militaryUnits)
		.where(and(eq(militaryUnits.id, unitId), eq(militaryUnits.ownerId, accountId)))
		.limit(1);

	if (!unit) return { success: false, error: `Unit #${unitId} not found` };
	if (unit.isTraining) return { success: false, error: `${unit.name} is still training` };
	if (unit.isExercising) return { success: false, error: `${unit.name} is already exercising` };
	if (unit.organization < EXERCISE_CONFIG.MIN_ORG_TO_START) {
		return { success: false, error: `${unit.name} needs at least ${EXERCISE_CONFIG.MIN_ORG_TO_START}% organization` };
	}

	// Units deployed in an ongoing battle cannot exercise.
	const activeParticipation = await db
		.select({ id: battleParticipants.id })
		.from(battleParticipants)
		.innerJoin(battles, eq(battleParticipants.battleId, battles.id))
		.where(and(eq(battleParticipants.unitId, unitId), sql`${battles.phase} != 'ended'`))
		.limit(1);
	if (activeParticipation.length > 0) return { success: false, error: `${unit.name} is deployed in an active battle` };

	const template = MILITARY_UNIT_TEMPLATES[unit.unitType];
	const equipmentCost = getExerciseEquipmentCost(template);
	const availability = await checkResourceAvailability(accountId, equipmentCost as unknown as MilitaryUnitTemplate);
	if (!availability.valid) {
		return { success: false, error: `Cannot replace exercise equipment for ${unit.name}: ${availability.error}` };
	}

	try {
		await db.transaction(async (tx) => {
			await deductResources(tx, accountId, equipmentCost);
			const exerciseStartedAt = new Date();
			const exerciseCompletesAt = new Date(exerciseStartedAt.getTime() + EXERCISE_CONFIG.DURATION_HOURS * 3600000);
			await tx
				.update(militaryUnits)
				.set({ isExercising: true, exerciseStartedAt, exerciseCompletesAt, updatedAt: new Date() })
				.where(eq(militaryUnits.id, unitId));
		});
		return { success: true, message: `${unit.name} sent to exercises` };
	} catch (e) {
		console.error("Start exercise error:", e);
		return { success: false, error: `Failed to start exercises for ${unit.name}` };
	}
}

export const actions: Actions = {
	// Fleet orders are issued from the Navy tab of this page.
	...fleetActions,
	...commanderActions,
	train: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const unitType = formData.get("unitType") as (typeof militaryUnitTypeEnum.enumValues)[number];

		if (!unitType) {
			return fail(400, { error: "Missing unitType" });
		}

		const residence = await getUserResidence(account.id);

		if (!residence.stateId) {
			return fail(400, {
				error:
					"You live in an independent region. Join or create a state through a political party before training military units."
			});
		}
		// Captured post-guard so the transaction closure below keeps the
		// narrowed (non-null) type for the NOT NULL state_id column.
		const stateId = residence.stateId;

		const activeTravel = await db.query.userTravels.findFirst({
			where: and(eq(userTravels.userId, account.id), eq(userTravels.status, "in_progress"))
		});
		if (activeTravel) {
			return fail(400, { error: "You cannot train units while traveling." });
		}

		const template = MILITARY_UNIT_TEMPLATES[unitType];

		if (!template) {
			return fail(404, { error: "Template not found" });
		}

		// Sea units are ships: they are ordered at a dock from the Navy console,
		// never recruited in the drill yard (the Navy tab hides Recruitment).
		if (!isDrillYardUnit(template)) {
			return fail(400, { error: SEA_UNIT_ORDER_HINT });
		}

		// The Kommandoeinheit is capped state-wide and only raised in wartime.
		// Enforced here, not only by the disabled button in the office.
		if (template.unitType === "commando") {
			const status = await commandoStatus(db, residence.stateId);
			if (!status.allowed) return fail(400, { error: status.reason ?? "Cannot raise a Kommandoeinheit." });
		}

		// The heaviest formations need the matching military plant in the state;
		// a plant also discounts the equipment and shortens the drill.
		const militaryIndustry = await stateMilitaryIndustry(db, residence.stateId);
		const industryGate = militaryIndustryGate(template.unitType, militaryIndustry);
		if (!industryGate.allowed) return fail(400, { error: industryGate.reason });
		const adjusted = adjustUnitIndustry(template, militaryIndustry);

		// Check if user can afford the unit
		const availabilityCheck = await checkResourceAvailability(account.id, adjusted.template);
		if (!availabilityCheck.valid) {
			return fail(400, { error: availabilityCheck.error });
		}

		// Recruiting also costs civilians: the region must have enough people
		// above the population floor to spare for a new unit.
		const manpower = await manpowerCheck(db, residence.regionId, unitType);
		if (!manpower.enough) {
			return fail(400, {
				error: `Not enough civilians to recruit this unit. It needs ${manpower.cost.toLocaleString()} people; the region has ${manpower.available.toLocaleString()} spare.`
			});
		}

		// Squadrons are stationed at an airbase: this region's, else the state's nearest.
		let regionId = residence.regionId;
		if (aircraftOf(template.unitType)) {
			const station = await stationFor(db, residence.stateId, residence.regionId);
			if (station === null)
				return fail(400, {
					error: "Your state has no airbase. Parliament has to enact one by law before squadrons can be raised."
				});
			regionId = station;
		}

		// Get existing units for name generation
		const existingUnits = await db.select().from(militaryUnits).where(eq(militaryUnits.ownerId, account.id));
		const unitName = generateUnitName(template.unitType, existingUnits);

		try {
			await db.transaction(async (tx) => {
				await deductResources(tx, account.id, adjusted.template);
				await reserveManpower(tx, residence.regionId, manpower.cost);

				const trainingStartedAt = new Date();
				const trainingCompletesAt = new Date(trainingStartedAt.getTime() + adjusted.timeHours * 3600000);

				await tx.insert(militaryUnits).values({
					name: unitName,
					ownerId: account.id,
					stateId,
					regionId,
					unitType: template.unitType,
					organization: 100,
					health: 100,
					supplyLevel: 100,
					isTraining: true,
					trainingStartedAt,
					trainingCompletesAt
				});
			});

			await recordActivity(account.id, "training", `Started training the ${unitName}.`, db);
			return { success: true, message: `Training started for ${unitName}!` };
		} catch (e) {
			console.error("Training error:", e);
			return fail(500, { error: "Failed to start training" });
		}
	},

	completeTraining: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const unitId = parseInt(formData.get("unitId") as string);

		if (!unitId) {
			return fail(400, { error: "Missing unit ID" });
		}

		const [unit] = await db
			.select()
			.from(militaryUnits)
			.where(and(eq(militaryUnits.id, unitId), eq(militaryUnits.ownerId, account.id)))
			.limit(1);

		if (!unit) {
			return fail(404, { error: "Unit not found" });
		}

		if (!unit.isTraining) {
			return fail(400, { error: "Unit is not training" });
		}

		if (unit.trainingCompletesAt && unit.trainingCompletesAt > new Date()) {
			return fail(400, { error: "Training not yet complete" });
		}

		await db
			.update(militaryUnits)
			.set({
				isTraining: false,
				trainingStartedAt: null,
				trainingCompletesAt: null,
				updatedAt: new Date()
			})
			.where(eq(militaryUnits.id, unitId));

		return { success: true, message: "Training completed!" };
	},

	startExercise: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const unitId = parseInt(formData.get("unitId") as string);
		if (!unitId) return fail(400, { error: "Missing unit ID" });

		const result = await beginExercise(account.id, unitId);
		if (!result.success) return fail(400, { error: result.error });
		return { success: true, message: result.message };
	},

	bulkCompleteTraining: async ({ locals }) => {
		const account = locals.account!;
		const finished = await db
			.update(militaryUnits)
			.set({ isTraining: false, trainingStartedAt: null, trainingCompletesAt: null, updatedAt: new Date() })
			.where(
				and(
					eq(militaryUnits.ownerId, account.id),
					eq(militaryUnits.isTraining, true),
					sql`${militaryUnits.trainingCompletesAt} <= now()`
				)
			)
			.returning({ id: militaryUnits.id });
		if (!finished.length) return fail(400, { error: "No formations have finished training yet" });
		return {
			success: true,
			message: `${finished.length} formation${finished.length === 1 ? "" : "s"} passed out.`
		};
	},

	bulkExercise: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const ids = [...new Set(formData.getAll("unitIds").map(Number))].filter((id) => Number.isInteger(id) && id > 0);
		if (!ids.length) return fail(400, { error: "Select at least one formation" });

		let started = 0;
		const skipped: string[] = [];
		for (const id of ids) {
			const result = await beginExercise(account.id, id);
			if (result.success) started++;
			else skipped.push(result.error ?? `Unit #${id} skipped`);
		}
		if (!started) return fail(400, { error: skipped[0] ?? "No formations could exercise" });

		return {
			success: true,
			message: `${started} formation${started === 1 ? "" : "s"} sent to exercises${skipped.length ? `; ${skipped.length} skipped` : ""}.`
		};
	},

	reinforce: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const unitId = parseInt(formData.get("unitId") as string);
		if (!unitId) return fail(400, { error: "Missing unit ID" });

		try {
			const result = await reinforceUnit(db, account.id, unitId);
			return {
				success: true,
				message: `${result.unit.name} reinforced to ${REINFORCE.TARGET_HEALTH}% (+${result.cost.health} strength, ${
					result.payer === "owner" ? "paid from your wallet" : "paid from the treasury"
				}).`
			};
		} catch (e) {
			if (e instanceof SustainmentError) return fail(400, { error: e.message });
			throw e;
		}
	},

	modernizeUnit: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const unitId = parseInt(String(formData.get("unitId") ?? ""));
		const targetType = String(formData.get("targetType") ?? "");
		if (!unitId) return fail(400, { error: "Missing unit ID" });
		if (!targetType) return fail(400, { error: "Missing target unit type" });

		try {
			const result = await upgradeUnit(db, account.id, unitId, targetType);
			return {
				success: true,
				message: `${result.unit.name} modernized to ${targetType.replace(/_/g, " ")} (${
					result.payer === "owner" ? "paid from your wallet" : "paid from the treasury"
				}); retraining for ${result.cost.retrainingHours}h.`
			};
		} catch (e) {
			if (e instanceof UpgradeError) return fail(400, { error: e.message });
			throw e;
		}
	},

	bulkReinforce: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const ids = [...new Set(formData.getAll("unitIds").map(Number))].filter((id) => Number.isInteger(id) && id > 0);
		if (!ids.length) return fail(400, { error: "Select at least one formation" });

		let reinforced = 0;
		const skipped: string[] = [];
		for (const id of ids) {
			try {
				await reinforceUnit(db, account.id, id);
				reinforced++;
			} catch (e) {
				if (e instanceof SustainmentError) skipped.push(e.message);
				else throw e;
			}
		}
		if (!reinforced) return fail(400, { error: skipped[0] ?? "No formations could be reinforced" });

		return {
			success: true,
			message: `${reinforced} formation${reinforced === 1 ? "" : "s"} reinforced${skipped.length ? `; ${skipped.length} skipped` : ""}.`
		};
	},

	completeExercise: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const unitId = parseInt(formData.get("unitId") as string);

		if (!unitId) {
			return fail(400, { error: "Missing unit ID" });
		}

		const [unit] = await db
			.select()
			.from(militaryUnits)
			.where(and(eq(militaryUnits.id, unitId), eq(militaryUnits.ownerId, account.id)))
			.limit(1);

		if (!unit) {
			return fail(404, { error: "Unit not found" });
		}

		if (!unit.isExercising) {
			return fail(400, { error: "Unit is not exercising" });
		}

		if (unit.exerciseCompletesAt && unit.exerciseCompletesAt > new Date()) {
			return fail(400, { error: "Exercise not yet complete" });
		}

		const newExperience = calculateExerciseExperienceGain(unit.experience);

		await db
			.update(militaryUnits)
			.set({
				experience: newExperience,
				organization: Math.max(0, unit.organization - EXERCISE_CONFIG.ORG_COST),
				supplyLevel: Math.max(0, unit.supplyLevel - EXERCISE_CONFIG.SUPPLY_COST),
				isExercising: false,
				exerciseStartedAt: null,
				exerciseCompletesAt: null,
				updatedAt: new Date()
			})
			.where(eq(militaryUnits.id, unitId));

		return { success: true, message: "Exercise complete!" };
	},

	cancelExercise: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const unitId = parseInt(formData.get("unitId") as string);

		if (!unitId) {
			return fail(400, { error: "Missing unit ID" });
		}

		const [unit] = await db
			.select()
			.from(militaryUnits)
			.where(and(eq(militaryUnits.id, unitId), eq(militaryUnits.ownerId, account.id)))
			.limit(1);

		if (!unit) {
			return fail(404, { error: "Unit not found" });
		}

		if (!unit.isExercising) {
			return fail(400, { error: "Unit is not exercising" });
		}

		// Cancelling forfeits the experience but stops further organization/supply drain.
		// Equipment already spent to start the exercise is not refunded.
		await db
			.update(militaryUnits)
			.set({
				isExercising: false,
				exerciseStartedAt: null,
				exerciseCompletesAt: null,
				updatedAt: new Date()
			})
			.where(eq(militaryUnits.id, unitId));

		return { success: true, message: "Exercise cancelled" };
	},

	disbandUnit: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const unitId = parseInt(formData.get("unitId") as string);

		if (!unitId) {
			return fail(400, { error: "Missing unit ID" });
		}

		const [unit] = await db
			.select()
			.from(militaryUnits)
			.where(and(eq(militaryUnits.id, unitId), eq(militaryUnits.ownerId, account.id)))
			.limit(1);

		if (!unit) {
			return fail(404, { error: "Unit not found" });
		}

		await db.delete(militaryUnits).where(eq(militaryUnits.id, unitId));

		return { success: true, message: "Unit disbanded" };
	}
};

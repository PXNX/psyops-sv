// src/lib/server/services/military/upgrades.ts
// Modernizing a formation: re-equip an existing unit to a better template
// instead of disbanding it and raising a new one, so most of its experience,
// its name and its slot in a division or airgroup survive. The price is the
// template gap scaled by the unit's strength (military.config.ts, UPGRADE);
// the crew retrains in the same training window a fresh recruit uses, and
// retraining dilutes the experience it had.
//
// No SvelteKit virtual modules at the top level (tests import this file).
import { eq } from "drizzle-orm";
import type { Database } from "../../db";
import { militaryUnits, unitGroups, type MilitaryUnit } from "../../schema";
import {
	AIRCRAFT_IDS,
	DOMAIN_UNITS,
	FORMATION,
	MILITARY_UNIT_TEMPLATES,
	upgradeCost,
	upgradedExperience,
	type UpgradeCost
} from "#lib/config/index.js";
import { chargeOwner, chargeState, reinforceAuthority, unitInActiveBattle, type ReinforcePayer } from "./sustainment";

/** A player-facing reason a unit could not be modernized. */
export class UpgradeError extends Error {}

export interface UpgradeResult {
	unit: MilitaryUnit;
	/** The template the unit had before. */
	previousType: string;
	cost: UpgradeCost;
	payer: ReinforcePayer;
}

/** "close air support" in messages, without pulling in the UI label tables. */
const speak = (unitType: string) => unitType.replace(/_/g, " ");

/**
 * Re-equip one unit into `targetType`.
 *
 * Rules:
 *  - the owner may modernize their unit; for a unit they do not own, the
 *    state's president or defence minister may (the state pays from its
 *    treasury and stockpiles);
 *  - the path must be a legal same-domain, non-sea upgrade;
 *  - the unit must be idle: not training, exercising or committed to a battle;
 *  - a grouped unit must still fit its formation's kind and unit cap;
 *  - the cost is paid in the same transaction that changes the unit; the
 *    experience is diluted by retraining (UPGRADE.EXPERIENCE_KEPT).
 */
export async function upgradeUnit(
	db: Database,
	userId: string,
	unitId: number,
	targetType: string,
	now: Date = new Date()
): Promise<UpgradeResult> {
	return db.transaction(async (tx) => {
		const [unit] = await tx.select().from(militaryUnits).where(eq(militaryUnits.id, unitId)).for("update");
		if (!unit) throw new UpgradeError("That unit does not exist.");

		const payer = await reinforceAuthority(tx, userId, unit);
		if (!payer)
			throw new UpgradeError("Only the unit's owner or the state's president or defence minister can modernize it.");

		const target = MILITARY_UNIT_TEMPLATES[targetType as keyof typeof MILITARY_UNIT_TEMPLATES];
		if (!target) throw new UpgradeError("Unknown unit type.");
		if (unit.unitType === targetType) throw new UpgradeError(`${unit.name} is already ${speak(targetType)}.`);

		const cost = upgradeCost(unit.unitType, targetType, unit.health);
		if (!cost) throw new UpgradeError(`${unit.name} cannot be modernized into ${speak(targetType)}.`);

		if (unit.isTraining) throw new UpgradeError(`${unit.name} is still training.`);
		if (unit.isExercising) throw new UpgradeError(`${unit.name} is on exercise; let it finish first.`);
		if (unit.health <= 0) throw new UpgradeError(`${unit.name} has no strength left to modernize.`);
		if (await unitInActiveBattle(tx, unit.id)) throw new UpgradeError(`${unit.name} is deployed in an active battle.`);

		if (unit.groupId != null) {
			const [group] = await tx.select().from(unitGroups).where(eq(unitGroups.id, unit.groupId)).limit(1);
			if (group) {
				const allowed: readonly string[] = group.kind === "airgroup" ? AIRCRAFT_IDS : DOMAIN_UNITS.land;
				if (!allowed.includes(targetType))
					throw new UpgradeError(
						`${unit.name} cannot join ${group.kind === "airgroup" ? "an airgroup" : "a division"} as a ${speak(targetType)}.`
					);
				const members = await tx
					.select({ id: militaryUnits.id })
					.from(militaryUnits)
					.where(eq(militaryUnits.groupId, group.id));
				if (members.length > FORMATION.MAX_UNITS)
					throw new UpgradeError(`${group.name} already holds more than ${FORMATION.MAX_UNITS} units.`);
			}
		}

		if (payer === "owner") await chargeOwner(tx, userId, cost);
		else await chargeState(tx, userId, unit, cost, `Modernizing ${unit.name} (${unit.unitType} → ${targetType})`);

		const trainingStartedAt = now;
		const trainingCompletesAt = new Date(trainingStartedAt.getTime() + cost.retrainingHours * 3_600_000);
		const [updated] = await tx
			.update(militaryUnits)
			.set({
				unitType: targetType as MilitaryUnit["unitType"],
				experience: upgradedExperience(unit.experience),
				isTraining: true,
				trainingStartedAt,
				trainingCompletesAt,
				updatedAt: now
			})
			.where(eq(militaryUnits.id, unit.id))
			.returning();

		return { unit: updated!, previousType: unit.unitType, cost, payer };
	});
}

// src/lib/server/services/military/special-forces.ts
// Raising the Kommandoeinheit: it is an elite inside a finite army, so the
// state-wide cap and the wartime condition are checked here, by every path
// that can raise one (the drill yard action and premium automation), instead
// of only by the buttons in the UI. The numbers live in military.config.ts.
//
// No SvelteKit virtual modules at the top level (tests import this file).
import { and, count, eq, inArray } from "drizzle-orm";
import type { Database } from "../../db";
import { militaryUnits, type MilitaryUnit } from "../../schema";
import { DOMAIN_UNITS, SPECIAL_FORCES, commandoCap } from "#lib/config/index.js";
import { enemiesOf, sideOf } from "./recon";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Db = Database | Tx;

/** The land unit types, as the enum column accepts them. */
const LAND_TYPES = DOMAIN_UNITS.land as MilitaryUnit["unitType"][];

export interface CommandoStatus {
	/** Whether another Kommandoeinheit may be raised right now. */
	allowed: boolean;
	/** Why it may not, in player language (null when allowed). */
	reason: string | null;
	/** Whether the state is in an active war (on either side, bloc wars included). */
	atWar: boolean;
	/** Kommandoeinheiten the state already fields. */
	fielded: number;
	/** How many it may field for its current land army. */
	cap: number;
	/** Land units the cap was derived from. */
	landUnits: number;
}

/**
 * Whether `stateId` may raise another Kommandoeinheit: it must be at war and
 * below the cap (a share of its land army, clamped). Counts every owner's
 * units of the state, so five players cannot each raise "their own" cap.
 */
export async function commandoStatus(db: Db, stateId: number): Promise<CommandoStatus> {
	const [army] = await db
		.select({ value: count() })
		.from(militaryUnits)
		.where(and(eq(militaryUnits.stateId, stateId), inArray(militaryUnits.unitType, LAND_TYPES)));
	const [commandos] = await db
		.select({ value: count() })
		.from(militaryUnits)
		.where(and(eq(militaryUnits.stateId, stateId), eq(militaryUnits.unitType, "commando")));
	const enemies = await enemiesOf(db, await sideOf(db, stateId));

	const landUnits = Number(army?.value ?? 0);
	const fielded = Number(commandos?.value ?? 0);
	const cap = commandoCap(landUnits);
	const atWar = enemies.size > 0;

	let reason: string | null = null;
	if (!atWar) {
		reason = "Only a state at war may raise Kommandoeinheiten.";
	} else if (fielded >= cap) {
		reason = `Your state already fields ${fielded} Kommandoeinheit${fielded === 1 ? "" : "en"} (cap ${cap}: ${Math.round(
			SPECIAL_FORCES.commando.SHARE * 100
		)}% of its ${landUnits} land units, at most ${SPECIAL_FORCES.commando.MAX_CAP}).`;
	}
	return { allowed: reason === null, reason, atWar, fielded, cap, landUnits };
}

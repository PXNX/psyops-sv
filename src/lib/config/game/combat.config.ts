// Combat system configuration
export const COMBAT_CONFIG = {
	// Battle phases duration (in hours)
	PREPARATION_PHASE_DURATION: 24,
	PLANNING_PHASE_DURATION: 48,

	// Planning bonus
	MAX_PLANNING_BONUS: 50, // Maximum planning bonus percentage
	PLANNING_BONUS_PER_HOUR: 1, // Bonus gained per hour

	// Combat width
	BASE_COMBAT_WIDTH: 80,
	TERRAIN_WIDTH_MODIFIERS: {
		plains: 1.0,
		forest: 0.8,
		hills: 0.7,
		mountain: 0.5,
		urban: 0.6,
		desert: 0.9,
		jungle: 0.6,
		lake: 0.3,
		shore: 0.7,
		city: 0.45,
		town: 0.6,
		fields: 1.05
	},

	// Organization and strength
	ORG_THRESHOLD_EXHAUSTED: 20, // Below this, unit is exhausted
	STRENGTH_THRESHOLD_DESTROYED: 0, // At this, unit is destroyed
	DAILY_ORG_RECOVERY: 10, // Organization recovery per day when not in combat
	DAILY_STRENGTH_RECOVERY: 5, // Strength recovery per day when not in combat

	// Combat rounds
	ROUND_DURATION_HOURS: 1, // How often combat rounds occur
	BASE_DAMAGE_MULTIPLIER: 1.0,
	FORTIFICATION_DEFENSE_BONUS: 0.15, // 15% per fortification level

	// Retreat and encirclement
	ORG_THRESHOLD_RETREAT: 10, // Below this, units start retreating
	RETREAT_DAMAGE_MULTIPLIER: 1.5 // Extra damage when retreating
} as const;

export type TerrainType = keyof typeof COMBAT_CONFIG.TERRAIN_WIDTH_MODIFIERS;

// ── Unit terrain modifiers ─────────────────────────────────────────────────
// Multiplies a unit's attack and defence in a battle fought on that terrain.
// Only specialists carry entries: a mountaineer fights better in mountains
// and hills, a marine on a shore, everyone else is 1 everywhere. Keeping the
// table sparse means terrain never silently rebalances the whole army.
export const UNIT_TERRAIN_MODIFIERS: Record<string, Partial<Record<TerrainType, number>>> = {
	mountaineer: { mountain: 1.35, hills: 1.2, jungle: 1.15, forest: 1.1 },
	marine: { shore: 1.25, lake: 1.1 }
};

/** Terrain combat multiplier for a unit type (1 = no bonus or penalty). */
export function unitTerrainModifier(unitType: string, terrain: string): number {
	return UNIT_TERRAIN_MODIFIERS[unitType]?.[terrain as TerrainType] ?? 1;
}

// ── Battle deployment ──────────────────────────────────────────────────────
// Rules for sending formations into a battle and pulling them back out
// (services/military/battle-engine.ts).
export const BATTLE_DEPLOYMENT = {
	/** A unit needs more organisation than this to be sent into a battle. */
	MIN_DEPLOY_ORGANIZATION: 5,
	/** Organisation a unit loses when it is withdrawn from a battle. */
	WITHDRAWAL_ORG_PENALTY: 15
} as const;

// ── Sustainment ─────────────────────────────────────────────────────────────
// Resting units recover organisation, strength and supply over time. The
// daily organisation and strength budgets are the combat constants above,
// finally put to use: a unit in its home region recovers the full day's worth
// per day, one resting abroad recovers less. The sustainment cron
// (services/military/sustainment.ts) runs every TICK_HOURS.
export const SUSTAINMENT = {
	/** How often the sustainment tick runs (hours). */
	TICK_HOURS: 6,
	/** Organisation regained per day of rest. */
	ORG_PER_DAY: COMBAT_CONFIG.DAILY_ORG_RECOVERY,
	/** Strength regained per day of rest. */
	STRENGTH_PER_DAY: COMBAT_CONFIG.DAILY_STRENGTH_RECOVERY,
	/** Supply regained per day of rest. */
	SUPPLY_PER_DAY: 30,
	/** A unit resting outside its own state recovers this share (no barracks, no depots). */
	FOREIGN_FACTOR: 0.5,
	/** Below this supply a unit recovers organisation at the reduced rate. */
	LOW_SUPPLY_THRESHOLD: 25,
	LOW_SUPPLY_ORG_FACTOR: 0.5,
	/** A unit with no supply at all cannot regain strength. */
	MIN_SUPPLY_TO_HEAL: 1
} as const;

export interface RestingUnit {
	organization: number;
	health: number;
	supplyLevel: number;
}

export interface RecoveryOptions {
	/** Hours of rest to credit. Defaults to one sustainment tick. */
	hours?: number;
	/** Resting outside the unit's own state. */
	foreign?: boolean;
}

/**
 * Whole points a resting unit recovers over `hours`. Organisation suffers
 * when supply is low; strength cannot recover at all with an empty magazine.
 */
export function recoveryGain(unit: RestingUnit, options: RecoveryOptions = {}): RestingUnit {
	const hours = Math.max(0, options.hours ?? SUSTAINMENT.TICK_HOURS);
	if (hours <= 0) return { organization: 0, health: 0, supplyLevel: 0 };
	const day = hours / 24;
	const place = options.foreign ? SUSTAINMENT.FOREIGN_FACTOR : 1;
	const orgFactor = unit.supplyLevel < SUSTAINMENT.LOW_SUPPLY_THRESHOLD ? SUSTAINMENT.LOW_SUPPLY_ORG_FACTOR : 1;
	return {
		organization: Math.round(SUSTAINMENT.ORG_PER_DAY * day * place * orgFactor),
		health:
			unit.supplyLevel < SUSTAINMENT.MIN_SUPPLY_TO_HEAL ? 0 : Math.round(SUSTAINMENT.STRENGTH_PER_DAY * day * place),
		supplyLevel: Math.round(SUSTAINMENT.SUPPLY_PER_DAY * day * place)
	};
}

/** A unit's meters after resting `hours`, capped at 100. */
export function restedUnit(unit: RestingUnit, options: RecoveryOptions = {}): RestingUnit {
	const gain = recoveryGain(unit, options);
	return {
		organization: Math.min(100, unit.organization + gain.organization),
		health: Math.min(100, unit.health + gain.health),
		supplyLevel: Math.min(100, unit.supplyLevel + gain.supplyLevel)
	};
}

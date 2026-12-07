// src/lib/config/game/formation.config.ts
// Pure maths for formation aggregates: what a division or airgroup brings to
// the field once its units, its commander and its supporting air wing are
// counted. Nothing here touches the database, so the same numbers are shown in
// the designer, in the order-of-battle tree and in tests.
import { DOMAIN_ORDER, type Domain } from "./domains.config";
import type { CommanderModifiers } from "./commander.config";

export const FORMATION = {
	/** Units one formation can hold (same cap as the grouping service). */
	MAX_UNITS: 50,
	/** Supply points a formation draws per point of combat width. */
	SUPPLY_PER_WIDTH: 1,
	/** Air support helps the attack fully but the defence only this much. */
	AIR_SUPPORT_DEFENCE_SHARE: 0.5
} as const;

/** The bits of a unit the aggregate maths needs. */
export interface FormationUnit {
	unitType: string;
	health: number;
	organization: number;
	supplyLevel?: number;
	fuel?: number;
}

/** The bits of a unit template the aggregate maths needs. */
export interface FormationUnitTemplate {
	baseAttack: number;
	baseDefense: number;
	combatWidth: number;
	domain: Domain;
}

export interface FormationStats {
	unitCount: number;
	/** Attack after strength, commander and air support. */
	totalAttack: number;
	/** Defence after strength, commander and air support. */
	totalDefence: number;
	combatWidth: number;
	averageOrganization: number;
	maxOrganization: number;
	/** Average strength (health) of the formation. */
	averageStrength: number;
	/** Supply points the formation draws per day. */
	supplyUse: number;
	/** Average fuel across the units that carry any. */
	averageFuel: number;
	/** Domains present, in the canonical land → sea → air order. */
	domains: Domain[];
	/** Commander multipliers that were applied (1 = none). */
	commander: { attack: number; defense: number };
	/** Air-support multiplier that was applied (1 = none). */
	airSupport: number;
}

const NEUTRAL_COMMANDER = { attack: 1, defense: 1 };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * Aggregate a formation: attack/defence are strength-weighted and then
 * multiplied by the commander and (for divisions) by air support; width,
 * organisation, supply and fuel are summed or averaged as noted.
 */
export function formationStats(input: {
	units: FormationUnit[];
	templates: Record<string, FormationUnitTemplate | undefined>;
	commander?: Pick<CommanderModifiers, "attack" | "defense"> | null;
	/** Air-support multiplier for a division (1 = none). */
	airSupport?: number | null;
}): FormationStats {
	const { units } = input;
	let baseAttack = 0;
	let baseDefence = 0;
	let combatWidth = 0;
	let organisation = 0;
	let maxOrganization = 0;
	let strength = 0;
	let fuel = 0;
	let fuelled = 0;
	const domains = new Set<Domain>();

	for (const unit of units) {
		const template = input.templates[unit.unitType];
		organisation += unit.organization;
		maxOrganization = Math.max(maxOrganization, unit.organization);
		strength += unit.health;
		if (typeof unit.fuel === "number") {
			fuel += unit.fuel;
			fuelled++;
		}
		if (!template) continue;
		// A battered unit keeps only the share of its firepower it has left.
		const strengthShare = clamp(unit.health, 0, 100) / 100;
		baseAttack += template.baseAttack * strengthShare;
		baseDefence += template.baseDefense * strengthShare;
		combatWidth += template.combatWidth;
		domains.add(template.domain);
	}

	const commander = input.commander ?? NEUTRAL_COMMANDER;
	const airSupport = Math.max(1, input.airSupport ?? 1);
	const airDefence = 1 + (airSupport - 1) * FORMATION.AIR_SUPPORT_DEFENCE_SHARE;
	const count = units.length;

	return {
		unitCount: count,
		totalAttack: Math.round(baseAttack * commander.attack * airSupport),
		totalDefence: Math.round(baseDefence * commander.defense * airDefence),
		combatWidth,
		averageOrganization: count ? Math.round(organisation / count) : 0,
		maxOrganization,
		averageStrength: count ? Math.round(strength / count) : 0,
		supplyUse: Math.round(combatWidth * FORMATION.SUPPLY_PER_WIDTH),
		averageFuel: fuelled ? Math.round(fuel / fuelled) : 0,
		domains: DOMAIN_ORDER.filter((domain) => domains.has(domain)),
		commander: { attack: commander.attack, defense: commander.defense },
		airSupport
	};
}

// ── Templates ──────────────────────────────────────────────────────────────
// A template is a named composition of unit types (`{ infantry: 3 }`) that can
// be stamped onto a formation or used to pull matching units from the reserve.

/** unitType → how many units of it the list holds. */
export function compositionOf(units: { unitType: string }[]): Record<string, number> {
	const out: Record<string, number> = {};
	for (const unit of units) out[unit.unitType] = (out[unit.unitType] ?? 0) + 1;
	return out;
}

/** Total units a template calls for. */
export function compositionTotal(composition: Record<string, number>): number {
	let total = 0;
	for (const raw of Object.values(composition)) {
		const count = Math.floor(Number(raw));
		if (Number.isFinite(count) && count > 0) total += count;
	}
	return total;
}

/** How many of each type a template still needs on top of the given units. */
export function missingFromTemplate(
	template: Record<string, number>,
	units: { unitType: string }[]
): Record<string, number> {
	const have = compositionOf(units);
	const out: Record<string, number> = {};
	for (const [unitType, raw] of Object.entries(template)) {
		const want = Math.floor(Number(raw));
		if (!Number.isFinite(want) || want <= 0) continue;
		const missing = want - (have[unitType] ?? 0);
		if (missing > 0) out[unitType] = missing;
	}
	return out;
}

/**
 * Reserve units to pull in for a template: for every type it still needs, take
 * up to that many from the reserve, never past `limit` total units. Reserve
 * order is preserved, so callers can sort oldest-first.
 */
export function pickReserveUnits<T extends { unitType: string }>(
	template: Record<string, number>,
	current: { unitType: string }[],
	reserve: T[],
	limit: number = FORMATION.MAX_UNITS
): T[] {
	const missing = missingFromTemplate(template, current);
	const room = Math.max(0, limit - current.length);
	if (!room) return [];
	const picked: T[] = [];
	for (const unit of reserve) {
		if (picked.length >= room) break;
		const want = missing[unit.unitType] ?? 0;
		if (want <= 0) continue;
		picked.push(unit);
		missing[unit.unitType] = want - 1;
	}
	return picked;
}

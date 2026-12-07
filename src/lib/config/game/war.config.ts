// War resolution configuration
// Wars do not last forever: the war-resolution cron (/api/cron/wars) accumulates
// exhaustion on every active war and ends wars that have gone stale, been
// surrendered or whose side has lost every region.

export const WAR_CONFIG = {
	// Exhaustion an active war gains per hour, regardless of fighting.
	EXHAUSTION_PER_HOUR: 0.5,

	// Exhaustion at which the war is force-ended in a white peace.
	EXHAUSTION_LIMIT: 100,

	// A war with no battle activity for this many days ends as a stalemate.
	STALEMATE_DAYS: 7,

	// A ceasefire offer stays open this long before it expires.
	CEASEFIRE_HOURS: 48,

	// After a ceasefire is declined, the same war waits this long before
	// another offer can be made.
	CEASEFIRE_COOLDOWN_HOURS: 12,

	// Longest statement attached to a ceasefire offer.
	CEASEFIRE_MESSAGE_MAX: 400
} as const;

/** Whole hours still left on a ceasefire cooldown (0 when it has passed). */
export function ceasefireCooldownLeft(declinedAt: Date | null | undefined, now: Date): number {
	if (!declinedAt) return 0;
	return Math.max(0, Math.ceil(WAR_CONFIG.CEASEFIRE_COOLDOWN_HOURS - hoursBetween(declinedAt, now)));
}

/** Hours between two dates, as a fraction. */
export function hoursBetween(from: Date, to: Date): number {
	return Math.max(0, (to.getTime() - from.getTime()) / (1000 * 60 * 60));
}

/**
 * Exhaustion after `hoursElapsed` hours of active war. Gains are capped at
 * `max`; a war already at or above the cap gains nothing.
 */
export function accumulateExhaustion(
	current: number,
	hoursElapsed: number,
	perHour: number = WAR_CONFIG.EXHAUSTION_PER_HOUR,
	max: number = WAR_CONFIG.EXHAUSTION_LIMIT
): number {
	if (current >= max || hoursElapsed <= 0) return Math.min(current, max);
	return Math.min(max, current + hoursElapsed * perHour);
}

/**
 * A war's exhaustion at `now`, derived from how long it has run. Recomputed
 * from the declaration date on every cron run, so running hourly (or missing
 * runs) never compounds or loses weariness.
 */
export function exhaustionAt(declaredAt: Date, now: Date): number {
	return Math.floor(accumulateExhaustion(0, hoursBetween(declaredAt, now)));
}

/** Whether the war's exhaustion has reached the forced-white-peace limit. */
export function isWarExhausted(exhaustion: number, limit: number = WAR_CONFIG.EXHAUSTION_LIMIT): boolean {
	return exhaustion >= limit;
}

/**
 * Whether a war counts as stale: no battle activity for `staleDays` days.
 * `lastActivityAt` is the war's most recent battle timestamp, or its
 * declaration date when it never had a battle.
 */
export function isWarStale(lastActivityAt: Date, now: Date, staleDays: number = WAR_CONFIG.STALEMATE_DAYS): boolean {
	return now.getTime() - lastActivityAt.getTime() >= staleDays * 24 * 60 * 60 * 1000;
}

/** The belligerent fields a war list needs to decide whose war it is. */
export interface WarSides {
	attackerId: number;
	defenderId: number;
	attackerBlocId: number | null;
	defenderBlocId: number | null;
}

/** A viewer's side: their state plus its bloc partners. */
export interface WarSide {
	stateId: number;
	blocId: number | null;
	stateIds: number[];
}

/** Which side of `war` the viewer is on, or null when they are a bystander. */
export function warSideFor(war: WarSides, side: WarSide): "attacker" | "defender" | null {
	const onAttacker =
		side.stateIds.includes(war.attackerId) || (side.blocId !== null && war.attackerBlocId === side.blocId);
	const onDefender =
		side.stateIds.includes(war.defenderId) || (side.blocId !== null && war.defenderBlocId === side.blocId);
	if (onAttacker) return "attacker";
	if (onDefender) return "defender";
	return null;
}

export function warInvolvesSide(war: WarSides, side: WarSide): boolean {
	return warSideFor(war, side) !== null;
}

/** The viewer's wars first, then everyone else's, newest declaration first. */
export function orderWarsForSide<T extends WarSides & { declaredAt: Date | string }>(
	wars: T[],
	side: WarSide | null
): T[] {
	if (!side) return [...wars];
	return [...wars].sort((a, b) => {
		const mineA = warInvolvesSide(a, side) ? 1 : 0;
		const mineB = warInvolvesSide(b, side) ? 1 : 0;
		if (mineA !== mineB) return mineB - mineA;
		return new Date(b.declaredAt).getTime() - new Date(a.declaredAt).getTime();
	});
}

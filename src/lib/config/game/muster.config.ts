// src/lib/config/game/muster.config.ts
// The daily muster: everyone who belongs to a group signs in once a day, and
// when enough have come all of them are paid in experience.

export const MUSTER_GROUPS = ["party", "bloc", "state", "region", "company"] as const;
export type MusterGroupKind = (typeof MUSTER_GROUPS)[number];
export interface MusterGroup {
	kind: MusterGroupKind;
	id: number;
}

export const MUSTER = {
	/** Share of the members it takes. */
	SHARE: 0.25,
	MIN: 2,
	MAX: 20,
	/** How far back a run of complete musters is counted. */
	STREAK_DAYS: 60
} as const;

/** "party:3", or null when it is not a group that musters. */
export function parseMusterGroup(value: unknown): MusterGroup | null {
	if (typeof value !== "string") return null;
	const [, kind, id] = /^([a-z]+):([1-9]\d{0,8})$/.exec(value) ?? [];
	const known = MUSTER_GROUPS.find((candidate) => candidate === kind);
	return known ? { kind: known, id: Number(id) } : null;
}

/** How many have to come. A group too small for the minimum needs everybody. */
export const musterGoal = (members: number) =>
	Math.max(1, Math.min(members, MUSTER.MAX, Math.max(MUSTER.MIN, Math.ceil(members * MUSTER.SHARE))));

/** Complete musters in a row up to today; today itself may still be open. */
export function musterStreak(completeDays: readonly string[], today: string): number {
	const complete = new Set(completeDays);
	const before = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
	let day = complete.has(today) ? today : before(today);
	let run = 0;
	while (complete.has(day)) {
		run++;
		day = before(day);
	}
	return run;
}

export interface MusterView {
	members: number;
	goal: number;
	present: number;
	/** The first to come, as many as there are places. */
	faces: { id: string; name: string; logo: string | null }[];
	mine: boolean;
	/** Whether the viewer belongs to the group. */
	member: boolean;
	complete: boolean;
	streak: number;
}

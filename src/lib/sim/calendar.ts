/**
 * The Chronicle calendar: 12 named months of 30 days (360-day year).
 * Tick 0 is the first day of Year 1. Seasons follow month groups of three,
 * and crop growth follows the seasons, so the calendar drives the economy.
 */

export const DAYS_PER_MONTH = 30;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;

export const MONTH_NAMES = [
	"Thawmoon",
	"Seedmoon",
	"Longday",
	"Highsun",
	"Goldmoon",
	"Stormmoon",
	"Harvestmoon",
	"Reapmoon",
	"Ambermoon",
	"Frostmoon",
	"Darkmoon",
	"Deepfrost"
] as const;

export type Season = "Thaw" | "Highsun" | "Harvest" | "Deepfrost";

export const SEASON_NAMES: readonly Season[] = ["Thaw", "Highsun", "Harvest", "Deepfrost"];

/** Season of a tick, by month group. */
export function seasonAt(tick: number): Season {
	const month = monthIndex(tick);
	return SEASON_NAMES[Math.floor(month / 3)];
}

export function yearOf(tick: number): number {
	return Math.floor(tick / DAYS_PER_YEAR) + 1;
}

export function monthIndex(tick: number): number {
	return Math.floor(tick / DAYS_PER_MONTH) % MONTHS_PER_YEAR;
}

export function dayOfMonth(tick: number): number {
	return (tick % DAYS_PER_MONTH) + 1;
}

/** "Year 4, Goldmoon 12" — the form the chronicle records events in. */
export function formatDate(tick: number): string {
	return `Year ${yearOf(tick)}, ${MONTH_NAMES[monthIndex(tick)]} ${dayOfMonth(tick)}`;
}

/** Short form for tight UI spots: "4 · Goldmoon · 12". */
export function formatDateShort(tick: number): string {
	return `${yearOf(tick)} · ${MONTH_NAMES[monthIndex(tick)]} · ${dayOfMonth(tick)}`;
}

/**
 * Crop growth multiplier for the season containing a tick. Growth is heavily
 * skewed to Highsun/Harvest; Deepfrost barely grows, so granaries earned in
 * summer are spent in winter — the first feedback loop players can audit.
 */
export function seasonYield(tick: number): number {
	switch (seasonAt(tick)) {
		case "Thaw":
			return 0.95;
		case "Highsun":
			return 1.55;
		case "Harvest":
			return 1.25;
		case "Deepfrost":
			return 0.3;
	}
}

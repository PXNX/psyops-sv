// Pure calendar math shared by the DatePicker component and anything else that
// needs a month grid. ISO dates ("YYYY-MM-DD") are the wire format everywhere:
// they sort lexicographically, compare as plain strings and never depend on the
// browser's timezone. No Svelte, no DOM, so it is unit-tested directly.

export interface CalendarDay {
	/** ISO date, "YYYY-MM-DD". */
	iso: string;
	/** Day of month, 1-31. */
	day: number;
	/** False for the leading/trailing days borrowed from the neighbouring months. */
	inMonth: boolean;
	/** True for the real current day (in the viewer's local timezone). */
	today: boolean;
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The local calendar day of a Date, as ISO. Uses local time on purpose: a
 *  player's "today" is their wall-clock day, not UTC's. */
export function toISODate(date: Date): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, "0");
	const d = String(date.getDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

/** Today as ISO, in the viewer's timezone. */
export function todayISO(now: Date = new Date()): string {
	return toISODate(now);
}

/** Parse "YYYY-MM-DD" into a local Date at midday (so DST shifts cannot move
 *  it to the previous or next day). Returns null for anything malformed. */
export function parseISODate(value: string | null | undefined): Date | null {
	if (!value || !ISO_RE.test(value)) return null;
	const [y, m, d] = value.split("-").map(Number) as [number, number, number];
	const date = new Date(y, m - 1, d, 12);
	if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
	return date;
}

/** True for a syntactically valid, real calendar date ("2026-02-30" is false). */
export function isValidISODate(value: string | null | undefined): boolean {
	return parseISODate(value) !== null;
}

/** Shift an ISO date by whole months, clamping the day to the target month
 *  (31 Jan + 1 month = 28/29 Feb). Invalid input returns unchanged. */
export function addMonths(iso: string, delta: number): string {
	const date = parseISODate(iso);
	if (!date) return iso;
	const day = date.getDate();
	const target = new Date(date.getFullYear(), date.getMonth() + delta, 1, 12);
	const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
	target.setDate(Math.min(day, lastDay));
	return toISODate(target);
}

/** Add days to an ISO date. */
export function addDays(iso: string, delta: number): string {
	const date = parseISODate(iso);
	if (!date) return iso;
	date.setDate(date.getDate() + delta);
	return toISODate(date);
}

/** Keep a date inside [min, max] (either bound optional). */
export function clampISODate(iso: string, min?: string, max?: string): string {
	if (min && iso < min) return min;
	if (max && iso > max) return max;
	return iso;
}

/** True when the date is inside the inclusive [min, max] range. */
export function isWithinRange(iso: string, min?: string, max?: string): boolean {
	if (min && iso < min) return false;
	if (max && iso > max) return false;
	return true;
}

/** First day of the month an ISO date belongs to ("2026-12-12" -> "2026-12-01"). */
export function startOfMonth(iso: string): string {
	return `${iso.slice(0, 7)}-01`;
}

/** 0 = Sunday … 6 = Saturday for the month of an ISO date. */
export function weekdayOf(iso: string): number {
	return parseISODate(iso)?.getDay() ?? 0;
}

/** Six full weeks (42 days) covering the month of `iso`, so the calendar never
 *  changes height when paging between months. `weekStartsOn` is 1 (Monday) by
 *  default to match ISO weeks; pass 0 for Sunday-first locales. */
export function monthGrid(iso: string, weekStartsOn = 1): CalendarDay[][] {
	const anchor = parseISODate(iso);
	if (!anchor) return [];
	const today = todayISO();
	const year = anchor.getFullYear();
	const month = anchor.getMonth();
	const first = new Date(year, month, 1, 12);
	const offset = (first.getDay() - weekStartsOn + 7) % 7;
	const start = new Date(year, month, 1 - offset, 12);

	const weeks: CalendarDay[][] = [];
	for (let w = 0; w < 6; w++) {
		const week: CalendarDay[] = [];
		for (let d = 0; d < 7; d++) {
			const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d, 12);
			const dayISO = toISODate(date);
			week.push({ iso: dayISO, day: date.getDate(), inMonth: date.getMonth() === month, today: dayISO === today });
		}
		weeks.push(week);
	}
	return weeks;
}

const MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December"
];

/** "December 2026" for a month heading. */
export function monthLabel(iso: string): string {
	const date = parseISODate(iso);
	if (!date) return "";
	return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** Human display form of an ISO date, e.g. "12 Dec 2026". Empty for invalid input. */
export function formatISODate(iso: string | null | undefined): string {
	const date = parseISODate(iso);
	if (!date) return "";
	return `${date.getDate()} ${MONTHS[date.getMonth()]!.slice(0, 3)} ${date.getFullYear()}`;
}

/** Short weekday labels, rotated to the requested first day of the week. */
export function weekdayLabels(weekStartsOn = 1): string[] {
	const base = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
	return [...base.slice(weekStartsOn), ...base.slice(0, weekStartsOn)];
}

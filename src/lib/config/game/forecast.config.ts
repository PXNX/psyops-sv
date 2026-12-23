// src/lib/config/game/forecast.config.ts
// Calling how a battle, a bill or an election will end, or where a price goes.
// One call per player and subject, for honour and experience; no money changes
// hands.

export type ForecastKind = "battle" | "bill" | "election";
const KINDS: readonly ForecastKind[] = ["battle", "bill", "election"];

export type ForecastSubject = { kind: ForecastKind; id: number } | { kind: "price"; item: string; day: string };

const FORECAST_DAY_MS = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const dayStart = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** A good's price on one UTC day: called the day before, known when that day is over. */
export const priceForecast = (item: string, now: Date, daysAhead = 1) =>
	`price:${item}:${isoDay(now.getTime() + daysAhead * FORECAST_DAY_MS)}`;

export const priceDay = (day: string) => ({
	from: new Date(dayStart(day)),
	to: new Date(dayStart(day) + FORECAST_DAY_MS)
});

export function parseForecast(subject: unknown): ForecastSubject | null {
	if (typeof subject !== "string") return null;
	const [, item, day] = /^price:([a-z0-9_]{1,30}):(\d{4}-\d{2}-\d{2})$/.exec(subject) ?? [];
	if (item && day) {
		const start = dayStart(day);
		// "2026-02-30" parses in some engines as the 2nd of March.
		return Number.isNaN(start) || isoDay(start) !== day ? null : { kind: "price", item, day };
	}
	const [kind, id, ...rest] = subject.split(":");
	const known = KINDS.find((candidate) => candidate === kind);
	return known && rest.length === 0 && /^[1-9]\d{0,8}$/.test(id ?? "") ? { kind: known, id: Number(id) } : null;
}

export interface ForecastView {
	subject: string;
	/** Can still be called. */
	open: boolean;
	mine: string | null;
	/** How many players called each outcome. Hidden until the player has called. */
	calls: Record<string, number> | null;
	total: number;
	/** What happened, once it has. */
	outcome: string | null;
}

// src/lib/config/game/forecast.config.ts
// Calling how a battle, a bill or an election will end. One call per player
// and subject, for honour and experience; no money changes hands.

export type ForecastKind = "battle" | "bill" | "election";
const KINDS: readonly ForecastKind[] = ["battle", "bill", "election"];

export function parseForecast(subject: unknown): { kind: ForecastKind; id: number } | null {
	if (typeof subject !== "string") return null;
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

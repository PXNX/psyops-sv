/**
 * Replay 2022-01 .. 2026-12 along the actual path, then project onward.
 *
 * "Actual" means: World Bank yearly series carry each country to its last
 * available year (2025 in the current vintage), the curated leader changes
 * and timeline events land on their real dates. After Dec 2026 the replay
 * continues the same dynamics forward — each country's population and GDP
 * grow at their own recent (2022-2025) rates, damped over time, wobbled by
 * a deterministic per-country/per-month draw — so the post-2026 world
 * follows the path 2022-2026 built, in Chronicle's seeded style.
 */
import { hashSeed, SeededRng } from "#lib/sim/rng";
import type { RwCountry, RwOffice } from "./types";
import { LEADER_CHANGES, LEADERS_2022 } from "./leaders";

export const REPLAY_START_YEAR = 2022;
/** Month index of Dec 2026 (Jan 2022 = 0). */
export const ACTUAL_LAST_MONTH = 59;
/** Furthest month the UI projects (Dec 2030 = 107). */
export const PROJECTION_LAST_MONTH = 107;

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function monthLabel(monthIndex: number): string {
	const year = REPLAY_START_YEAR + Math.floor(monthIndex / 12);
	const month = ((monthIndex % 12) + 12) % 12;
	return `${MONTH_NAMES[month]} ${year}`;
}

export function monthDate(monthIndex: number): string {
	const year = REPLAY_START_YEAR + Math.floor(monthIndex / 12);
	const month = ((monthIndex % 12) + 12) % 12;
	return `${year}-${String(month + 1).padStart(2, "0")}`;
}

/** "2024-07-04" → month index; YYYY-MM also accepted. */
export function monthIndexOf(date: string): number {
	const year = Number(date.slice(0, 4));
	const month = Number(date.slice(5, 7));
	return (year - REPLAY_START_YEAR) * 12 + (month - 1);
}

export function isProjected(monthIndex: number): boolean {
	return monthIndex > ACTUAL_LAST_MONTH;
}

export interface CountrySnapshot {
	population: number | null;
	gdpBn: number | null;
	gdpPerCapita: number | null;
	projected: boolean;
}

function rowForYear(country: RwCountry, year: number): RwCountry["series"][number] | undefined {
	let best: RwCountry["series"][number] | undefined;
	for (const row of country.series) {
		if (row[0] <= year && (!best || row[0] > best[0])) best = row;
	}
	return best;
}

/** Recent annual growth rate (fraction) from the last two series rows. */
function recentGrowth(country: RwCountry, column: 1 | 2): number {
	const rows = country.series.filter((r) => r[column] != null && r[column]! > 0);
	if (rows.length < 2) return column === 1 ? 0.01 : 0.03;
	const last = rows[rows.length - 1][column] as number;
	const prev = rows[rows.length - 2][column] as number;
	const years = rows[rows.length - 1][0] - rows[rows.length - 2][0] || 1;
	const rate = Math.pow(last / prev, 1 / years) - 1;
	// Clamp to sane bands so tiny states' jumps cannot explode the projection.
	return column === 1 ? Math.max(-0.02, Math.min(0.05, rate)) : Math.max(-0.08, Math.min(0.12, rate));
}

/**
 * Country indicators at a replay month. Within the actual window the
 * yearly World Bank row for that calendar year is held flat across its
 * months (honest to the source's granularity); in projection, growth
 * continues from the last actual row with a seeded monthly wobble.
 */
export function countrySnapshot(country: RwCountry, monthIndex: number): CountrySnapshot {
	const year = REPLAY_START_YEAR + Math.floor(monthIndex / 12);
	if (!isProjected(monthIndex)) {
		const row = rowForYear(country, year);
		return {
			population: row?.[1] ?? null,
			gdpBn: row?.[2] ?? null,
			gdpPerCapita: row?.[3] ?? null,
			projected: false
		};
	}
	const base = rowForYear(country, Number.MAX_SAFE_INTEGER);
	if (!base) return { population: null, gdpBn: null, gdpPerCapita: null, projected: true };
	const yearsOut = year - base[0] + (monthIndex % 12) / 12;
	const popRate = recentGrowth(country, 1);
	const gdpRate = recentGrowth(country, 2);
	// Damped continuation: the 2022-26 path's momentum, easing to trend.
	const popFactor = Math.pow(1 + popRate, yearsOut * 0.92);
	const gdpFactor = Math.pow(1 + gdpRate * 0.85, yearsOut);
	const rng = new SeededRng(hashSeed(`${country.code}:${monthIndex}`));
	const wobble = 1 + rng.gauss() * 0.004;
	const population = base[1] != null ? Math.round(base[1] * popFactor) : null;
	const gdpBn = base[2] != null ? base[2] * gdpFactor * wobble : null;
	return {
		population,
		gdpBn,
		gdpPerCapita: population != null && gdpBn != null ? Math.round((gdpBn * 1e9) / population) : null,
		projected: true
	};
}

/** Who held an office at a replay month: baseline plus every real change ≤ date. */
export function leaderAt(countryCode: string, office: RwOffice, monthIndex: number): string | null {
	const baseline = LEADERS_2022[countryCode];
	let holder: string | undefined = baseline?.[office];
	const date = monthDate(monthIndex);
	for (const change of LEADER_CHANGES) {
		if (change.country !== countryCode || change.office !== office) continue;
		if (change.date.slice(0, 7) <= date) holder = change.to;
	}
	return holder ?? null;
}

/** All leader changes (global) up to and including a replay month. */
export function leaderChangesUpTo(monthIndex: number) {
	const date = monthDate(monthIndex);
	return LEADER_CHANGES.filter((c) => c.date.slice(0, 7) <= date);
}

export function flagUrl(country: RwCountry): string {
	return `https://flagcdn.com/w80/${country.iso2}.png`;
}

/** Real organisation logo via its official domain's favicon. */
export function logoUrl(domain: string): string {
	return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
}

export function fmtBn(value: number | null): string {
	if (value == null || !Number.isFinite(value)) return "—";
	if (value >= 1000) return `$${(value / 1000).toFixed(2)}tn`;
	return `$${value.toFixed(1)}bn`;
}

export function fmtPopulation(value: number | null): string {
	if (value == null || !Number.isFinite(value)) return "—";
	if (value >= 1e9) return `${(value / 1e9).toFixed(2)}bn`;
	if (value >= 1e6) return `${(value / 1e6).toFixed(1)}m`;
	if (value >= 1e3) return `${(value / 1e3).toFixed(1)}k`;
	return String(Math.round(value));
}

// Shared helpers for the Forces page: proper unit names, form plumbing and
// the little time maths the roster and drill yard both need.
import type { SubmitFunction } from "$app/forms";
import * as m from "#lib/paraglide/messages.js";
import {
	AIRCRAFT,
	airSupportFactor,
	commanderModifiers,
	formationStats,
	type MilitaryUnitTemplate
} from "#lib/config/index.js";
import { toastResult } from "#lib/ui/toast.svelte.js";
import { celebrate } from "#lib/utils/celebrate.js";

// Unit types without a translated message still need a proper name.
const EXTRA_LABELS: Record<string, string> = {
	marine: "Marines",
	paratrooper: "Paratroopers",
	mountaineer: "Mountaineers",
	commando: "Kommandoeinheit",
	frigate: "Frigate",
	submarine: "Submarine",
	carrier: "Aircraft Carrier",
	landing_ship: "Landing Ship"
};

/** "Fighter Jet", "Marines" — never a raw enum value. */
export function unitLabel(unitType: string): string {
	const msg = (m as unknown as Record<string, (() => string) | undefined>)[unitType];
	if (typeof msg === "function") return msg();
	return (
		EXTRA_LABELS[unitType] ??
		(AIRCRAFT as Record<string, { label: string } | undefined>)[unitType]?.label ??
		unitType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
	);
}

export type Service = "army" | "navy" | "aviation";
export const SERVICE_DOMAIN = { army: "land", navy: "sea", aviation: "air" } as const;

/**
 * Form enhance: busy flag while in flight, failures as a toast, a quiet
 * celebration on success (no success toasts).
 */
export function act(
	opts: {
		busy?: (v: boolean) => void;
		glow?: () => HTMLElement | undefined | null;
		/** Runs after a successful submit. */ after?: () => void;
	} = {}
): SubmitFunction {
	return () => {
		opts.busy?.(true);
		return async ({ update, result }) => {
			await update();
			opts.busy?.(false);
			if (result.type === "success") {
				opts.after?.();
				celebrate(opts.glow?.());
			} else toastResult(result);
		};
	};
}

export function progressBetween(now: number, start: Date | string | null, end: Date | string | null): number {
	if (!start || !end) return 0;
	const s = new Date(start).getTime();
	const e = new Date(end).getTime();
	return Math.min(100, Math.max(0, ((now - s) / (e - s)) * 100));
}

export function timeLeft(now: number, end: Date | string | null): string {
	if (!end) return "";
	const diff = new Date(end).getTime() - now;
	if (diff <= 0) return "Ready";
	const hours = Math.floor(diff / 3600000);
	const minutes = Math.floor((diff % 3600000) / 60000);
	return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

type StatsGroup = {
	id: number;
	kind: string;
	commanderId: number | null;
	supportsGroupId?: number | null;
};
type StatsUnit = {
	unitType: string;
	groupId: number | null;
	health: number;
	organization: number;
	supplyLevel: number;
	fuel: number;
	isTraining: boolean;
};
type StatsOfficer = { id: number; traitIds: string[]; experience: number; health: number; alive: boolean };

/**
 * Aggregate stats for one formation: strength-weighted attack/defence, the
 * commander's trait multipliers, and air support from the wings attached to a
 * division. Aircraft count as based with their wing (distance 0) — the
 * designer's peacetime picture; battle range is checked server-side.
 */
export function formationStatsFor(
	group: StatsGroup,
	allGroups: StatsGroup[],
	units: StatsUnit[],
	officers: StatsOfficer[],
	templates: Record<string, MilitaryUnitTemplate>
) {
	const members = units.filter((u) => u.groupId === group.id);
	const officer = group.commanderId != null ? officers.find((o) => o.id === group.commanderId) : undefined;
	const commander = officer
		? commanderModifiers(officer.traitIds, officer.experience, officer.health, officer.alive)
		: null;
	let airSupport = 1;
	if (group.kind === "division") {
		const wingIds = new Set(
			allGroups.filter((g) => g.kind === "airgroup" && g.supportsGroupId === group.id).map((g) => g.id)
		);
		const aircraft = units
			.filter((u) => u.groupId != null && wingIds.has(u.groupId))
			.map((u) => ({
				unitType: u.unitType,
				health: u.health,
				fuel: u.fuel,
				isTraining: u.isTraining,
				distanceHexes: 0
			}));
		airSupport = airSupportFactor(aircraft);
	}
	return formationStats({ units: members, templates, commander, airSupport });
}

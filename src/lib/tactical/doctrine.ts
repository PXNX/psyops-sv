// src/lib/tactical/doctrine.ts
// Deterministic wargame doctrine / mechanics helpers for the battle console.
// Pure TypeScript: no Svelte, browser, Node or clock/random APIs, so the same
// input always yields the same output and the module can run on server or client.
//
// Grounding: field models and rules are inspired by open research notes in
// docs/research/battle-console/findings/mechanics.md (APP-6 / MIL-STD-2525
// symbology fields, ATP 4-16 movement control, FM 3-34 gap crossing, FM 3-0
// after-action review, Flashpoint-style WEGO orders/SOP). The encodings,
// thresholds and formulas below are project-local planning approximations, not
// certified implementations of those standards. In particular the 30-character
// SIDC layout is provisional and not guaranteed to match APP-6E / 2525E fields.

import { hash32 } from "./hash";
import type { RoadClass } from "./roads";
import type { TerrainClass } from "./types";

// ── Shared formatting helpers ─────────────────────────────────────────────

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Locale-independent short number formatting for deterministic text. */
function formatNum(n: number): string {
	if (!Number.isFinite(n)) return "0";
	const rounded = Math.round(n * 10) / 10;
	return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function finiteOr(n: number | undefined, fallback: number): number {
	return typeof n === "number" && Number.isFinite(n) ? n : fallback;
}

// ── (a) APP-6 / MIL-STD-2525-shaped symbology model ───────────────────────

export type Affiliation = "friend" | "hostile" | "neutral" | "unknown";

export type Echelon =
	"team" | "squad" | "platoon" | "company" | "battalion" | "regiment" | "brigade" | "division" | "corps" | "army";

export type SymbolSet = "land_unit" | "air" | "sea_surface" | "space" | "cyber";

export type SymbologyStatus = "present" | "anticipated" | "present_fully" | "destroyed";

export interface SymbologyFields {
	affiliation: Affiliation;
	symbolSet: SymbolSet;
	echelon: Echelon;
	status: SymbologyStatus;
	functionId: string;
	modifiers?: string[];
}

/**
 * MIL-STD-2525 / APP-6 style echelon letters.
 * The full 30-character SIDC built by buildSidc() is a provisional project
 * encoding, not a certified APP-6E / MIL-STD-2525E SIDC.
 */
export const APP6_ECHELON_CODES: Record<Echelon, string> = {
	team: "A",
	squad: "B",
	platoon: "C",
	company: "D",
	battalion: "E",
	regiment: "F",
	brigade: "G",
	division: "H",
	corps: "I",
	army: "J"
};

const SIDC_VERSION = "1";
const SIDC_CONTEXT = "0";

const AFFILIATION_CODES: Record<Affiliation, string> = {
	friend: "F",
	hostile: "H",
	neutral: "N",
	unknown: "U"
};

// Provisional single-character symbol-set markers (not official SIDC digits).
const SYMBOL_SET_CODES: Record<SymbolSet, string> = {
	land_unit: "L",
	air: "A",
	sea_surface: "S",
	space: "P",
	cyber: "Y"
};

const STATUS_CODES: Record<SymbologyStatus, string> = {
	present: "P",
	anticipated: "A",
	present_fully: "F",
	destroyed: "D"
};

const SIDC_FUNCTION_WIDTH = 8;
const SIDC_MODIFIER_WIDTH = 16;
const SIDC_FILLER = "X";

function sanitizeSidcToken(value: string): string {
	return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * Build a deterministic 30-character alphanumeric symbol code (characters
 * limited to A-Z and 0-9). Provisional layout, 1-based positions:
 *
 *   1      version ("1")
 *   2      context ("0", single-reality marker)
 *   3      affiliation F / H / N / U
 *   4      symbol set L / A / S / P / Y (land, air, sea surface, space, cyber)
 *   5      status P / A / F / D (present, anticipated, present fully, destroyed)
 *   6-13   function id, sanitized uppercase A-Z0-9, truncated and right-padded
 *          with "X" to 8 characters
 *   14     echelon letter A-J from APP6_ECHELON_CODES
 *   15-30  modifiers: sanitized tokens joined with "0", truncated and
 *          right-padded with "X" to 16 characters
 */
export function buildSidc(fields: SymbologyFields): string {
	const affiliation = AFFILIATION_CODES[fields.affiliation] ?? AFFILIATION_CODES.unknown;
	const symbolSet = SYMBOL_SET_CODES[fields.symbolSet] ?? SYMBOL_SET_CODES.land_unit;
	const status = STATUS_CODES[fields.status] ?? STATUS_CODES.present;
	const echelon = APP6_ECHELON_CODES[fields.echelon] ?? APP6_ECHELON_CODES.battalion;
	const functionId = sanitizeSidcToken(fields.functionId ?? "")
		.slice(0, SIDC_FUNCTION_WIDTH)
		.padEnd(SIDC_FUNCTION_WIDTH, SIDC_FILLER);
	const modifiers = (fields.modifiers ?? [])
		.map((modifier) => sanitizeSidcToken(modifier))
		.filter((modifier) => modifier.length > 0)
		.join("0")
		.slice(0, SIDC_MODIFIER_WIDTH)
		.padEnd(SIDC_MODIFIER_WIDTH, SIDC_FILLER);
	return `${SIDC_VERSION}${SIDC_CONTEXT}${affiliation}${symbolSet}${status}${functionId}${echelon}${modifiers}`;
}

/** Minimal structural view of a battle unit; compatible with BattleUnit. */
export interface SymbologyUnitInput {
	side: "attacker" | "defender";
	unitType?: string;
	unitTypes?: string[];
	kind?: string;
	meta?: {
		symbol?: string;
		short?: string;
	};
	echelon?: "I" | "II" | "X" | "XX" | Echelon;
	destroyed?: boolean;
	posture?: string;
	tags?: string[];
	strengthPct?: number;
}

const SYMBOL_FUNCTION_IDS: Record<string, string> = {
	infantry: "INF",
	armor: "ARM",
	mechanized: "MECH",
	artillery: "ART",
	air_defence: "AD",
	air: "AIR",
	recon: "RECON",
	engineer: "ENG",
	hq: "HQ",
	marine: "MAR",
	paratrooper: "ABN",
	mountaineer: "MTN",
	commando: "CMD"
};

const UNIT_TYPE_FUNCTION_IDS: Record<string, string> = {
	infantry: "INF",
	armor: "ARM",
	mechanized: "MECH",
	artillery: "ART",
	air_defence: "AD",
	recon: "RECON",
	engineer: "ENG",
	hq: "HQ",
	marine: "MAR",
	paratrooper: "ABN",
	mountaineer: "MTN",
	commando: "CMD",
	fighter_squadron: "AIR",
	bomber_squadron: "AIR"
};

const POSTURE_MODIFIERS: Record<string, string> = {
	defend: "DEF",
	attack: "ATK",
	screen: "SCR",
	march: "MAR",
	reserve: "RES"
};

function unitFunctionId(unit: SymbologyUnitInput): string {
	const symbol = unit.meta?.symbol;
	if (symbol) {
		const mapped = SYMBOL_FUNCTION_IDS[symbol];
		if (mapped) return mapped;
	}
	if (unit.unitType) {
		const mapped = UNIT_TYPE_FUNCTION_IDS[unit.unitType] ?? UNIT_TYPE_FUNCTION_IDS[unit.unitType.toLowerCase()];
		if (mapped) return mapped;
	}
	if (unit.meta?.short) {
		const cleaned = sanitizeSidcToken(unit.meta.short).slice(0, SIDC_FUNCTION_WIDTH);
		if (cleaned) return cleaned;
	}
	if (symbol) {
		const cleaned = sanitizeSidcToken(symbol).slice(0, SIDC_FUNCTION_WIDTH);
		if (cleaned) return cleaned;
	}
	if (unit.unitType) {
		const cleaned = sanitizeSidcToken(unit.unitType).slice(0, SIDC_FUNCTION_WIDTH);
		if (cleaned) return cleaned;
	}
	return "UNK";
}

// BattleUnit echelon codes use Roman-numeral style ("I", "II", "X", "XX");
// map them to the nearest requested echelon names. Note that an airgroup's
// "X" maps to brigade because the requested echelon set has no wing/air echelon.
function mapUnitEchelon(value: SymbologyUnitInput["echelon"], kind: string | undefined): Echelon {
	if (typeof value === "string" && value.length > 0) {
		if (value in APP6_ECHELON_CODES) return value as Echelon;
		const upper = value.toUpperCase();
		if (upper === "I") return "company";
		if (upper === "II") return "battalion";
		if (upper === "X") return "brigade";
		if (upper === "XX") return "division";
		if (upper.length === 1) {
			const found = (Object.keys(APP6_ECHELON_CODES) as Echelon[]).find((key) => APP6_ECHELON_CODES[key] === upper);
			if (found) return found;
		}
	}
	if (kind === "division") return "division";
	if (kind === "airgroup") return "brigade";
	return "battalion";
}

/**
 * Derive symbology fields from a battle unit. Side maps attacker -> hostile and
 * defender -> friend; status is destroyed if destroyed (or strengthPct <= 0),
 * present_fully at >= 90% strength, otherwise present. Posture and tags become
 * modifier tokens.
 */
export function unitSymbology(unit: SymbologyUnitInput): SymbologyFields {
	const symbol = unit.meta?.symbol;
	const isAir =
		symbol === "air" ||
		unit.kind === "airgroup" ||
		unit.unitType === "fighter_squadron" ||
		unit.unitType === "bomber_squadron";
	const destroyed = !!unit.destroyed || (typeof unit.strengthPct === "number" && unit.strengthPct <= 0);
	const status: SymbologyStatus = destroyed
		? "destroyed"
		: typeof unit.strengthPct === "number" && unit.strengthPct >= 90
			? "present_fully"
			: "present";

	const modifiers: string[] = [];
	const seen = new Set<string>();
	const pushModifier = (value: string) => {
		const clean = sanitizeSidcToken(value).slice(0, 4);
		if (!clean || seen.has(clean)) return;
		seen.add(clean);
		modifiers.push(clean);
	};
	if (unit.posture) {
		const postureModifier = POSTURE_MODIFIERS[unit.posture.toLowerCase()];
		if (postureModifier) pushModifier(postureModifier);
	}
	for (const tag of unit.tags ?? []) pushModifier(tag);

	return {
		affiliation: unit.side === "attacker" ? "hostile" : "friend",
		symbolSet: isAir ? "air" : "land_unit",
		echelon: mapUnitEchelon(unit.echelon, unit.kind),
		status,
		functionId: unitFunctionId(unit),
		modifiers: modifiers.slice(0, 8)
	};
}

// ── (b) ATP 4-16-inspired movement control / March plan ───────────────────

export type RouteStatus = "green" | "amber" | "red" | "black";

export interface RouteStatusMeta {
	label: string;
	severity: number;
	summary: string;
}

/**
 * Internal simplification of ATP 4-16 route-status colours (Appendix E,
 * Table E-1 in the research notes). Text is a planning aid, not a
 * certified reproduction of the table.
 */
export const ATP_ROUTE_STATUS: Record<RouteStatus, RouteStatusMeta> = {
	green: {
		label: "GREEN",
		severity: 0,
		summary: "Route open; normal movement control and planning factors apply."
	},
	amber: {
		label: "AMBER",
		severity: 1,
		summary: "Route usable with restrictions: weather, visibility, terrain or capacity caution."
	},
	red: {
		label: "RED",
		severity: 2,
		summary: "Route heavily restricted; movement needs mitigation, security or light traffic only."
	},
	black: {
		label: "BLACK",
		severity: 3,
		summary: "Route not usable as planned; bypass, wait or deliberate engineer effort required."
	}
};

/** Planning speeds in km/h for clear weather; night values assume reduced visibility only. */
export const MARCH_SPEEDS_KPH = {
	motorway: { day: 48, night: 32 },
	trunk: { day: 40, night: 26 },
	primary: { day: 32, night: 22 },
	secondary: { day: 24, night: 16 },
	crossCountry: { day: 12, night: 8 }
} as const;

export type MarchSpeedClass = keyof typeof MARCH_SPEEDS_KPH;

export const PASS_TIME_GAP_MIN = 2;
export const MOVEMENT_CREDIT_UNIT_MIN = 60;
export const DEFAULT_VEHICLES_PER_WIDTH = 4;
export const DEFAULT_VEHICLES_PER_KM = 12;
export const MIN_DEFAULT_VEHICLES = 2;
export const MAX_DEFAULT_VEHICLES = 200;
export const MARCH_HALT_MIN_KM = 15;
export const MARCH_HALT_MINUTES = 15;

/**
 * Bridge military-load-class bands from the ATP 4-16 Table E-1 example cited in
 * the research notes: green > 100, amber 25-100, red 4-24, black < 4.
 */
export const BRIDGE_MLC_THRESHOLDS = {
	greenOver: 100,
	amberMin: 25,
	amberMax: 100,
	redMin: 4,
	redMax: 24,
	blackUnder: 4
} as const;

export function mlcRouteStatus(mlc: number): RouteStatus {
	const value = finitizeMlc(mlc);
	if (value > BRIDGE_MLC_THRESHOLDS.greenOver) return "green";
	if (value >= BRIDGE_MLC_THRESHOLDS.amberMin) return "amber";
	if (value >= BRIDGE_MLC_THRESHOLDS.redMin) return "red";
	return "black";
}

function finitizeMlc(mlc: number): number {
	return Number.isFinite(mlc) ? mlc : 0;
}

const WEATHER_EFFECTS: Record<string, { factor: number; severity: number; label: string }> = {
	clear: { factor: 1, severity: 0, label: "clear" },
	rain: { factor: 0.85, severity: 1, label: "rain" },
	fog: { factor: 0.75, severity: 1, label: "fog" },
	snow: { factor: 0.65, severity: 2, label: "snow" }
};

const UNKNOWN_WEATHER_EFFECT = { factor: 0.85, severity: 1, label: "adverse weather" };

const TERRAIN_MARCH_EFFECTS: Record<TerrainClass, { factor: number; severity: number; label: string }> = {
	clear: { factor: 1, severity: 0, label: "clear" },
	forest: { factor: 0.85, severity: 0, label: "forest" },
	slow: { factor: 0.7, severity: 1, label: "slow going" },
	restricted: { factor: 0.6, severity: 1, label: "restricted" },
	urban: { factor: 0.6, severity: 1, label: "dense urban" },
	water: { factor: 0.35, severity: 2, label: "water / marsh" }
};

export interface MarchPlanInput {
	routeKm: number;
	combatWidth?: number;
	vehicleCount?: number;
	roadClass?: RoadClass;
	weather?: "clear" | "rain" | "fog" | "snow" | string;
	night?: boolean;
	terrainClass?: TerrainClass;
	riverCrossings?: number;
	bridgeCapacityMlc?: number;
	engineerSupport?: boolean;
	threatLevel?: "low" | "medium" | "high";
}

export interface MarchCheckpoint {
	atKm: number;
	kind: "start" | "checkpoint" | "halt" | "release";
	label: string;
}

export interface MarchPlan {
	roadSpaceKm: number;
	passTimeMin: number;
	movementCreditMin: number;
	etaMinutes: number;
	routeStatus: RouteStatus;
	statusReasons: string[];
	checkpoints: MarchCheckpoint[];
	speedKph: number;
	crossings: number;
}

/** Default vehicle count: 4 per combat-width point, rounded and clamped 2..200. */
export function defaultVehicleCount(combatWidth = 1): number {
	const width = Number.isFinite(combatWidth) ? Math.max(0, combatWidth) : 0;
	return Math.min(MAX_DEFAULT_VEHICLES, Math.max(MIN_DEFAULT_VEHICLES, Math.round(width * DEFAULT_VEHICLES_PER_WIDTH)));
}

/**
 * Road space in km: column length (vehicles / vehiclesPerKm) plus inter-unit
 * time gaps converted to distance. Each gap entry's `count` is the number of
 * march units/serials, so it contributes max(0, count - 1) inter-unit gaps.
 *
 * Verified ATP 4-16 Appendix C planning example: 126 vehicles at 12 vehicles/km
 * = 10.5 km column; six march units have five 2-minute gaps at 24 km/h =
 * 5 * (2/60) * 24 = 4 km; total road space 14.5 km. The safety margin is
 * treated as folded into the planning density and explicit time gaps.
 */
export function roadSpaceKm(
	vehicleCount: number,
	vehiclesPerKm = DEFAULT_VEHICLES_PER_KM,
	gaps: { count: number; gapMin: number; speedKph: number }[] = []
): number {
	const vehicles = Number.isFinite(vehicleCount) ? Math.max(0, vehicleCount) : 0;
	const density = Number.isFinite(vehiclesPerKm) && vehiclesPerKm > 0 ? vehiclesPerKm : DEFAULT_VEHICLES_PER_KM;
	let space = vehicles / density;
	for (const gap of gaps) {
		const units = Number.isFinite(gap.count) ? Math.max(0, Math.floor(gap.count)) : 0;
		const gapMin = Number.isFinite(gap.gapMin) ? Math.max(0, gap.gapMin) : 0;
		const speed = Number.isFinite(gap.speedKph) ? Math.max(0, gap.speedKph) : 0;
		const gapCount = Math.max(0, units - 1);
		space += gapCount * (gapMin / 60) * speed;
	}
	return Math.max(0, space);
}

/**
 * Pass time in minutes: time for the whole column (road space) to pass a
 * point at speedKph. Degenerate non-positive input returns 0 rather than
 * Infinity so plans always stay finite.
 */
export function passTimeMinutes(roadSpaceKmValue: number, speedKph: number): number {
	if (!(Number.isFinite(roadSpaceKmValue) && roadSpaceKmValue > 0)) return 0;
	if (!(Number.isFinite(speedKph) && speedKph > 0)) return 0;
	return (roadSpaceKmValue / speedKph) * 60;
}

function normalizeCrossings(value: number | undefined): number {
	const n = finiteOr(value, 0);
	return Math.min(999, Math.max(0, Math.floor(n)));
}

function planCheckpoints(routeKm: number): MarchCheckpoint[] {
	const start: MarchCheckpoint = { atKm: 0, kind: "start", label: "Start" };
	const intermediate: MarchCheckpoint[] = [];
	const tolerance = 0.5;
	const step = Math.max(10, routeKm * 0.25);

	// At most three intermediate checkpoints: every ~10 km, widening to 25% of
	// the route on long marches so the whole plan stays at or below six points.
	for (let k = 1; k <= 3; k++) {
		const atKm = round2(k * step);
		if (atKm <= tolerance || atKm >= routeKm - tolerance) continue;
		intermediate.push({ atKm, kind: "checkpoint", label: `Checkpoint ${formatNum(atKm)} km` });
	}

	if (routeKm > MARCH_HALT_MIN_KM) {
		const haltKm = round1(routeKm / 2);
		const coincident = intermediate.find((point) => Math.abs(point.atKm - haltKm) <= tolerance);
		if (coincident) {
			coincident.kind = "halt";
			coincident.label = `Halt ${formatNum(coincident.atKm)} km (50%)`;
		} else {
			intermediate.push({ atKm: haltKm, kind: "halt", label: `Halt ${formatNum(haltKm)} km (50%)` });
		}
	}

	intermediate.sort((a, b) => a.atKm - b.atKm || (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
	return [start, ...intermediate, { atKm: routeKm, kind: "release", label: `Release ${formatNum(routeKm)} km` }];
}

/**
 * Plan a march deterministically.
 *
 * Planning assumptions:
 * - Route speed = road-class day/night speed (cross-country if roadClass is
 *   omitted) * weather factor * terrain factor. Known weather factors: clear 1,
 *   rain 0.85, fog 0.75, snow 0.65; unknown weather is treated as adverse
 *   (0.85). Terrain factors: clear 1, forest 0.85, slow 0.7, restricted 0.6,
 *   urban 0.6, water 0.35.
 * - Severity score adds: weather (rain/fog +1, snow +2), night +1, terrain
 *   (slow/restricted/urban +1, water +2 or +1 with engineer support), bridge
 *   MLC band (amber +1, red +2, black +3), river crossings without a listed
 *   bridge capacity (+1 with engineers, +3 without), extra +1 for multiple
 *   crossings without engineers, threat (medium +1, high +2). Score 0 -> green,
 *   1 -> amber, 2 -> red, >=3 -> black.
 * - roadSpaceKm treats the force as one serial (no inter-serial gaps); split
 *   into march units with roadSpaceKm directly when a multi-serial plan is needed.
 * - ETA = route travel time (routeKm / speed) + crossing delays (10/20/35/60
 *   min per crossing by bridge MLC green/amber/red/black; 25 with engineers and
 *   no listed bridge; 60 otherwise) + a 15-minute halt when routeKm > 15.
 * - Movement credit rounds pass time plus crossing delays up to a 60-minute
 *   block, minimum one block.
 * - routeKm <= 0 returns a zero plan with AMBER status and no checkpoints.
 */
export function planMarch(input: MarchPlanInput): MarchPlan {
	const rawRouteKm = finiteOr(input.routeKm, 0);
	const routeKm = Math.max(0, rawRouteKm);

	if (routeKm <= 0) {
		return {
			roadSpaceKm: 0,
			passTimeMin: 0,
			movementCreditMin: 0,
			etaMinutes: 0,
			routeStatus: "amber",
			statusReasons: ["Route length is zero; no march can be planned."],
			checkpoints: [],
			speedKph: 0,
			crossings: 0
		};
	}

	const isNight = !!input.night;
	const roadTable = input.roadClass ? MARCH_SPEEDS_KPH[input.roadClass] : undefined;
	const baseSpeed = (roadTable ?? MARCH_SPEEDS_KPH.crossCountry)[isNight ? "night" : "day"];

	const weatherKey = (input.weather ?? "clear").trim().toLowerCase() || "clear";
	const weather = WEATHER_EFFECTS[weatherKey] ?? UNKNOWN_WEATHER_EFFECT;
	const terrainKey = input.terrainClass ?? "clear";
	const terrain = TERRAIN_MARCH_EFFECTS[terrainKey] ?? TERRAIN_MARCH_EFFECTS.clear;
	const engineerSupport = !!input.engineerSupport;
	const threatKey = (input.threatLevel ?? "low").toLowerCase();

	const speedKph = round1(Math.max(0.1, baseSpeed * weather.factor * terrain.factor));
	const crossings = normalizeCrossings(input.riverCrossings);
	const hasBridgeCapacity = typeof input.bridgeCapacityMlc === "number" && Number.isFinite(input.bridgeCapacityMlc);
	const bridgeMlc = hasBridgeCapacity ? input.bridgeCapacityMlc! : 0;
	const bridgeStatus: RouteStatus | null = hasBridgeCapacity ? mlcRouteStatus(bridgeMlc) : null;

	let severity = 0;
	const statusReasons: string[] = [];

	if (weather.severity > 0) {
		severity += weather.severity;
		const label = WEATHER_EFFECTS[weatherKey] ? weather.label : `adverse weather (${weatherKey})`;
		statusReasons.push(`Weather (${label}) reduces speed to ${formatNum(speedKph)} km/h and raises route severity.`);
	}

	if (isNight) {
		severity += 1;
		statusReasons.push("Night movement reduces visibility and speed.");
	}

	if (terrain.severity > 0) {
		const terrainSeverity = terrainKey === "water" && engineerSupport ? 1 : terrain.severity;
		severity += terrainSeverity;
		statusReasons.push(`Terrain (${terrain.label}) slows movement and raises route severity.`);
	}

	if (hasBridgeCapacity && bridgeStatus) {
		severity += ATP_ROUTE_STATUS[bridgeStatus].severity;
		if (bridgeStatus === "amber") {
			statusReasons.push(
				`Bridge capacity MLC ${formatNum(bridgeMlc)} is in the amber band (25-100); traffic may be restricted.`
			);
		} else if (bridgeStatus === "red") {
			statusReasons.push(
				`Bridge capacity MLC ${formatNum(bridgeMlc)} is in the red band (4-24); only light traffic or mitigation is feasible.`
			);
		} else if (bridgeStatus === "black") {
			statusReasons.push(
				`Bridge capacity MLC ${formatNum(bridgeMlc)} is below 4 (black); the bridge cannot carry military loads.`
			);
		}
	}

	if (crossings > 0 && !hasBridgeCapacity) {
		if (engineerSupport) {
			severity += 1;
			statusReasons.push(`River crossings (${crossings}) require engineer bridging or assault support.`);
		} else {
			severity += 3;
			statusReasons.push(
				`River crossings (${crossings}) with no bridge capacity or engineer support are not crossable as planned.`
			);
		}
	}
	if (crossings > 1 && !engineerSupport) {
		severity += 1;
		statusReasons.push(`Multiple river crossings (${crossings}) without engineer support add congestion and risk.`);
	}

	if (threatKey === "medium") {
		severity += 1;
		statusReasons.push("Medium threat: screen the route and provide convoy security.");
	} else if (threatKey === "high") {
		severity += 2;
		statusReasons.push("High threat without dedicated security makes the route highly risky.");
	}

	const routeStatus: RouteStatus =
		severity <= 0 ? "green" : severity === 1 ? "amber" : severity === 2 ? "red" : "black";
	if (statusReasons.length === 0) {
		statusReasons.push("No limiting factors; route is open under normal movement control.");
	}

	const vehicles =
		typeof input.vehicleCount === "number" && Number.isFinite(input.vehicleCount)
			? Math.min(10000, Math.max(0, Math.round(input.vehicleCount)))
			: defaultVehicleCount(input.combatWidth ?? 1);
	const roadSpaceRaw = roadSpaceKm(vehicles);
	const passTimeRaw = passTimeMinutes(roadSpaceRaw, speedKph);

	const perCrossingDelay = (() => {
		if (hasBridgeCapacity && bridgeStatus) {
			if (bridgeStatus === "green") return 10;
			if (bridgeStatus === "amber") return 20;
			if (bridgeStatus === "red") return 35;
			return 60;
		}
		if (engineerSupport) return 25;
		return 60;
	})();
	const crossingDelayMin = crossings * perCrossingDelay;
	const haltDelayMin = routeKm > MARCH_HALT_MIN_KM ? MARCH_HALT_MINUTES : 0;
	const travelMin = (routeKm / speedKph) * 60;
	const etaMinutes = Math.round(travelMin + crossingDelayMin + haltDelayMin);
	const movementCreditMin =
		Math.ceil((passTimeRaw + crossingDelayMin) / MOVEMENT_CREDIT_UNIT_MIN) * MOVEMENT_CREDIT_UNIT_MIN;
	const credit = Math.max(MOVEMENT_CREDIT_UNIT_MIN, movementCreditMin);

	return {
		roadSpaceKm: round2(roadSpaceRaw),
		passTimeMin: round2(passTimeRaw),
		movementCreditMin: credit,
		etaMinutes,
		routeStatus,
		statusReasons,
		checkpoints: planCheckpoints(routeKm),
		speedKph,
		crossings
	};
}

// ── (c) FM 3-34-inspired gap crossing assessment ──────────────────────────

export type GapBridgingAssets = "none" | "hasty" | "deliberate";
export type GapCrossingMethod = "bridge" | "ford" | "assault_boat" | "bypass" | "not_crossable";

export interface GapCrossingInput {
	riverWidthKm: number;
	terrain?: TerrainClass;
	bridgingAssets?: GapBridgingAssets;
	engineerSupport?: boolean;
	threatLevel?: "low" | "medium" | "high";
	bridgeAvailable?: boolean;
}

export interface GapCrossingAssessment {
	method: GapCrossingMethod;
	crossingTimeMin: number;
	bridgeheadRadiusKm: number;
	engineerNeeded: boolean;
	risk: "low" | "medium" | "high";
	notes: string[];
}

// Internal planning thresholds (km). These are design choices inspired by
// FM 3-34 gap-crossing fundamentals, not certified doctrinal tables.
export const FORD_MAX_WIDTH_KM = 0.15;
export const HASTY_BRIDGE_MAX_KM = 0.35;
export const ASSAULT_BOAT_MAX_KM = 0.8;
export const DELIBERATE_BRIDGE_MAX_KM = 1.5;
export const BYPASS_MAX_WIDTH_KM = 1.0;

const FORDABLE_TERRAIN: Record<TerrainClass, boolean> = {
	clear: true,
	forest: true,
	slow: true,
	restricted: false,
	urban: false,
	water: false
};

/**
 * Assess a river / wet-gap crossing deterministically.
 *
 * Internal rules:
 * - width <= 0: ford (dry), 0 minutes, no bridgehead.
 * - Existing bridge always uses "bridge" (no engineers required).
 * - Deliberate bridging assets bridge gaps up to 1.5 km, otherwise not crossable.
 * - Ford: width <= 0.15 km and fordable terrain (clear, forest, slow).
 * - Hasty assets: bridge up to 0.35 km, assault boats up to 0.8 km, bypass up to
 *   1.0 km, otherwise not crossable.
 * - Engineer support without bridging assets: assault boats up to 0.8 km,
 *   bypass up to 1.0 km, otherwise not crossable.
 * - No assets and no engineers: bypass up to 1.0 km, otherwise not crossable;
 *   bypass is preferred over an improvised assault crossing when no assets exist.
 * - Crossing times assume one battalion-sized serial and scale with gap width
 *   and a threat multiplier (low 1, medium 1.15, high 1.35). Bridgehead radius
 *   is (1.5 + width * 3.5) * threat multiplier (low 1, medium 1.25, high 1.6),
 *   zero for bypass / not_crossable. Risk blends method base risk with threat.
 * - Notes use FM 3-34 gap-crossing fundamentals (surprise, preparation,
 *   flexible planning, traffic management, organization, speed, bridgehead
 *   security, bypass preference) as internal guidance, not as a compliance claim.
 */
export function assessGapCrossing(input: GapCrossingInput): GapCrossingAssessment {
	const width = Math.max(0, finiteOr(input.riverWidthKm, 0));
	const terrain: TerrainClass = input.terrain ?? "clear";
	const assets: GapBridgingAssets = input.bridgingAssets ?? "none";
	const engineerSupport = !!input.engineerSupport;
	const threat = input.threatLevel ?? "low";
	const bridgeAvailable = !!input.bridgeAvailable;

	if (width <= 0) {
		return {
			method: "ford",
			crossingTimeMin: 0,
			bridgeheadRadiusKm: 0,
			engineerNeeded: false,
			risk: "low",
			notes: ["No water gap: dry ford crossing; internal FM 3-34-inspired rule needs no bridging assets."]
		};
	}

	const fordable = width <= FORD_MAX_WIDTH_KM && (FORDABLE_TERRAIN[terrain] ?? false);
	let method: GapCrossingMethod;

	if (bridgeAvailable) {
		method = "bridge";
	} else if (assets === "deliberate") {
		method = width <= DELIBERATE_BRIDGE_MAX_KM ? "bridge" : "not_crossable";
	} else if (fordable) {
		method = "ford";
	} else if (assets === "hasty") {
		if (width <= HASTY_BRIDGE_MAX_KM) method = "bridge";
		else if (width <= ASSAULT_BOAT_MAX_KM) method = "assault_boat";
		else if (width <= BYPASS_MAX_WIDTH_KM) method = "bypass";
		else method = "not_crossable";
	} else if (engineerSupport) {
		if (width <= ASSAULT_BOAT_MAX_KM) method = "assault_boat";
		else if (width <= BYPASS_MAX_WIDTH_KM) method = "bypass";
		else method = "not_crossable";
	} else if (width <= BYPASS_MAX_WIDTH_KM) {
		method = "bypass";
	} else {
		method = "not_crossable";
	}

	const existingBridge = method === "bridge" && bridgeAvailable;
	const hastyBridge = method === "bridge" && !bridgeAvailable && assets === "hasty";
	const deliberateBridge = method === "bridge" && !bridgeAvailable && assets === "deliberate";

	const engineerNeeded =
		method === "bridge" ? !existingBridge : method === "assault_boat" || method === "not_crossable";

	const threatTimeMultiplier = threat === "high" ? 1.35 : threat === "medium" ? 1.15 : 1;
	let baseTime = 0;
	if (method === "bridge") {
		if (existingBridge) baseTime = 20 + width * 15;
		else if (hastyBridge) baseTime = 35 + width * 100;
		else if (deliberateBridge) baseTime = 90 + width * 120;
		else baseTime = 35 + width * 100;
	} else if (method === "ford") {
		baseTime = 15 + width * 60;
	} else if (method === "assault_boat") {
		baseTime = 45 + width * 90;
	} else if (method === "bypass") {
		baseTime = 60 + width * 60;
	}
	const crossingTimeMin = method === "not_crossable" ? 0 : Math.max(0, Math.round(baseTime * threatTimeMultiplier));

	const threatRadiusMultiplier = threat === "high" ? 1.6 : threat === "medium" ? 1.25 : 1;
	const bridgeheadRadiusKm =
		method === "bypass" || method === "not_crossable" ? 0 : round1((1.5 + width * 3.5) * threatRadiusMultiplier);

	let risk: "low" | "medium" | "high";
	if (method === "not_crossable") {
		risk = "high";
	} else {
		const baseRisk =
			method === "bridge" ? (existingBridge ? 0 : hastyBridge ? 2 : 1) : method === "assault_boat" ? 2 : 1;
		const threatRisk = threat === "high" ? 2 : threat === "medium" ? 1 : 0;
		const riskScore = baseRisk + threatRisk;
		risk = riskScore <= 1 ? "low" : riskScore === 2 ? "medium" : "high";
	}

	const notes: string[] = [];
	if (existingBridge) {
		notes.push(
			"Existing bridge: plan traffic management at both approaches and keep engineers available for route repair."
		);
		notes.push(
			"Bridgehead security on the far bank is required; internal rule inspired by FM 3-34 gap-crossing fundamentals."
		);
	} else if (deliberateBridge) {
		notes.push(
			"Deliberate bridging: extensive preparation and flexible planning dominate; keep assault bridging available for follow-on crossings where possible."
		);
		notes.push(
			"Establish a secured bridgehead with traffic management before releasing follow-on traffic (internal rule inspired by FM 3-34)."
		);
	} else if (hastyBridge) {
		notes.push(
			"Hasty bridging: speed and surprise matter more than extensive preparation; expect a smaller, less secure bridgehead (internal rule inspired by FM 3-34)."
		);
		notes.push("Engineer reconnaissance confirms the gap and crossing site before traffic commits.");
	} else if (method === "ford") {
		notes.push(
			"Ford: engineer reconnaissance verifies the banks and bottom; surprise and traffic management keep the crossing moving (internal rule inspired by FM 3-34)."
		);
		if (engineerSupport) notes.push("Engineer support improves lane marking and traffic management at the ford.");
		else notes.push("Limit traffic to a single verified lane and post bridgehead security on the far bank.");
	} else if (method === "assault_boat") {
		notes.push(
			"Assault boat: surprise, extensive preparation and organized traffic management are essential; secure the far-bank bridgehead before follow-on forces cross (internal rule inspired by FM 3-34)."
		);
	} else if (method === "bypass") {
		notes.push(
			"Bypass preferred: no adequate crossing assets or site; engineer reconnaissance confirms a bypass rather than forcing an assault crossing (internal rule inspired by FM 3-34)."
		);
	} else {
		notes.push(
			"Not crossable with current assets: gap exceeds bridging or assault capacity; reinforce engineers or find a bypass (internal rule inspired by FM 3-34)."
		);
	}

	if (threat === "high") {
		notes.push(
			"High threat: suppress far-bank positions and secure the bridgehead as a dedicated task before crossing."
		);
	} else if (threat === "medium") {
		notes.push("Medium threat: screen the crossing site and keep traffic management flexible.");
	}
	if (method === "not_crossable") {
		notes.push("Internal planning estimate: do not attempt an unprepared crossing.");
	}

	return { method, crossingTimeMin, bridgeheadRadiusKm, engineerNeeded, risk, notes };
}

// ── (d) WEGO / command cycle and SOP (Flashpoint-inspired) ────────────────

export type WeGoOrder =
	"assault" | "move_deliberate" | "move_hasty" | "screen" | "hold" | "rest_resupply" | "hunt" | "withdraw" | "fallback";

export type SopStance = "do_or_die" | "substantial" | "moderate" | "minimal";

export interface SopProfile {
	stance: SopStance;
	fireDisciplineKm: number;
	relocateAfterFire: boolean;
	preferRoads: boolean;
	avoidNbc: boolean;
	acceptLosses: "low" | "medium" | "high";
}

export interface WeGoOrderMeta {
	id: WeGoOrder;
	label: string;
	short: string;
	speedFactor: number;
	postureHint: string;
	description: string;
}

/** Order vocabulary inspired by the WEGO/Flashpoint order set in the research notes. */
export const WEGO_ORDERS: Record<WeGoOrder, WeGoOrderMeta> = {
	assault: {
		id: "assault",
		label: "Assault",
		short: "A",
		speedFactor: 0.7,
		postureHint: "attack",
		description: "Close with and destroy the enemy; slower tempo with full combat power."
	},
	move_deliberate: {
		id: "move_deliberate",
		label: "Move Deliberate",
		short: "MD",
		speedFactor: 0.85,
		postureHint: "march",
		description: "Planned movement with reconnaissance and security; controlled tempo."
	},
	move_hasty: {
		id: "move_hasty",
		label: "Move Hasty",
		short: "MH",
		speedFactor: 1,
		postureHint: "march",
		description: "Fast movement with minimal preparation; higher risk and fatigue."
	},
	screen: {
		id: "screen",
		label: "Screen",
		short: "S",
		speedFactor: 0.75,
		postureHint: "screen",
		description: "Cover a flank or axis with a thin, wide posture while reporting contact."
	},
	hold: {
		id: "hold",
		label: "Hold",
		short: "H",
		speedFactor: 0,
		postureHint: "defend",
		description: "Defend in place, dig in and hold the position."
	},
	rest_resupply: {
		id: "rest_resupply",
		label: "Rest & Resupply",
		short: "R",
		speedFactor: 0,
		postureHint: "reserve",
		description: "Pause to recover organization and supply in a reserve posture."
	},
	hunt: {
		id: "hunt",
		label: "Hunt",
		short: "HT",
		speedFactor: 0.65,
		postureHint: "screen",
		description: "Move cautiously to find and engage the enemy from a prepared fire position."
	},
	withdraw: {
		id: "withdraw",
		label: "Withdraw",
		short: "W",
		speedFactor: 0.9,
		postureHint: "reserve",
		description: "Break contact and move rearward under control, avoiding a decisive fight."
	},
	fallback: {
		id: "fallback",
		label: "Fallback",
		short: "F",
		speedFactor: 0.95,
		postureHint: "march",
		description: "Fall back to the next position while keeping pressure on the enemy."
	}
};

const SOP_BY_STANCE: Record<SopStance, SopProfile> = {
	do_or_die: {
		stance: "do_or_die",
		fireDisciplineKm: 2,
		relocateAfterFire: false,
		preferRoads: false,
		avoidNbc: false,
		acceptLosses: "high"
	},
	substantial: {
		stance: "substantial",
		fireDisciplineKm: 3,
		relocateAfterFire: false,
		preferRoads: true,
		avoidNbc: false,
		acceptLosses: "high"
	},
	moderate: {
		stance: "moderate",
		fireDisciplineKm: 4.5,
		relocateAfterFire: true,
		preferRoads: true,
		avoidNbc: true,
		acceptLosses: "medium"
	},
	minimal: {
		stance: "minimal",
		fireDisciplineKm: 6,
		relocateAfterFire: true,
		preferRoads: true,
		avoidNbc: true,
		acceptLosses: "low"
	}
};

/** SOP preset derived from a stance. Shorter fireDisciplineKm means closer, more aggressive fighting. */
export function sopFromStance(stance: SopStance): SopProfile {
	return { ...SOP_BY_STANCE[stance] };
}

/** Editable planning defaults; attacker pushes with substantial losses accepted, defender is more cautious. */
export const DEFAULT_SOP: Record<"attacker" | "defender", SopProfile> = {
	attacker: sopFromStance("substantial"),
	defender: sopFromStance("moderate")
};

const SIDE_CYCLE_CODE: Record<"attacker" | "defender", number> = {
	attacker: 0x0a11,
	defender: 0x0d3f
};

/**
 * Deterministic WEGO command-cycle length in whole minutes, clamped 20..60.
 * Formula: base * (0.7 + 0.6 * hashUnit) * sideFactor, where hashUnit comes
 * from hash32(seed, side code, turn) and sideFactor is 1.08 for the attacker
 * (more coordination burden) and 0.92 for the defender (more responsive).
 * With the default base of 30 this yields roughly 20..42 minutes; larger
 * bases can reach the 60-minute cap.
 */
export function commandCycleMinutes(side: "attacker" | "defender", turn: number, seed: number, base = 30): number {
	const safeTurn = Number.isFinite(turn) ? Math.max(0, Math.trunc(turn)) : 0;
	const safeSeed = Number.isFinite(seed) ? Math.trunc(seed) : 0;
	const hashUnit = hash32(safeSeed, SIDE_CYCLE_CODE[side], safeTurn, 0x51c7) / 4294967296;
	const safeBase = Number.isFinite(base) ? base : 30;
	const jitter = 0.7 + hashUnit * 0.6;
	const sideFactor = side === "attacker" ? 1.08 : 0.92;
	return Math.min(60, Math.max(20, Math.round(safeBase * jitter * sideFactor)));
}

export interface OrderEffects {
	speedFactor: number;
	fireFactor: number;
	defenseFactor: number;
	fatigueRisk: number;
}

const ORDER_EFFECT_TABLE: Record<WeGoOrder, OrderEffects> = {
	assault: { speedFactor: 0.7, fireFactor: 1.25, defenseFactor: 0.75, fatigueRisk: 0.9 },
	move_deliberate: { speedFactor: 0.85, fireFactor: 0.85, defenseFactor: 0.9, fatigueRisk: 0.35 },
	move_hasty: { speedFactor: 1, fireFactor: 0.6, defenseFactor: 0.7, fatigueRisk: 0.7 },
	screen: { speedFactor: 0.75, fireFactor: 0.9, defenseFactor: 0.65, fatigueRisk: 0.4 },
	hold: { speedFactor: 0, fireFactor: 0.85, defenseFactor: 1.3, fatigueRisk: 0.15 },
	rest_resupply: { speedFactor: 0, fireFactor: 0.35, defenseFactor: 0.6, fatigueRisk: 0 },
	hunt: { speedFactor: 0.65, fireFactor: 1.1, defenseFactor: 0.7, fatigueRisk: 0.5 },
	withdraw: { speedFactor: 0.9, fireFactor: 0.55, defenseFactor: 0.95, fatigueRisk: 0.65 },
	fallback: { speedFactor: 0.95, fireFactor: 0.75, defenseFactor: 1, fatigueRisk: 0.55 }
};

/** Deterministic multipliers for an order; speedFactor matches WEGO_ORDERS. */
export function orderEffects(order: WeGoOrder): OrderEffects {
	const effects = ORDER_EFFECT_TABLE[order];
	return { ...effects, speedFactor: WEGO_ORDERS[order].speedFactor };
}

// ── (e) FM 3-0-inspired after-action learning points ──────────────────────

export type AarSeverity = "info" | "warn" | "critical";

export interface AarUnitInput {
	name: string;
	side: "attacker" | "defender";
	posture: string;
	strengthPct: number;
	organization: number;
	supply: number;
	stackCount: number;
	crowded: boolean;
	terrain: "clear" | "forest" | "slow" | "restricted" | "urban" | "water";
	clippedByRiver: boolean;
	attack: number;
	defense: number;
}

export interface AarObjectiveInput {
	name: string;
	owner: "attacker" | "defender" | "contested" | "neutral";
	points: number;
}

export interface AarCasualtyCounts {
	attacker: number;
	defender: number;
}

export interface AarGround {
	attacker: number;
	defender: number;
	neutral: number;
}

export interface AarRoundInput {
	number: number;
	attackerDamage: number;
	defenderDamage: number;
	attackersEngaged: number;
	defendersEngaged: number;
}

export interface AarInput {
	units: AarUnitInput[];
	objectives: { name: string; owner: "attacker" | "defender" | "contested" | "neutral"; points: number }[];
	casualtyCounts: { attacker: number; defender: number };
	ground: { attacker: number; defender: number; neutral: number };
	rounds: {
		number: number;
		attackerDamage: number;
		defenderDamage: number;
		attackersEngaged: number;
		defendersEngaged: number;
	}[];
}

export interface AarObservation {
	id: string;
	severity: AarSeverity;
	title: string;
	detail: string;
}

const AAR_MAX_OBSERVATIONS = 8;

const SEVERITY_RANK: Record<AarSeverity, number> = {
	critical: 0,
	warn: 1,
	info: 2
};

function listNames(names: string[], max = 4): string {
	if (names.length <= max) return names.join(", ");
	return `${names.slice(0, max).join(", ")} (+${names.length - max} more)`;
}

function nonNegative(value: number | undefined, fallback = 0): number {
	const n = finiteOr(value, fallback);
	return Math.max(0, n);
}

/**
 * Turn an engagement summary into deterministic after-action learning points.
 * Thresholds are internal planning rules inspired by FM 3-0's AAR framing,
 * not doctrinal scoring tables. Observations are sorted by severity (critical,
 * warn, info) then id, and capped at eight. An empty or eventless input still
 * returns one informational observation.
 */
export function analyzeAfterAction(input: AarInput): AarObservation[] {
	const units = input.units ?? [];
	const objectives = input.objectives ?? [];
	const rounds = input.rounds ?? [];
	const casualtyCounts = input.casualtyCounts ?? { attacker: 0, defender: 0 };
	const ground = input.ground ?? { attacker: 0, defender: 0, neutral: 0 };
	const active = units.filter((unit) => nonNegative(unit.strengthPct) > 0);
	const observations: AarObservation[] = [];

	let needMutualSupport = false;
	let needReconstitute = false;
	let needGapPrep = false;

	const crowded = active.filter((unit) => unit.crowded || unit.stackCount > 1);
	if (crowded.length > 0) {
		const maxStack = Math.max(
			...crowded.map((unit) => (unit.crowded ? Math.max(2, Math.floor(unit.stackCount)) : Math.floor(unit.stackCount)))
		);
		const severity: AarSeverity = maxStack >= 3 ? "critical" : "warn";
		observations.push({
			id: "crowding",
			severity,
			title: "Units crowded or stacked",
			detail: `${crowded.length} unit(s) share ground with another formation (max stack ${maxStack}): ${listNames(
				crowded.map((unit) => unit.name)
			)}. Re-space into mutually supporting positions instead of crowding one area.`
		});
		needMutualSupport = true;
	}

	const lowOrganization = active.filter((unit) => unit.organization < 40);
	if (lowOrganization.length > 0) {
		const minOrg = Math.min(...lowOrganization.map((unit) => unit.organization));
		observations.push({
			id: "low_organization",
			severity: minOrg < 20 ? "critical" : "warn",
			title: "Low organization",
			detail: `${listNames(lowOrganization.map((unit) => unit.name))} below 40% organization (lowest ${formatNum(
				minOrg
			)}%). Withdraw them to reconstitute command and cohesion before the next fight.`
		});
		needReconstitute = true;
	}

	const lowSupply = active.filter((unit) => unit.supply < 35);
	if (lowSupply.length > 0) {
		const minSupply = Math.min(...lowSupply.map((unit) => unit.supply));
		observations.push({
			id: "low_supply",
			severity: minSupply < 15 ? "critical" : "warn",
			title: "Supply shortage",
			detail: `${listNames(lowSupply.map((unit) => unit.name))} below 35% supply (lowest ${formatNum(
				minSupply
			)}%). Prioritise resupply or a rest-and-resupply order before further engagement.`
		});
		needReconstitute = true;
	}

	const neutralObjectives = objectives.filter((objective) => objective.owner === "neutral" && objective.points > 0);
	if (neutralObjectives.length > 0) {
		const totalPoints = neutralObjectives.reduce((sum, objective) => sum + objective.points, 0);
		const maxPoints = Math.max(...neutralObjectives.map((objective) => objective.points));
		observations.push({
			id: "undefended_objectives",
			severity: maxPoints >= 50 || totalPoints >= 80 ? "critical" : "warn",
			title: "Undefended objectives",
			detail: `${neutralObjectives.length} neutral objective(s) worth ${totalPoints} VP are unclaimed: ${listNames(
				neutralObjectives.map((objective) => `${objective.name} (${objective.points})`)
			)}. Cover them with mutually supporting forces or accept abandoning them.`
		});
		needMutualSupport = true;
	}

	const clipped = active.filter((unit) => unit.clippedByRiver);
	if (clipped.length > 0) {
		observations.push({
			id: "river_clipped",
			severity: clipped.length >= 3 ? "critical" : "warn",
			title: "Positions clipped by a river",
			detail: `${listNames(clipped.map((unit) => unit.name))} ${
				clipped.length === 1 ? "is" : "are"
			} clipped by a river; the obstacle breaks footprint and mutual support. Prepare a gap crossing (engineer reconnaissance, bridging or assault assets, traffic management and bridgehead security) or reposition.`
		});
		needGapPrep = true;
	}

	if (rounds.length > 0) {
		const imbalancedRounds = rounds.filter((round) => {
			const a = nonNegative(round.attackersEngaged);
			const d = nonNegative(round.defendersEngaged);
			if (a === 0 && d === 0) return false;
			if (a === 0 || d === 0) return true;
			return Math.max(a, d) >= 2 * Math.min(a, d);
		});
		if (imbalancedRounds.length > 0) {
			const severity: AarSeverity =
				imbalancedRounds.length >= Math.max(2, Math.ceil(rounds.length / 2)) ? "critical" : "warn";
			observations.push({
				id: "engagement_imbalance",
				severity,
				title: "Engagement imbalance",
				detail: `${imbalancedRounds.length} of ${rounds.length} round(s) had a side fighting alone or at a 2:1 or worse force ratio. Rebalance the line, reinforce engaged units and use mutual support to avoid defeat in detail.`
			});
			needMutualSupport = true;
		}

		const sortedRounds = [...rounds].sort((a, b) => a.number - b.number);
		let bestRound: AarRoundInput | null = null;
		let bestDiff = 0;
		let totalDamage = 0;
		for (const round of sortedRounds) {
			const a = nonNegative(round.attackerDamage);
			const d = nonNegative(round.defenderDamage);
			totalDamage += a + d;
			const diff = Math.abs(a - d);
			if (diff > bestDiff) {
				bestDiff = diff;
				bestRound = round;
			}
		}
		if (bestRound && bestDiff > 0) {
			const a = nonNegative(bestRound.attackerDamage);
			const d = nonNegative(bestRound.defenderDamage);
			const severity: AarSeverity =
				bestDiff >= 20 || (totalDamage > 0 && bestDiff / totalDamage >= 0.6) ? "warn" : "info";
			observations.push({
				id: "one_sided_round",
				severity,
				title: "Most one-sided round",
				detail: `Round ${bestRound.number} produced the largest damage swing: attacker dealt ${formatNum(
					a
				)}, defender dealt ${formatNum(d)} (difference ${formatNum(bestDiff)}). Plan fires and support to avoid lopsided exchanges.`
			});
		}
	}

	const attackerCasualties = nonNegative(casualtyCounts.attacker);
	const defenderCasualties = nonNegative(casualtyCounts.defender);
	const totalCasualties = attackerCasualties + defenderCasualties;
	if (totalCasualties > 0) {
		const high = Math.max(attackerCasualties, defenderCasualties);
		const low = Math.min(attackerCasualties, defenderCasualties);
		const ratioText = low > 0 ? `${formatNum(high / low)}:1` : `${formatNum(high)}:0`;
		let severity: AarSeverity = "info";
		if (high >= 2 * Math.max(1, low) && high > low) severity = "warn";
		if (high >= 3 * Math.max(1, low) && high >= 3) severity = "critical";
		if (severity !== "info") needReconstitute = true;
		observations.push({
			id: "casualty_ratio",
			severity,
			title: severity === "info" ? "Casualties were roughly balanced" : "One side took most casualties",
			detail: `Attacker losses ${formatNum(attackerCasualties)}, defender losses ${formatNum(
				defenderCasualties
			)} (ratio ${ratioText}). ${
				severity === "info"
					? "Keep pressure balanced and preserve reserves."
					: "Reconstitute and resupply depleted formations before committing them again."
			}`
		});
	}

	const groundAttacker = nonNegative(ground.attacker);
	const groundDefender = nonNegative(ground.defender);
	const groundNeutral = nonNegative(ground.neutral);
	const groundTotal = groundAttacker + groundDefender + groundNeutral;
	if (groundTotal > 0) {
		let tail: string;
		if (groundNeutral >= 50) {
			tail = "Most of the sector remains unclaimed; dominate key terrain or accept a narrow front.";
		} else if (groundAttacker > groundDefender + 15) {
			tail = "Attacker holds the larger share; consolidate gains and restore mutual support.";
		} else if (groundDefender > groundAttacker + 15) {
			tail = "Defender holds the larger share; attacker must mass, find a new axis or prepare a deliberate crossing.";
		} else {
			tail = "Ground control is balanced; keep reserves ready to exploit local success.";
		}
		observations.push({
			id: "ground_share",
			severity: groundNeutral >= 50 ? "warn" : "info",
			title: "Ground share",
			detail: `Attacker ${formatNum(groundAttacker)}%, defender ${formatNum(groundDefender)}%, neutral ${formatNum(
				groundNeutral
			)}%. ${tail}`
		});
	}

	const recommendations: string[] = [];
	if (needMutualSupport) {
		recommendations.push(
			"Restore mutual support: re-space crowded units, cover unclaimed objectives and reinforce the weaker side of lopsided engagements."
		);
	}
	if (needReconstitute) {
		recommendations.push(
			"Reconstitute and resupply depleted or low-organization formations before committing them again."
		);
	}
	if (needGapPrep) {
		recommendations.push(
			"Prepare the river crossing: engineer reconnaissance, bridging or assault assets, traffic management and bridgehead security."
		);
	}
	if (recommendations.length > 0) {
		observations.push({
			id: "recommendations",
			severity: "info",
			title: "Recommendations",
			detail: recommendations.join(" ")
		});
	}

	if (observations.length === 0) {
		const hasContent =
			units.length > 0 || rounds.length > 0 || objectives.length > 0 || totalCasualties > 0 || groundTotal > 0;
		if (!hasContent) {
			return [
				{
					id: "no_data",
					severity: "info",
					title: "Insufficient data for after-action analysis",
					detail:
						"No units, objectives or engagement rounds were provided; record at least one round to generate learning points."
				}
			];
		}
		const parts: string[] = [];
		if (units.length > 0) parts.push(`${units.length} unit(s)`);
		if (rounds.length > 0) parts.push(`${rounds.length} round(s)`);
		if (objectives.length > 0) parts.push(`${objectives.length} objective(s)`);
		return [
			{
				id: "steady_state",
				severity: "info",
				title: "No friction points detected",
				detail: `Reviewed ${parts.join(", ")} with no crowding, readiness, river, engagement or casualty issues above planning thresholds.`
			}
		];
	}

	observations.sort(
		(a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
	);
	return observations.slice(0, AAR_MAX_OBSERVATIONS);
}

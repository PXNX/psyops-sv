// Fleet-at-sea: a hex sea grid, movable ships, ports and docks, and the
// weapons that make sea control more than a number on a spreadsheet.
//
// This file is intentionally pure data + pure functions. The client imports it
// to draw the hex map and plan moves; the server imports it to resolve those
// moves (services/military/fleet.ts). Nothing here touches the database or
// SvelteKit virtual modules.
//
// Catches up with the older abstraction in naval.config.ts: that file still
// resolves state-level "naval operations" (blockades, bombardments). Here the
// same ideas are spatial — a minefield sits on a hex, a carrier's air wing
// reaches three hexes, a blockade is a ring of mines around a port.

import { latLonToMap, mapToLatLon } from "../../utils/military.js";
import { parsePath, pointInRing, ringNesting, type Pt } from "../../utils/svg-path.js";

// ── Hex grid ────────────────────────────────────────────────────────────────

/** An axial hex coordinate (pointy-top orientation). */
export interface Hex {
	q: number;
	r: number;
}

/**
 * The whole theatre is a bounded axial grid. Hexes outside do not exist.
 *
 * The grid is calibrated to the world map: 50 columns × 25 rows gives cells
 * of about 7° × 7° — clearly readable hexes on the 1400×600 map, while an EEZ
 * of two rings still reaches out from a coastline.
 */
export const HEX_BOUNDS = { minQ: 0, maxQ: 49, minR: 0, maxR: 24 } as const;

/** Radius of one hex in the standalone console-view helpers, in pixels. */
export const HEX_SIZE = 54;

/** The six axial neighbour directions, clockwise from east. */
const HEX_DIRECTIONS: readonly Hex[] = [
	{ q: 1, r: 0 },
	{ q: 1, r: -1 },
	{ q: 0, r: -1 },
	{ q: -1, r: 0 },
	{ q: -1, r: 1 },
	{ q: 0, r: 1 }
];

export function hexKey(h: Hex): string {
	return `${h.q},${h.r}`;
}

/** Centre of a hex in real coordinates, the exact inverse of `hexFromLatLon`. */
export function hexToLatLon(h: Hex): { lat: number; lon: number } {
	const p = hexToMap(h);
	const ll = mapToLatLon(p.x, p.y);
	// The map projection wraps longitude at ±180°. Hexes on the right-hand
	// seam would otherwise come back as -179° and round-trip to the far left
	// of the grid. Report them as 179.9°E instead.
	if (p.x > WORLD_MAP_SIZE.width - 30 && ll.lon < -170) ll.lon = 179.9;
	return ll;
}

/** The six corners of a hex as lat/lon, for tools that think geographically. */
export function hexPolygonLatLon(h: Hex): { lat: number; lon: number }[] {
	return hexPolygonMap(h).map((p) => mapToLatLon(p.x, p.y));
}

/** The world map's viewBox, in SVG units. */
export const WORLD_MAP_SIZE = { width: 1400, height: 600 } as const;

/** In-plane offsets of the grid: pointy-top columns √3r apart, rows 1.5r. */
function gridMetrics() {
	const spanQ = HEX_BOUNDS.maxQ - HEX_BOUNDS.minQ;
	const spanR = HEX_BOUNDS.maxR - HEX_BOUNDS.minR;
	const rows = spanR + 1;
	// Axial rows skew to the right by r/2 columns. The widest row spans
	// spanQ + spanR/2 hexes, so size the grid against that, not just `cols`.
	const size = Math.min(
		WORLD_MAP_SIZE.width / (spanQ + spanR / 2 + 1) / Math.sqrt(3),
		WORLD_MAP_SIZE.height / rows / 1.5
	);
	return {
		size,
		colStep: Math.sqrt(3) * size,
		rowStep: 1.5 * size,
		x0: 0,
		y0: (WORLD_MAP_SIZE.height - rows * 1.5 * size) / 2
	};
}

/** Hex radius in world-map SVG units. */
export function mapHexSize(): number {
	return gridMetrics().size;
}

/** A hex centre in world-map SVG units. The grid lives on the map, so it
 *  tiles evenly even though the world-map projection distorts lat/lon. */
export function hexToMap(h: Hex): { x: number; y: number } {
	const { colStep, rowStep, x0, y0 } = gridMetrics();
	return {
		x: x0 + colStep * (h.q - HEX_BOUNDS.minQ + (h.r - HEX_BOUNDS.minR) / 2),
		y: y0 + rowStep * (h.r - HEX_BOUNDS.minR)
	};
}

/** The hex containing a point in world-map SVG units. */
export function mapToHex(x: number, y: number): Hex {
	const { colStep, rowStep, x0, y0 } = gridMetrics();
	const rf = (y - y0) / rowStep;
	const qf = (x - x0) / colStep - rf / 2;
	// Cube rounding keeps the result on a proper axial lattice.
	let rx = Math.round(qf);
	let ry = Math.round(rf);
	let rz = Math.round(-qf - rf);
	const dx = Math.abs(rx - qf);
	const dy = Math.abs(ry - rf);
	const dz = Math.abs(rz + qf + rf);
	if (dx > dy && dx > dz) rx = -ry - rz;
	else if (dy > dz) ry = -rx - rz;
	else rz = -rx - ry;
	return {
		q: Math.max(HEX_BOUNDS.minQ, Math.min(HEX_BOUNDS.maxQ, rx)),
		r: Math.max(HEX_BOUNDS.minR, Math.min(HEX_BOUNDS.maxR, ry))
	};
}

/** The six corners of a hex in world-map SVG units, for drawing. */
export function hexPolygonMap(h: Hex): { x: number; y: number }[] {
	const centre = hexToMap(h);
	const size = mapHexSize();
	const corners: { x: number; y: number }[] = [];
	for (let i = 0; i < 6; i++) {
		const angle = ((60 * i - 30) * Math.PI) / 180;
		corners.push({ x: centre.x + size * Math.cos(angle), y: centre.y + size * Math.sin(angle) });
	}
	return corners;
}

/**
 * Outline of a group of hexes as SVG path data in world-map units.
 *
 * Every hex edge shared by two members is internal and is dropped; the
 * remaining edges are chained into loops. The result is one region-shaped
 * outline that follows the hex grid, which is how both EEZs and airspace
 * sectors are drawn. Returns an empty string for an empty group.
 */
export function hexUnionPath(hexes: Hex[]): string {
	type Pt = { x: number; y: number };
	const key = (p: Pt) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
	const edges = new Map<string, { from: Pt; to: Pt; used: boolean }>();
	for (const h of hexes) {
		const corners = hexPolygonMap(h);
		for (let i = 0; i < 6; i++) {
			const from = corners[i]!;
			const to = corners[(i + 1) % 6]!;
			const a = key(from);
			const b = key(to);
			const id = a < b ? `${a}|${b}` : `${b}|${a}`;
			const existing = edges.get(id);
			if (existing) existing.used = true;
			else edges.set(id, { from, to, used: false });
		}
	}
	const boundary = [...edges.values()].filter((e) => !e.used);
	if (!boundary.length) return "";
	const byStart = new Map<string, number[]>();
	boundary.forEach((e, i) => {
		const k = key(e.from);
		const list = byStart.get(k) ?? [];
		list.push(i);
		byStart.set(k, list);
	});
	const used = new Set<number>();
	const loops: Pt[][] = [];
	for (let i = 0; i < boundary.length; i++) {
		if (used.has(i)) continue;
		const loop: Pt[] = [];
		let cursor = i;
		let guard = 0;
		while (!used.has(cursor) && guard++ <= boundary.length) {
			used.add(cursor);
			const edge = boundary[cursor]!;
			loop.push(edge.from);
			const next = byStart.get(key(edge.to))?.find((n) => !used.has(n));
			if (next == null) break;
			cursor = next;
		}
		if (loop.length >= 3) loops.push(loop);
	}
	return loops.map((loop) => `M${loop.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}Z`).join("");
}

/** Map a geographic position onto the sea grid (for shore-based effects). */
export function hexFromLatLon(latitude: number, longitude: number): Hex {
	const p = latLonToMap(latitude, longitude);
	return mapToHex(p.x, p.y);
}

export function parseHexKey(key: string): Hex {
	const [q, r] = key.split(",").map(Number);
	return { q: q ?? 0, r: r ?? 0 };
}

export function inBounds(h: Hex): boolean {
	return (
		Number.isInteger(h.q) &&
		Number.isInteger(h.r) &&
		h.q >= HEX_BOUNDS.minQ &&
		h.q <= HEX_BOUNDS.maxQ &&
		h.r >= HEX_BOUNDS.minR &&
		h.r <= HEX_BOUNDS.maxR
	);
}

/** Distance in hex steps. */
export function hexDistance(a: Hex, b: Hex): number {
	const dq = a.q - b.q;
	const dr = a.r - b.r;
	return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

/** In-bounds hexes one step from `h`. */
export function hexNeighbors(h: Hex): Hex[] {
	return HEX_DIRECTIONS.map((d) => ({ q: h.q + d.q, r: h.r + d.r })).filter(inBounds);
}

/** Every in-bounds hex within `radius` steps of `h` (including `h`). */
export function hexesInRange(h: Hex, radius: number): Hex[] {
	const out: Hex[] = [];
	// Walk only the hex disk around `h` (cube distance ≤ radius) clipped to the
	// map, instead of scanning the whole grid for every call. Same order as a
	// full q-major scan: q ascending, r ascending.
	const qMin = Math.max(HEX_BOUNDS.minQ, h.q - radius);
	const qMax = Math.min(HEX_BOUNDS.maxQ, h.q + radius);
	for (let q = qMin; q <= qMax; q++) {
		const dq = q - h.q;
		const rMin = Math.max(HEX_BOUNDS.minR, h.r + Math.max(-radius, -dq - radius));
		const rMax = Math.min(HEX_BOUNDS.maxR, h.r + Math.min(radius, -dq + radius));
		for (let r = rMin; r <= rMax; r++) out.push({ q, r });
	}
	return out;
}

/** Pointy-top axial → pixel centre, for the SVG map. */
export function hexToPixel(h: Hex, size = HEX_SIZE): { x: number; y: number } {
	return {
		x: size * Math.sqrt(3) * (h.q + h.r / 2),
		y: size * 1.5 * h.r
	};
}

/** The `points` attribute of one hex polygon. */
export function hexPolygon(h: Hex, size = HEX_SIZE): string {
	const { x, y } = hexToPixel(h, size);
	const pts: string[] = [];
	for (let i = 0; i < 6; i++) {
		const angle = ((60 * i - 30) * Math.PI) / 180;
		pts.push(`${(x + size * Math.cos(angle)).toFixed(1)},${(y + size * Math.sin(angle)).toFixed(1)}`);
	}
	return pts.join(" ");
}

/** Bounds of the drawn map, for an SVG viewBox. */
export function hexMapViewBox(size = HEX_SIZE): { minX: number; minY: number; width: number; height: number } {
	const corners = [
		hexToPixel({ q: HEX_BOUNDS.minQ, r: HEX_BOUNDS.minR }, size),
		hexToPixel({ q: HEX_BOUNDS.maxQ, r: HEX_BOUNDS.minR }, size),
		hexToPixel({ q: HEX_BOUNDS.minQ, r: HEX_BOUNDS.maxR }, size),
		hexToPixel({ q: HEX_BOUNDS.maxQ, r: HEX_BOUNDS.maxR }, size)
	];
	const pad = size * 1.2;
	const minX = Math.min(...corners.map((c) => c.x)) - pad;
	const maxX = Math.max(...corners.map((c) => c.x)) + pad;
	const minY = Math.min(...corners.map((c) => c.y)) - pad;
	const maxY = Math.max(...corners.map((c) => c.y)) + pad;
	return {
		minX: Math.floor(minX),
		minY: Math.floor(minY),
		width: Math.ceil(maxX - minX),
		height: Math.ceil(maxY - minY)
	};
}

function cubeLerp(a: Hex, b: Hex, t: number): { x: number; y: number; z: number } {
	const ax = a.q;
	const az = a.r;
	const ay = -ax - az;
	const bx = b.q;
	const bz = b.r;
	const by = -bx - bz;
	return {
		x: ax + (bx - ax) * t,
		y: ay + (by - ay) * t,
		z: az + (bz - az) * t
	};
}

function cubeRound(c: { x: number; y: number; z: number }): Hex {
	let rx = Math.round(c.x);
	let ry = Math.round(c.y);
	let rz = Math.round(c.z);
	const dx = Math.abs(rx - c.x);
	const dy = Math.abs(ry - c.y);
	const dz = Math.abs(rz - c.z);
	if (dx > dy && dx > dz) rx = -ry - rz;
	else if (dy > dz) ry = -rx - rz;
	else rz = -rx - ry;
	return { q: rx, r: rz };
}

/** Hexes along a straight line from `a` to `b`, endpoints included. */
export function hexLine(a: Hex, b: Hex): Hex[] {
	const n = hexDistance(a, b);
	if (n === 0) return [a];
	const out: Hex[] = [];
	for (let i = 0; i <= n; i++) out.push(cubeRound(cubeLerp(a, b, i / n)));
	return out;
}

/**
 * Shortest path on the hex grid. `blocked` hexes are impassable, except the
 * destination (so a blockade stops you next to the danger, not short of it).
 * Returns `null` when no route exists.
 */
export function findPath(from: Hex, to: Hex, blocked: Set<string> = new Set()): Hex[] | null {
	if (!inBounds(from) || !inBounds(to)) return null;
	if (hexKey(from) === hexKey(to)) return [from];
	const target = hexKey(to);
	const queue: Hex[] = [from];
	const cameFrom = new Map<string, string | null>([[hexKey(from), null]]);
	while (queue.length) {
		const current = queue.shift()!;
		for (const next of hexNeighbors(current)) {
			const key = hexKey(next);
			if (cameFrom.has(key)) continue;
			if (blocked.has(key) && key !== target) continue;
			cameFrom.set(key, hexKey(current));
			if (key === target) {
				const path: Hex[] = [];
				let cursor: string | null = key;
				while (cursor) {
					path.unshift(parseHexKey(cursor));
					cursor = cameFrom.get(cursor) ?? null;
				}
				return path;
			}
			queue.push(next);
		}
	}
	return null;
}

// ── Weapons ─────────────────────────────────────────────────────────────────

export type TargetKind = "surface" | "sub" | "air";
export type WeaponId = "fighters" | "vls" | "heli_asw" | "light_guns" | "light_aa" | "torpedo" | "gnss_jam";

export interface WeaponDef {
	id: WeaponId;
	label: string;
	/** Range in hexes. */
	range: number;
	damage: number;
	targets: TargetKind[];
}

export const FLEET_WEAPONS: Record<WeaponId, WeaponDef> = {
	fighters: { id: "fighters", label: "Fighters", range: 3, damage: 16, targets: ["surface", "air"] },
	vls: { id: "vls", label: "VLS missiles", range: 3, damage: 22, targets: ["surface"] },
	heli_asw: { id: "heli_asw", label: "ASW helicopters", range: 2, damage: 18, targets: ["sub"] },
	light_guns: { id: "light_guns", label: "Light guns", range: 1, damage: 10, targets: ["surface"] },
	light_aa: { id: "light_aa", label: "Light AA", range: 2, damage: 12, targets: ["air"] },
	torpedo: { id: "torpedo", label: "Torpedoes", range: 1, damage: 34, targets: ["surface"] },
	gnss_jam: { id: "gnss_jam", label: "GNSS jammer", range: 3, damage: 0, targets: ["surface", "sub"] }
};

export const FLEET_WEAPON_IDS = Object.keys(FLEET_WEAPONS) as WeaponId[];

// ── Ship classes ────────────────────────────────────────────────────────────

export type ShipClassId =
	| "carrier"
	| "frigate"
	| "helipad"
	| "support_ship"
	| "corvette"
	| "destroyer"
	| "light_aa"
	| "gnss_jammer"
	| "torpedo_sub"
	| "vls_sub"
	| "container_ship"
	| "roro_ferry"
	| "tanker";

export type ShipCategory = "capital" | "escort" | "submarine" | "civilian";
export type CargoKind = "container" | "vehicle" | "fuel";

export interface ShipClassDef {
	id: ShipClassId;
	label: string;
	short: string;
	category: ShipCategory;
	role: string;
	blurb: string;
	/** Hit points. */
	hp: number;
	/** Hours needed to steam one hex. */
	moveHours: number;
	fuelCapacity: number;
	fuelPerHex: number;
	cargo: { kind: CargoKind | null; capacity: number };
	/** Point-defence strength: reduces incoming fighter/missile hits. */
	aa: number;
	/** Anti-submarine strength: needed to find and hit submarines. */
	asw: number;
	/** How hard the hull is to detect; surface ships see subs only with ASW. */
	stealth: number;
	/** How far this ship's sensors/spotting reach beyond one hex. */
	spotting: number;
	/** Can refuel other ships at sea (tankers, support ships). */
	fuelTransfer: boolean;
	/** Can lay mines (frigates and submarines). */
	minelayer: boolean;
	/** Can clear enemy minefields (corvettes). */
	minesweeper?: boolean;
	weapons: WeaponId[];
	build: { money: number; steel: number; hours: number };
	/** Treasury upkeep per day while afloat. */
	upkeep: number;
}

export const SHIP_CLASSES: Record<ShipClassId, ShipClassDef> = {
	// ── Capital ships ────────────────────────────────────────────────────────
	carrier: {
		id: "carrier",
		label: "Aircraft carrier",
		short: "CV",
		category: "capital",
		role: "Air wing · extended aerial range",
		blurb:
			"Its fighters reach three hexes, scouting the sea and striking surface ships and aircraft far beyond gun range.",
		hp: 220,
		moveHours: 2,
		fuelCapacity: 240,
		fuelPerHex: 8,
		cargo: { kind: null, capacity: 0 },
		aa: 8,
		asw: 2,
		stealth: 0,
		spotting: 4,
		fuelTransfer: false,
		minelayer: false,
		weapons: ["fighters", "light_aa"],
		build: { money: 3_500_000, steel: 3_000, hours: 48 },
		upkeep: 9_000
	},
	frigate: {
		id: "frigate",
		label: "Frigate",
		short: "FF",
		category: "capital",
		role: "VLS · surface strike · minelayer",
		blurb: "Vertical launch missiles hit ships three hexes away; the hull can also seed a minefield for blockade.",
		hp: 140,
		moveHours: 1.5,
		fuelCapacity: 160,
		fuelPerHex: 5,
		cargo: { kind: null, capacity: 0 },
		aa: 5,
		asw: 4,
		stealth: 1,
		spotting: 2,
		fuelTransfer: false,
		minelayer: true,
		weapons: ["vls", "light_aa"],
		build: { money: 1_200_000, steel: 1_100, hours: 20 },
		upkeep: 3_500
	},
	helipad: {
		id: "helipad",
		label: "Helipad cruiser",
		short: "LH",
		category: "capital",
		role: "Helicopters · anti-submarine",
		blurb:
			"A flight deck for ASW helicopters: it finds and hunts submarines two hexes out and guards the fleet's belly.",
		hp: 170,
		moveHours: 1.8,
		fuelCapacity: 190,
		fuelPerHex: 6,
		cargo: { kind: null, capacity: 0 },
		aa: 6,
		asw: 12,
		stealth: 0,
		spotting: 3,
		fuelTransfer: false,
		minelayer: false,
		weapons: ["heli_asw", "light_guns"],
		build: { money: 1_600_000, steel: 1_500, hours: 26 },
		upkeep: 4_500
	},

	// ── Escorts ──────────────────────────────────────────────────────────────
	support_ship: {
		id: "support_ship",
		label: "Support ship",
		short: "AO",
		category: "escort",
		role: "Replenishment at sea",
		blurb: "Carries fuel and spares to keep the task group steaming far from a port.",
		hp: 110,
		moveHours: 2,
		fuelCapacity: 300,
		fuelPerHex: 6,
		cargo: { kind: "fuel", capacity: 300 },
		aa: 2,
		asw: 0,
		stealth: 0,
		spotting: 1,
		fuelTransfer: true,
		minelayer: false,
		weapons: [],
		build: { money: 650_000, steel: 700, hours: 14 },
		upkeep: 1_800
	},
	corvette: {
		id: "corvette",
		label: "Corvette",
		short: "CT",
		category: "escort",
		role: "Light fires · coastal escort",
		blurb: "Cheap, quick hull with light guns for close action and convoy work.",
		hp: 90,
		moveHours: 1,
		fuelCapacity: 100,
		fuelPerHex: 3,
		cargo: { kind: null, capacity: 0 },
		aa: 3,
		asw: 2,
		stealth: 1,
		spotting: 1,
		fuelTransfer: false,
		minelayer: false,
		minesweeper: true,
		weapons: ["light_guns"],
		build: { money: 320_000, steel: 320, hours: 8 },
		upkeep: 900
	},
	destroyer: {
		id: "destroyer",
		label: "Destroyer",
		short: "DD",
		category: "escort",
		role: "VLS · fleet air defence",
		blurb: "Missile-armed escort that screens the capital ships and reaches out to three hexes.",
		hp: 130,
		moveHours: 1.2,
		fuelCapacity: 150,
		fuelPerHex: 4,
		cargo: { kind: null, capacity: 0 },
		aa: 7,
		asw: 5,
		stealth: 1,
		spotting: 2,
		fuelTransfer: false,
		minelayer: false,
		weapons: ["vls", "light_aa"],
		build: { money: 900_000, steel: 850, hours: 16 },
		upkeep: 2_600
	},
	light_aa: {
		id: "light_aa",
		label: "Light AA ship",
		short: "AA",
		category: "escort",
		role: "Point defence against aircraft",
		blurb: "A wall of light flak: it shreds incoming fighters and missiles before they reach the task group.",
		hp: 80,
		moveHours: 1,
		fuelCapacity: 90,
		fuelPerHex: 3,
		cargo: { kind: null, capacity: 0 },
		aa: 16,
		asw: 0,
		stealth: 0,
		spotting: 1,
		fuelTransfer: false,
		minelayer: false,
		weapons: ["light_aa"],
		build: { money: 280_000, steel: 280, hours: 7 },
		upkeep: 800
	},
	gnss_jammer: {
		id: "gnss_jammer",
		label: "GNSS jammer ship",
		short: "EW",
		category: "escort",
		role: "Electronic warfare · GNSS denial",
		blurb:
			"Blinds satellite navigation for every hostile ship within three hexes: they steam slower and their guided weapons miss more often. The same trick is flown by fighter squadrons and dug in with air-defence battalions.",
		hp: 95,
		moveHours: 1.2,
		fuelCapacity: 140,
		fuelPerHex: 4,
		cargo: { kind: null, capacity: 0 },
		aa: 5,
		asw: 0,
		stealth: 1,
		spotting: 2,
		fuelTransfer: false,
		minelayer: false,
		weapons: ["gnss_jam", "light_aa"],
		build: { money: 780_000, steel: 520, hours: 13 },
		upkeep: 1_700
	},

	// ── Submarines ───────────────────────────────────────────────────────────
	torpedo_sub: {
		id: "torpedo_sub",
		label: "Torpedo submarine",
		short: "SS",
		category: "submarine",
		role: "Torpedo · silent hunter",
		blurb: "Hard to find without ASW; a close torpedo shot can cripple a capital ship.",
		hp: 70,
		moveHours: 1.5,
		fuelCapacity: 120,
		fuelPerHex: 3,
		cargo: { kind: null, capacity: 0 },
		aa: 0,
		asw: 0,
		stealth: 10,
		spotting: 1,
		fuelTransfer: false,
		minelayer: true,
		weapons: ["torpedo"],
		build: { money: 700_000, steel: 600, hours: 15 },
		upkeep: 1_600
	},
	vls_sub: {
		id: "vls_sub",
		label: "VLS submarine",
		short: "SSV",
		category: "submarine",
		role: "Submarine-launched missiles",
		blurb: "Strikes surface ships from three hexes while staying beneath the surface.",
		hp: 80,
		moveHours: 1.6,
		fuelCapacity: 130,
		fuelPerHex: 3,
		cargo: { kind: null, capacity: 0 },
		aa: 0,
		asw: 0,
		stealth: 8,
		spotting: 2,
		fuelTransfer: false,
		minelayer: true,
		weapons: ["vls"],
		build: { money: 1_050_000, steel: 900, hours: 19 },
		upkeep: 2_200
	},

	// ── Civilian ships ───────────────────────────────────────────────────────
	container_ship: {
		id: "container_ship",
		label: "Container ship",
		short: "CV-C",
		category: "civilian",
		role: "Container freight",
		blurb: "Moves containers between ports. Slow and defenceless — it needs escorts or safe lanes.",
		hp: 80,
		moveHours: 2.5,
		fuelCapacity: 140,
		fuelPerHex: 4,
		cargo: { kind: "container", capacity: 900 },
		aa: 0,
		asw: 0,
		stealth: 0,
		spotting: 0,
		fuelTransfer: false,
		minelayer: false,
		weapons: [],
		build: { money: 420_000, steel: 450, hours: 12 },
		upkeep: 700
	},
	roro_ferry: {
		id: "roro_ferry",
		label: "Ro-Ro ferry",
		short: "FR",
		category: "civilian",
		role: "Vehicles and passengers",
		blurb: "Roll-on/roll-off deck for vehicles and people; the backbone of short sea routes.",
		hp: 90,
		moveHours: 2,
		fuelCapacity: 110,
		fuelPerHex: 3,
		cargo: { kind: "vehicle", capacity: 500 },
		aa: 0,
		asw: 0,
		stealth: 0,
		spotting: 0,
		fuelTransfer: false,
		minelayer: false,
		weapons: [],
		build: { money: 300_000, steel: 330, hours: 10 },
		upkeep: 550
	},
	tanker: {
		id: "tanker",
		label: "Tanker",
		short: "TK",
		category: "civilian",
		role: "Fuel cargo · fleet replenishment",
		blurb: "Hauls fuel between ports and can top up warships at sea through its transfer hoses.",
		hp: 85,
		moveHours: 2.2,
		fuelCapacity: 130,
		fuelPerHex: 4,
		cargo: { kind: "fuel", capacity: 1200 },
		aa: 0,
		asw: 0,
		stealth: 0,
		spotting: 0,
		fuelTransfer: true,
		minelayer: false,
		weapons: [],
		build: { money: 380_000, steel: 400, hours: 11 },
		upkeep: 650
	}
};

export const SHIP_CLASS_IDS = Object.keys(SHIP_CLASSES) as ShipClassId[];
export const SHIP_CATEGORIES: ShipCategory[] = ["capital", "escort", "submarine", "civilian"];

export const SHIP_CATEGORY_LABEL: Record<ShipCategory, string> = {
	capital: "Capital ships",
	escort: "Escorts",
	submarine: "Submarines",
	civilian: "Civilian ships"
};

export function shipClass(id: string): ShipClassDef | undefined {
	return SHIP_CLASSES[id as ShipClassId];
}

/** A ship's bare hull type for combat targeting. */
export function targetKind(id: ShipClassId): TargetKind {
	return SHIP_CLASSES[id].category === "submarine"
		? "sub"
		: SHIP_CLASSES[id].category === "civilian"
			? "surface"
			: "surface";
}

// ── Fleet doctrines ────────────────────────────────────────────────────────
// A fleet fights the way its admiral has drilled it. Doctrines are free to
// switch and deliberately modest: they tilt a battle rather than decide it,
// and they reward a fleet composed for the role they describe.

export type FleetDoctrineId = "gunline" | "carrier_screen" | "wolfpack" | "coastal_guard";

export interface FleetDoctrineDef {
	id: FleetDoctrineId;
	label: string;
	tagline: string;
	blurb: string;
	tone: "amber" | "blue" | "green" | "red";
	/** Outgoing damage multiplier. */
	damage: number;
	/** Incoming damage divisor: above 1 means tougher. */
	defence: number;
	/** Dock repair speed multiplier. */
	repair: number;
	/** Hull categories the doctrine is built around. */
	favoured: ShipCategory[];
}

export const FLEET_DOCTRINES: Record<FleetDoctrineId, FleetDoctrineDef> = {
	gunline: {
		id: "gunline",
		label: "Gunline",
		tagline: "Heavy guns, thin screen",
		blurb:
			"Concentrate fire from the capital ships. Rewards a battle line of carriers and big hulls, but the screen pays for it.",
		tone: "amber",
		damage: 1.08,
		defence: 0.98,
		repair: 1,
		favoured: ["capital"]
	},
	carrier_screen: {
		id: "carrier_screen",
		label: "Carrier Screen",
		tagline: "Concentric air defence",
		blurb:
			"Escorts form a tight bubble around the flattops: harder to hit and quicker to patch, at the cost of some punch.",
		tone: "blue",
		damage: 0.96,
		defence: 1.1,
		repair: 1.05,
		favoured: ["escort"]
	},
	wolfpack: {
		id: "wolfpack",
		label: "Wolfpack",
		tagline: "Hunt in packs",
		blurb: "Submarines and torpedo boats press the attack. More damage out, less staying power in a stand-up fight.",
		tone: "red",
		damage: 1.12,
		defence: 0.92,
		repair: 0.95,
		favoured: ["submarine"]
	},
	coastal_guard: {
		id: "coastal_guard",
		label: "Coastal Guard",
		tagline: "Defend the littorals",
		blurb: "Shallow-water defence: tougher in a brawl and much faster in the dock, with no offensive edge.",
		tone: "green",
		damage: 0.97,
		defence: 1.1,
		repair: 1.3,
		favoured: ["escort", "civilian"]
	}
};

export const FLEET_DOCTRINE_IDS = Object.keys(FLEET_DOCTRINES) as FleetDoctrineId[];
export const DEFAULT_FLEET_DOCTRINE: FleetDoctrineId = "gunline";
/** Extra damage/defence a fleet gets when every hull fits the doctrine. */
export const DOCTRINE_FIT_BONUS = 0.05;

/** Look a doctrine up, falling back to the default for unknown ids. */
export function fleetDoctrine(id: string | null | undefined): FleetDoctrineDef {
	return FLEET_DOCTRINES[id as FleetDoctrineId] ?? FLEET_DOCTRINES[DEFAULT_FLEET_DOCTRINE];
}

/** Share of hulls (0..1) whose category the doctrine is built around. */
export function doctrineFit(doctrine: FleetDoctrineDef, classes: readonly ShipClassId[]): number {
	if (!classes.length || !doctrine.favoured.length) return 0;
	const matching = classes.filter((id) => doctrine.favoured.includes(SHIP_CLASSES[id]?.category)).length;
	return matching / classes.length;
}

/**
 * The multipliers a fleet actually fights with: base doctrine values plus a
 * small fit bonus for hulls that match its role. `defence` divides incoming
 * damage, so above 1 is good.
 */
export function doctrineModifiers(
	id: string | null | undefined,
	classes: readonly ShipClassId[] = []
): { damage: number; defence: number; repair: number } {
	const doctrine = fleetDoctrine(id);
	const fit = doctrineFit(doctrine, classes) * DOCTRINE_FIT_BONUS;
	return {
		damage: doctrine.damage * (1 + fit),
		defence: doctrine.defence * (1 + fit),
		repair: doctrine.repair
	};
}

// ── Flagship ───────────────────────────────────────────────────────────────
// One hull per fleet flies the admiral's flag. Its crew is the fleet's
// standard: a share of its veteran bonuses reaches every ship, and the
// formation fights with a little more cohesion just for having it.

export const FLAGSHIP = {
	/** Share of the flagship crew's rank bonus passed to the whole fleet. */
	crewShare: 0.5,
	/** Flat defence bonus while a fleet has a flagship. */
	cohesion: 0.03
} as const;

/** Fleet-wide attack/defence multipliers from the flagship's crew rank. */
export function flagshipBonus(flagshipExperience: number): { damage: number; defence: number } {
	const rank = shipRank(flagshipExperience);
	return {
		damage: 1 + (rank.damage - 1) * FLAGSHIP.crewShare,
		defence: 1 + (rank.defence - 1) * FLAGSHIP.crewShare + FLAGSHIP.cohesion
	};
}

// ── Exclusive economic zones ────────────────────────────────────────────────
// Regions are not hexagons: a coastal region has an irregular outline, and its
// maritime claim is the seawater offshore. Since the world map only stores a
// region centroid, we approximate its EEZ by the ring of sea hexes around that
// centroid that do not contain another region. Ports are placed on the nearest
// free hex in that ring, so every coastal region's EEZ is at least large
// enough to hold its port and the neighbouring sea lanes.

export const EEZ = {
	/** How many hex rings the maritime claim reaches from the coastline. */
	radiusHexes: 2,
	/** The port itself sits one hex offshore (inside the EEZ). */
	portDistanceHexes: 1
} as const;

type GeoRegion = { id: number; latitude: unknown; longitude: unknown };

/** The sea hexes claimed by a coastal region, excluding land and neighbours' claims. */
export function eezHexes(region: GeoRegion, allRegions: GeoRegion[]): Hex[] {
	const centre = hexFromLatLon(Number(region.latitude), Number(region.longitude));
	const land = new Set(allRegions.map((r) => hexKey(hexFromLatLon(Number(r.latitude), Number(r.longitude)))));
	return hexesInRange(centre, EEZ.radiusHexes).filter((h) => hexKey(h) !== hexKey(centre) && !land.has(hexKey(h)));
}

/** Pick a port hex inside the region's EEZ that no other port occupies. */
export function portHexForRegion(region: GeoRegion, allRegions: GeoRegion[], taken: Set<string>): Hex | null {
	const centre = hexFromLatLon(Number(region.latitude), Number(region.longitude));
	const candidates = eezHexes(region, allRegions).sort(
		(a, b) => hexDistance(a, centre) - hexDistance(b, centre) || a.q - b.q || a.r - b.r
	);
	return candidates.find((h) => !taken.has(hexKey(h))) ?? null;
}

// ── Coastline rings ────────────────────────────────────────────────────────
// A region's map outline is a set of rings: its land plus every ring nested in
// it. A nested ring is a hole in the land - inland water such as a lake or an
// inland sea - and a ring nested in that is an island, and so on. Only the
// outermost rings face open water, so only they are coast: inland water must
// never grow an EEZ, a port or a coastal flag.

/** A point in world-map SVG units. */
export type MapPoint = Pt;

export interface CoastRings {
	/** How many valid rings the outline had. */
	rings: number;
	/** Outermost rings: coast that faces the open sea (and its islands). */
	sea: MapPoint[][];
	/** Odd-depth rings: inland water (lakes, inland seas), never a coast. */
	inland: MapPoint[][];
}

/**
 * Split a region path's rings by nesting. A ring contained in another ring of
 * the same path is a hole in the land: odd depth is water, even depth is land
 * inside that water (an island in a lake).
 */
export function classifyCoastRings(rings: MapPoint[][]): CoastRings {
	const { depth } = ringNesting(rings);
	return {
		rings: rings.length,
		sea: rings.filter((_, i) => depth[i] === 0),
		inland: rings.filter((_, i) => depth[i]! % 2 === 1)
	};
}

/** Parse one region outline and split it into sea coast and inland water. */
export function coastRingsFromPath(d: string): CoastRings {
	return classifyCoastRings(parsePath(d).filter((ring) => ring.length >= 3));
}

/** Whether a map point falls in one of the inland water rings. */
export function inInlandWater(p: MapPoint, rings: MapPoint[][]): boolean {
	return rings.some((ring) => pointInRing(p, ring));
}

// ── Airspace (Luftraum) ─────────────────────────────────────────────────────
// Aerial mode thinks in sectors, not single hexes: several sea hexes and the
// regions above them are grouped into one airspace block for planning.

export const AIRSPACE = { cols: 16, rows: 8 } as const;

export function airspaceSectorOf(h: Hex): string {
	const qSpan = HEX_BOUNDS.maxQ - HEX_BOUNDS.minQ + 1;
	const rSpan = HEX_BOUNDS.maxR - HEX_BOUNDS.minR + 1;
	const col = Math.max(0, Math.min(AIRSPACE.cols - 1, Math.floor(((h.q - HEX_BOUNDS.minQ) / qSpan) * AIRSPACE.cols)));
	const row = Math.max(0, Math.min(AIRSPACE.rows - 1, Math.floor(((h.r - HEX_BOUNDS.minR) / rSpan) * AIRSPACE.rows)));
	return `LR-${String.fromCharCode(65 + row)}${col + 1}`;
}

/** All airspace sectors with the sea hexes they contain. */
export function airspaceSectors(): { id: string; hexes: Hex[] }[] {
	const sectors = new Map<string, Hex[]>();
	for (let r = HEX_BOUNDS.minR; r <= HEX_BOUNDS.maxR; r++) {
		for (let q = HEX_BOUNDS.minQ; q <= HEX_BOUNDS.maxQ; q++) {
			const h = { q, r };
			const id = airspaceSectorOf(h);
			const list = sectors.get(id) ?? [];
			list.push(h);
			sectors.set(id, list);
		}
	}
	return [...sectors.entries()].map(([id, hexes]) => ({ id, hexes }));
}

const AIRSPACE_SECTORS: readonly { id: string; hexes: Hex[] }[] = airspaceSectors();
const AIRSPACE_HEXES = new Map(AIRSPACE_SECTORS.map((s) => [s.id, s.hexes]));
const AIRSPACE_SECTOR_ID_SET = new Set(AIRSPACE_SECTORS.map((s) => s.id));

/** Every airspace sector id, row-major (LR-A1 … LR-H16). */
export function airspaceSectorIds(): string[] {
	return AIRSPACE_SECTORS.map((s) => s.id);
}

/** Whether an id names one of the derived airspace sectors. */
export function isAirspaceSectorId(id: string): boolean {
	return AIRSPACE_SECTOR_ID_SET.has(id);
}

/** Every in-bounds hex of an airspace sector. Unknown ids return an empty list. */
export function airspaceSectorHexes(id: string): Hex[] {
	return AIRSPACE_HEXES.get(id) ?? [];
}

/** The sector's geometric centre on the hex grid (average of its hexes). */
export function airspaceSectorCentre(id: string): Hex {
	const hexes = airspaceSectorHexes(id);
	if (!hexes.length) return { q: 0, r: 0 };
	return {
		q: Math.round(hexes.reduce((sum, h) => sum + h.q, 0) / hexes.length),
		r: Math.round(hexes.reduce((sum, h) => sum + h.r, 0) / hexes.length)
	};
}

// ── Sea zones ──────────────────────────────────────────────────────────────
// A coarser grid over the same hex theatre: naval commands think in named
// zones (as in a wargame's sea areas), while ships and mines stay on hexes.
// Zones are derived, not stored: every hex belongs to exactly one, so the map
// and the panels can always agree without schema changes.

export const SEA_ZONES = { cols: 6, rows: 4 } as const;

function seaZoneGrid() {
	return {
		qSpan: HEX_BOUNDS.maxQ - HEX_BOUNDS.minQ + 1,
		rSpan: HEX_BOUNDS.maxR - HEX_BOUNDS.minR + 1
	};
}

/** The sea zone a hex belongs to, e.g. "SZ-C4". */
export function seaZoneOf(h: Hex): string {
	const { qSpan, rSpan } = seaZoneGrid();
	const col = Math.max(0, Math.min(SEA_ZONES.cols - 1, Math.floor(((h.q - HEX_BOUNDS.minQ) / qSpan) * SEA_ZONES.cols)));
	const row = Math.max(0, Math.min(SEA_ZONES.rows - 1, Math.floor(((h.r - HEX_BOUNDS.minR) / rSpan) * SEA_ZONES.rows)));
	return `SZ-${String.fromCharCode(65 + row)}${col + 1}`;
}

export function seaZoneIds(): string[] {
	const out: string[] = [];
	for (let row = 0; row < SEA_ZONES.rows; row++) {
		for (let col = 0; col < SEA_ZONES.cols; col++) out.push(`SZ-${String.fromCharCode(65 + row)}${col + 1}`);
	}
	return out;
}

const SEA_ZONE_ID_SET = new Set(seaZoneIds());

/** Whether an id names one of the derived sea zones. */
export function isSeaZoneId(id: string): boolean {
	return SEA_ZONE_ID_SET.has(id);
}

/** Toggle one sector in an assignment set, keeping the order stable. */
export function toggleSector(assigned: readonly string[], id: string): string[] {
	const set = new Set(assigned);
	if (set.has(id)) set.delete(id);
	else set.add(id);
	return [...set];
}

/** Every in-bounds hex of a zone. Unknown ids return an empty list. */
export function seaZoneHexes(id: string): Hex[] {
	const out: Hex[] = [];
	for (let q = HEX_BOUNDS.minQ; q <= HEX_BOUNDS.maxQ; q++) {
		for (let r = HEX_BOUNDS.minR; r <= HEX_BOUNDS.maxR; r++) {
			const h = { q, r };
			if (seaZoneOf(h) === id) out.push(h);
		}
	}
	return out;
}

/** The zone's geometric centre on the hex grid (average of its hexes). */
export function seaZoneCentre(id: string): Hex {
	const hexes = seaZoneHexes(id);
	if (!hexes.length) return { q: 0, r: 0 };
	const q = Math.round(hexes.reduce((sum, h) => sum + h.q, 0) / hexes.length);
	const r = Math.round(hexes.reduce((sum, h) => sum + h.r, 0) / hexes.length);
	return { q, r };
}

/** Named ocean/sea anchors, matched to zone centres to label the grid. */
const SEA_ZONE_ANCHORS: { name: string; lat: number; lon: number }[] = [
	{ name: "Arctic Ocean", lat: 82, lon: 0 },
	{ name: "Bering Sea", lat: 58, lon: -178 },
	{ name: "North Pacific", lat: 44, lon: -160 },
	{ name: "Central Pacific", lat: 12, lon: -150 },
	{ name: "South Pacific", lat: -34, lon: -125 },
	{ name: "Gulf of Alaska", lat: 55, lon: -145 },
	{ name: "North Atlantic", lat: 46, lon: -34 },
	{ name: "Central Atlantic", lat: 16, lon: -30 },
	{ name: "South Atlantic", lat: -36, lon: -16 },
	{ name: "Hudson Bay", lat: 60, lon: -85 },
	{ name: "Caribbean Sea", lat: 15, lon: -75 },
	{ name: "Gulf of Mexico", lat: 25, lon: -90 },
	{ name: "North Sea", lat: 56, lon: 3 },
	{ name: "Baltic Sea", lat: 57, lon: 20 },
	{ name: "Mediterranean", lat: 36, lon: 18 },
	{ name: "Black Sea", lat: 43, lon: 34 },
	{ name: "Red Sea", lat: 20, lon: 38 },
	{ name: "Arabian Sea", lat: 15, lon: 63 },
	{ name: "Bay of Bengal", lat: 15, lon: 88 },
	{ name: "Indian Ocean", lat: -10, lon: 75 },
	{ name: "South China Sea", lat: 15, lon: 115 },
	{ name: "Yellow Sea", lat: 35, lon: 123 },
	{ name: "Sea of Japan", lat: 40, lon: 135 },
	{ name: "Sea of Okhotsk", lat: 53, lon: 150 },
	{ name: "Coral Sea", lat: -18, lon: 155 },
	{ name: "Tasman Sea", lat: -40, lon: 160 },
	{ name: "Mozambique Channel", lat: -18, lon: 42 },
	{ name: "Gulf of Guinea", lat: 0, lon: 5 },
	{ name: "Southern Ocean", lat: -60, lon: 0 },
	{ name: "Drake Passage", lat: -58, lon: -65 }
];

/** Great-circle distance in degrees between two lat/lon points. */
function angularDistance(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
	const rad = Math.PI / 180;
	const dLat = (b.lat - a.lat) * rad;
	const dLon = (((b.lon - a.lon + 540) % 360) - 180) * rad;
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
	return 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Names for the default 6×4 grid, read off the world map: row A is the
 * northern belt, row D the southern one. Kept explicit because the map's
 * projection compresses the poles, so a nearest-ocean-anchor match drifts
 * there (a "Red Sea" at 35°S would be worse than no name at all).
 */
const SEA_ZONE_NAME_TABLE: Record<string, string> = {
	"SZ-A1": "North Pacific",
	"SZ-A2": "Hudson Bay",
	"SZ-A3": "North Atlantic",
	"SZ-A4": "North Sea",
	"SZ-A5": "Kara Sea",
	"SZ-A6": "Sea of Okhotsk",
	"SZ-B1": "Central Pacific",
	"SZ-B2": "Caribbean Sea",
	"SZ-B3": "Central Atlantic",
	"SZ-B4": "Mediterranean",
	"SZ-B5": "Arabian Sea",
	"SZ-B6": "South China Sea",
	"SZ-C1": "South Pacific",
	"SZ-C2": "Peru Basin",
	"SZ-C3": "South Atlantic",
	"SZ-C4": "Gulf of Guinea",
	"SZ-C5": "Indian Ocean",
	"SZ-C6": "Coral Sea",
	"SZ-D1": "Southern Pacific",
	"SZ-D2": "Drake Passage",
	"SZ-D3": "Brazil Basin",
	"SZ-D4": "Mozambique Channel",
	"SZ-D5": "Southern Indian Ocean",
	"SZ-D6": "Tasman Sea"
};

/** Fallback names (nearest anchor) for grids other than the default 6×4. */
const SEA_ZONE_ANCHOR_NAMES: Map<string, string> = (() => {
	const names = new Map<string, string>();
	for (const id of seaZoneIds()) {
		const ll = hexToLatLon(seaZoneCentre(id));
		const nearest = [...SEA_ZONE_ANCHORS].sort((a, b) => angularDistance(a, ll) - angularDistance(b, ll))[0]!;
		names.set(id, nearest.name);
	}
	return names;
})();

export function seaZoneName(id: string): string {
	return SEA_ZONE_NAME_TABLE[id] ?? SEA_ZONE_ANCHOR_NAMES.get(id) ?? id;
}

// ── Hull strength ──────────────────────────────────────────────────────────
// One number for "how much warship is this", used by the map's sea-zone
// balance panel: remaining hit points plus the hull's own firepower.

export function hullStrength(id: ShipClassId, health = 100): number {
	const def = SHIP_CLASSES[id];
	if (!def) return 0;
	const hp = (def.hp * Math.max(0, Math.min(100, health))) / 100;
	return Math.round(hp + firepower(id));
}

/** Summed hull strength of a group of ships (unknown classes count zero). */
export function forceHullStrength(units: { shipClass: string; health?: number }[]): number {
	return units.reduce((sum, u) => {
		const def = shipClass(u.shipClass);
		return def ? sum + hullStrength(def.id, u.health ?? 100) : sum;
	}, 0);
}

/** Whether enemy mines sit on or next to a port, closing it (see fleet.ts). */
export function portBlockadedByMines(
	port: Hex & { stateId: number },
	mines: { q: number; r: number; stateId: number }[],
	sideStateIds: Iterable<number>
): boolean {
	const side = new Set(sideStateIds);
	side.add(port.stateId);
	return mines.some((m) => !side.has(m.stateId) && hexDistance(m, port) <= 1);
}

// ── Facilities and costs ────────────────────────────────────────────────────

/** Treasury/materials costs for building facilities and laying mines. */
export const FACILITY = {
	port: { money: 800_000, steel: 600, hours: 0 },
	dock: { money: 1_000_000, steel: 900 },
	/** Per dock level: one construction slot and faster repairs. */
	maxDockLevel: 4,
	/** Ports expand by level too: each level adds fuel storage. */
	maxPortLevel: 5,
	portUpgrade: { money: 600_000, steel: 500 },
	/** Fuel units a level-1 port holds, and how much per extra level. */
	portFuelBase: 400,
	portFuelPerLevel: 250,
	/** Fuel units trickled into a port per hour from the state's reserve. */
	portFuelRegenPerHour: 12,
	mine: { money: 40_000, steel: 20 }
} as const;

/** Cost of taking a port from `level` to `level + 1`. */
export function portUpgradeCost(level: number): { money: number; steel: number } {
	const next = Math.max(1, level) + 1;
	return { money: FACILITY.portUpgrade.money * next, steel: FACILITY.portUpgrade.steel * next };
}

/** Cost of building a dock (level 1) or expanding it to the next level. */
export function dockUpgradeCost(level: number): { money: number; steel: number } {
	const next = Math.max(1, level);
	return { money: FACILITY.dock.money * next, steel: FACILITY.dock.steel * next };
}

/** Price to order one hull, including the steel taken from the state stockpile. */
export function buildCost(id: ShipClassId): { money: number; steel: number; hours: number } {
	return { ...SHIP_CLASSES[id].build };
}

/** Repair cost scales with the missing health and the hull's build price. */
export function shipRepairCost(id: ShipClassId, missingHealth: number): number {
	const missing = Math.max(1, Math.ceil(missingHealth));
	return Math.max(1_000, Math.round((SHIP_CLASSES[id].build.money / SHIP_CLASSES[id].hp) * missing * 0.6));
}

/** Hours a repair takes at a dock of the given level. */
export function repairHours(id: ShipClassId, missingHealth: number, dockLevel: number): number {
	const work = Math.max(1, Math.ceil(missingHealth));
	return Math.max(
		1,
		Math.round((work / SHIP_CLASSES[id].hp) * SHIP_CLASSES[id].build.hours * (1 / Math.max(1, dockLevel)))
	);
}

/** Hours a new hull takes at a dock of the given level. */
export function constructionHours(id: ShipClassId, dockLevel: number): number {
	return Math.max(1, Math.round(SHIP_CLASSES[id].build.hours / Math.max(1, dockLevel)));
}

// ── GNSS / navigation jamming ───────────────────────────────────────────────
// Jamming is not a naval-only trick: it can come from a ship, from an
// air-defence battalion ashore, or from fighter squadrons with EW pods. Every
// source degrades the same thing — a hostile ship's satellite navigation — so
// the effect is summed per hex by the fleet service.

export const GNSS = {
	/** Strength projected by one platform of each domain. */
	shipStrength: 12,
	landStrength: 6,
	airStrength: 8,
	/** How far each domain's emitter reaches, in hexes. */
	shipRange: 3,
	landRange: 3,
	airRange: 4,
	/** Existing land/air units that carry EW gear. */
	landUnitType: "air_defence",
	airUnitType: "fighter_squadron",
	/** Diminishing returns across several emitters. */
	maxStrength: 30,
	/** Each point of jamming shaves this much off a guided weapon's hit chance. */
	accuracyPenaltyPerPoint: 0.012,
	maxAccuracyPenalty: 0.35,
	/** Jammed navigation makes each leg take longer. */
	slowFactorPerPoint: 0.025,
	minSpeedFactor: 0.45
} as const;

export function gnssAccuracyPenalty(strength: number): number {
	return (
		Math.round(Math.min(GNSS.maxAccuracyPenalty, Math.max(0, strength) * GNSS.accuracyPenaltyPerPoint) * 1000) / 1000
	);
}

/** Multiplier on a ship's leg time: 1 = clear skies, <1 = slowed. */
export function gnssSpeedFactor(strength: number): number {
	return Math.round(Math.max(GNSS.minSpeedFactor, 1 - Math.max(0, strength) * GNSS.slowFactorPerPoint) * 1000) / 1000;
}

// ── Combat maths ────────────────────────────────────────────────────────────

/** Sum of a class's raw weapon damage, for intel/UI strength readouts. */
export function firepower(id: ShipClassId): number {
	return SHIP_CLASSES[id].weapons.reduce((sum, w) => sum + FLEET_WEAPONS[w].damage, 0);
}

export interface CombatTarget {
	shipClass: ShipClassId;
	aa: number;
	stealth: number;
	/** Whether the firing side has found this ship (ASW vs stealth). */
	detected: boolean;
}

/** Can a weapon of this type ever hit a target of that kind? */
export function weaponCanTarget(weapon: WeaponId, kind: TargetKind, detected: boolean): boolean {
	const def = FLEET_WEAPONS[weapon];
	if (!def.targets.includes(kind)) return false;
	if (kind === "sub" && !detected) return false;
	return true;
}

/**
 * Chance a weapon hits at `distance`. Long range, point defence and stealth
 * all bite; the attacker's own ASW is folded into `detected` before this call.
 */
export function hitChance(weapon: WeaponId, distance: number, target: CombatTarget, jamming = 0): number {
	const def = FLEET_WEAPONS[weapon];
	let chance = 0.82 - Math.max(0, distance - 1) * 0.13 - gnssAccuracyPenalty(jamming);
	// AA matters most against missiles and aircraft, a little against shells.
	const aaWeight = weapon === "fighters" || weapon === "vls" ? 0.035 : weapon === "light_aa" ? 0.02 : 0.012;
	chance -= target.aa * aaWeight;
	if (target.shipClass === "torpedo_sub" || target.shipClass === "vls_sub") chance -= target.stealth * 0.01;
	return Math.round(Math.max(0.05, Math.min(0.95, chance)) * 1000) / 1000;
}

/** Damage a mine detonation deals; merchant hulls fare much worse. */
export function mineDamage(strength: number, civilian: boolean): number {
	return Math.max(1, Math.round(strength * (civilian ? 1.1 : 0.7)));
}

/** A minefield blockades a hex (and, with neighbours, a port). */
export const MINEFIELD = {
	/** Mine strength lost per detonation. */
	DETONATION_COST: 35,
	/** Hours a minefield lasts. */
	LIFETIME_HOURS: 48,
	/** Damage a support ship can absorb for a neighbour per tick. */
	SUPPORT_REPAIR: 2
} as const;

/** Clearing enemy minefields: corvettes sweep, the sea bites back. */
export const MINESWEEPING = {
	/** Mine strength removed from one enemy field per sweep. */
	strengthPerSweep: 60,
	/** Fuel spent by the sweeping hull. */
	fuelCost: 8,
	/** Chance the field detonates while being swept. */
	detonationChance: 0.25,
	/** Damage range when it does. */
	detonationDamage: [12, 40] as const,
	/** Hull health needed to attempt a sweep. */
	minHealth: 40
} as const;

// ── Crew veterancy ──────────────────────────────────────────────────────────
// A hull is only as good as the crew that sails it. Ships earn experience from
// combat (dealing and taking damage, kills), from missions that bring them home
// and from blockade duty; the rank that follows is a modest multiplier, not a
// new stat block. Like commander ranks it is derived from experience alone, so
// nothing needs to be stored per promotion - only the XP and kill count on the
// ship row.

export type ShipRankId = "green" | "seasoned" | "veteran" | "elite" | "crack";

/** Badge tones for a rank (a subset of the shared Badge tones). */
export type ShipRankTone = "neutral" | "blue" | "cyan" | "amber" | "orange";

export interface ShipRankDef {
	id: ShipRankId;
	label: string;
	/** Inclusive experience needed to hold this rank. */
	minXp: number;
	/** Chevrons drawn as the rank's insignia. */
	chevrons: number;
	tone: ShipRankTone;
	/** Multiplier on damage the ship deals. */
	damage: number;
	/** Multiplier on the ship's effective defence (divides incoming damage). */
	defence: number;
	/** Multiplier on repair work done by the docks. */
	repairSpeed: number;
}

/**
 * The rank ladder. Modifiers stay in the single digits per tier: a crack crew
 * is noticeably better than a green one, never a different ship.
 */
export const SHIP_RANKS: ShipRankDef[] = [
	{ id: "green", label: "Green", minXp: 0, chevrons: 1, tone: "neutral", damage: 1, defence: 1, repairSpeed: 1 },
	{
		id: "seasoned",
		label: "Seasoned",
		minXp: 100,
		chevrons: 2,
		tone: "blue",
		damage: 1.03,
		defence: 1.02,
		repairSpeed: 1.05
	},
	{
		id: "veteran",
		label: "Veteran",
		minXp: 300,
		chevrons: 3,
		tone: "cyan",
		damage: 1.06,
		defence: 1.04,
		repairSpeed: 1.1
	},
	{
		id: "elite",
		label: "Elite",
		minXp: 700,
		chevrons: 4,
		tone: "amber",
		damage: 1.1,
		defence: 1.07,
		repairSpeed: 1.18
	},
	{
		id: "crack",
		label: "Crack",
		minXp: 1500,
		chevrons: 5,
		tone: "orange",
		damage: 1.14,
		defence: 1.1,
		repairSpeed: 1.25
	}
];

/** Experience a ship can hold at most. */
export const SHIP_XP_CAP = 2500;

/** What each kind of service is worth, before rank modifiers. */
export const SHIP_VETERANCY = {
	/** XP per point of damage dealt, and the most one hit can earn. */
	damageDealtPerPoint: 0.5,
	maxDamageDealt: 30,
	/** XP per point of damage taken, and the most one hit can earn. */
	damageTakenPerPoint: 0.35,
	maxDamageTaken: 20,
	/** A confirmed kill. */
	kill: 40,
	/** Coming through an engagement that actually involved the ship. */
	battleSurvived: 15,
	/** A mission that succeeded / was attempted but failed. */
	missionSuccess: 30,
	missionFailure: 8,
	/** Laying a minefield. */
	minelaying: 12,
	/** Clearing an enemy minefield. */
	minesweeping: 18,
	/** One hour on blockade station. */
	blockadeDuty: 4
} as const;

export type ShipXpEvent =
	| "damage_dealt"
	| "damage_taken"
	| "kill"
	| "battle_survived"
	| "mission_success"
	| "mission_failure"
	| "minelaying"
	| "minesweeping"
	| "blockade_duty";

/**
 * XP for one event. `magnitude` is the damage involved for the damage events
 * and is ignored otherwise. Pure, so the award table is testable on its own.
 */
export function shipXpAward(event: ShipXpEvent, magnitude = 0): number {
	const amount = Math.max(0, magnitude);
	switch (event) {
		case "damage_dealt":
			return Math.min(SHIP_VETERANCY.maxDamageDealt, Math.round(amount * SHIP_VETERANCY.damageDealtPerPoint));
		case "damage_taken":
			return Math.min(SHIP_VETERANCY.maxDamageTaken, Math.round(amount * SHIP_VETERANCY.damageTakenPerPoint));
		case "kill":
			return SHIP_VETERANCY.kill;
		case "battle_survived":
			return SHIP_VETERANCY.battleSurvived;
		case "mission_success":
			return SHIP_VETERANCY.missionSuccess;
		case "mission_failure":
			return SHIP_VETERANCY.missionFailure;
		case "minelaying":
			return SHIP_VETERANCY.minelaying;
		case "minesweeping":
			return SHIP_VETERANCY.minesweeping;
		case "blockade_duty":
			return SHIP_VETERANCY.blockadeDuty;
	}
}

/** Experience after an award, never below zero and never above the cap. */
export function gainShipExperience(current: number, amount: number): number {
	const xp = Number.isFinite(current) ? Math.max(0, Math.floor(current)) : 0;
	const gain = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
	return Math.min(SHIP_XP_CAP, xp + gain);
}

/** The rank held at an experience value (clamped to the ladder). */
export function shipRank(experience: number): ShipRankDef {
	const xp = Number.isFinite(experience) ? Math.max(0, Math.floor(experience)) : 0;
	let rank = SHIP_RANKS[0]!;
	for (const candidate of SHIP_RANKS) if (xp >= candidate.minXp) rank = candidate;
	return rank;
}

/** The next rank up, or null for a crack crew at the top of the ladder. */
export function nextShipRank(experience: number): ShipRankDef | null {
	const xp = Number.isFinite(experience) ? Math.max(0, Math.floor(experience)) : 0;
	return SHIP_RANKS.find((rank) => rank.minXp > xp) ?? null;
}

/** Progress from the current rank towards the next one. */
export function shipRankProgress(experience: number): {
	rank: ShipRankDef;
	next: ShipRankDef | null;
	into: number;
	needed: number;
	percent: number;
} {
	const xp = Math.min(SHIP_XP_CAP, Number.isFinite(experience) ? Math.max(0, Math.floor(experience)) : 0);
	const rank = shipRank(xp);
	const next = nextShipRank(xp);
	if (!next) return { rank, next: null, into: xp - rank.minXp, needed: 0, percent: 100 };
	const into = xp - rank.minXp;
	const needed = next.minXp - rank.minXp;
	return { rank, next, into, needed, percent: Math.min(100, (into / needed) * 100) };
}

/** The combat and repair multipliers a ship's crew brings. */
export function shipRankModifiers(experience: number): { damage: number; defence: number; repairSpeed: number } {
	const rank = shipRank(experience);
	return { damage: rank.damage, defence: rank.defence, repairSpeed: rank.repairSpeed };
}

export interface ShipRankAggregate {
	/** Rank of the group's average experience. */
	rank: ShipRankDef;
	averageXp: number;
	/** Number of ships counted. */
	total: number;
	/** How many ships hold each rank. */
	counts: Record<ShipRankId, number>;
}

/** Aggregate rank and rank mix of a group of ships (a task force, a fleet). */
export function aggregateShipRank(xpValues: readonly number[]): ShipRankAggregate {
	const counts = Object.fromEntries(SHIP_RANKS.map((rank) => [rank.id, 0])) as Record<ShipRankId, number>;
	let sum = 0;
	for (const value of xpValues) {
		const xp = Math.min(SHIP_XP_CAP, Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);
		sum += xp;
		counts[shipRank(xp).id]++;
	}
	const averageXp = xpValues.length ? Math.round(sum / xpValues.length) : 0;
	return { rank: shipRank(averageXp), averageXp, total: xpValues.length, counts };
}

/** A one-line rank mix for a group, e.g. "2 Veteran · 1 Seasoned". */
export function shipRankMix(aggregate: ShipRankAggregate): string {
	return SHIP_RANKS.filter((rank) => aggregate.counts[rank.id] > 0)
		.map((rank) => `${aggregate.counts[rank.id]} ${rank.label}`)
		.join(" · ");
}

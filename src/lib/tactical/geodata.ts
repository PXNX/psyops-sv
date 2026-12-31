// src/lib/tactical/geodata.ts
// Baked real-geodata contract for a battle sector, plus pure deterministic
// helpers that adapt baked sector data to the existing tactical engine
// (road network, terrain grid, rivers, settlements). No Svelte, browser or
// Node APIs live here: the module runs unchanged in the app, tests and the
// bake script.

import {
	clamp,
	clipPolygonHalfPlane,
	dist,
	pointInPolygon,
	polygonArea,
	projectLocal,
	type LatLon,
	type Pt
} from "./geo";
import { hash32, valueNoise } from "./hash";
import { EXTENT, type RoadClass, type RoadEdge, type RoadNetwork, type RoadNode } from "./roads";
import {
	buildContours,
	buildTerrainGrid,
	TERRAIN_CLASSES,
	type ContourSegment,
	type RiverLine,
	type TerrainCell,
	type TerrainGrid
} from "./terrain";
import type { Settlement, TacticalGeography, TerrainClass } from "./types";

export interface SectorAttribution {
	source: string;
	license: string;
	url: string;
	credit: string;
}

export interface SectorRoad {
	id: string;
	roadClass: RoadClass;
	ref?: string;
	/** Local km, x east and y south relative to the sector centre. */
	points: [number, number][];
	bridge?: boolean;
	tunnel?: boolean;
}

export interface SectorRiver {
	id: string;
	name?: string;
	widthKm: number;
	order?: number;
	/** Local km, x east and y south relative to the sector centre. */
	points: [number, number][];
}

export interface SectorPolygon {
	id: string;
	kind: "water" | "urban";
	/** Rings in local km: outer ring first, optional holes after it. Rings are unclosed. */
	points: [number, number][][];
}

export interface SectorPlace {
	name: string;
	kind: "city" | "town" | "village";
	x: number;
	y: number;
}

export interface SectorHeightmap {
	cols: number;
	rows: number;
	/** Row-major elevations normalised to 0..1; minMeters/maxMeters give the real scale. */
	values: number[];
	minMeters: number;
	maxMeters: number;
}

export interface BakedSector {
	version: 1;
	regionId: number;
	name?: string;
	center: LatLon;
	extent: { halfW: number; halfH: number };
	attribution: SectorAttribution[];
	roads: SectorRoad[];
	rivers: SectorRiver[];
	polygons: SectorPolygon[];
	places: SectorPlace[];
	heightmap?: SectorHeightmap;
	/** Optional row-major terrain classes for the canonical 64×44 grid. */
	terrainClasses?: TerrainClass[];
	generatedAt?: string;
	checksum?: string;
}

export const SECTOR_ATTRIBUTION_OSM: SectorAttribution = {
	source: "OpenStreetMap",
	license: "ODbL 1.0",
	url: "https://www.openstreetmap.org/copyright",
	credit: "© OpenStreetMap contributors"
};

export const SECTOR_GRID_COLS = 64;
export const SECTOR_GRID_ROWS = 44;

export const SECTOR_LIMITS = {
	attribution: 16,
	roads: 4096,
	rivers: 2048,
	polygons: 4096,
	places: 2048,
	points: 4096,
	rings: 64,
	heightmapCols: 512,
	heightmapRows: 512,
	heightmapCells: 262_144,
	idLength: 128,
	textLength: 256,
	extentToleranceKm: 0.5,
	maxExtentKm: 500
} as const;

const ROAD_CLASSES: RoadClass[] = ["motorway", "trunk", "primary", "secondary"];
const ROAD_CLASS_SET = new Set<string>(ROAD_CLASSES);
const TERRAIN_CLASS_SET = new Set<string>(TERRAIN_CLASSES);
const PLACE_KINDS = ["city", "town", "village"] as const;
const PLACE_KIND_SET = new Set<string>(PLACE_KINDS);
const POLYGON_KINDS = ["water", "urban"] as const;
const POLYGON_KIND_SET = new Set<string>(POLYGON_KINDS);

const PLACE_RANK: Record<SectorPlace["kind"], number> = { city: 0, town: 1, village: 2 };

function cmpStr(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

function roundTo(value: number, digits: number): number {
	const factor = 10 ** digits;
	const rounded = Math.round(value * factor) / factor;
	return rounded === 0 ? 0 : rounded;
}

function clampCoord(value: number, limit: number): number {
	return clamp(value, -limit, limit);
}

function cmpPoints(a: [number, number][], b: [number, number][]): number {
	const n = Math.min(a.length, b.length);
	for (let i = 0; i < n; i++) {
		const pa = a[i]!;
		const pb = b[i]!;
		if (pa[0] !== pb[0]) return pa[0] - pb[0];
		if (pa[1] !== pb[1]) return pa[1] - pb[1];
	}
	return a.length - b.length;
}

function cmpRings(a: [number, number][][], b: [number, number][][]): number {
	const n = Math.min(a.length, b.length);
	for (let i = 0; i < n; i++) {
		const c = cmpPoints(a[i]!, b[i]!);
		if (c !== 0) return c;
	}
	return a.length - b.length;
}

function compareAttribution(a: SectorAttribution, b: SectorAttribution): number {
	return (
		cmpStr(a.source, b.source) || cmpStr(a.license, b.license) || cmpStr(a.url, b.url) || cmpStr(a.credit, b.credit)
	);
}

function compareRoads(a: SectorRoad, b: SectorRoad): number {
	return (
		cmpStr(a.id, b.id) ||
		cmpStr(a.roadClass, b.roadClass) ||
		cmpStr(a.ref ?? "", b.ref ?? "") ||
		Number(!!a.bridge) - Number(!!b.bridge) ||
		Number(!!a.tunnel) - Number(!!b.tunnel) ||
		cmpPoints(a.points, b.points)
	);
}

function compareRivers(a: SectorRiver, b: SectorRiver): number {
	return (
		cmpStr(a.id, b.id) ||
		cmpStr(a.name ?? "", b.name ?? "") ||
		a.widthKm - b.widthKm ||
		(a.order ?? 0) - (b.order ?? 0) ||
		cmpPoints(a.points, b.points)
	);
}

function comparePolygons(a: SectorPolygon, b: SectorPolygon): number {
	return cmpStr(a.id, b.id) || cmpStr(a.kind, b.kind) || cmpRings(a.points, b.points);
}

function comparePlaces(a: SectorPlace, b: SectorPlace): number {
	return PLACE_RANK[a.kind] - PLACE_RANK[b.kind] || cmpStr(a.name, b.name) || a.x - b.x || a.y - b.y;
}

const ROAD_SHARE: Record<RoadClass, number> = { motorway: 0.18, trunk: 0.12, primary: 0.35, secondary: 0.35 };
const RIVER_SHARE = { river: 0.25, canal: 0.2, stream: 0.55 } as const;
const POLYGON_SHARE = { water: 0.3, urban: 0.7 } as const;

function ringAreaTuples(ring: [number, number][]): number {
	if (ring.length < 3) return 0;
	let sum = 0;
	for (let i = 0; i < ring.length; i++) {
		const a = ring[i]!;
		const b = ring[(i + 1) % ring.length]!;
		sum += a[0] * b[1] - b[0] * a[1];
	}
	return Math.abs(sum) / 2;
}

function lineLengthTuples(points: [number, number][]): number {
	let total = 0;
	for (let i = 0; i < points.length - 1; i++) {
		const a = points[i]!;
		const b = points[i + 1]!;
		total += Math.hypot(b[0] - a[0], b[1] - a[1]);
	}
	return total;
}

/** Deterministic watertight-ish quota allocation across classes for a cap. */
function allocateQuotas<K extends string>(
	counts: Record<K, number>,
	shares: Record<K, number>,
	keys: readonly K[],
	limit: number
): Record<K, number> {
	const quotas = Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
	const active = new Set<K>(keys);
	let left = limit;
	while (left > 0 && active.size > 0) {
		const totalShare = [...active].reduce((sum, key) => sum + Math.max(0, shares[key]), 0);
		if (totalShare <= 0) break;
		const additions: [K, number][] = [];
		let distributed = 0;
		for (const key of keys) {
			if (!active.has(key)) continue;
			const room = counts[key]! - quotas[key]!;
			if (room <= 0) {
				active.delete(key);
				continue;
			}
			const want = Math.floor((left * Math.max(0, shares[key])) / totalShare);
			const take = Math.min(room, want);
			if (take > 0) {
				additions.push([key, take]);
				distributed += take;
			}
		}
		if (distributed > 0) {
			for (const [key, take] of additions) quotas[key]! += take;
			left -= distributed;
			continue;
		}
		// Remainder smaller than one share unit: give one to the largest active share.
		const pick = keys
			.filter((key) => active.has(key))
			.sort((a, b) => shares[b] - shares[a] || keys.indexOf(a) - keys.indexOf(b))[0];
		if (!pick) break;
		quotas[pick]!++;
		left--;
		if (quotas[pick]! >= counts[pick]!) active.delete(pick);
	}
	return quotas;
}

function selectRoads(roads: SectorRoad[], limit: number): SectorRoad[] {
	const groups: Record<RoadClass, SectorRoad[]> = { motorway: [], trunk: [], primary: [], secondary: [] };
	for (const road of roads) groups[road.roadClass]?.push(road);
	for (const cls of ROAD_CLASSES) {
		groups[cls].sort(
			(a, b) =>
				Number(!!b.bridge) - Number(!!a.bridge) ||
				lineLengthTuples(b.points) - lineLengthTuples(a.points) ||
				compareRoads(a, b)
		);
	}
	const counts = Object.fromEntries(ROAD_CLASSES.map((cls) => [cls, groups[cls].length])) as Record<RoadClass, number>;
	const quotas = allocateQuotas(counts, ROAD_SHARE, ROAD_CLASSES, limit);
	const kept = ROAD_CLASSES.flatMap((cls) => groups[cls].slice(0, quotas[cls]));
	return kept.sort(compareRoads);
}

type RiverBand = keyof typeof RIVER_SHARE;
function riverBand(river: SectorRiver): RiverBand {
	if (river.widthKm >= 0.8) return "river";
	if (river.widthKm >= 0.35) return "canal";
	return "stream";
}

function selectRivers(rivers: SectorRiver[], limit: number): SectorRiver[] {
	const keys = ["river", "canal", "stream"] as const;
	const groups: Record<RiverBand, SectorRiver[]> = { river: [], canal: [], stream: [] };
	for (const river of rivers) groups[riverBand(river)].push(river);
	for (const key of keys) {
		groups[key].sort(
			(a, b) => b.widthKm - a.widthKm || lineLengthTuples(b.points) - lineLengthTuples(a.points) || compareRivers(a, b)
		);
	}
	const counts = Object.fromEntries(keys.map((key) => [key, groups[key].length])) as Record<RiverBand, number>;
	const quotas = allocateQuotas(counts, RIVER_SHARE, keys, limit);
	return keys.flatMap((key) => groups[key].slice(0, quotas[key])).sort(compareRivers);
}

type PolygonBand = keyof typeof POLYGON_SHARE;

function selectPolygons(polygons: SectorPolygon[], limit: number): SectorPolygon[] {
	const keys = ["water", "urban"] as const;
	const groups: Record<PolygonBand, { poly: SectorPolygon; area: number }[]> = { water: [], urban: [] };
	for (const poly of polygons) {
		groups[poly.kind].push({ poly, area: ringAreaTuples(poly.points[0] ?? []) });
	}
	for (const key of keys) {
		groups[key].sort((a, b) => b.area - a.area || comparePolygons(a.poly, b.poly));
	}
	const counts = Object.fromEntries(keys.map((key) => [key, groups[key].length])) as Record<PolygonBand, number>;
	const quotas = allocateQuotas(counts, POLYGON_SHARE, keys, limit);
	return keys.flatMap((key) => groups[key].slice(0, quotas[key]).map((item) => item.poly)).sort(comparePolygons);
}

function selectPlaces(places: SectorPlace[], limit: number): SectorPlace[] {
	return [...places].sort(comparePlaces).slice(0, limit).sort(comparePlaces);
}

/**
 * Human-readable attribution lines for a sector, one per source, suitable for
 * the map footer or help panel.
 */
export function attributionLines(sector: Pick<BakedSector, "attribution">): string[] {
	const lines: string[] = [];
	for (const a of sector.attribution ?? []) {
		const credit = a.credit || a.source;
		const source = a.source && a.source !== credit ? ` — ${a.source}` : "";
		const license = a.license ? ` (${a.license})` : "";
		const url = a.url ? `, ${a.url}` : "";
		lines.push(`${credit}${source}${license}${url}`);
	}
	return lines;
}

// ── Canonicalisation, finalisation and checksum ───────────────────────────

interface SectorContent {
	version: 1;
	regionId: number;
	name?: string;
	center: LatLon;
	extent: { halfW: number; halfH: number };
	attribution: SectorAttribution[];
	roads: SectorRoad[];
	rivers: SectorRiver[];
	polygons: SectorPolygon[];
	places: SectorPlace[];
	heightmap?: SectorHeightmap;
	terrainClasses?: TerrainClass[];
	generatedAt?: string;
}

type SectorInput = Omit<BakedSector, "checksum"> & { checksum?: string };

function canonicalExtent(sector: Pick<BakedSector, "extent">): { halfW: number; halfH: number } {
	const rawW = sector.extent?.halfW;
	const rawH = sector.extent?.halfH;
	const halfW = typeof rawW === "number" && Number.isFinite(rawW) && rawW > 0 ? rawW : EXTENT.halfW;
	const halfH = typeof rawH === "number" && Number.isFinite(rawH) && rawH > 0 ? rawH : EXTENT.halfH;
	return {
		halfW: roundTo(Math.min(halfW, SECTOR_LIMITS.maxExtentKm), 4),
		halfH: roundTo(Math.min(halfH, SECTOR_LIMITS.maxExtentKm), 4)
	};
}

function canonicalPoints(
	points: [number, number][],
	halfW: number,
	halfH: number,
	maxPoints: number
): [number, number][] {
	return points
		.slice(0, maxPoints)
		.map((p) => [roundTo(clampCoord(p[0], halfW), 4), roundTo(clampCoord(p[1], halfH), 4)] as [number, number]);
}

function stripClosingDuplicate(ring: [number, number][]): [number, number][] {
	const out: [number, number][] = [];
	for (const p of ring) {
		const last = out[out.length - 1];
		if (last && Math.abs(last[0] - p[0]) <= 1e-9 && Math.abs(last[1] - p[1]) <= 1e-9) continue;
		out.push(p);
	}
	while (out.length > 1) {
		const first = out[0]!;
		const last = out[out.length - 1]!;
		if (Math.abs(first[0] - last[0]) <= 1e-9 && Math.abs(first[1] - last[1]) <= 1e-9) out.pop();
		else break;
	}
	return out;
}

function canonicalSector(sector: SectorInput): SectorContent {
	const extent = canonicalExtent(sector);
	const { halfW, halfH } = extent;
	const lat = roundTo(clamp(sector.center?.lat ?? 0, -90, 90), 6);
	const lon = roundTo(clamp(sector.center?.lon ?? 0, -180, 180), 6);

	const attributionSeen = new Set<string>();
	const attribution: SectorAttribution[] = [];
	for (const a of sector.attribution ?? []) {
		const item: SectorAttribution = {
			source: a.source,
			license: a.license,
			url: a.url,
			credit: a.credit
		};
		const key = `${item.source}\u0000${item.license}\u0000${item.url}\u0000${item.credit}`;
		if (attributionSeen.has(key)) continue;
		attributionSeen.add(key);
		attribution.push(item);
	}
	attribution.sort(compareAttribution);

	const roads: SectorRoad[] = selectRoads(
		[...(sector.roads ?? [])].map((road) => {
			const out: SectorRoad = {
				id: road.id,
				roadClass: road.roadClass,
				points: canonicalPoints(road.points, halfW, halfH, SECTOR_LIMITS.points)
			};
			const ref = road.ref?.trim();
			if (ref) out.ref = ref;
			if (road.bridge) out.bridge = true;
			if (road.tunnel) out.tunnel = true;
			return out;
		}),
		SECTOR_LIMITS.roads
	);

	const rivers: SectorRiver[] = selectRivers(
		[...(sector.rivers ?? [])].map((river) => {
			const out: SectorRiver = {
				id: river.id,
				widthKm: roundTo(river.widthKm, 4),
				points: canonicalPoints(river.points, halfW, halfH, SECTOR_LIMITS.points)
			};
			const name = river.name?.trim();
			if (name) out.name = name;
			if (typeof river.order === "number" && Number.isFinite(river.order)) out.order = roundTo(river.order, 4);
			return out;
		}),
		SECTOR_LIMITS.rivers
	);

	const polygons: SectorPolygon[] = selectPolygons(
		[...(sector.polygons ?? [])].map((polygon) => {
			const rings = polygon.points
				.slice(0, SECTOR_LIMITS.rings)
				.map((ring) => stripClosingDuplicate(canonicalPoints(ring, halfW, halfH, SECTOR_LIMITS.points)));
			const outer = rings[0];
			const holes = rings.slice(1).sort(cmpPoints);
			const points = outer ? [outer, ...holes] : [];
			return { id: polygon.id, kind: polygon.kind, points } as SectorPolygon;
		}),
		SECTOR_LIMITS.polygons
	);

	const places: SectorPlace[] = selectPlaces(
		[...(sector.places ?? [])].map((place) => ({
			name: place.name.trim(),
			kind: place.kind,
			x: roundTo(clampCoord(place.x, halfW), 4),
			y: roundTo(clampCoord(place.y, halfH), 4)
		})),
		SECTOR_LIMITS.places
	);

	const content: SectorContent = {
		version: 1,
		regionId: sector.regionId,
		center: { lat, lon },
		extent,
		attribution,
		roads,
		rivers,
		polygons,
		places
	};

	const name = sector.name?.trim();
	if (name) content.name = name;
	if (sector.heightmap) {
		const h = sector.heightmap;
		content.heightmap = {
			cols: h.cols,
			rows: h.rows,
			values: h.values.slice(0, h.cols * h.rows).map((v) => roundTo(clamp(v, 0, 1), 4)),
			minMeters: roundTo(h.minMeters, 2),
			maxMeters: roundTo(h.maxMeters, 2)
		};
	}
	if (sector.terrainClasses) content.terrainClasses = [...sector.terrainClasses];
	if (sector.generatedAt) content.generatedAt = sector.generatedAt;

	// Rebuild in a fixed key order so JSON.stringify is canonical.
	const ordered: SectorContent = {
		version: content.version,
		regionId: content.regionId,
		...(content.name !== undefined ? { name: content.name } : {}),
		center: content.center,
		extent: content.extent,
		attribution: content.attribution,
		roads: content.roads,
		rivers: content.rivers,
		polygons: content.polygons,
		places: content.places,
		...(content.heightmap !== undefined ? { heightmap: content.heightmap } : {}),
		...(content.terrainClasses !== undefined ? { terrainClasses: content.terrainClasses } : {}),
		...(content.generatedAt !== undefined ? { generatedAt: content.generatedAt } : {})
	};
	return ordered;
}

function checksumContent(content: SectorContent): string {
	const { generatedAt: _generatedAt, ...payload } = content;
	const text = JSON.stringify(payload);
	let h1 = 0x811c9dc5;
	let h2 = 0x9e3779b9;
	for (let i = 0; i < text.length; i++) {
		const code = text.charCodeAt(i);
		h1 ^= code;
		h1 = Math.imul(h1, 0x01000193);
		h2 = Math.imul(h2 ^ code, 0x85ebca6b);
		h2 ^= h2 >>> 13;
	}
	h1 = Math.imul(h1 ^ text.length, 0x01000193);
	h1 = Math.imul(h1 ^ (h1 >>> 16), 0x85ebca6b);
	h2 = Math.imul(h2 ^ (h2 >>> 16), 0xc2b2ae35);
	const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
	return `${hex(h1)}${hex(h2)}`;
}

/** Deterministic 16-hex checksum over the canonical, sorted and rounded sector content. */
export function sectorChecksum(sector: SectorInput): string {
	return checksumContent(canonicalSector(sector));
}

/** Sort, clamp and round a sector deterministically and stamp its checksum. */
export function finalizeSector(sector: SectorInput): BakedSector {
	const content = canonicalSector(sector);
	const checksum = checksumContent(content);
	return { ...content, checksum };
}

/** Recompute the checksum and compare it with the stamped one. */
export function verifySectorChecksum(sector: BakedSector): boolean {
	return typeof sector.checksum === "string" && sector.checksum === checksumContent(canonicalSector(sector));
}

// ── Strict validation ─────────────────────────────────────────────────────

class InvalidSector extends Error {}

function fail(message: string): never {
	throw new InvalidSector(message);
}

function asObject(value: unknown, label: string): Record<string, unknown> {
	if (typeof value !== "object" || value === null || Array.isArray(value)) fail(`${label} must be an object`);
	return value as Record<string, unknown>;
}

function asFiniteNumber(value: unknown, label: string): number {
	if (typeof value !== "number" || !Number.isFinite(value)) fail(`${label} must be a finite number`);
	return value;
}

function asString(value: unknown, label: string, maxLength: number = SECTOR_LIMITS.textLength): string {
	if (typeof value !== "string" || value.length > maxLength) fail(`${label} must be a string`);
	return value;
}

function asRequiredText(value: unknown, label: string, maxLength: number = SECTOR_LIMITS.textLength): string {
	const text = asString(value, label, maxLength);
	if (!text.trim()) fail(`${label} must not be empty`);
	return text;
}

function asId(value: unknown, label: string): string {
	return asRequiredText(value, label, SECTOR_LIMITS.idLength);
}

function asOptionalBoolean(value: unknown, label: string): boolean | undefined {
	if (value === undefined) return undefined;
	if (typeof value !== "boolean") fail(`${label} must be a boolean`);
	return value;
}

function parsePointTuple(value: unknown, halfW: number, halfH: number): [number, number] {
	if (!Array.isArray(value) || value.length !== 2) fail("point must be an [x, y] tuple");
	const x = value[0];
	const y = value[1];
	if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
		fail("point coordinates must be finite numbers");
	}
	const tolerance = SECTOR_LIMITS.extentToleranceKm;
	if (Math.abs(x) > halfW + tolerance || Math.abs(y) > halfH + tolerance) fail("point outside sector extent");
	return [x, y];
}

function parsePointList(
	value: unknown,
	halfW: number,
	halfH: number,
	minLength: number,
	maxLength: number
): [number, number][] {
	if (!Array.isArray(value) || value.length < minLength || value.length > maxLength) {
		fail("point list length out of range");
	}
	const out: [number, number][] = [];
	for (const item of value) out.push(parsePointTuple(item, halfW, halfH));
	return out;
}

function parseAttribution(value: unknown): SectorAttribution[] {
	if (!Array.isArray(value) || value.length > SECTOR_LIMITS.attribution) fail("attribution must be an array");
	const out: SectorAttribution[] = [];
	for (const item of value) {
		const a = asObject(item, "attribution entry");
		const source = asRequiredText(a.source, "attribution.source");
		const license = asRequiredText(a.license, "attribution.license");
		const url = asString(a.url, "attribution.url");
		const credit = asRequiredText(a.credit, "attribution.credit");
		out.push({ source, license, url, credit });
	}
	return out;
}

function parseRoads(value: unknown, halfW: number, halfH: number): SectorRoad[] {
	if (!Array.isArray(value) || value.length > SECTOR_LIMITS.roads) fail("roads must be an array");
	const out: SectorRoad[] = [];
	const ids = new Set<string>();
	for (const item of value) {
		const obj = asObject(item, "road");
		const id = asId(obj.id, "road.id");
		if (ids.has(id)) fail("duplicate road id");
		ids.add(id);
		const roadClass = obj.roadClass;
		if (typeof roadClass !== "string" || !ROAD_CLASS_SET.has(roadClass)) fail("invalid road class");
		const points = parsePointList(obj.points, halfW, halfH, 2, SECTOR_LIMITS.points);
		const road: SectorRoad = { id, roadClass: roadClass as RoadClass, points };
		if (obj.ref !== undefined) {
			const ref = asString(obj.ref, "road.ref").trim();
			if (ref) road.ref = ref;
		}
		const bridge = asOptionalBoolean(obj.bridge, "road.bridge");
		if (bridge) road.bridge = true;
		const tunnel = asOptionalBoolean(obj.tunnel, "road.tunnel");
		if (tunnel) road.tunnel = true;
		out.push(road);
	}
	return out;
}

function parseRivers(value: unknown, halfW: number, halfH: number): SectorRiver[] {
	if (!Array.isArray(value) || value.length > SECTOR_LIMITS.rivers) fail("rivers must be an array");
	const out: SectorRiver[] = [];
	const ids = new Set<string>();
	for (const item of value) {
		const obj = asObject(item, "river");
		const id = asId(obj.id, "river.id");
		if (ids.has(id)) fail("duplicate river id");
		ids.add(id);
		const widthKm = asFiniteNumber(obj.widthKm, "river.widthKm");
		if (widthKm <= 0 || widthKm > 100) fail("river width out of range");
		const points = parsePointList(obj.points, halfW, halfH, 2, SECTOR_LIMITS.points);
		const river: SectorRiver = { id, widthKm, points };
		if (obj.name !== undefined) {
			const name = asString(obj.name, "river.name").trim();
			if (name) river.name = name;
		}
		if (obj.order !== undefined) river.order = asFiniteNumber(obj.order, "river.order");
		out.push(river);
	}
	return out;
}

function parsePolygons(value: unknown, halfW: number, halfH: number): SectorPolygon[] {
	if (!Array.isArray(value) || value.length > SECTOR_LIMITS.polygons) fail("polygons must be an array");
	const out: SectorPolygon[] = [];
	const ids = new Set<string>();
	for (const item of value) {
		const obj = asObject(item, "polygon");
		const id = asId(obj.id, "polygon.id");
		if (ids.has(id)) fail("duplicate polygon id");
		ids.add(id);
		const kind = obj.kind;
		if (typeof kind !== "string" || !POLYGON_KIND_SET.has(kind)) fail("invalid polygon kind");
		if (!Array.isArray(obj.points) || obj.points.length < 1 || obj.points.length > SECTOR_LIMITS.rings) {
			fail("polygon rings out of range");
		}
		const rings: [number, number][][] = [];
		for (const ring of obj.points) {
			rings.push(parsePointList(ring, halfW, halfH, 3, SECTOR_LIMITS.points));
		}
		out.push({ id, kind: kind as SectorPolygon["kind"], points: rings });
	}
	return out;
}

function parsePlaces(value: unknown, halfW: number, halfH: number): SectorPlace[] {
	if (!Array.isArray(value) || value.length > SECTOR_LIMITS.places) fail("places must be an array");
	const out: SectorPlace[] = [];
	for (const item of value) {
		const obj = asObject(item, "place");
		const name = asRequiredText(obj.name, "place.name").trim();
		const kind = obj.kind;
		if (typeof kind !== "string" || !PLACE_KIND_SET.has(kind)) fail("invalid place kind");
		const x = asFiniteNumber(obj.x, "place.x");
		const y = asFiniteNumber(obj.y, "place.y");
		const tolerance = SECTOR_LIMITS.extentToleranceKm;
		if (Math.abs(x) > halfW + tolerance || Math.abs(y) > halfH + tolerance) {
			fail("place outside sector extent");
		}
		out.push({ name, kind: kind as SectorPlace["kind"], x, y });
	}
	return out;
}

function parseHeightmap(value: unknown): SectorHeightmap {
	const obj = asObject(value, "heightmap");
	const cols = asFiniteNumber(obj.cols, "heightmap.cols");
	const rows = asFiniteNumber(obj.rows, "heightmap.rows");
	if (!Number.isInteger(cols) || !Number.isInteger(rows)) fail("heightmap size must be integer");
	if (cols < 2 || rows < 2 || cols > SECTOR_LIMITS.heightmapCols || rows > SECTOR_LIMITS.heightmapRows) {
		fail("heightmap size out of range");
	}
	if (cols * rows > SECTOR_LIMITS.heightmapCells) fail("heightmap too large");
	if (!Array.isArray(obj.values) || obj.values.length !== cols * rows) fail("heightmap values length mismatch");
	const values: number[] = [];
	for (const v of obj.values) {
		const n = asFiniteNumber(v, "heightmap value");
		if (n < 0 || n > 1) fail("heightmap value outside 0..1");
		values.push(n);
	}
	const minMeters = asFiniteNumber(obj.minMeters, "heightmap.minMeters");
	const maxMeters = asFiniteNumber(obj.maxMeters, "heightmap.maxMeters");
	if (minMeters > maxMeters) fail("heightmap minMeters exceeds maxMeters");
	return { cols, rows, values, minMeters, maxMeters };
}

function parseTerrainClasses(value: unknown): TerrainClass[] {
	const expected = SECTOR_GRID_COLS * SECTOR_GRID_ROWS;
	if (!Array.isArray(value) || value.length !== expected) fail("terrainClasses length mismatch");
	const out: TerrainClass[] = [];
	for (const item of value) {
		if (typeof item !== "string" || !TERRAIN_CLASS_SET.has(item)) fail("invalid terrain class");
		out.push(item as TerrainClass);
	}
	return out;
}

/**
 * Strictly validate untrusted JSON as a baked sector. Returns null instead of
 * throwing for any malformed input.
 */
export function parseBakedSector(raw: unknown): BakedSector | null {
	try {
		const obj = asObject(raw, "sector");
		if (obj.version !== 1) fail("unsupported sector version");
		const regionId = asFiniteNumber(obj.regionId, "regionId");

		const centerObj = asObject(obj.center, "center");
		const lat = asFiniteNumber(centerObj.lat, "center.lat");
		const lon = asFiniteNumber(centerObj.lon, "center.lon");
		if (lat < -90 || lat > 90 || lon < -180 || lon > 180) fail("center out of range");

		const extentObj = asObject(obj.extent, "extent");
		const halfW = asFiniteNumber(extentObj.halfW, "extent.halfW");
		const halfH = asFiniteNumber(extentObj.halfH, "extent.halfH");
		if (halfW <= 0 || halfH <= 0 || halfW > SECTOR_LIMITS.maxExtentKm || halfH > SECTOR_LIMITS.maxExtentKm) {
			fail("extent out of range");
		}

		const attribution = parseAttribution(obj.attribution);
		const roads = parseRoads(obj.roads, halfW, halfH);
		const rivers = parseRivers(obj.rivers, halfW, halfH);
		const polygons = parsePolygons(obj.polygons, halfW, halfH);
		const places = parsePlaces(obj.places, halfW, halfH);

		const out: BakedSector = {
			version: 1,
			regionId,
			center: { lat, lon },
			extent: { halfW, halfH },
			attribution,
			roads,
			rivers,
			polygons,
			places
		};

		if (obj.name !== undefined) {
			const name = asString(obj.name, "name").trim();
			if (name) out.name = name;
		}
		if (obj.heightmap !== undefined) out.heightmap = parseHeightmap(obj.heightmap);
		if (obj.terrainClasses !== undefined) out.terrainClasses = parseTerrainClasses(obj.terrainClasses);
		if (obj.generatedAt !== undefined) out.generatedAt = asString(obj.generatedAt, "generatedAt", 64);
		if (obj.checksum !== undefined) out.checksum = asRequiredText(obj.checksum, "checksum", 128);
		return out;
	} catch {
		return null;
	}
}

// ── Adapters to the tactical engine ───────────────────────────────────────

function tupleToPt(point: [number, number]): Pt {
	return { x: point[0], y: point[1] };
}

function lineLength(points: Pt[]): number {
	let total = 0;
	for (let i = 1; i < points.length; i++) total += dist(points[i - 1]!, points[i]!);
	return total;
}

/**
 * Build a road graph from the baked roads. Road endpoints within ~0.2 km are
 * merged into shared junction nodes, so ways that meet at a junction connect.
 * A sector without roads yields an empty network with just the centre node.
 */
export function sectorRoadNetwork(sector: BakedSector): RoadNetwork {
	const roads = [...sector.roads].sort(compareRoads);
	if (roads.length === 0) {
		const name = sector.name?.trim() || `Sector ${sector.regionId}`;
		return {
			nodes: [{ id: "c", point: { x: 0, y: 0 }, kind: "city", name }],
			edges: [],
			adjacency: new Map([["c", []]])
		};
	}

	const ENDPOINT_MERGE_KM = 0.2;
	const NODE_PLACE_RADIUS_KM = 0.75;

	interface Endpoint {
		point: Pt;
		road: number;
		end: 0 | 1;
	}
	const endpoints: Endpoint[] = [];
	roads.forEach((road, index) => {
		const first = road.points[0]!;
		const last = road.points[road.points.length - 1]!;
		endpoints.push({ point: { x: first[0], y: first[1] }, road: index, end: 0 });
		endpoints.push({ point: { x: last[0], y: last[1] }, road: index, end: 1 });
	});
	endpoints.sort((a, b) => a.point.x - b.point.x || a.point.y - b.point.y || a.road - b.road || a.end - b.end);

	const clusterPoints: Pt[] = [];
	const roadStart: number[] = new Array<number>(roads.length).fill(-1);
	const roadEnd: number[] = new Array<number>(roads.length).fill(-1);
	for (const ep of endpoints) {
		let found = -1;
		let bestD = Infinity;
		for (let ci = clusterPoints.length - 1; ci >= 0; ci--) {
			const cp = clusterPoints[ci]!;
			// Anchors are appended in non-decreasing x order, so older clusters are out of reach.
			if (cp.x < ep.point.x - ENDPOINT_MERGE_KM - 1e-9) break;
			const d = dist(cp, ep.point);
			if (d > ENDPOINT_MERGE_KM + 1e-9) continue;
			if (d < bestD - 1e-12 || (Math.abs(d - bestD) <= 1e-12 && (found === -1 || ci < found))) {
				bestD = d;
				found = ci;
			}
		}
		if (found === -1) {
			found = clusterPoints.length;
			clusterPoints.push(ep.point);
		}
		if (ep.end === 0) roadStart[ep.road] = found;
		else roadEnd[ep.road] = found;
	}

	const placeRank = (kind: SectorPlace["kind"]) => PLACE_RANK[kind];
	const nodes: RoadNode[] = clusterPoints.map((point, index) => {
		let place: SectorPlace | null = null;
		let bestDist = NODE_PLACE_RADIUS_KM;
		for (const candidate of sector.places) {
			const d = Math.hypot(candidate.x - point.x, candidate.y - point.y);
			if (d > NODE_PLACE_RADIUS_KM + 1e-9) continue;
			const better =
				!place ||
				d < bestDist - 1e-9 ||
				(Math.abs(d - bestDist) <= 1e-9 &&
					(placeRank(candidate.kind) < placeRank(place.kind) ||
						(placeRank(candidate.kind) === placeRank(place.kind) && cmpStr(candidate.name, place.name) < 0)));
			if (better) {
				place = candidate;
				bestDist = d;
			}
		}
		const id = `n${index}`;
		if (place) {
			return {
				id,
				point,
				kind: place.kind === "city" ? "city" : "town",
				name: place.name
			};
		}
		return { id, point, kind: "junction", name: `Junction ${index + 1}` };
	});

	const prefix: Record<RoadClass, string> = { motorway: "M", trunk: "A", primary: "P", secondary: "S" };
	const classCount: Record<RoadClass, number> = { motorway: 0, trunk: 0, primary: 0, secondary: 0 };
	const edges: RoadEdge[] = [];
	const adjacency = new Map<string, { to: string; edge: RoadEdge; km: number }[]>();
	for (const node of nodes) adjacency.set(node.id, []);

	for (let i = 0; i < roads.length; i++) {
		const road = roads[i]!;
		const fromCluster = roadStart[i]!;
		const toCluster = roadEnd[i]!;
		if (fromCluster < 0 || toCluster < 0) continue;
		const fromNode = nodes[fromCluster]!;
		const toNode = nodes[toCluster]!;
		const pts = road.points.map(tupleToPt);
		pts[0] = { x: fromNode.point.x, y: fromNode.point.y };
		pts[pts.length - 1] = { x: toNode.point.x, y: toNode.point.y };
		const cleaned: Pt[] = [];
		for (const p of pts) {
			const last = cleaned[cleaned.length - 1];
			if (!last || dist(last, p) > 1e-6) cleaned.push(p);
		}
		if (cleaned.length < 2) continue;
		const km = lineLength(cleaned);
		if (!(km > 1e-6)) continue;
		classCount[road.roadClass]++;
		const ref = road.ref?.trim();
		const number = ref || `${prefix[road.roadClass]}-${classCount[road.roadClass]}`;
		const edge: RoadEdge = {
			id: `e${edges.length}`,
			from: fromNode.id,
			to: toNode.id,
			roadClass: road.roadClass,
			number,
			points: cleaned,
			km
		};
		edges.push(edge);
		adjacency.get(fromNode.id)!.push({ to: toNode.id, edge, km });
		if (fromNode.id !== toNode.id) adjacency.get(toNode.id)!.push({ to: fromNode.id, edge, km });
	}
	return { nodes, edges, adjacency };
}

/** Adapt baked rivers to the terrain engine's numeric-id river lines. */
export function sectorRivers(sector: Pick<BakedSector, "rivers" | "extent">): RiverLine[] {
	const { halfW, halfH } = sector.extent;
	const valid = [...sector.rivers]
		.sort(compareRivers)
		.map((river) => ({
			name: river.name,
			widthKm: Number.isFinite(river.widthKm) && river.widthKm > 0 ? river.widthKm : 0.5,
			points: river.points.map(([x, y]) => ({
				x: clampCoord(x, halfW),
				y: clampCoord(y, halfH)
			}))
		}))
		.filter((river) => river.points.length >= 2);
	return valid.map((river, index) => ({ id: index + 1, points: river.points, widthKm: river.widthKm }));
}

function preparePolygons(
	polygons: SectorPolygon[],
	kind: SectorPolygon["kind"]
): { rings: Pt[][]; minX: number; minY: number; maxX: number; maxY: number }[] {
	const prepared: { rings: Pt[][]; minX: number; minY: number; maxX: number; maxY: number }[] = [];
	for (const polygon of polygons) {
		if (polygon.kind !== kind || polygon.points.length === 0) continue;
		const rings = polygon.points.filter((ring) => ring.length >= 3).map((ring) => ring.map(([x, y]) => ({ x, y })));
		const outer = rings[0];
		if (!outer || rings.length !== polygon.points.length) continue;
		let minX = Infinity;
		let minY = Infinity;
		let maxX = -Infinity;
		let maxY = -Infinity;
		for (const p of outer) {
			minX = Math.min(minX, p.x);
			minY = Math.min(minY, p.y);
			maxX = Math.max(maxX, p.x);
			maxY = Math.max(maxY, p.y);
		}
		prepared.push({ rings, minX, minY, maxX, maxY });
	}
	return prepared;
}

function pointInPreparedPolygon(
	p: Pt,
	poly: { rings: Pt[][]; minX: number; minY: number; maxX: number; maxY: number }
): boolean {
	if (p.x < poly.minX || p.x > poly.maxX || p.y < poly.minY || p.y > poly.maxY) return false;
	if (!pointInPolygon(p, poly.rings[0]!)) return false;
	for (let i = 1; i < poly.rings.length; i++) {
		if (pointInPolygon(p, poly.rings[i]!)) return false;
	}
	return true;
}

function sampleHeightmap(h: SectorHeightmap, u: number, v: number): number {
	const cols = h.cols;
	const rows = h.rows;
	const gx = clamp(u, 0, 1) * (cols - 1);
	const gy = clamp(v, 0, 1) * (rows - 1);
	const x0 = Math.min(cols - 2, Math.floor(gx));
	const y0 = Math.min(rows - 2, Math.floor(gy));
	const x1 = x0 + 1;
	const y1 = y0 + 1;
	const fx = gx - x0;
	const fy = gy - y0;
	const v00 = h.values[y0 * cols + x0]!;
	const v10 = h.values[y0 * cols + x1]!;
	const v01 = h.values[y1 * cols + x0]!;
	const v11 = h.values[y1 * cols + x1]!;
	const top = v00 + (v10 - v00) * fx;
	const bottom = v01 + (v11 - v01) * fx;
	return clamp(top + (bottom - top) * fy, 0, 1);
}

function classifyFromHeight(
	tl: number,
	tr: number,
	bl: number,
	br: number,
	elev: number,
	col: number,
	row: number,
	seed: number
): TerrainClass {
	const gradX = (tr + br - (tl + bl)) / 2;
	const gradY = (bl + br - (tl + tr)) / 2;
	const slope = Math.hypot(gradX, gradY);
	if (slope >= 0.12 || elev >= 0.86) return "restricted";
	if (slope >= 0.05 || elev >= 0.68) return "slow";
	if (elev >= 0.42) {
		const noise = valueNoise(col * 0.2, row * 0.2, seed);
		if (noise >= 0.3) return "forest";
	}
	return "clear";
}

/**
 * Build the 64×44 terrain grid over EXTENT. Sector polygons overlay the base
 * terrain, a baked heightmap resamples bilinearly onto the grid vertices, and
 * baked terrainClasses (when present) take precedence as the base class.
 */
export function sectorTerrainGrid(sector: BakedSector, geo: TacticalGeography): TerrainGrid {
	const base = buildTerrainGrid(geo, geo.neighbors);
	const { cols, rows, cellW, cellH, halfW, halfH, cols1, rows1 } = base;
	const heightmap = sector.heightmap;
	const useHeight =
		!!heightmap &&
		Number.isInteger(heightmap.cols) &&
		Number.isInteger(heightmap.rows) &&
		heightmap.cols >= 2 &&
		heightmap.rows >= 2 &&
		heightmap.values.length === heightmap.cols * heightmap.rows;

	let vertices = base.vertices;
	if (useHeight && heightmap) {
		vertices = new Float32Array(cols1 * rows1);
		const sectorHalfW = sector.extent?.halfW > 0 ? sector.extent.halfW : halfW;
		const sectorHalfH = sector.extent?.halfH > 0 ? sector.extent.halfH : halfH;
		for (let r = 0; r < rows1; r++) {
			const y = -halfH + r * cellH;
			const v = (y + sectorHalfH) / (2 * sectorHalfH);
			for (let c = 0; c < cols1; c++) {
				const x = -halfW + c * cellW;
				const u = (x + sectorHalfW) / (2 * sectorHalfW);
				vertices[r * cols1 + c] = sampleHeightmap(heightmap, u, v);
			}
		}
	}

	const water = preparePolygons(sector.polygons, "water");
	const urban = preparePolygons(sector.polygons, "urban");
	const classesOverride =
		sector.terrainClasses && sector.terrainClasses.length === cols * rows ? sector.terrainClasses : null;
	const seed = hash32(geo.regionId, 0x7e44);

	const cells: TerrainCell[] = [];
	for (let row = 0; row < rows; row++) {
		for (let col = 0; col < cols; col++) {
			const x = -halfW + (col + 0.5) * cellW;
			const y = -halfH + (row + 0.5) * cellH;
			const tl = vertices[row * cols1 + col]!;
			const tr = vertices[row * cols1 + col + 1]!;
			const bl = vertices[(row + 1) * cols1 + col]!;
			const br = vertices[(row + 1) * cols1 + col + 1]!;
			const baseCell = base.cells[row * cols + col]!;
			const elev = useHeight ? (tl + tr + bl + br) / 4 : baseCell.elev;
			let cls: TerrainClass = classesOverride?.[row * cols + col] ?? baseCell.cls;
			if (!classesOverride && useHeight) {
				cls = classifyFromHeight(tl, tr, bl, br, elev, col, row, seed);
			}
			const center = { x, y };
			if (urban.some((poly) => pointInPreparedPolygon(center, poly))) cls = "urban";
			if (water.some((poly) => pointInPreparedPolygon(center, poly))) cls = "water";
			cells.push({ col, row, x, y, elev, cls });
		}
	}
	return { cols, rows, cellW, cellH, halfW, halfH, cells, vertices, cols1, rows1 };
}

/** Contour segments for a baked sector's terrain grid. */
export function sectorContours(sector: BakedSector, geo: TacticalGeography, levels?: number[]): ContourSegment[] {
	return buildContours(sectorTerrainGrid(sector, geo), levels);
}

/**
 * Settlements for the sector: baked places plus the region centre city,
 * airbase, radar and (for coastal/lake terrain) port installations.
 */
export function sectorSettlements(sector: BakedSector, geo: TacticalGeography): Settlement[] {
	const { halfW, halfH } = sector.extent;
	const places = [...sector.places].sort(comparePlaces);
	const out: Settlement[] = [];

	let centerPlaceIndex = -1;
	for (let i = 0; i < places.length; i++) {
		const p = places[i]!;
		if (p.kind !== "city") continue;
		if (p.name === geo.regionName || Math.hypot(p.x, p.y) <= 0.75) {
			centerPlaceIndex = i;
			break;
		}
	}
	if (centerPlaceIndex >= 0) {
		const p = places[centerPlaceIndex]!;
		out.push({
			id: "center",
			name: p.name,
			point: { x: clampCoord(p.x, halfW), y: clampCoord(p.y, halfH) },
			kind: "city"
		});
	} else {
		out.push({ id: "center", name: geo.regionName, point: { x: 0, y: 0 }, kind: "city" });
	}

	const installPoint = (x: number, y: number): Pt => ({
		x: clampCoord(x, halfW),
		y: clampCoord(y, halfH)
	});
	if (geo.airbase > 0) {
		out.push({
			id: "airbase",
			name: `${geo.regionName} Air Base`,
			point: installPoint(5, -4),
			kind: "airfield"
		});
	}
	if (geo.radar > 0) {
		out.push({ id: "radar", name: "Radar Site", point: installPoint(-5, -4), kind: "radar" });
	}
	if ((geo.terrain === "shore" || geo.terrain === "lake") && (geo.infrastructure ?? 0) >= 2) {
		out.push({
			id: "port",
			name: `${geo.regionName} Port`,
			point: installPoint(2, 6),
			kind: "port"
		});
	}

	places.forEach((p, i) => {
		if (i === centerPlaceIndex) return;
		out.push({
			id: `p${i}`,
			name: p.name,
			point: { x: clampCoord(p.x, halfW), y: clampCoord(p.y, halfH) },
			kind: p.kind
		});
	});
	return out;
}

// ── Overpass JSON parser ──────────────────────────────────────────────────

export interface BuildSectorOptions {
	regionId: number;
	center: LatLon;
	halfW?: number;
	halfH?: number;
	name?: string;
	attribution?: SectorAttribution[];
}

interface RawNode {
	id: number;
	lat: number;
	lon: number;
	tags: Record<string, string>;
}

interface RawWay {
	id: number;
	nodeRefs: number[] | null;
	geometry: LatLon[] | null;
	tags: Record<string, string>;
}

interface RawMember {
	role: string;
	ref: number | null;
	geometry: LatLon[] | null;
}

interface RawRelation {
	id: number;
	members: RawMember[];
	tags: Record<string, string>;
}

const HIGHWAY_CLASS: Record<string, RoadClass> = {
	motorway: "motorway",
	motorway_link: "motorway",
	trunk: "trunk",
	trunk_link: "trunk",
	primary: "primary",
	primary_link: "primary",
	secondary: "secondary",
	secondary_link: "secondary",
	tertiary: "secondary",
	tertiary_link: "secondary"
};

const WATERWAY_WIDTH: Record<string, number> = { river: 0.8, canal: 0.35, stream: 0.15 };

const URBAN_LANDUSE = new Set(["residential", "commercial", "industrial", "retail"]);
const WATER_LANDUSE = new Set(["reservoir", "basin"]);

function readTags(value: unknown): Record<string, string> {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
	const out: Record<string, string> = {};
	for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
		if (typeof v === "string") out[key] = v;
	}
	return out;
}

function readLatLon(value: unknown): LatLon | null {
	if (typeof value !== "object" || value === null) return null;
	const obj = value as { lat?: unknown; lon?: unknown };
	if (
		typeof obj.lat !== "number" ||
		!Number.isFinite(obj.lat) ||
		typeof obj.lon !== "number" ||
		!Number.isFinite(obj.lon)
	) {
		return null;
	}
	return { lat: obj.lat, lon: obj.lon };
}

function readGeometry(value: unknown): LatLon[] | null {
	if (!Array.isArray(value)) return null;
	const out: LatLon[] = [];
	for (const item of value) {
		const ll = readLatLon(item);
		if (!ll) return null;
		out.push(ll);
	}
	return out.length >= 2 ? out : null;
}

function sameLatLon(a: LatLon, b: LatLon): boolean {
	return Math.abs(a.lat - b.lat) <= 1e-9 && Math.abs(a.lon - b.lon) <= 1e-9;
}

function isClosedLatLon(points: LatLon[]): boolean {
	return points.length >= 4 && sameLatLon(points[0]!, points[points.length - 1]!);
}

function flagTag(value: string | undefined): boolean {
	return typeof value === "string" && value.length > 0 && value !== "no";
}

function polygonKindForTags(tags: Record<string, string>): SectorPolygon["kind"] | null {
	if (
		tags.natural === "water" ||
		tags.waterway === "riverbank" ||
		(tags.landuse !== undefined && WATER_LANDUSE.has(tags.landuse))
	) {
		return "water";
	}
	if (tags.landuse !== undefined && URBAN_LANDUSE.has(tags.landuse)) return "urban";
	return null;
}

function clipSegmentToExtent(a: Pt, b: Pt, halfW: number, halfH: number): [Pt, Pt] | null {
	let t0 = 0;
	let t1 = 1;
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const p = [-dx, dx, -dy, dy];
	const q = [a.x + halfW, halfW - a.x, a.y + halfH, halfH - a.y];
	for (let i = 0; i < 4; i++) {
		const pi = p[i]!;
		const qi = q[i]!;
		if (Math.abs(pi) < 1e-12) {
			if (qi < 0) return null;
			continue;
		}
		const r = qi / pi;
		if (pi < 0) {
			if (r > t1) return null;
			if (r > t0) t0 = r;
		} else {
			if (r < t0) return null;
			if (r < t1) t1 = r;
		}
	}
	const clampPt = (pt: Pt): Pt => ({
		x: clampCoord(pt.x, halfW),
		y: clampCoord(pt.y, halfH)
	});
	return [clampPt({ x: a.x + dx * t0, y: a.y + dy * t0 }), clampPt({ x: a.x + dx * t1, y: a.y + dy * t1 })];
}

function clipPolylineToExtent(points: Pt[], halfW: number, halfH: number): Pt[][] {
	if (points.length < 2) return [];
	const runs: Pt[][] = [];
	let current: Pt[] = [];
	const flush = () => {
		if (current.length >= 2 && lineLength(current) > 1e-3) runs.push(current);
		current = [];
	};
	for (let i = 0; i < points.length - 1; i++) {
		const a = points[i]!;
		const b = points[i + 1]!;
		const clipped = clipSegmentToExtent(a, b, halfW, halfH);
		if (!clipped) {
			flush();
			continue;
		}
		const [p, q] = clipped;
		if (current.length === 0) {
			current = [p, q];
			continue;
		}
		const last = current[current.length - 1]!;
		if (dist(last, p) > 1e-7) {
			flush();
			current = [p, q];
		} else if (dist(last, q) > 1e-7) {
			current.push(q);
		}
	}
	flush();
	return runs;
}

function pointSegmentDistance(p: Pt, a: Pt, b: Pt): number {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const l2 = dx * dx + dy * dy;
	if (l2 < 1e-12) return dist(p, a);
	const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1);
	return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

function simplifyPolyline(points: Pt[], tolerance: number): Pt[] {
	if (points.length <= 2) return points;
	const keep = new Uint8Array(points.length);
	keep[0] = 1;
	keep[points.length - 1] = 1;
	const stack: [number, number][] = [[0, points.length - 1]];
	while (stack.length) {
		const [start, end] = stack.pop()!;
		const a = points[start]!;
		const b = points[end]!;
		let maxDist = 0;
		let index = -1;
		for (let i = start + 1; i < end; i++) {
			const d = pointSegmentDistance(points[i]!, a, b);
			if (d > maxDist) {
				maxDist = d;
				index = i;
			}
		}
		if (index >= 0 && maxDist > tolerance) {
			keep[index] = 1;
			stack.push([start, index], [index, end]);
		}
	}
	return points.filter((_, i) => keep[i] === 1);
}

function dedupeRing(ring: Pt[]): Pt[] {
	const out: Pt[] = [];
	for (const p of ring) {
		const last = out[out.length - 1];
		if (last && dist(last, p) <= 1e-7) continue;
		out.push(p);
	}
	while (out.length > 1 && dist(out[0]!, out[out.length - 1]!) <= 1e-7) out.pop();
	return out;
}

function simplifyRing(ring: Pt[], tolerance: number): Pt[] {
	const closed = dedupeRing(ring);
	if (closed.length <= 3) return closed;
	const simplified = simplifyPolyline([...closed, closed[0]!], tolerance);
	return dedupeRing(simplified.slice(0, -1));
}

function clipRingToExtent(ring: Pt[], halfW: number, halfH: number): Pt[] {
	let out = ring;
	out = clipPolygonHalfPlane(out, { x: -halfW, y: 0 }, { x: -halfW, y: 1 }, { x: 0, y: 0 });
	if (out.length < 3) return [];
	out = clipPolygonHalfPlane(out, { x: halfW, y: 0 }, { x: halfW, y: -1 }, { x: 0, y: 0 });
	if (out.length < 3) return [];
	out = clipPolygonHalfPlane(out, { x: 0, y: -halfH }, { x: 1, y: -halfH }, { x: 0, y: 0 });
	if (out.length < 3) return [];
	out = clipPolygonHalfPlane(out, { x: 0, y: halfH }, { x: -1, y: halfH }, { x: 0, y: 0 });
	return out.length >= 3 ? out : [];
}

function capPoints(points: Pt[], maxPoints: number): Pt[] {
	if (points.length <= maxPoints) return points;
	const out: Pt[] = [];
	const lastIndex = points.length - 1;
	for (let i = 0; i < maxPoints; i++) {
		const idx = Math.round((i / (maxPoints - 1)) * lastIndex);
		const p = points[idx]!;
		const prev = out[out.length - 1];
		if (!prev || dist(prev, p) > 1e-9) out.push(p);
	}
	return out;
}

function toTuples(points: Pt[]): [number, number][] {
	return points.map((p) => [p.x, p.y]);
}

function placeKindForTag(tag: string | undefined): SectorPlace["kind"] | null {
	if (tag === "city") return "city";
	if (tag === "town") return "town";
	if (tag === "village" || tag === "hamlet") return "village";
	return null;
}

function cmpPtRing(a: Pt[], b: Pt[]): number {
	const n = Math.min(a.length, b.length);
	for (let i = 0; i < n; i++) {
		const pa = a[i]!;
		const pb = b[i]!;
		if (pa.x !== pb.x) return pa.x - pb.x;
		if (pa.y !== pb.y) return pa.y - pb.y;
	}
	return a.length - b.length;
}

/**
 * Parse an Overpass API JSON document (`out geom` or `out body` with node
 * skeletons) into a finalised baked sector in the local km frame.
 *
 * Ways tagged highway=motorway/trunk/primary/secondary/tertiary (plus `_link`)
 * become roads; river/canal/stream ways become rivers; closed natural=water,
 * waterway=riverbank, landuse=reservoir/basin ways become water polygons;
 * closed landuse=residential/commercial/industrial/retail ways become urban
 * polygons; simple multipolygon relations with those tags are handled through
 * their outer (and inner) member rings; place nodes become cities/towns/
 * villages (hamlets map to villages). Everything is clipped to the sector
 * extent, simplified, sorted and finalised deterministically.
 */
export function buildSectorFromOverpass(data: unknown, opts: BuildSectorOptions): BakedSector {
	const regionId = opts?.regionId;
	const center = opts?.center;
	if (typeof regionId !== "number" || !Number.isFinite(regionId)) {
		throw new Error("buildSectorFromOverpass: regionId must be a finite number");
	}
	if (
		!center ||
		typeof center.lat !== "number" ||
		!Number.isFinite(center.lat) ||
		typeof center.lon !== "number" ||
		!Number.isFinite(center.lon)
	) {
		throw new Error("buildSectorFromOverpass: center must be a finite lat/lon");
	}
	const halfW = opts.halfW ?? EXTENT.halfW;
	const halfH = opts.halfH ?? EXTENT.halfH;
	if (
		!Number.isFinite(halfW) ||
		!Number.isFinite(halfH) ||
		halfW <= 0 ||
		halfH <= 0 ||
		halfW > SECTOR_LIMITS.maxExtentKm ||
		halfH > SECTOR_LIMITS.maxExtentKm
	) {
		throw new Error("buildSectorFromOverpass: halfW/halfH out of range");
	}

	const raw = typeof data === "object" && data !== null ? (data as { elements?: unknown }) : {};
	const elements = Array.isArray(raw.elements) ? raw.elements : [];

	const nodeIndex = new Map<number, LatLon>();
	const rawNodes: RawNode[] = [];
	const rawWays: RawWay[] = [];
	const rawRelations: RawRelation[] = [];
	const seenNodes = new Set<number>();
	const seenWays = new Set<number>();
	const seenRelations = new Set<number>();

	for (const element of elements) {
		if (typeof element !== "object" || element === null) continue;
		const el = element as Record<string, unknown>;
		const id = typeof el.id === "number" && Number.isFinite(el.id) ? Math.trunc(el.id) : NaN;
		if (!Number.isFinite(id)) continue;
		const tags = readTags(el.tags);
		if (el.type === "node") {
			const ll = readLatLon(el);
			if (!ll) continue;
			if (!nodeIndex.has(id)) nodeIndex.set(id, ll);
			if (seenNodes.has(id)) continue;
			seenNodes.add(id);
			rawNodes.push({ id, lat: ll.lat, lon: ll.lon, tags });
		} else if (el.type === "way") {
			if (seenWays.has(id)) continue;
			seenWays.add(id);
			const nodeRefs = Array.isArray(el.nodes)
				? el.nodes.filter((n): n is number => typeof n === "number" && Number.isFinite(n))
				: null;
			rawWays.push({ id, nodeRefs, geometry: readGeometry(el.geometry), tags });
		} else if (el.type === "relation") {
			if (seenRelations.has(id)) continue;
			seenRelations.add(id);
			const membersRaw = Array.isArray(el.members) ? el.members : [];
			const members: RawMember[] = [];
			for (const m of membersRaw) {
				if (typeof m !== "object" || m === null) continue;
				const mo = m as Record<string, unknown>;
				members.push({
					role: typeof mo.role === "string" ? mo.role : "",
					ref: typeof mo.ref === "number" && Number.isFinite(mo.ref) ? Math.trunc(mo.ref) : null,
					geometry: readGeometry(mo.geometry)
				});
			}
			rawRelations.push({ id, members, tags });
		}
	}

	const wayLatLons = (way: RawWay): LatLon[] => {
		if (way.geometry && way.geometry.length >= 2) return way.geometry;
		if (!way.nodeRefs || way.nodeRefs.length < 2) return [];
		const resolved: LatLon[] = [];
		for (const ref of way.nodeRefs) {
			const ll = nodeIndex.get(ref);
			if (!ll) return [];
			resolved.push(ll);
		}
		return resolved;
	};

	const wayById = new Map<number, RawWay>();
	for (const way of rawWays) if (!wayById.has(way.id)) wayById.set(way.id, way);

	const project = (ll: LatLon): Pt => projectLocal(center, ll);

	const finishRing = (rawRing: Pt[]): [number, number][] | null => {
		const ring = dedupeRing(rawRing);
		if (ring.length < 3) return null;
		const clipped = clipRingToExtent(ring, halfW, halfH);
		if (clipped.length < 3) return null;
		const simplified = simplifyRing(clipped, 0.035);
		if (simplified.length < 3 || polygonArea(simplified) < 1e-4) return null;
		const capped = capPoints(simplified, 192);
		return capped.length >= 3 ? toTuples(capped) : null;
	};
	const projectRing = (lls: LatLon[]): [number, number][] | null => finishRing(lls.map(project));

	const roads: SectorRoad[] = [];
	const rivers: SectorRiver[] = [];
	const polygons: SectorPolygon[] = [];

	const emitLineParts = (
		latlons: LatLon[],
		tolerance: number,
		baseId: string,
		emit: (id: string, points: [number, number][]) => void
	) => {
		const runs = clipPolylineToExtent(latlons.map(project), halfW, halfH);
		let part = 0;
		for (const run of runs) {
			const simplified = capPoints(simplifyPolyline(run, tolerance), 256);
			if (simplified.length < 2) continue;
			part++;
			const id = runs.length === 1 ? baseId : `${baseId}-${part}`;
			emit(id, toTuples(simplified));
		}
	};

	for (const way of rawWays) {
		const tags = way.tags;
		const highway = HIGHWAY_CLASS[tags.highway ?? ""];
		if (highway) {
			const latlons = wayLatLons(way);
			if (latlons.length >= 2) {
				const ref = tags.ref?.trim() || undefined;
				const bridge = flagTag(tags.bridge);
				const tunnel = flagTag(tags.tunnel);
				emitLineParts(latlons, 0.03, `rd-${way.id}`, (id, points) => {
					const road: SectorRoad = { id, roadClass: highway, points };
					if (ref) road.ref = ref;
					if (bridge) road.bridge = true;
					if (tunnel) road.tunnel = true;
					roads.push(road);
				});
			}
		}

		const waterway = tags.waterway;
		if (waterway && WATERWAY_WIDTH[waterway] !== undefined) {
			const latlons = wayLatLons(way);
			if (latlons.length >= 2) {
				const widthKm = WATERWAY_WIDTH[waterway]!;
				const name = tags.name?.trim() || undefined;
				let order: number | undefined;
				if (tags.order !== undefined) {
					const parsedOrder = Number(tags.order);
					if (Number.isFinite(parsedOrder)) order = parsedOrder;
				}
				emitLineParts(latlons, 0.05, `rv-${way.id}`, (id, points) => {
					const river: SectorRiver = { id, widthKm, points };
					if (name) river.name = name;
					if (order !== undefined) river.order = order;
					rivers.push(river);
				});
			}
		}

		const kind = polygonKindForTags(tags);
		if (kind) {
			const latlons = wayLatLons(way);
			if (isClosedLatLon(latlons)) {
				const ring = projectRing(latlons);
				if (ring) polygons.push({ id: `poly-${way.id}`, kind, points: [ring] });
			}
		}
	}

	for (const relation of rawRelations) {
		const kind = polygonKindForTags(relation.tags);
		if (!kind) continue;
		const outersRaw: Pt[][] = [];
		const innersRaw: Pt[][] = [];
		const members = [...relation.members].sort((a, b) => cmpStr(a.role, b.role) || (a.ref ?? -1) - (b.ref ?? -1));
		for (const member of members) {
			let lls = member.geometry;
			if (!lls && member.ref !== null) {
				const way = wayById.get(member.ref);
				if (way) lls = wayLatLons(way);
			}
			if (!lls || !isClosedLatLon(lls)) continue;
			const ring = lls.map(project);
			if (member.role === "inner") innersRaw.push(ring);
			else if (member.role === "outer" || member.role === "") outersRaw.push(ring);
		}
		const projectSorted = (source: Pt[][]): [number, number][][] => {
			const rings: { src: Pt[]; ring: [number, number][] }[] = [];
			for (const rawRing of source) {
				const ring = finishRing(rawRing);
				if (!ring) continue;
				rings.push({ src: rawRing, ring });
			}
			rings.sort((a, b) => cmpPtRing(a.src, b.src));
			return rings.map((r) => r.ring);
		};
		const outers = projectSorted(outersRaw);
		const inners = projectSorted(innersRaw);
		if (outers.length > 0) {
			const outerAreas = outers.map((ring) => ringAreaTuples(ring));
			const holesByOuter: [number, number][][][] = outers.map(() => []);
			for (const inner of inners) {
				const first = inner[0];
				if (!first) continue;
				const probe = { x: first[0], y: first[1] };
				const innerArea = ringAreaTuples(inner);
				let bestIndex = -1;
				let bestArea = Number.POSITIVE_INFINITY;
				for (let i = 0; i < outers.length; i++) {
					const area = outerAreas[i]!;
					if (area <= innerArea + 1e-9 || area >= bestArea) continue;
					const outerPt = outers[i]!.map(([x, y]) => ({ x, y }));
					if (pointInPolygon(probe, outerPt)) {
						bestIndex = i;
						bestArea = area;
					}
				}
				if (bestIndex >= 0) holesByOuter[bestIndex]!.push(inner);
			}
			outers.forEach((outer, index) => {
				const holes = holesByOuter[index]!.slice(0, Math.max(0, SECTOR_LIMITS.rings - 1));
				const id = outers.length === 1 ? `poly-rel-${relation.id}` : `poly-rel-${relation.id}-${index + 1}`;
				polygons.push({ id, kind, points: [outer, ...holes] });
			});
		}
	}

	const places: SectorPlace[] = [];
	for (const node of rawNodes) {
		const kind = placeKindForTag(node.tags.place);
		if (!kind) continue;
		const name = node.tags.name?.trim();
		if (!name) continue;
		const p = project({ lat: node.lat, lon: node.lon });
		if (Math.abs(p.x) > halfW + 1e-9 || Math.abs(p.y) > halfH + 1e-9) continue;
		places.push({ name, kind, x: p.x, y: p.y });
	}

	roads.sort(compareRoads);
	rivers.sort(compareRivers);
	polygons.sort(comparePolygons);
	places.sort(comparePlaces);

	const attribution = (
		opts.attribution && opts.attribution.length > 0 ? opts.attribution : [SECTOR_ATTRIBUTION_OSM]
	).map((a) => ({ ...a }));
	const name = opts.name?.trim();

	const sector: SectorInput = {
		version: 1,
		regionId,
		...(name ? { name } : {}),
		center: { lat: center.lat, lon: center.lon },
		extent: { halfW, halfH },
		attribution,
		roads: selectRoads(roads, SECTOR_LIMITS.roads),
		rivers: selectRivers(rivers, SECTOR_LIMITS.rivers),
		polygons: selectPolygons(polygons, SECTOR_LIMITS.polygons),
		places: selectPlaces(places, SECTOR_LIMITS.places)
	};
	return finalizeSector(sector);
}

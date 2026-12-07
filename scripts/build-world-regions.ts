#!/usr/bin/env bun
/**
 * Builds src/lib/assets/world-regions.geojson from the region <path>s in
 * src/lib/assets/worldmap3.svg.
 *
 * The SVG is the game's world map in a 1400x600 viewBox. Every region is one
 * <path> whose id is the numeric region id; a path may hold several subpaths
 * (islands, lakes, enclaves). This script flattens the path commands into
 * polygons, projects every vertex with the same polynomial fit the app uses
 * (mapToLatLon in src/lib/utils/military.ts), and writes one GeoJSON feature
 * per region id.
 *
 * Usage:
 *   bun --smol scripts/build-world-regions.ts           # write the GeoJSON
 *   bun --smol scripts/build-world-regions.ts --check   # exit 1 if stale
 */
import { readFileSync, writeFileSync } from "node:fs";
import { mapToLatLon } from "../src/lib/utils/military.js";
import {
	bboxOf,
	buildPolygons,
	cleanRing,
	parsePath,
	shoelace,
	simplifyRing,
	type Ring
} from "../src/lib/utils/svg-path.js";

const SVG_URL = new URL("../src/lib/assets/worldmap3.svg", import.meta.url);
const OUT_URL = new URL("../src/lib/assets/world-regions.geojson", import.meta.url);

/** Douglas-Peucker tolerance in map units, capped for tiny rings. */
const SIMPLIFY_TOLERANCE = 0.15;
/** Decimal places for lon/lat: 3 ~ 110 m, far below the projection's error. */
const COORD_DECIMALS = 3;

/** [longitude, latitude] */
type LL = [number, number];

interface Polygon {
	exterior: LL[];
	holes: LL[][];
}

// ── Projection and antimeridian handling ──────────────────────────────────

/** Unwraps longitudes so consecutive vertices never jump more than 180°. */
function unwrap(ring: LL[]): LL[] {
	const out: LL[] = [ring[0]!];
	for (let i = 1; i < ring.length; i++) {
		let lon = ring[i]![0];
		const prev = out[i - 1]![0];
		while (lon - prev > 180) lon -= 360;
		while (lon - prev < -180) lon += 360;
		out.push([lon, ring[i]![1]]);
	}
	return out;
}

const cutAt = (a: LL, b: LL, lon: number): LL => {
	const t = (lon - a[0]) / (b[0] - a[0]);
	return [lon, a[1] + t * (b[1] - a[1])];
};

/** Sutherland-Hodgman clip of a closed ring against a vertical line. */
function clipLon(ring: LL[], keep: (p: LL) => boolean, lon: number): LL[] {
	const out: LL[] = [];
	for (let i = 0; i < ring.length; i++) {
		const a = ring[i]!;
		const b = ring[(i + 1) % ring.length]!;
		const ain = keep(a);
		const bin = keep(b);
		if (ain) out.push(a);
		if (ain !== bin) out.push(cutAt(a, b, lon));
	}
	return out;
}

/**
 * Splits a ring at the antimeridian when needed. Every returned piece lies
 * inside [-180, 180]; a ring that does not cross the seam comes back as one
 * piece with longitudes normalized. A ring that winds all the way around the
 * world (span >= 360°) would come back duplicated and is not supported - the
 * caller reports it.
 */
function seamPieces(ring: LL[]): LL[][] {
	const un = unwrap(ring);
	const lons = un.map((p) => p[0]);
	const shift = -360 * Math.round((Math.min(...lons) + Math.max(...lons)) / 2 / 360);
	let pieces: LL[][] = [un.map(([lon, lat]) => [lon + shift, lat] as LL)];
	const span = (p: LL[]) => {
		const xs = p.map((q) => q[0]);
		return [Math.min(...xs), Math.max(...xs)] as const;
	};
	if (span(pieces[0]!)[1] > 180) {
		// Crosses +180: keep the <=180 part and the same ring shifted one world west.
		pieces = pieces.flatMap((p) =>
			span(p)[1] <= 180
				? [p]
				: [
						clipLon(p, (q) => q[0] <= 180, 180),
						clipLon(
							p.map(([lon, lat]) => [lon - 360, lat] as LL),
							(q) => q[0] >= -180,
							-180
						)
					]
		);
	}
	if (span(pieces.flat())[0] < -180) {
		// Crosses -180: keep the >=-180 part and the same ring shifted one world east.
		pieces = pieces.flatMap((p) =>
			span(p)[0] >= -180
				? [p]
				: [
						clipLon(p, (q) => q[0] >= -180, -180),
						clipLon(
							p.map(([lon, lat]) => [lon + 360, lat] as LL),
							(q) => q[0] <= 180,
							180
						)
					]
		);
	}
	return pieces.filter((p) => p.length >= 3);
}

// ── GeoJSON assembly ──────────────────────────────────────────────────────

const roundCoord = (v: number): number => {
	const f = 10 ** COORD_DECIMALS;
	return Math.round(v * f) / f;
};

/** Rounds, removes duplicates and closes a ring; null if it degenerates. */
function finalizeRing(raw: LL[]): LL[] | null {
	const pts: LL[] = [];
	for (const [lon, lat] of raw) {
		const p: LL = [roundCoord(lon), roundCoord(lat)];
		const prev = pts.at(-1);
		if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) pts.push(p);
	}
	while (pts.length > 1 && pts[0]![0] === pts.at(-1)![0] && pts[0]![1] === pts.at(-1)![1]) pts.pop();
	if (pts.length < 3) return null;
	pts.push([pts[0]![0], pts[0]![1]]);
	return pts;
}

const signedAreaLL = (ring: LL[]): number => {
	let s = 0;
	for (let i = 0; i < ring.length - 1; i++) {
		const a = ring[i]!;
		const b = ring[i + 1]!;
		s += a[0] * b[1] - b[0] * a[1];
	}
	return s / 2;
};

const pointInRingLL = (p: LL, ring: LL[]): boolean => {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const a = ring[i]!;
		const b = ring[j]!;
		if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
	}
	return inside;
};

const containsAny = (ring: LL[], outer: LL[]): boolean => {
	const step = Math.max(1, Math.floor((ring.length - 1) / 12));
	let inside = 0;
	let total = 0;
	for (let i = 0; i < ring.length - 1; i += step) {
		total++;
		if (pointInRingLL(ring[i]!, outer)) inside++;
	}
	return total > 0 && inside >= total / 2;
};

const TO_RAD = Math.PI / 180;

/** Spherical polygon area in km² (works for hole-free rings in any projection). */
function sphericalAreaKm2(ring: LL[]): number {
	const R = 6371.0088;
	let sum = 0;
	for (let i = 0; i < ring.length - 1; i++) {
		const a = ring[i]!;
		const b = ring[i + 1]!;
		sum += (b[0] - a[0]) * TO_RAD * (2 + Math.sin(a[1] * TO_RAD) + Math.sin(b[1] * TO_RAD));
	}
	return Math.abs((sum * R * R) / 2);
}

interface Feature {
	type: "Feature";
	id: number;
	properties: { regionId: number };
	geometry: { type: "MultiPolygon"; coordinates: LL[][][] };
}

interface Stats {
	regions: number;
	rings: number;
	polygons: number;
	holes: number;
	splitRings: number;
	droppedRings: number;
	minLon: number;
	maxLon: number;
	minLat: number;
	maxLat: number;
	minArea: number;
	maxArea: number;
	totalArea: number;
}

function build(options: { verbose?: boolean } = {}): {
	collection: { type: "FeatureCollection"; features: Feature[] };
	stats: Stats;
	warnings: string[];
} {
	const svg = readFileSync(SVG_URL, "utf8");
	const viewBox = /viewBox="([^"]+)"/.exec(svg)?.[1];
	if (viewBox !== "0 0 1400 600") throw new Error(`unexpected viewBox: ${viewBox}`);

	// Region paths are the numeric-id <path>s after <defs> (patterns and the
	// decorative Amazon overlay paths have non-numeric ids).
	const body = svg.slice(svg.indexOf("</defs>") + "</defs>".length);
	const regionPaths: { id: number; d: string }[] = [];
	for (const m of body.matchAll(/<path\b([^>]*?)\/?>/g)) {
		const attrs = m[1]!;
		const id = /\bid="([^"]*)"/.exec(attrs)?.[1];
		const d = /\bd="([^"]*)"/.exec(attrs)?.[1];
		if (id && /^\d+$/.test(id) && d) regionPaths.push({ id: Number(id), d });
	}

	const warnings: string[] = [];
	const stats: Stats = {
		regions: 0,
		rings: 0,
		polygons: 0,
		holes: 0,
		splitRings: 0,
		droppedRings: 0,
		minLon: Infinity,
		maxLon: -Infinity,
		minLat: Infinity,
		maxLat: -Infinity,
		minArea: Infinity,
		maxArea: 0,
		totalArea: 0
	};
	const features: Feature[] = [];
	const seen = new Set<number>();

	for (const { id, d } of regionPaths) {
		if (seen.has(id)) throw new Error(`duplicate region id ${id}`);
		seen.add(id);

		const rings: Ring[] = [];
		for (const raw of parsePath(d)) {
			const cleaned = cleanRing(raw);
			if (!cleaned) {
				stats.droppedRings++;
				if (options.verbose) {
					const box = bboxOf(raw);
					console.warn(
						`region ${id}: dropped ring with ${raw.length} points, bbox ${box.x0.toFixed(2)},${box.y0.toFixed(2)} .. ${box.x1.toFixed(2)},${box.y1.toFixed(2)}, signed area ${shoelace(raw).toFixed(6)}`
					);
				}
				continue;
			}
			rings.push({ pts: simplifyRing({ pts: cleaned }, SIMPLIFY_TOLERANCE) });
		}
		if (!rings.length) {
			warnings.push(`region ${id}: no valid rings`);
			continue;
		}
		stats.rings += rings.length;

		const polygons: Polygon[] = [];
		for (const { ext, holes } of buildPolygons(rings.map((r) => r.pts))) {
			// Project first, then split at the seam; every piece stays in range.
			const extPieces = seamPieces(
				rings[ext]!.pts.map((p) => {
					const { lon, lat } = mapToLatLon(p.x, p.y);
					return [lon, lat] as LL;
				})
			);
			if (extPieces.length > 1) stats.splitRings++;
			const holePieces: LL[][] = [];
			for (const h of holes) {
				const pieces = seamPieces(
					rings[h]!.pts.map((p) => {
						const { lon, lat } = mapToLatLon(p.x, p.y);
						return [lon, lat] as LL;
					})
				);
				if (pieces.length > 1) stats.splitRings++;
				holePieces.push(...pieces);
			}
			for (const extRaw of extPieces) {
				const exterior = finalizeRing(extRaw);
				if (!exterior) {
					stats.droppedRings++;
					continue;
				}
				if (signedAreaLL(exterior) < 0) exterior.reverse();
				const polygon: Polygon = { exterior, holes: [] };
				for (const holeRaw of holePieces) {
					const hole = finalizeRing(holeRaw);
					if (!hole) continue;
					if (!containsAny(hole, exterior)) continue;
					if (signedAreaLL(hole) > 0) hole.reverse();
					polygon.holes.push(hole);
				}
				polygons.push(polygon);
			}
		}

		// Drop hole pieces that were not claimed by any exterior piece.
		const coordinates: LL[][][] = polygons.map((p) => [p.exterior, ...p.holes]);
		if (!coordinates.length) {
			warnings.push(`region ${id}: no polygons after projection`);
			continue;
		}
		stats.regions++;
		stats.polygons += polygons.length;
		stats.holes += polygons.reduce((s, p) => s + p.holes.length, 0);

		let area = 0;
		for (const p of polygons) {
			area += sphericalAreaKm2(p.exterior) - p.holes.reduce((s, h) => s + sphericalAreaKm2(h), 0);
			for (const ring of [p.exterior, ...p.holes]) {
				for (const [lon, lat] of ring) {
					stats.minLon = Math.min(stats.minLon, lon);
					stats.maxLon = Math.max(stats.maxLon, lon);
					stats.minLat = Math.min(stats.minLat, lat);
					stats.maxLat = Math.max(stats.maxLat, lat);
				}
			}
		}
		area = Math.max(0, area);
		stats.minArea = Math.min(stats.minArea, area);
		stats.maxArea = Math.max(stats.maxArea, area);
		stats.totalArea += area;

		features.push({
			type: "Feature",
			id,
			properties: { regionId: id },
			geometry: { type: "MultiPolygon", coordinates }
		});
	}

	features.sort((a, b) => a.id - b.id);
	return { collection: { type: "FeatureCollection", features }, stats, warnings };
}

const { collection, stats, warnings } = build({ verbose: process.argv.includes("--verbose") });
const json = JSON.stringify(collection);
for (const w of warnings.slice(0, 20)) console.warn("warning:", w);
if (warnings.length > 20) console.warn(`... ${warnings.length - 20} more warnings`);

console.log(`regions: ${stats.regions}, rings: ${stats.rings}, polygons: ${stats.polygons}, holes: ${stats.holes}`);
console.log(`rings split at the antimeridian: ${stats.splitRings}, dropped rings: ${stats.droppedRings}`);
console.log(
	`lon: ${stats.minLon.toFixed(3)} .. ${stats.maxLon.toFixed(3)}, lat: ${stats.minLat.toFixed(3)} .. ${stats.maxLat.toFixed(3)}`
);
console.log(
	`area km²: min ${stats.minArea.toFixed(1)}, max ${(stats.maxArea / 1e6).toFixed(2)}M, total ${(stats.totalArea / 1e6).toFixed(1)}M`
);
console.log(`output: ${(json.length / 1024).toFixed(0)} KiB`);

const check = process.argv.includes("--check");
if (check) {
	let current = "";
	try {
		current = readFileSync(OUT_URL, "utf8");
	} catch {
		// missing file counts as stale
	}
	if (current !== json + "\n") {
		console.error("world-regions.geojson is stale: run bun --smol scripts/build-world-regions.ts");
		process.exit(1);
	}
	console.log("world-regions.geojson is up to date");
} else {
	writeFileSync(OUT_URL, json + "\n");
	console.log(`wrote ${OUT_URL.pathname}`);
}

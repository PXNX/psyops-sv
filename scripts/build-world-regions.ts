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

const SVG_URL = new URL("../src/lib/assets/worldmap3.svg", import.meta.url);
const OUT_URL = new URL("../src/lib/assets/world-regions.geojson", import.meta.url);

/** Flattening tolerance in map units (the viewBox is 1400x600). */
const CURVE_TOLERANCE = 0.5;
/** Douglas-Peucker tolerance in map units, capped for tiny rings. */
const SIMPLIFY_TOLERANCE = 0.15;
/** Decimal places for lon/lat: 3 ~ 110 m, far below the projection's error. */
const COORD_DECIMALS = 3;

type Pt = { x: number; y: number };
/** [longitude, latitude] */
type LL = [number, number];

interface Ring {
	/** Map-space vertices, no repeated closing vertex. */
	pts: Pt[];
}

interface Polygon {
	exterior: LL[];
	holes: LL[][];
}

// ── Path data parsing ──────────────────────────────────────────────────────

const TOKEN_RE = /([MmZzLlHhVvCcSsQqTtAa])|([-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)/g;

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

function cubicAt(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
	const q = 1 - t;
	return {
		x: q * q * q * p0.x + 3 * q * q * t * p1.x + 3 * q * t * t * p2.x + t * t * t * p3.x,
		y: q * q * q * p0.y + 3 * q * q * t * p1.y + 3 * q * t * t * p2.y + t * t * t * p3.y
	};
}

function quadAt(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
	const q = 1 - t;
	return { x: q * q * p0.x + 2 * q * t * p1.x + t * t * p2.x, y: q * q * p0.y + 2 * q * t * p1.y + t * t * p2.y };
}

/**
 * Parses one SVG path `d` into subpaths of map-space points. Supports every
 * command the world map uses (M L H V C S Q A Z, absolute and relative, with
 * implicit repetition); curves and elliptical arcs are flattened into line
 * segments. Subpaths are not closed here - post-processing closes them.
 */
function parsePath(d: string): Pt[][] {
	const tokens: (string | number)[] = [];
	for (const m of d.matchAll(TOKEN_RE)) tokens.push(m[1] ?? Number(m[2]));

	const rings: Pt[][] = [];
	let ring: Pt[] | null = null;
	let cur: Pt = { x: 0, y: 0 };
	let start: Pt = { x: 0, y: 0 };
	let cmd = "";
	let i = 0;
	// Last control points, for the smooth variants S and T.
	let prevCubic: Pt | null = null;
	let prevQuad: Pt | null = null;

	const num = (): number | null => (typeof tokens[i] === "number" ? (tokens[i++] as number) : null);
	const ringOrNew = (): Pt[] => (ring ??= rings[rings.push([cur]) - 1]!);
	const push = (p: Pt) => ringOrNew().push(p);
	const flattenCubic = (p0: Pt, p1: Pt, p2: Pt, p3: Pt) => {
		const len = dist(p0, p1) + dist(p1, p2) + dist(p2, p3);
		const n = Math.max(2, Math.min(64, Math.ceil(len / CURVE_TOLERANCE)));
		for (let k = 1; k <= n; k++) push(cubicAt(p0, p1, p2, p3, k / n));
	};
	const flattenQuad = (p0: Pt, p1: Pt, p2: Pt) => {
		const len = dist(p0, p1) + dist(p1, p2);
		const n = Math.max(2, Math.min(64, Math.ceil(len / CURVE_TOLERANCE)));
		for (let k = 1; k <= n; k++) push(quadAt(p0, p1, p2, k / n));
	};
	const vectorAngle = (ux: number, uy: number, vx: number, vy: number) => {
		const dot = ux * vx + uy * vy;
		const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
		const a = Math.acos(Math.max(-1, Math.min(1, dot / len)));
		return ux * vy - uy * vx < 0 ? -a : a;
	};
	const flattenArc = (p0: Pt, rx0: number, ry0: number, rotDeg: number, large: boolean, sweep: boolean, p1: Pt) => {
		let rx = Math.abs(rx0);
		let ry = Math.abs(ry0);
		if (dist(p0, p1) < 1e-12) return;
		if (rx < 1e-12 || ry < 1e-12) {
			push(p1);
			return;
		}
		const phi = (rotDeg * Math.PI) / 180;
		const cosPhi = Math.cos(phi);
		const sinPhi = Math.sin(phi);
		const dx2 = (p0.x - p1.x) / 2;
		const dy2 = (p0.y - p1.y) / 2;
		const x1p = cosPhi * dx2 + sinPhi * dy2;
		const y1p = -sinPhi * dx2 + cosPhi * dy2;
		let rx2 = rx * rx;
		let ry2 = ry * ry;
		// Scale up radii that are too small to span the endpoints (SVG spec F.6.6).
		const lambda = (x1p * x1p) / rx2 + (y1p * y1p) / ry2;
		if (lambda > 1) {
			const s = Math.sqrt(lambda);
			rx *= s;
			ry *= s;
			rx2 = rx * rx;
			ry2 = ry * ry;
		}
		const num = Math.max(0, rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p);
		const den = rx2 * y1p * y1p + ry2 * x1p * x1p;
		const coef = (large !== sweep ? 1 : -1) * Math.sqrt(den === 0 ? 0 : num / den);
		const cxp = (coef * (rx * y1p)) / ry;
		const cyp = (coef * (-ry * x1p)) / rx;
		const cx = cosPhi * cxp - sinPhi * cyp + (p0.x + p1.x) / 2;
		const cy = sinPhi * cxp + cosPhi * cyp + (p0.y + p1.y) / 2;
		const ux = (x1p - cxp) / rx;
		const uy = (y1p - cyp) / ry;
		const vx = (-x1p - cxp) / rx;
		const vy = (-y1p - cyp) / ry;
		const theta1 = vectorAngle(1, 0, ux, uy);
		let dTheta = vectorAngle(ux, uy, vx, vy);
		if (!sweep && dTheta > 0) dTheta -= 2 * Math.PI;
		else if (sweep && dTheta < 0) dTheta += 2 * Math.PI;
		const n = Math.max(2, Math.min(128, Math.ceil((Math.abs(dTheta) * Math.max(rx, ry)) / CURVE_TOLERANCE)));
		for (let k = 1; k <= n; k++) {
			const t = theta1 + (dTheta * k) / n;
			const ex = rx * Math.cos(t);
			const ey = ry * Math.sin(t);
			push({ x: cx + cosPhi * ex - sinPhi * ey, y: cy + sinPhi * ex + cosPhi * ey });
		}
	};

	outer: while (i < tokens.length) {
		const tk = tokens[i];
		if (typeof tk === "string") {
			cmd = tk;
			i++;
			if (cmd === "Z" || cmd === "z") {
				// The next drawing command starts a new subpath at the start point.
				cur = { ...start };
				ring = null;
				prevCubic = prevQuad = null;
				cmd = "";
				continue;
			}
		} else if (!cmd) {
			throw new Error("path data starts with a number");
		}
		const rel = cmd === cmd.toLowerCase();
		const C = cmd.toUpperCase();
		switch (C) {
			case "M": {
				const x = num();
				const y = num();
				if (x == null || y == null) break outer;
				cur = rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
				start = { ...cur };
				ring = [cur];
				rings.push(ring);
				// Extra coordinate pairs after a moveto are implicit linetos.
				cmd = rel ? "l" : "L";
				prevCubic = prevQuad = null;
				break;
			}
			case "L": {
				const x = num();
				const y = num();
				if (x == null || y == null) break outer;
				cur = rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
				push(cur);
				prevCubic = prevQuad = null;
				break;
			}
			case "H": {
				const x = num();
				if (x == null) break outer;
				cur = { x: rel ? cur.x + x : x, y: cur.y };
				push(cur);
				prevCubic = prevQuad = null;
				break;
			}
			case "V": {
				const y = num();
				if (y == null) break outer;
				cur = { x: cur.x, y: rel ? cur.y + y : y };
				push(cur);
				prevCubic = prevQuad = null;
				break;
			}
			case "C": {
				const x1 = num();
				const y1 = num();
				const x2 = num();
				const y2 = num();
				const x = num();
				const y = num();
				if (x1 == null || y1 == null || x2 == null || y2 == null || x == null || y == null) break outer;
				const p0 = cur;
				const p1 = rel ? { x: p0.x + x1, y: p0.y + y1 } : { x: x1, y: y1 };
				const p2 = rel ? { x: p0.x + x2, y: p0.y + y2 } : { x: x2, y: y2 };
				const p3 = rel ? { x: p0.x + x, y: p0.y + y } : { x, y };
				flattenCubic(p0, p1, p2, p3);
				cur = p3;
				prevCubic = p2;
				prevQuad = null;
				break;
			}
			case "S": {
				const x2 = num();
				const y2 = num();
				const x = num();
				const y = num();
				if (x2 == null || y2 == null || x == null || y == null) break outer;
				const p0 = cur;
				const p1: Pt = prevCubic ? { x: 2 * p0.x - prevCubic.x, y: 2 * p0.y - prevCubic.y } : p0;
				const p2 = rel ? { x: p0.x + x2, y: p0.y + y2 } : { x: x2, y: y2 };
				const p3 = rel ? { x: p0.x + x, y: p0.y + y } : { x, y };
				flattenCubic(p0, p1, p2, p3);
				cur = p3;
				prevCubic = p2;
				prevQuad = null;
				break;
			}
			case "Q": {
				const x1 = num();
				const y1 = num();
				const x = num();
				const y = num();
				if (x1 == null || y1 == null || x == null || y == null) break outer;
				const p0 = cur;
				const p1 = rel ? { x: p0.x + x1, y: p0.y + y1 } : { x: x1, y: y1 };
				const p2 = rel ? { x: p0.x + x, y: p0.y + y } : { x, y };
				flattenQuad(p0, p1, p2);
				cur = p2;
				prevQuad = p1;
				prevCubic = null;
				break;
			}
			case "T": {
				const x = num();
				const y = num();
				if (x == null || y == null) break outer;
				const p0 = cur;
				const p1: Pt = prevQuad ? { x: 2 * p0.x - prevQuad.x, y: 2 * p0.y - prevQuad.y } : p0;
				const p2 = rel ? { x: p0.x + x, y: p0.y + y } : { x, y };
				flattenQuad(p0, p1, p2);
				cur = p2;
				prevQuad = p1;
				prevCubic = null;
				break;
			}
			case "A": {
				const rx = num();
				const ry = num();
				const rot = num();
				const laf = num();
				const sf = num();
				const x = num();
				const y = num();
				if (rx == null || ry == null || rot == null || laf == null || sf == null || x == null || y == null) break outer;
				const p1 = rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
				flattenArc(cur, rx, ry, rot, laf !== 0, sf !== 0, p1);
				cur = p1;
				prevCubic = prevQuad = null;
				break;
			}
			default:
				throw new Error(`unsupported path command ${cmd}`);
		}
	}
	return rings;
}

// ── Ring clean-up and simplification ───────────────────────────────────────

const shoelace = (pts: Pt[]): number => {
	let s = 0;
	for (let i = 0; i < pts.length; i++) {
		const a = pts[i]!;
		const b = pts[(i + 1) % pts.length]!;
		s += a.x * b.y - b.x * a.y;
	}
	return s / 2;
};

/** Drops duplicate points and rings without area. */
function cleanRing(raw: Pt[]): Pt[] | null {
	const pts: Pt[] = [];
	for (const p of raw) if (!pts.length || dist(p, pts.at(-1)!) > 1e-9) pts.push(p);
	if (pts.length > 1 && dist(pts[0]!, pts.at(-1)!) < 1e-9) pts.pop();
	if (pts.length < 3 || Math.abs(shoelace(pts)) < 1e-6) return null;
	// A ring needs three distinct vertices, not three points on one line.
	const xs = pts.map((p) => p.x);
	const ys = pts.map((p) => p.y);
	if (Math.max(...xs) - Math.min(...xs) < 1e-9 || Math.max(...ys) - Math.min(...ys) < 1e-9) return null;
	return pts;
}

const segmentDistance = (p: Pt, a: Pt, b: Pt): number => {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const len2 = dx * dx + dy * dy;
	if (len2 === 0) return dist(p, a);
	const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
	return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** Douglas-Peucker on a closed ring, tolerance capped for tiny rings. */
function simplifyRing(ring: Ring, tolerance: number): Pt[] {
	const pts = ring.pts;
	if (pts.length < 8) return pts;
	const tol = Math.min(tolerance, Math.sqrt(Math.abs(shoelace(pts))) * 0.02 + 1e-6);
	if (tol <= 1e-6) return pts;
	const closed = [...pts, pts[0]!];
	const keep = new Uint8Array(closed.length);
	keep[0] = keep[closed.length - 1] = 1;
	const stack: [number, number][] = [[0, closed.length - 1]];
	while (stack.length) {
		const [a, b] = stack.pop()!;
		let maxD = -1;
		let idx = -1;
		for (let i = a + 1; i < b; i++) {
			const d = segmentDistance(closed[i]!, closed[a]!, closed[b]!);
			if (d > maxD) {
				maxD = d;
				idx = i;
			}
		}
		if (maxD > tol && idx > a) {
			keep[idx] = 1;
			stack.push([a, idx], [idx, b]);
		}
	}
	const out = pts.filter((_, i) => keep[i]);
	return out.length >= 3 ? out : pts;
}

// ── Ring nesting ──────────────────────────────────────────────────────────

const pointInRing = (p: Pt, ring: Pt[]): boolean => {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const a = ring[i]!;
		const b = ring[j]!;
		if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
	}
	return inside;
};

const bboxOf = (ring: Pt[]) => {
	let x0 = Infinity,
		y0 = Infinity,
		x1 = -Infinity,
		y1 = -Infinity;
	for (const p of ring) {
		x0 = Math.min(x0, p.x);
		y0 = Math.min(y0, p.y);
		x1 = Math.max(x1, p.x);
		y1 = Math.max(y1, p.y);
	}
	return { x0, y0, x1, y1 };
};

/** Most sampled vertices of `child` lie inside `parent`. */
function ringInside(child: Pt[], parent: Pt[]): boolean {
	const step = Math.max(1, Math.floor(child.length / 12));
	let inside = 0;
	let total = 0;
	for (let i = 0; i < child.length; i += step) {
		total++;
		if (pointInRing(child[i]!, parent)) inside++;
	}
	return total > 0 && inside >= total / 2;
}

/**
 * Nests rings by containment: even depth starts a polygon, odd depth is a
 * hole of the nearest even-depth ancestor. This keeps islands as separate
 * polygons and lakes/enclaves as holes.
 */
function buildPolygons(rings: Pt[][]): { ext: number; holes: number[] }[] {
	const n = rings.length;
	const area = rings.map((r) => Math.abs(shoelace(r)));
	const boxes = rings.map(bboxOf);
	const parent = new Array<number>(n).fill(-1);
	for (let i = 0; i < n; i++) {
		const bi = boxes[i]!;
		let best = -1;
		for (let j = 0; j < n; j++) {
			if (i === j || area[j]! <= area[i]!) continue;
			const bj = boxes[j]!;
			if (bi.x0 < bj.x0 - 1e-6 || bi.y0 < bj.y0 - 1e-6 || bi.x1 > bj.x1 + 1e-6 || bi.y1 > bj.y1 + 1e-6) continue;
			if (!ringInside(rings[i]!, rings[j]!)) continue;
			if (best < 0 || area[j]! < area[best]!) best = j;
		}
		parent[i] = best;
	}
	const depth = rings.map((_, i) => {
		let d = 0;
		for (let p = parent[i]; p >= 0; p = parent[p]) d++;
		return d;
	});
	const polys: { ext: number; holes: number[] }[] = [];
	const polyOf = new Array<number>(n).fill(-1);
	for (let i = 0; i < n; i++) {
		if (depth[i]! % 2 === 0) {
			polyOf[i] = polys.length;
			polys.push({ ext: i, holes: [] });
		}
	}
	for (let i = 0; i < n; i++) {
		if (depth[i]! % 2 !== 1) continue;
		let p = parent[i];
		while (p >= 0 && depth[p]! % 2 === 1) p = parent[p];
		if (p >= 0) polys[polyOf[p]!]!.holes.push(i);
	}
	return polys;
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

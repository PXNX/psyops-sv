// src/lib/tactical/geo.ts
// Planar geometry in local map kilometres. Map coordinates are x east,
// y south (so north is up on screen, matching SVG).

export interface Pt {
	x: number;
	y: number;
}

export interface LatLon {
	lat: number;
	lon: number;
}

const KM_PER_DEG_LAT = 110.57;
const KM_PER_DEG_LON = 111.32;

export const rad = (deg: number) => (deg * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;

/** Local equirectangular projection, accurate enough over a battle sector. */
export function projectLocal(center: LatLon, point: LatLon): Pt {
	const kx = Math.cos(rad(center.lat)) * KM_PER_DEG_LON;
	return {
		x: (point.lon - center.lon) * kx,
		y: -(point.lat - center.lat) * KM_PER_DEG_LAT
	};
}

export function unprojectLocal(center: LatLon, point: Pt): LatLon {
	const kx = Math.cos(rad(center.lat)) * KM_PER_DEG_LON;
	return {
		lat: center.lat - point.y / KM_PER_DEG_LAT,
		lon: center.lon + point.x / kx
	};
}

export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
export const len = (a: Pt) => Math.hypot(a.x, a.y);
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const perp = (a: Pt): Pt => ({ x: -a.y, y: a.x });

export function normalize(a: Pt): Pt {
	const l = len(a);
	return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 1, y: 0 };
}

export const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Signed area of a polygon; positive in a y-down coordinate system. */
export function polygonArea(poly: Pt[]): number {
	if (poly.length < 3) return 0;
	let sum = 0;
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]!;
		const b = poly[(i + 1) % poly.length]!;
		sum += a.x * b.y - b.x * a.y;
	}
	return Math.abs(sum) / 2;
}

export function polygonBounds(poly: Pt[]) {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const p of poly) {
		minX = Math.min(minX, p.x);
		minY = Math.min(minY, p.y);
		maxX = Math.max(maxX, p.x);
		maxY = Math.max(maxY, p.y);
	}
	return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function pointInPolygon(p: Pt, poly: Pt[]): boolean {
	let inside = false;
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const a = poly[i]!;
		const b = poly[j]!;
		if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
			inside = !inside;
		}
	}
	return inside;
}

export function polygonCentroid(poly: Pt[]): Pt {
	if (!poly.length) return { x: 0, y: 0 };
	let x = 0;
	let y = 0;
	for (const p of poly) {
		x += p.x;
		y += p.y;
	}
	return { x: x / poly.length, y: y / poly.length };
}

/** Convex hull (monotone chain) in a y-down coordinate system. */
export function convexHull(points: Pt[]): Pt[] {
	const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
	if (pts.length <= 2) return pts;
	const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
	const lower: Pt[] = [];
	for (const p of pts) {
		while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
		lower.push(p);
	}
	const upper: Pt[] = [];
	for (let i = pts.length - 1; i >= 0; i--) {
		const p = pts[i]!;
		while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
		upper.push(p);
	}
	lower.pop();
	upper.pop();
	return lower.concat(upper);
}

/** Clip a polygon against the half-plane on the side of line a→b that holds keep. */
export function clipPolygonHalfPlane(poly: Pt[], a: Pt, b: Pt, keep: Pt): Pt[] {
	if (poly.length < 3) return [];
	const cross = (p: Pt) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
	const keepSide = cross(keep) >= 0 ? 1 : -1;
	const out: Pt[] = [];
	for (let i = 0; i < poly.length; i++) {
		const p = poly[i]!;
		const q = poly[(i + 1) % poly.length]!;
		const cp = cross(p) * keepSide;
		const cq = cross(q) * keepSide;
		const pin = cp >= -1e-9;
		const qin = cq >= -1e-9;
		if (pin) out.push(p);
		if (pin !== qin) {
			const t = cp / (cp - cq);
			out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
		}
	}
	return out;
}

export interface NearestOnPolyline {
	point: Pt;
	segmentA: Pt;
	segmentB: Pt;
	distance: number;
	segmentIndex: number;
	t: number;
}

/** Closest point on a polyline to p, with the segment that owns it. */
export function nearestOnPolyline(p: Pt, line: Pt[]): NearestOnPolyline | null {
	if (line.length === 0) return null;
	if (line.length === 1) {
		return {
			point: line[0]!,
			segmentA: line[0]!,
			segmentB: line[0]!,
			distance: dist(p, line[0]!),
			segmentIndex: 0,
			t: 0
		};
	}
	let best: NearestOnPolyline | null = null;
	for (let i = 0; i < line.length - 1; i++) {
		const a = line[i]!;
		const b = line[i + 1]!;
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const l2 = dx * dx + dy * dy;
		const t = l2 > 0 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1) : 0;
		const q = { x: a.x + dx * t, y: a.y + dy * t };
		const d = dist(p, q);
		if (!best || d < best.distance) best = { point: q, segmentA: a, segmentB: b, distance: d, segmentIndex: i, t };
	}
	return best;
}

/** Collect the rings of a GeoJSON Polygon or MultiPolygon, normalised to a list of rings. */
export function geoJsonPolygonRings(geometry: { type?: string; coordinates?: unknown } | undefined): number[][][] {
	if (!geometry) return [];
	if (geometry.type === "Polygon") return geometry.coordinates as number[][][];
	if (geometry.type === "MultiPolygon") return (geometry.coordinates as number[][][][]).flat(1) as number[][][];
	return [];
}

export function polylineLength(line: Pt[]): number {
	let total = 0;
	for (let i = 0; i < line.length - 1; i++) total += dist(line[i]!, line[i + 1]!);
	return total;
}

/** Circle as a polygon (clockwise or counter-clockwise, either is fine). */
export function circlePolygon(center: Pt, radius: number, steps = 32): Pt[] {
	const out: Pt[] = [];
	for (let i = 0; i < steps; i++) {
		const a = (i / steps) * Math.PI * 2;
		out.push({ x: center.x + Math.cos(a) * radius, y: center.y + Math.sin(a) * radius });
	}
	return out;
}

/** Ellipse polygon with semi-axes along `axis` and its perpendicular. */
export function ellipsePolygon(center: Pt, axis: Pt, along: number, across: number, steps = 32): Pt[] {
	const a = normalize(axis);
	const b = perp(a);
	const out: Pt[] = [];
	for (let i = 0; i < steps; i++) {
		const t = (i / steps) * Math.PI * 2;
		const u = Math.cos(t) * along;
		const v = Math.sin(t) * across;
		out.push({ x: center.x + a.x * u + b.x * v, y: center.y + a.y * u + b.y * v });
	}
	return out;
}

/**
 * A corridor of half-width `halfWidth` around a polyline, with rounded ends.
 * Used for march footprints stretched along a road.
 */
export function bufferPolyline(line: Pt[], halfWidth: number, capSteps = 6): Pt[] {
	const pts = line.filter((p, i) => i === 0 || dist(p, line[i - 1]!) > 1e-6);
	if (pts.length === 0) return [];
	if (pts.length === 1) return circlePolygon(pts[0]!, halfWidth, 24);
	const normals: Pt[] = pts.map((p, i) => {
		const prev = i > 0 ? normalize(sub(p, pts[i - 1]!)) : null;
		const next = i < pts.length - 1 ? normalize(sub(pts[i + 1]!, p)) : null;
		if (prev && next) return normalize(perp(add(prev, next)));
		if (next) return perp(next);
		return perp(prev!);
	});
	const left = pts.map((p, i) => add(p, scale(normals[i]!, halfWidth)));
	const right = pts.map((p, i) => add(p, scale(normals[i]!, -halfWidth)));

	// Rounded end cap at the destination, then walk the right side backwards.
	const endDir = normalize(sub(pts[pts.length - 1]!, pts[pts.length - 2]!));
	const endCap: Pt[] = [];
	const endAngle = Math.atan2(endDir.y, endDir.x);
	for (let i = 1; i < capSteps; i++) {
		const a = endAngle + Math.PI / 2 - (i / capSteps) * Math.PI;
		endCap.push({
			x: pts[pts.length - 1]!.x + Math.cos(a) * halfWidth,
			y: pts[pts.length - 1]!.y + Math.sin(a) * halfWidth
		});
	}
	// Rounded start cap.
	const startDir = normalize(sub(pts[1]!, pts[0]!));
	const startCap: Pt[] = [];
	const startAngle = Math.atan2(startDir.y, startDir.x);
	for (let i = 1; i < capSteps; i++) {
		const a = startAngle - Math.PI / 2 - (i / capSteps) * Math.PI;
		startCap.push({
			x: pts[0]!.x + Math.cos(a) * halfWidth,
			y: pts[0]!.y + Math.sin(a) * halfWidth
		});
	}
	return left.concat(endCap, right.reverse(), startCap);
}

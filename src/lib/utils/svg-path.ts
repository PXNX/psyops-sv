// src/lib/utils/svg-path.ts
// SVG path geometry for the world map: flatten a path `d` into subpath rings,
// clean and simplify them, and nest rings by containment (islands vs holes).
// Pure functions only - the world-regions build script and the map page share
// this so a lake ring is classified the same way everywhere.

export const CURVE_TOLERANCE = 0.5;

export type Pt = { x: number; y: number };
export interface Ring {
	/** Map-space vertices, no repeated closing vertex. */
	pts: Pt[];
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
export function parsePath(d: string): Pt[][] {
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

export const shoelace = (pts: Pt[]): number => {
	let s = 0;
	for (let i = 0; i < pts.length; i++) {
		const a = pts[i]!;
		const b = pts[(i + 1) % pts.length]!;
		s += a.x * b.y - b.x * a.y;
	}
	return s / 2;
};

/** Drops duplicate points and rings without area. */
export function cleanRing(raw: Pt[]): Pt[] | null {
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

export const segmentDistance = (p: Pt, a: Pt, b: Pt): number => {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const len2 = dx * dx + dy * dy;
	if (len2 === 0) return dist(p, a);
	const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
	return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** Douglas-Peucker on a closed ring, tolerance capped for tiny rings. */
export function simplifyRing(ring: Ring, tolerance: number): Pt[] {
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

export const pointInRing = (p: Pt, ring: Pt[]): boolean => {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const a = ring[i]!;
		const b = ring[j]!;
		if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
	}
	return inside;
};

export const bboxOf = (ring: Pt[]) => {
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
export function ringInside(child: Pt[], parent: Pt[]): boolean {
	const step = Math.max(1, Math.floor(child.length / 12));
	let inside = 0;
	let total = 0;
	for (let i = 0; i < child.length; i += step) {
		total++;
		if (pointInRing(child[i]!, parent)) inside++;
	}
	return total > 0 && inside >= total / 2;
}

/** Nesting of rings by containment: each ring's enclosing ring and depth. */
export function ringNesting(rings: Pt[][]): { parent: number[]; depth: number[] } {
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
	return { parent, depth };
}

/**
 * Nests rings by containment: even depth starts a polygon, odd depth is a
 * hole of the nearest even-depth ancestor. This keeps islands as separate
 * polygons and lakes/enclaves as holes.
 */
export function buildPolygons(rings: Pt[][]): { ext: number; holes: number[] }[] {
	const n = rings.length;
	const { parent, depth } = ringNesting(rings);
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

// src/lib/tactical/roads.ts
// Road network generation and routing. Roads link the battle region's centre
// to its neighbouring regions and to local hamlets; a March footprint follows
// these polylines rather than a straight line.

import { dist, lerp, normalize, perp, projectLocal, type Pt } from "./geo";
import { fbmNoise, hash32 } from "./hash";
import type { NeighborRegion, TacticalGeography } from "./types";

export type RoadClass = "motorway" | "trunk" | "primary" | "secondary";

export interface RoadEdge {
	id: string;
	from: string;
	to: string;
	roadClass: RoadClass;
	number: string;
	points: Pt[];
	km: number;
}

export interface RoadNode {
	id: string;
	point: Pt;
	kind: "city" | "town" | "junction";
	name: string;
}

export interface RoadNetwork {
	nodes: RoadNode[];
	edges: RoadEdge[];
	adjacency: Map<string, { to: string; edge: RoadEdge; km: number }[]>;
}

export interface RoadRoute {
	points: Pt[];
	km: number;
	via: string[];
	/** Road classes traversed in travel order (empty for off-network legs). */
	roadClasses: RoadClass[];
}

export const EXTENT = { halfW: 55, halfH: 38 } as const;

/** Where a neighbouring region sits on the local map, clamped inside the frame. */
export function neighborPoint(center: { lat: number; lon: number }, neighbor: Pick<NeighborRegion, "lat" | "lon">): Pt {
	const p = projectLocal(center, { lat: neighbor.lat, lon: neighbor.lon });
	const rx = EXTENT.halfW * 0.9;
	const ry = EXTENT.halfH * 0.88;
	const ex = p.x / rx;
	const ey = p.y / ry;
	const m = Math.max(1, Math.hypot(ex, ey));
	// Keep the true bearing, but pull far-away neighbours onto the frame edge.
	if (m > 1) return { x: p.x / m, y: p.y / m };
	// Very close neighbours stay visibly distinct instead of collapsing into the city.
	const d = Math.hypot(p.x, p.y);
	if (d < 10) {
		const dir = d > 1e-6 ? { x: p.x / d, y: p.y / d } : { x: 0, y: 1 };
		return { x: dir.x * 10, y: dir.y * 10 };
	}
	return p;
}

function meander(a: Pt, b: Pt, seed: number, ampScale = 1): Pt[] {
	const d = dist(a, b);
	const n = Math.max(2, Math.min(9, Math.round(d / 11)));
	const dir = normalize({ x: b.x - a.x, y: b.y - a.y });
	const side = perp(dir);
	const amp = Math.min(5, Math.max(1, d * 0.055)) * ampScale;
	const out: Pt[] = [a];
	for (let i = 1; i < n; i++) {
		const t = i / n;
		const wave = Math.sin(t * Math.PI) * (fbmNoise(i * 1.7, seed * 0.13, seed) - 0.5) * 2 * amp;
		const base = i % 2 === 0 ? amp * 0.35 : -amp * 0.35;
		out.push({ x: lerp(a, b, t).x + side.x * (wave + base), y: lerp(a, b, t).y + side.y * (wave + base) });
	}
	out.push(b);
	return out;
}

function edgeLength(points: Pt[]): number {
	let km = 0;
	for (let i = 0; i < points.length - 1; i++) km += dist(points[i]!, points[i + 1]!);
	return km;
}

const CLASS_PREFIX: Record<RoadClass, string> = { motorway: "M", trunk: "A", primary: "P", secondary: "S" };

/** Build a deterministic, connected road graph around the battle region. */
export function buildRoadNetwork(geo: TacticalGeography): RoadNetwork {
	const seed = hash32(geo.battleId, geo.regionId, 0x40ad);
	const nodes: RoadNode[] = [{ id: "c", point: { x: 0, y: 0 }, kind: "city", name: geo.regionName }];
	const edges: RoadEdge[] = [];
	const neighbors = geo.neighbors.slice(0, 12).map((n) => ({ neighbor: n, point: neighborPoint(geo.center, n) }));
	// Sort by bearing so ring roads connect angular neighbours in order.
	neighbors.sort((a, b) => Math.atan2(a.point.y, a.point.x) - Math.atan2(b.point.y, b.point.x));

	let edgeSeq = 0;
	const addEdge = (from: string, to: string, a: Pt, b: Pt, roadClass: RoadClass, points?: Pt[]) => {
		const pts = points ?? meander(a, b, hash32(seed, edgeSeq), roadClass === "motorway" ? 0.55 : 1);
		const number = `${CLASS_PREFIX[roadClass]}-${(hash32(seed, edgeSeq, 7) % 89) + 11}`;
		const edge: RoadEdge = {
			id: `e${edgeSeq}`,
			from,
			to,
			roadClass,
			number,
			points: pts,
			km: edgeLength(pts)
		};
		edgeSeq++;
		edges.push(edge);
		return edge;
	};

	neighbors.forEach(({ neighbor, point }, i) => {
		const id = `n${neighbor.id}`;
		nodes.push({ id, point, kind: "town", name: neighbor.name });
		const angular = (i / Math.max(1, neighbors.length)) * Math.PI * 2;
		const major = Math.sin(angular * 2 + seed * 0.01) > 0.1 || (neighbor.infrastructure ?? 0) >= 3;
		const roadClass: RoadClass = major ? "motorway" : neighbor.distanceKm < 45 ? "trunk" : "primary";
		addEdge("c", id, { x: 0, y: 0 }, point, roadClass);
	});

	// Ring road between angular neighbours, when they are close enough on the map.
	for (let i = 0; i < neighbors.length; i++) {
		const a = neighbors[i]!;
		const b = neighbors[(i + 1) % neighbors.length]!;
		if (neighbors.length < 3) break;
		const gap = dist(a.point, b.point);
		if (gap > 52) continue;
		const roadClass: RoadClass = gap < 24 ? "primary" : "secondary";
		addEdge(`n${a.neighbor.id}`, `n${b.neighbor.id}`, a.point, b.point, roadClass);
	}

	// A bypass around the city and a few feeder roads to local junctions.
	const bypassCount = 4;
	const bypassIds: string[] = [];
	for (let i = 0; i < bypassCount; i++) {
		const a = (i / bypassCount) * Math.PI * 2 + 0.35;
		const r = 11 + (hash32(seed, i, 0xb1) % 5);
		const p = { x: Math.cos(a) * r * 1.25, y: Math.sin(a) * r * 0.85 };
		const id = `j${i}`;
		nodes.push({ id, point: p, kind: "junction", name: `Junction ${i + 1}` });
		bypassIds.push(id);
		// Connect each junction to the centre (secondary) and to its nearest neighbour.
		addEdge("c", id, { x: 0, y: 0 }, p, "secondary");
		if (neighbors.length) {
			let nearest = neighbors[0]!;
			for (const cand of neighbors) {
				if (dist(cand.point, p) < dist(nearest.point, p)) nearest = cand;
			}
			addEdge(id, `n${nearest.neighbor.id}`, p, nearest.point, "secondary");
		}
	}
	for (let i = 0; i < bypassIds.length; i++) {
		const a = bypassIds[i]!;
		const b = bypassIds[(i + 1) % bypassIds.length]!;
		const na = nodes.find((n) => n.id === a)!;
		const nb = nodes.find((n) => n.id === b)!;
		if (dist(na.point, nb.point) < 40) addEdge(a, b, na.point, nb.point, "secondary");
	}

	// Hamlets near the sector edge, each on a feeder road.
	const hamlets = Math.max(2, 4 - Math.floor(bypassCount / 2));
	for (let i = 0; i < hamlets; i++) {
		const a = (i / hamlets) * Math.PI * 2 + 0.9 + (hash32(seed, i, 0x77) % 100) * 0.004;
		const r = 26 + (hash32(seed, i, 0x33) % 12);
		const p = { x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * 0.62 };
		const id = `h${i}`;
		nodes.push({ id, point: p, kind: "town", name: `Hamlet ${i + 1}` });
		const nearestJunction = bypassIds[i % bypassIds.length]!;
		const nj = nodes.find((n) => n.id === nearestJunction)!;
		addEdge(id, nearestJunction, p, nj.point, "secondary");
	}

	const adjacency = new Map<string, { to: string; edge: RoadEdge; km: number }[]>();
	for (const node of nodes) adjacency.set(node.id, []);
	for (const edge of edges) {
		adjacency.get(edge.from)?.push({ to: edge.to, edge, km: edge.km });
		adjacency.get(edge.to)?.push({ to: edge.from, edge, km: edge.km });
	}
	return { nodes, edges, adjacency };
}

function nearestNode(net: RoadNetwork, p: Pt): RoadNode {
	let best = net.nodes[0]!;
	let bestD = dist(best.point, p);
	for (const node of net.nodes) {
		const d = dist(node.point, p);
		if (d < bestD - 1e-9 || (Math.abs(d - bestD) <= 1e-9 && node.id < best.id)) {
			best = node;
			bestD = d;
		}
	}
	return best;
}

/** Shortest route along the network between the nearest nodes to from/to. */
export function routeAlongRoads(net: RoadNetwork, from: Pt, to: Pt): RoadRoute {
	const start = nearestNode(net, from);
	const goal = nearestNode(net, to);
	const distances = new Map<string, number>();
	const previous = new Map<string, { node: string; edge: RoadEdge }>();
	const visited = new Set<string>();
	for (const node of net.nodes) distances.set(node.id, Infinity);
	distances.set(start.id, 0);

	while (true) {
		let current: string | null = null;
		let currentDist = Infinity;
		for (const [id, d] of distances) {
			if (visited.has(id)) continue;
			if (d < currentDist - 1e-9 || (Math.abs(d - currentDist) <= 1e-9 && (!current || id < current))) {
				current = id;
				currentDist = d;
			}
		}
		if (!current || !Number.isFinite(currentDist)) break;
		if (current === goal.id) break;
		visited.add(current);
		for (const link of net.adjacency.get(current) ?? []) {
			if (visited.has(link.to)) continue;
			const alt = currentDist + link.km;
			const known = distances.get(link.to) ?? Infinity;
			if (alt < known - 1e-9) {
				distances.set(link.to, alt);
				previous.set(link.to, { node: current, edge: link.edge });
			}
		}
	}

	const via: string[] = [];
	const segments: { pts: Pt[]; roadClass: RoadClass }[] = [];
	let cursor = goal.id;
	while (cursor !== start.id) {
		const prev = previous.get(cursor);
		if (!prev) break;
		via.unshift(cursor);
		const edge = prev.edge;
		const forward = edge.from === prev.node && edge.to === cursor;
		const pts = forward ? edge.points : [...edge.points].reverse();
		segments.unshift({ pts, roadClass: edge.roadClass });
		cursor = prev.node;
	}

	const points: Pt[] = [from];
	const roadClasses: RoadClass[] = [];
	if (cursor === start.id) {
		for (const seg of segments) {
			roadClasses.push(seg.roadClass);
			for (const p of seg.pts) {
				if (dist(points[points.length - 1]!, p) > 1e-6) points.push(p);
			}
		}
		via.unshift(start.id);
	}
	if (dist(points[points.length - 1]!, to) > 1e-6) points.push(to);
	// Drop consecutive duplicates.
	const cleaned = points.filter((p, i) => i === 0 || dist(p, points[i - 1]!) > 1e-6);
	return { points: cleaned, km: edgeLength(cleaned), via, roadClasses };
}

/** Straight fallback route when there is no road graph (short hops inside a city). */
export function directRoute(from: Pt, to: Pt): RoadRoute {
	return { points: [from, to], km: dist(from, to), via: [], roadClasses: [] };
}

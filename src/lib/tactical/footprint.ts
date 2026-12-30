// src/lib/tactical/footprint.ts
// Posture-driven unit footprints. A unit occupies a polygon whose shape follows
// its posture: compact when dug in, a wedge when attacking, a thin screen,
// and a corridor stretched along the road network for a March order. When a
// unit sits next to a river the footprint is clipped along the river line.

import {
	clipPolygonHalfPlane,
	convexHull,
	circlePolygon,
	dist,
	ellipsePolygon,
	lerp,
	nearestOnPolyline,
	normalize,
	perp,
	polygonArea,
	polygonBounds,
	polylineLength,
	scale,
	add,
	polygonCentroid,
	type Pt
} from "./geo";
import { bufferPolyline } from "./geo";
import type { Posture } from "./types";
import type { RiverLine } from "./terrain";

export const POSTURES: Record<Posture, { label: string; short: string; hint: string }> = {
	defend: {
		label: "Defend",
		short: "DEF",
		hint: "Dig in: compact footprint around the position, clipped along a nearby river."
	},
	attack: {
		label: "Attack",
		short: "ATK",
		hint: "Wedge forward towards the enemy; the footprint reaches out along the facing."
	},
	screen: {
		label: "Screen",
		short: "SCR",
		hint: "Thin wide line across the facing; good for covering a flank or a road."
	},
	march: {
		label: "March",
		short: "MAR",
		hint: "Footprint stretches along the road network to the March target."
	},
	reserve: {
		label: "Reserve",
		short: "RES",
		hint: "Held back: a small compact footprint behind the line."
	}
};

export const POSTURE_IDS: Posture[] = ["defend", "attack", "screen", "march", "reserve"];

export interface FootprintInput {
	position: Pt;
	posture: Posture;
	facing: Pt;
	combatWidth: number;
	strength: number;
	/** Road route for a March order (unit position to target along the network). */
	route?: Pt[] | null;
	marchTarget?: Pt | null;
	rivers: RiverLine[];
}

export interface Footprint {
	posture: Posture;
	polygon: Pt[];
	areaKm2: number;
	spread: { widthKm: number; heightKm: number };
	clippedByRiver: boolean;
	riverId: number | null;
	route: Pt[] | null;
	routeKm: number | null;
	radiusKm: number;
}

/** Nominal radius of a unit's position area in kilometres. */
export function footprintRadius(combatWidth: number, strength: number, division = false): number {
	const base = 3.4 + Math.sqrt(Math.max(1, combatWidth)) * 1.05;
	const readiness = 0.75 + 0.25 * Math.min(1, Math.max(0, strength / 100));
	const r = base * readiness * (division ? 1.12 : 1);
	return Math.max(3.2, Math.min(9.5, r));
}

/** Clip a footprint against each nearby river, keeping the side the unit is on. */
export function clipAlongRivers(poly: Pt[], position: Pt, radiusKm: number, rivers: RiverLine[]) {
	let current = poly;
	let clippedByRiver = false;
	let riverId: number | null = null;
	for (const river of rivers) {
		const nearest = nearestOnPolyline(position, river.points);
		if (!nearest) continue;
		const adjacent = nearest.distance <= radiusKm * 1.6 + river.widthKm + 1.3;
		if (!adjacent) continue;
		if (dist(nearest.segmentA, nearest.segmentB) < 1e-6) continue;
		const clipped = clipPolygonHalfPlane(current, nearest.segmentA, nearest.segmentB, position);
		if (clipped.length < 3) continue;
		const before = polygonArea(current);
		const after = polygonArea(clipped);
		if (after > 0.01 && after < before - 1e-3) {
			current = clipped;
			clippedByRiver = true;
			riverId = river.id;
		}
	}
	return { polygon: current, clippedByRiver, riverId };
}

export function buildFootprint(input: FootprintInput): Footprint {
	const { position, posture, facing: rawFacing, combatWidth, strength, rivers } = input;
	const facing = normalize(rawFacing);
	const radiusKm = footprintRadius(combatWidth, strength);
	const perpendicular = perp(facing);
	let polygon: Pt[];
	let route: Pt[] | null = null;
	let routeKm: number | null = null;

	switch (posture) {
		case "reserve":
			polygon = circlePolygon(position, radiusKm * 0.68, 28);
			break;
		case "attack": {
			const tip = add(position, scale(facing, radiusKm * 3.7));
			const leftShoulder = add(add(position, scale(facing, radiusKm * 1.45)), scale(perpendicular, radiusKm * 1.35));
			const rightShoulder = add(add(position, scale(facing, radiusKm * 1.45)), scale(perpendicular, -radiusKm * 1.35));
			const back = circlePolygon(position, radiusKm, 20);
			polygon = convexHull([...back, tip, leftShoulder, rightShoulder]);
			break;
		}
		case "screen":
			polygon = ellipsePolygon(position, perpendicular, radiusKm * 3.4, radiusKm * 0.55, 36);
			break;
		case "march": {
			if (input.route && input.route.length >= 2) {
				route = input.route;
			} else if (input.marchTarget) {
				route = [position, input.marchTarget];
			} else {
				route = [position, add(position, scale(facing, radiusKm * 4))];
			}
			routeKm = polylineLength(route);
			const halfWidth = Math.max(1.0, radiusKm * 0.34);
			polygon = bufferPolyline(route, halfWidth, 7);
			break;
		}
		case "defend":
		default:
			// A slightly faceted circle reads as a tactical area, not a bubble.
			polygon = circlePolygon(position, radiusKm * 1.12, 36);
			break;
	}

	// Slightly soften the screen polygon by keeping the hull convex and clean.
	if (polygon.length > 3 && posture !== "march") polygon = convexHull(polygon);

	const clipped = clipAlongRivers(polygon, position, radiusKm, rivers);
	polygon = clipped.polygon;
	const bounds = polygonBounds(polygon);
	return {
		posture,
		polygon,
		areaKm2: polygonArea(polygon),
		spread: { widthKm: bounds.width, heightKm: bounds.height },
		clippedByRiver: clipped.clippedByRiver,
		riverId: clipped.riverId,
		route,
		routeKm,
		radiusKm
	};
}

/** A point a short way along a March route, for the footprint label. */
export function marchMidpoint(route: Pt[] | null, fallback: Pt): Pt {
	if (!route || route.length === 0) return fallback;
	if (route.length === 1) return route[0]!;
	const total = polylineLength(route);
	let remaining = total / 2;
	for (let i = 0; i < route.length - 1; i++) {
		const a = route[i]!;
		const b = route[i + 1]!;
		const seg = dist(a, b);
		if (seg >= remaining) return lerp(a, b, seg > 0 ? remaining / seg : 0);
		remaining -= seg;
	}
	return route[route.length - 1]!;
}

export { polygonCentroid };

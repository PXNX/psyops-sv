// src/lib/tactical/globe.ts
// Orthographic projection for the operational globe: the battle sector is
// placed on a sphere so distances are not stretched at high latitudes.

import { deg, rad, type LatLon, type Pt } from "./geo";

export interface GlobePoint {
	x: number;
	y: number;
	visible: boolean;
}

/** Project a point onto a globe centred on (centerLat, centerLon), radius in px. */
export function orthographic(lat: number, lon: number, center: LatLon, radius: number): GlobePoint {
	const phi = rad(lat);
	const lambda = rad(lon);
	const phi0 = rad(center.lat);
	const lambda0 = rad(center.lon);
	const dLon = lambda - lambda0;
	const cosc = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(dLon);
	const x = radius * Math.cos(phi) * Math.sin(dLon);
	const y = -radius * (Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(dLon));
	return { x: x || 0, y: y || 0, visible: cosc >= 0 };
}

/** Centre lon/lat after dragging the globe by (dx, dy) pixels of `radius`. */
export function rotateGlobe(center: LatLon, dx: number, dy: number, radius: number): LatLon {
	const k = deg(1) / Math.max(1, radius);
	return {
		lat: Math.max(-85, Math.min(85, center.lat + dy * k)),
		lon: ((center.lon - dx * k + 540) % 360) - 180
	};
}

/** Circle of radiusKm around a point, projected onto the globe. */
export function globeRangeRing(
	point: LatLon,
	radiusKm: number,
	center: LatLon,
	radiusPx: number,
	visible: boolean
): Pt[] {
	const out: Pt[] = [];
	if (!visible) return out;
	const dLat = radiusKm / 110.57;
	const dLon = radiusKm / (111.32 * Math.max(0.1, Math.cos(rad(point.lat))));
	const steps = 40;
	for (let i = 0; i < steps; i++) {
		const a = (i / steps) * Math.PI * 2;
		const p = orthographic(point.lat + Math.cos(a) * dLat, point.lon + Math.sin(a) * dLon, center, radiusPx);
		out.push({ x: p.x, y: p.y });
	}
	return out;
}

/** Graticule meridians and parallels every `step` degrees. */
export function graticule(step = 20): { lat: number[]; lon: number[] } {
	const lat: number[] = [];
	const lon: number[] = [];
	for (let v = -80; v <= 80; v += step) {
		lat.push(v);
		lon.push(v);
	}
	return { lat, lon };
}

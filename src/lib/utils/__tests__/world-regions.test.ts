// src/lib/utils/__tests__/world-regions.test.ts
// Guards the stage-1 world map export: src/lib/assets/world-regions.geojson is
// generated from the region paths of src/lib/assets/worldmap3.svg by
// scripts/build-world-regions.ts. The checks here are structural (valid rings,
// ranges, orientation) plus a projection round-trip and a spatial check against
// the seeded regions from mock-seed.ts.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "@rstest/core";
import { latLonToMap, mapToLatLon } from "../military.js";

type Position = [number, number];
type Ring = Position[];
type Polygon = Ring[];
interface Feature {
	type: "Feature";
	id: number;
	properties: { regionId: number };
	geometry: { type: "MultiPolygon"; coordinates: Polygon[] };
}
interface Collection {
	type: "FeatureCollection";
	features: Feature[];
}

const GEOJSON_URL = new URL("../../assets/world-regions.geojson", import.meta.url);
const raw = readFileSync(GEOJSON_URL, "utf8");
const collection = JSON.parse(raw) as Collection;

// A sample of the regions seeded in mock-seed.ts (the mock ids are sequential
// and do not match the SVG region ids, so these are checked spatially).
const SEEDED_POINTS: { name: string; lat: number; lon: number }[] = [
	{ name: "Paris", lat: 48.8566, lon: 2.3522 },
	{ name: "Berlin", lat: 52.52, lon: 13.405 },
	{ name: "Moscow", lat: 55.7558, lon: 37.6173 },
	{ name: "Prague", lat: 50.0755, lon: 14.4378 },
	{ name: "Budapest", lat: 47.4979, lon: 19.0402 }
];

function pointInRing(lon: number, lat: number, ring: Ring): boolean {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [xi, yi] = ring[i]!;
		const [xj, yj] = ring[j]!;
		if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}

function contains(feature: Feature, lon: number, lat: number): boolean {
	return feature.geometry.coordinates.some(
		([outer, ...holes]) => pointInRing(lon, lat, outer!) && !holes.some((hole) => pointInRing(lon, lat, hole))
	);
}

function signedArea(ring: Ring): number {
	let sum = 0;
	for (let i = 0; i < ring.length - 1; i++) {
		const [x1, y1] = ring[i]!;
		const [x2, y2] = ring[i + 1]!;
		sum += x1 * y2 - x2 * y1;
	}
	return sum / 2;
}

describe("world-regions.geojson", () => {
	it("has one feature per region id", () => {
		expect(collection.type).toBe("FeatureCollection");
		expect(collection.features.length).toBe(1038);
		const ids = collection.features.map((f) => f.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const f of collection.features) {
			expect(f.geometry.type).toBe("MultiPolygon");
			expect(f.properties.regionId).toBe(f.id);
		}
	});

	it("keeps every ring closed, valid and in lon/lat range", () => {
		for (const feature of collection.features) {
			expect(feature.geometry.coordinates.length).toBeGreaterThan(0);
			for (const polygon of feature.geometry.coordinates) {
				expect(polygon.length).toBeGreaterThan(0);
				for (const ring of polygon) {
					// RFC 7946: a linear ring needs at least four positions and
					// must end where it started.
					expect(ring.length).toBeGreaterThanOrEqual(4);
					expect(ring.at(-1)).toEqual(ring[0]);
					for (const [lon, lat] of ring) {
						expect(Number.isFinite(lon) && Number.isFinite(lat)).toBe(true);
						expect(lon).toBeGreaterThanOrEqual(-180);
						expect(lon).toBeLessThanOrEqual(180);
						expect(lat).toBeGreaterThanOrEqual(-90);
						expect(lat).toBeLessThanOrEqual(90);
					}
				}
				// RFC 7946 right-hand rule: outer rings counter-clockwise, holes clockwise.
				expect(signedArea(polygon[0]!)).toBeGreaterThan(0);
				for (const hole of polygon.slice(1)) expect(signedArea(hole)).toBeLessThan(0);
			}
		}
	});

	it("round-trips the map projection for known points", () => {
		const points: Position[] = [
			[2.3522, 48.8566],
			[13.405, 52.52],
			[-4, 5.5],
			[150, -30],
			[0, 0]
		];
		for (const [lon, lat] of points) {
			const { x, y } = latLonToMap(lat, lon);
			const back = mapToLatLon(x, y);
			expect(back.lat).toBeCloseTo(lat, 3);
			expect(back.lon).toBeCloseTo(lon, 3);
		}
	});

	it("places each seeded region coordinate inside exactly one region", () => {
		for (const { name, lat, lon } of SEEDED_POINTS) {
			const hits = collection.features.filter((f) => contains(f, lon, lat));
			expect(
				hits.map((f) => f.id),
				name
			).toHaveLength(1);
		}
	});

	it("does not put open ocean inside a region", () => {
		// Mid-Atlantic, far from any coast.
		const hits = collection.features.filter((f) => contains(f, -30, 30));
		expect(hits).toHaveLength(0);
	});
});

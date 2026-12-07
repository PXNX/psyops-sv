// src/lib/utils/strategic-map.test.ts
// The strategic view builds its MapLibre FeatureCollection once from the world
// GeoJSON plus the page's region/state data; these checks pin the join, the
// fallbacks and the bounds so a bad mapping never reaches the map.
import { describe, expect, it } from "@rstest/core";
import {
	UNOWNED_FILL,
	buildStrategicFeatures,
	regionIdOf,
	strategicBounds,
	type RegionGeometry,
	type WorldRegionCollection
} from "./strategic-map.js";

const geometry: RegionGeometry = {
	type: "MultiPolygon",
	coordinates: [
		[
			[
				[0, 0],
				[2, 0],
				[2, 2],
				[0, 2],
				[0, 0]
			]
		]
	]
};

const collection: WorldRegionCollection = {
	type: "FeatureCollection",
	features: [
		{ type: "Feature", id: 1, properties: { regionId: 1 }, geometry },
		// No properties.regionId: the feature id is the region id.
		{ type: "Feature", id: 2, properties: {}, geometry },
		// Known geometry, unknown owner.
		{ type: "Feature", id: 3, properties: { regionId: 3 }, geometry },
		// Neither a region id nor geometry: skipped.
		{ type: "Feature", properties: null, geometry }
	]
};

describe("regionIdOf", () => {
	it("prefers properties.regionId and falls back to the feature id", () => {
		expect(regionIdOf({ id: 7, properties: { regionId: 12 } })).toBe(12);
		expect(regionIdOf({ id: 7, properties: null })).toBe(7);
		expect(regionIdOf({ id: "9" })).toBe(9);
	});

	it("rejects missing, zero and non-numeric ids", () => {
		expect(regionIdOf({})).toBeNull();
		expect(regionIdOf({ id: 0 })).toBeNull();
		expect(regionIdOf({ id: -4 })).toBeNull();
		expect(regionIdOf({ id: Number.NaN })).toBeNull();
		expect(regionIdOf({ id: "abc" })).toBeNull();
	});
});

describe("buildStrategicFeatures", () => {
	const regionMap = { 1: { stateId: 10 }, 2: { stateId: 20 } };
	const stateColorMap: Record<number, string> = { 10: "#ff0000" };
	const built = buildStrategicFeatures(collection, regionMap, stateColorMap);

	it("keeps one feature per valid region and shares the geometry", () => {
		expect(built.type).toBe("FeatureCollection");
		expect(built.features.map((f) => f.id)).toEqual([1, 2, 3]);
		expect(built.features[0]!.geometry).toBe(geometry);
	});

	it("joins owners and colours, with a neutral fallback", () => {
		const [one, two, three] = built.features;
		expect(one!.properties).toEqual({ regionId: 1, stateId: 10, color: "#ff0000" });
		// State 20 exists but has no colour: neutral, not another state's colour.
		expect(two!.properties).toEqual({ regionId: 2, stateId: 20, color: UNOWNED_FILL });
		// Region 3 is not in regionMap at all.
		expect(three!.properties).toEqual({ regionId: 3, stateId: null, color: UNOWNED_FILL });
	});

	it("falls back to the neutral fill for an empty world", () => {
		const empty = buildStrategicFeatures({ type: "FeatureCollection", features: [] }, {}, {});
		expect(empty.features).toEqual([]);
		expect(strategicBounds(empty)).toBeNull();
	});
});

describe("strategicBounds", () => {
	it("spans every coordinate of every feature", () => {
		const built = buildStrategicFeatures(collection, {}, {});
		expect(strategicBounds(built)).toEqual([
			[0, 0],
			[2, 2]
		]);
	});
});

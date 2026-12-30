import { describe, expect, it } from "@rstest/core";
import {
	TERRAIN_CLASSES,
	buildBattleMapModel,
	buildEnvironment,
	unprojectLocal,
	type BattleMapInput,
	type BattleMapModel,
	type Pt,
	type TacticalGeography
} from "#lib/tactical/index.js";
import {
	AIRFIELD_REACH_KM,
	AIR_UNIT_RANGE_FACTOR,
	AIR_UNIT_RANGE_MAX_KM,
	RANGE_RING_MAX_KM,
	RANGE_RING_STEPS,
	airStrikeLinesGeoJSON,
	airUnitRangesGeoJSON,
	airfieldRingsGeoJSON,
	contoursGeoJSON,
	footprintsGeoJSON,
	lngLatToLocal,
	localToLngLat,
	marchDestinationsGeoJSON,
	marchRoutesGeoJSON,
	rangeRingsGeoJSON,
	riversGeoJSON,
	roadsGeoJSON,
	sectorBounds,
	settlementMarkers,
	terrainCellsGeoJSON,
	unitDisplayTags,
	type FeatureCollection,
	type LngLat
} from "../maplibre-geojson";

const geo: TacticalGeography = {
	battleId: 7,
	regionId: 42,
	regionName: "Testland",
	center: { lat: 54.5, lon: 22.3 },
	radiusKm: 60,
	terrain: "shore",
	infrastructure: 3,
	fortifications: 2,
	airbase: 1,
	radar: 1,
	neighbors: [
		{
			id: 1,
			name: "Northia",
			lat: 55.2,
			lon: 22.7,
			distanceKm: 68,
			terrain: "plains",
			infrastructure: 3,
			airbase: 1,
			radar: 0
		},
		{
			id: 2,
			name: "Eastmark",
			lat: 54.4,
			lon: 23.4,
			distanceKm: 72,
			terrain: "hills",
			infrastructure: 1,
			airbase: 0,
			radar: 1
		},
		{
			id: 3,
			name: "Southvale",
			lat: 53.7,
			lon: 21.8,
			distanceKm: 88,
			terrain: "urban",
			infrastructure: 4,
			airbase: 0,
			radar: 0
		}
	]
};

const battleInput = (): BattleMapInput => ({
	battle: {
		id: 7,
		regionId: 42,
		terrain: "shore",
		phase: "active",
		status: "ongoing",
		startedAt: "2026-12-30T08:00:00Z",
		fortification: 2,
		fortificationReduction: 4
	},
	attacker: {
		name: "Redland",
		formations: [
			{
				key: "a-armor",
				name: "1st Tank Battalion",
				kind: "division",
				strength: 180,
				maxStrength: 200,
				organization: 75,
				combatWidth: 8,
				isEngaged: true,
				units: [
					{ unitType: "armor", strength: 90, maxStrength: 100, organization: 75, attack: 50, defense: 40 },
					{ unitType: "armor", strength: 90, maxStrength: 100, organization: 75, attack: 50, defense: 40 }
				]
			},
			{
				key: "a-air",
				name: "Fighter Squadron",
				kind: "airgroup",
				strength: 90,
				maxStrength: 100,
				organization: 80,
				combatWidth: 1,
				isEngaged: true,
				units: [
					{ unitType: "fighter_squadron", strength: 90, maxStrength: 100, organization: 80, attack: 60, defense: 30 }
				]
			},
			{
				key: "a-march",
				name: "2nd Infantry Battalion",
				kind: null,
				strength: 70,
				maxStrength: 100,
				organization: 65,
				combatWidth: 3,
				isEngaged: true,
				units: [{ unitType: "infantry", strength: 70, maxStrength: 100, organization: 65, attack: 15, defense: 20 }]
			}
		],
		units: []
	},
	defender: {
		name: "Blueland",
		formations: [
			{
				key: "d-inf",
				name: "3rd Infantry Battalion",
				kind: null,
				strength: 85,
				maxStrength: 100,
				organization: 90,
				combatWidth: 2,
				isEngaged: true,
				units: [{ unitType: "infantry", strength: 85, maxStrength: 100, organization: 90, attack: 15, defense: 22 }]
			},
			{
				key: "d-reserve",
				name: "4th Reserve Battalion",
				kind: null,
				strength: 80,
				maxStrength: 100,
				organization: 70,
				combatWidth: 2,
				isEngaged: false,
				units: [{ unitType: "infantry", strength: 80, maxStrength: 100, organization: 70, attack: 15, defense: 20 }]
			},
			{
				key: "d-dead",
				name: "5th Destroyed Battalion",
				kind: null,
				strength: 0,
				maxStrength: 100,
				organization: 0,
				combatWidth: 2,
				destroyed: true,
				units: [{ unitType: "infantry", strength: 0, maxStrength: 100, organization: 0, attack: 15, defense: 20 }]
			}
		],
		units: []
	},
	rounds: [],
	conditions: { weather: "clear", night: false, cover: "shore" },
	geography: geo
});

const marchTarget: Pt = { x: 12, y: -6 };

function buildModel(): BattleMapModel {
	const env = buildEnvironment(geo);
	return buildBattleMapModel(battleInput(), env, {
		postures: { "a-march": "march" },
		marches: { "a-march": marchTarget }
	});
}

function isFiniteLngLat(coord: unknown): coord is LngLat {
	return (
		Array.isArray(coord) &&
		coord.length === 2 &&
		typeof coord[0] === "number" &&
		typeof coord[1] === "number" &&
		Number.isFinite(coord[0]) &&
		Number.isFinite(coord[1]) &&
		coord[0] >= -180 &&
		coord[0] <= 180 &&
		coord[1] >= -90 &&
		coord[1] <= 90
	);
}

function collectCoords(collection: FeatureCollection<unknown, unknown>): LngLat[] {
	const coords: LngLat[] = [];
	const visit = (value: unknown) => {
		if (!Array.isArray(value)) return;
		if (value.length >= 2 && typeof value[0] === "number" && typeof value[1] === "number") {
			coords.push([value[0], value[1]]);
			return;
		}
		for (const item of value) visit(item);
	};
	for (const feature of collection.features) {
		const geometry = feature.geometry as { coordinates?: unknown } | null;
		if (geometry) visit(geometry.coordinates);
	}
	return coords;
}

function expectValidCoordinates(collection: FeatureCollection<unknown, unknown>): void {
	const coords = collectCoords(collection);
	for (const coord of coords) expect(isFiniteLngLat(coord)).toBe(true);
}

describe("maplibre geo helpers: static layers", () => {
	it("convert local coordinates and back", () => {
		const p = { x: 17.5, y: -9.25 };
		const ll = localToLngLat(geo.center, p);
		expect(Number.isFinite(ll[0])).toBe(true);
		expect(Number.isFinite(ll[1])).toBe(true);
		const back = lngLatToLocal(geo.center, { lng: ll[0], lat: ll[1] });
		expect(back.x).toBeCloseTo(p.x, 6);
		expect(back.y).toBeCloseTo(p.y, 6);
		const direct = unprojectLocal(geo.center, p);
		expect(ll[0]).toBeCloseTo(direct.lon, 10);
		expect(ll[1]).toBeCloseTo(direct.lat, 10);
	});

	it("builds the terrain cell grid with terrain classes and closed polygons", () => {
		const model = buildModel();
		const collection = terrainCellsGeoJSON(model);
		expect(collection.type).toBe("FeatureCollection");
		expect(collection.features.length).toBe(model.env.grid.cols * model.env.grid.rows);
		expect(collection.features.length).toBe(64 * 44);
		for (const feature of collection.features) {
			expect(feature.geometry.type).toBe("Polygon");
			const ring = feature.geometry.coordinates[0]!;
			expect(ring.length).toBe(5);
			expect(ring[0]).toEqual(ring[ring.length - 1]);
			expect(TERRAIN_CLASSES).toContain(feature.properties.cls);
			expect(Number.isFinite(feature.properties.elev)).toBe(true);
			expect(feature.properties.col).toBeGreaterThanOrEqual(0);
			expect(feature.properties.row).toBeGreaterThanOrEqual(0);
		}
		expectValidCoordinates(collection);
		// Corner cells cover the whole sector around the centre.
		const allLng = collectCoords(collection).map((c) => c[0]);
		const allLat = collectCoords(collection).map((c) => c[1]);
		expect(Math.min(...allLng)).toBeLessThan(geo.center.lon - 0.6);
		expect(Math.max(...allLng)).toBeGreaterThan(geo.center.lon + 0.6);
		expect(Math.min(...allLat)).toBeLessThan(geo.center.lat - 0.25);
		expect(Math.max(...allLat)).toBeGreaterThan(geo.center.lat + 0.25);
	});

	it("builds contours, rivers and roads one feature per environment item", () => {
		const model = buildModel();
		const env = model.env;

		const contours = contoursGeoJSON(model);
		expect(contours.features.length).toBe(env.contours.length);
		expect(contours.features.length).toBeGreaterThan(0);
		expectValidCoordinates(contours);
		for (let i = 0; i < contours.features.length; i++) {
			const feature = contours.features[i]!;
			expect(feature.geometry.type).toBe("LineString");
			expect(feature.geometry.coordinates.length).toBe(2);
			expect(feature.properties.level).toBe(env.contours[i]!.level);
		}

		const rivers = riversGeoJSON(model);
		expect(rivers.features.length).toBe(env.rivers.length);
		expect(rivers.features.length).toBeGreaterThan(0);
		expectValidCoordinates(rivers);
		for (let i = 0; i < rivers.features.length; i++) {
			const river = env.rivers[i]!;
			const feature = rivers.features[i]!;
			expect(feature.geometry.type).toBe("LineString");
			expect(feature.geometry.coordinates.length).toBe(river.points.length);
			expect(feature.properties.id).toBe(river.id);
			expect(feature.properties.widthKm).toBe(river.widthKm);
			expect(feature.properties.widthKm).toBeGreaterThan(0);
		}

		const roads = roadsGeoJSON(model);
		expect(roads.features.length).toBe(env.network.edges.length);
		expect(roads.features.length).toBeGreaterThan(0);
		expectValidCoordinates(roads);
		const edgeById = new Map(env.network.edges.map((e) => [e.id, e]));
		const classes = new Set(roads.features.map((f) => f.properties.roadClass));
		for (const cls of classes) {
			expect(["motorway", "trunk", "primary", "secondary"]).toContain(cls);
		}
		expect(classes.size).toBeGreaterThan(0);
		for (const feature of roads.features) {
			const edge = edgeById.get(feature.properties.id);
			expect(edge).toBeDefined();
			expect(feature.geometry.type).toBe("LineString");
			expect(feature.geometry.coordinates.length).toBe(edge!.points.length);
			expect(feature.properties.roadClass).toBe(edge!.roadClass);
			expect(feature.properties.number).toBe(edge!.number);
			expect(feature.properties.km).toBeCloseTo(edge!.km, 6);
		}
	});

	it("places settlement labels at the region centre and installations", () => {
		const model = buildModel();
		const markers = settlementMarkers(model);
		expect(markers.length).toBe(model.env.settlements.length);
		const city = markers.find((m) => m.kind === "city");
		expect(city).toBeDefined();
		expect(city!.name).toBe(geo.regionName);
		expect(city!.lngLat[0]).toBeCloseTo(geo.center.lon, 8);
		expect(city!.lngLat[1]).toBeCloseTo(geo.center.lat, 8);
		const kinds = new Set(markers.map((m) => m.kind));
		expect(kinds.has("airfield")).toBe(true);
		expect(kinds.has("radar")).toBe(true);
		expect(kinds.has("port")).toBe(true);
		for (const marker of markers) {
			expect(isFiniteLngLat(marker.lngLat)).toBe(true);
			expect(marker.id.length).toBeGreaterThan(0);
			expect(marker.name.length).toBeGreaterThan(0);
		}
	});

	it("computes sector bounds around the region centre", () => {
		const model = buildModel();
		const [[minLon, minLat], [maxLon, maxLat]] = sectorBounds(model);
		expect(isFiniteLngLat([minLon, minLat])).toBe(true);
		expect(isFiniteLngLat([maxLon, maxLat])).toBe(true);
		expect(minLon).toBeLessThan(maxLon);
		expect(minLat).toBeLessThan(maxLat);
		expect((minLon + maxLon) / 2).toBeCloseTo(geo.center.lon, 6);
		expect((minLat + maxLat) / 2).toBeCloseTo(geo.center.lat, 6);
	});
});

describe("maplibre geo helpers: posture and unit layers", () => {
	it("builds footprints for standing units with selection and clipping flags", () => {
		const model = buildModel();
		const selectedKey = "a-armor";
		const collection = footprintsGeoJSON(model, selectedKey);
		const standing = model.units.filter((u) => !u.destroyed);
		expect(collection.features.length).toBe(standing.length);
		expectValidCoordinates(collection);

		const keys = collection.features.map((f) => f.properties.key);
		expect(keys).toContain("a-armor");
		expect(keys).toContain("a-march");
		expect(keys).not.toContain("d-dead");

		for (const feature of collection.features) {
			const unit = model.units.find((u) => u.key === feature.properties.key)!;
			expect(feature.geometry.type).toBe("Polygon");
			const ring = feature.geometry.coordinates[0]!;
			expect(ring.length).toBeGreaterThanOrEqual(4);
			expect(ring[0]).toEqual(ring[ring.length - 1]);
			expect(feature.properties.side).toBe(unit.side);
			expect(feature.properties.posture).toBe(unit.posture);
			expect(feature.properties.clipped).toBe(unit.footprint.clippedByRiver);
			expect(feature.properties.selected).toBe(unit.key === selectedKey);
			expect(feature.properties.destroyed).toBe(false);
		}
		expect(collection.features.filter((f) => f.properties.selected).length).toBe(1);

		const none = footprintsGeoJSON(model, null);
		expect(none.features.every((f) => f.properties.selected === false)).toBe(true);
	});

	it("builds dashed march route lines and destination points", () => {
		const model = buildModel();
		const marchUnit = model.units.find((u) => u.key === "a-march")!;
		expect(marchUnit.posture).toBe("march");
		expect(marchUnit.footprint.route).not.toBeNull();
		const route = marchUnit.footprint.route!;

		const routes = marchRoutesGeoJSON(model, "a-march");
		expect(routes.features.length).toBe(1);
		expectValidCoordinates(routes);
		const routeFeature = routes.features[0]!;
		expect(routeFeature.geometry.type).toBe("LineString");
		expect(routeFeature.geometry.coordinates.length).toBe(route.length);
		expect(routeFeature.properties.key).toBe("a-march");
		expect(routeFeature.properties.side).toBe("attacker");
		expect(routeFeature.properties.selected).toBe(true);
		const routeStart = routeFeature.geometry.coordinates[0]!;
		const routeEnd = routeFeature.geometry.coordinates[routeFeature.geometry.coordinates.length - 1]!;
		const unitLngLat = localToLngLat(geo.center, marchUnit.position);
		expect(routeStart[0]).toBeCloseTo(unitLngLat[0], 8);
		expect(routeStart[1]).toBeCloseTo(unitLngLat[1], 8);
		const targetLngLat = localToLngLat(geo.center, marchTarget);
		expect(routeEnd[0]).toBeCloseTo(targetLngLat[0], 8);
		expect(routeEnd[1]).toBeCloseTo(targetLngLat[1], 8);

		const destinations = marchDestinationsGeoJSON(model, "a-march");
		expect(destinations.features.length).toBe(1);
		expectValidCoordinates(destinations);
		const dest = destinations.features[0]!;
		expect(dest.geometry.type).toBe("Point");
		expect(dest.geometry.coordinates[0]).toBeCloseTo(targetLngLat[0], 8);
		expect(dest.geometry.coordinates[1]).toBeCloseTo(targetLngLat[1], 8);
		expect(dest.properties.key).toBe("a-march");
		expect(dest.properties.selected).toBe(true);

		const unselected = marchRoutesGeoJSON(model, null);
		expect(unselected.features.every((f) => f.properties.selected === false)).toBe(true);
	});

	it("builds range rings as closed polygons with capped radii", () => {
		const model = buildModel();
		const collection = rangeRingsGeoJSON(model, "a-armor");
		const standing = model.units.filter((u) => !u.destroyed);
		expect(collection.features.length).toBe(standing.length);
		expectValidCoordinates(collection);
		for (const feature of collection.features) {
			const unit = model.units.find((u) => u.key === feature.properties.key)!;
			const expectedRadius = Math.min(RANGE_RING_MAX_KM, unit.rangeKm);
			expect(feature.geometry.type).toBe("Polygon");
			const ring = feature.geometry.coordinates[0]!;
			expect(ring.length).toBe(RANGE_RING_STEPS + 1);
			expect(ring[0]).toEqual(ring[ring.length - 1]);
			expect(feature.properties.rangeKm).toBe(expectedRadius);
			expect(feature.properties.side).toBe(unit.side);
			expect(feature.properties.selected).toBe(unit.key === "a-armor");
			for (const coord of ring) {
				const local = lngLatToLocal(geo.center, { lng: coord[0], lat: coord[1] });
				expect(Math.hypot(local.x - unit.position.x, local.y - unit.position.y)).toBeCloseTo(expectedRadius, 5);
			}
		}
		const airRing = collection.features.find((f) => f.properties.key === "a-air")!;
		expect(airRing.properties.rangeKm).toBeLessThanOrEqual(RANGE_RING_MAX_KM);
		expect(airRing.properties.rangeKm).toBeCloseTo(RANGE_RING_MAX_KM, 6);
	});
});

describe("maplibre geo helpers: air layer", () => {
	it("builds airfield reach rings around airbase settlements", () => {
		const model = buildModel();
		const collection = airfieldRingsGeoJSON(model);
		const airfields = model.env.settlements.filter((s) => s.kind === "airfield");
		expect(airfields.length).toBeGreaterThan(0);
		expect(collection.features.length).toBe(airfields.length);
		expectValidCoordinates(collection);
		for (const feature of collection.features) {
			expect(feature.geometry.type).toBe("Polygon");
			const ring = feature.geometry.coordinates[0]!;
			expect(ring.length).toBe(RANGE_RING_STEPS + 1);
			expect(ring[0]).toEqual(ring[ring.length - 1]);
			expect(feature.properties.id.length).toBeGreaterThan(0);
			const airfield = airfields.find((a) => a.id === feature.properties.id)!;
			expect(airfield).toBeDefined();
			for (const coord of ring) {
				const local = lngLatToLocal(geo.center, { lng: coord[0], lat: coord[1] });
				expect(Math.hypot(local.x - airfield.point.x, local.y - airfield.point.y)).toBeCloseTo(AIRFIELD_REACH_KM, 5);
			}
		}
	});

	it("builds air unit range rings and strike lines to the enemy centroid", () => {
		const model = buildModel();
		const airUnits = model.units.filter((u) => !u.destroyed && u.meta.symbol === "air");
		expect(airUnits.length).toBe(1);
		const air = airUnits[0]!;
		expect(air.key).toBe("a-air");

		const ranges = airUnitRangesGeoJSON(model, "a-air");
		expect(ranges.features.length).toBe(airUnits.length);
		expectValidCoordinates(ranges);
		const range = ranges.features[0]!;
		const expectedRadius = Math.min(AIR_UNIT_RANGE_MAX_KM, air.rangeKm * AIR_UNIT_RANGE_FACTOR);
		expect(range.geometry.type).toBe("Polygon");
		expect(range.properties.rangeKm).toBeCloseTo(expectedRadius, 6);
		expect(range.properties.side).toBe("attacker");
		expect(range.properties.selected).toBe(true);
		const ring = range.geometry.coordinates[0]!;
		expect(ring[0]).toEqual(ring[ring.length - 1]);
		for (const coord of ring) {
			const local = lngLatToLocal(geo.center, { lng: coord[0], lat: coord[1] });
			expect(Math.hypot(local.x - air.position.x, local.y - air.position.y)).toBeCloseTo(expectedRadius, 5);
		}

		const strikes = airStrikeLinesGeoJSON(model);
		expect(strikes.features.length).toBe(airUnits.length);
		expectValidCoordinates(strikes);
		const strike = strikes.features[0]!;
		expect(strike.geometry.type).toBe("LineString");
		expect(strike.properties.key).toBe("a-air");
		expect(strike.properties.side).toBe("attacker");
		const [start, end] = strike.geometry.coordinates;
		const startLngLat = localToLngLat(geo.center, air.position);
		const targetLngLat = localToLngLat(geo.center, model.defenderCentroid);
		expect(start![0]).toBeCloseTo(startLngLat[0], 8);
		expect(start![1]).toBeCloseTo(startLngLat[1], 8);
		expect(end![0]).toBeCloseTo(targetLngLat[0], 8);
		expect(end![1]).toBeCloseTo(targetLngLat[1], 8);
	});
});

describe("maplibre geo helpers: tags, empty models and determinism", () => {
	it("derives unit tags including the NO-FIRE marker", () => {
		const model = buildModel();
		const march = model.units.find((u) => u.key === "a-march")!;
		const tagsFull = unitDisplayTags(march, false);
		expect(tagsFull).toContain("MAR");
		expect(tagsFull).toContain("NO-FIRE");
		const tagsReduced = unitDisplayTags(march, true);
		expect(tagsReduced).toContain("MAR");
		expect(tagsReduced).not.toContain("NO-FIRE");

		const reserve = model.units.find((u) => u.key === "d-reserve")!;
		expect(unitDisplayTags(reserve, true)).toContain("NO-FIRE");
		expect(unitDisplayTags(reserve, false)).toContain("NO-FIRE");

		const destroyed = model.units.find((u) => u.key === "d-dead")!;
		expect(unitDisplayTags(destroyed, false)).toEqual(["DEST"]);
		expect(unitDisplayTags(destroyed, true)).toEqual(["DEST"]);
	});

	it("returns empty collections when there are no units", () => {
		const model = buildModel();
		const empty: BattleMapModel = { ...model, units: [] };
		for (const collection of [
			footprintsGeoJSON(empty, null),
			marchRoutesGeoJSON(empty, null),
			marchDestinationsGeoJSON(empty, null),
			rangeRingsGeoJSON(empty, null),
			airStrikeLinesGeoJSON(empty),
			airUnitRangesGeoJSON(empty, null)
		]) {
			expect(collection.type).toBe("FeatureCollection");
			expect(collection.features).toEqual([]);
		}
		// Environment-derived layers stay populated.
		expect(terrainCellsGeoJSON(empty).features.length).toBe(64 * 44);
		expect(roadsGeoJSON(empty).features.length).toBeGreaterThan(0);
		expect(airfieldRingsGeoJSON(empty).features.length).toBeGreaterThan(0);
	});

	it("is deterministic and independent of map style", () => {
		const model = buildModel();
		expect(JSON.stringify(terrainCellsGeoJSON(model))).toBe(JSON.stringify(terrainCellsGeoJSON(model)));
		expect(JSON.stringify(footprintsGeoJSON(model, "a-march"))).toBe(
			JSON.stringify(footprintsGeoJSON(model, "a-march"))
		);
		expect(JSON.stringify(riversGeoJSON(model))).toBe(JSON.stringify(riversGeoJSON(model)));
		const footprints = footprintsGeoJSON(model, "a-armor");
		expect("style" in footprints.features[0]!.properties).toBe(false);
		// Selection only changes the selected flag, never coordinates.
		const a = footprintsGeoJSON(model, "a-armor");
		const b = footprintsGeoJSON(model, "a-march");
		expect(a.features.map((f) => f.geometry.coordinates)).toEqual(b.features.map((f) => f.geometry.coordinates));
	});
});

// src/lib/component/battle/maplibre-geojson.ts
// Pure GeoJSON builders for the MapLibre battle-map renderer. Every builder
// converts the battle sector's local kilometre coordinates to [lon, lat] via
// the shared equirectangular projection, so the whole map stays local/offline
// and the helpers can be unit-tested without a browser or MapLibre.

import {
	EXTENT,
	circlePolygon,
	projectLocal,
	unprojectLocal,
	type BattleMapModel,
	type BattleUnit,
	type LatLon,
	type Posture,
	type Pt,
	type RoadClass,
	type Settlement,
	type Side
} from "#lib/tactical/index.js";

export type LngLat = [number, number];
export type LngLatBounds = [LngLat, LngLat];

export interface Feature<G, P = Record<string, unknown>> {
	type: "Feature";
	geometry: G;
	properties: P;
}

export interface FeatureCollection<G, P = Record<string, unknown>> {
	type: "FeatureCollection";
	features: Feature<G, P>[];
}

export interface PolygonGeometry {
	type: "Polygon";
	coordinates: LngLat[][];
}

export interface LineStringGeometry {
	type: "LineString";
	coordinates: LngLat[];
}

export interface PointGeometry {
	type: "Point";
	coordinates: LngLat;
}

export interface TerrainCellProperties {
	cls: string;
	col: number;
	row: number;
	elev: number;
}

export interface ContourProperties {
	level: number;
}

export interface RiverProperties {
	id: number;
	widthKm: number;
}

export interface RoadProperties {
	id: string;
	roadClass: RoadClass;
	number: string;
	km: number;
}

export interface FootprintProperties {
	key: string;
	name: string;
	side: Side;
	posture: Posture;
	destroyed: boolean;
	clipped: boolean;
	selected: boolean;
}

export interface MarchRouteProperties {
	key: string;
	side: Side;
	selected: boolean;
	routeStatus: string | null;
}

export interface MarchDestinationProperties {
	key: string;
	side: Side;
	selected: boolean;
	routeStatus: string | null;
}

export interface RangeRingProperties {
	key: string;
	side: Side;
	selected: boolean;
	rangeKm: number;
}

export interface AirfieldRingProperties {
	id: string;
	name: string;
}

export interface AirStrikeProperties {
	key: string;
	side: Side;
}

export interface AirUnitRangeProperties {
	key: string;
	side: Side;
	selected: boolean;
	rangeKm: number;
}

export interface SettlementMarker {
	id: string;
	name: string;
	kind: Settlement["kind"];
	point: Pt;
	lngLat: LngLat;
}

export const RANGE_RING_MAX_KM = 55;
export const AIRFIELD_REACH_KM = 34;
export const AIR_UNIT_RANGE_FACTOR = 0.42;
export const AIR_UNIT_RANGE_MAX_KM = 52;
export const RANGE_RING_STEPS = 48;

function finiteLngLat(center: LatLon, point: Pt): LngLat | null {
	if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
	const ll = unprojectLocal(center, point);
	if (!Number.isFinite(ll.lat) || !Number.isFinite(ll.lon)) return null;
	return [ll.lon, ll.lat];
}

export function localToLngLat(center: LatLon, point: Pt): LngLat {
	const ll = unprojectLocal(center, point);
	return [ll.lon, ll.lat];
}

export function lngLatToLocal(center: LatLon, lngLat: { lng: number; lat: number }): Pt {
	return projectLocal(center, { lat: lngLat.lat, lon: lngLat.lng });
}

function toRing(center: LatLon, polygon: Pt[]): LngLat[] | null {
	if (polygon.length < 3) return null;
	const ring: LngLat[] = [];
	for (const p of polygon) {
		const coord = finiteLngLat(center, p);
		if (!coord) return null;
		ring.push(coord);
	}
	const first = ring[0]!;
	const last = ring[ring.length - 1]!;
	if (first[0] !== last[0] || first[1] !== last[1]) ring.push([first[0], first[1]]);
	return ring;
}

function toLine(center: LatLon, points: Pt[]): LngLat[] | null {
	const line: LngLat[] = [];
	for (const p of points) {
		const coord = finiteLngLat(center, p);
		if (coord) line.push(coord);
	}
	return line.length >= 2 ? line : null;
}

/** Terrain cells as slightly clipped polygons covering the whole 64 x 44 grid. */
export function terrainCellsGeoJSON(model: BattleMapModel): FeatureCollection<PolygonGeometry, TerrainCellProperties> {
	const center = model.env.geo.center;
	const grid = model.env.grid;
	const features: Feature<PolygonGeometry, TerrainCellProperties>[] = [];
	for (const cell of grid.cells) {
		const x0 = cell.x - grid.cellW / 2;
		const x1 = cell.x + grid.cellW / 2;
		const y0 = cell.y - grid.cellH / 2;
		const y1 = cell.y + grid.cellH / 2;
		const ring = toRing(center, [
			{ x: x0, y: y0 },
			{ x: x1, y: y0 },
			{ x: x1, y: y1 },
			{ x: x0, y: y1 }
		]);
		if (!ring) continue;
		features.push({
			type: "Feature",
			geometry: { type: "Polygon", coordinates: [ring] },
			properties: { cls: cell.cls, col: cell.col, row: cell.row, elev: cell.elev }
		});
	}
	return { type: "FeatureCollection", features };
}

/** Topographic contour segments from the elevation grid. */
export function contoursGeoJSON(model: BattleMapModel): FeatureCollection<LineStringGeometry, ContourProperties> {
	const center = model.env.geo.center;
	const features: Feature<LineStringGeometry, ContourProperties>[] = [];
	for (const segment of model.env.contours) {
		const line = toLine(center, [segment.a, segment.b]);
		if (!line) continue;
		features.push({
			type: "Feature",
			geometry: { type: "LineString", coordinates: line },
			properties: { level: segment.level }
		});
	}
	return { type: "FeatureCollection", features };
}

export function riversGeoJSON(model: BattleMapModel): FeatureCollection<LineStringGeometry, RiverProperties> {
	const center = model.env.geo.center;
	const features: Feature<LineStringGeometry, RiverProperties>[] = [];
	for (const river of model.env.rivers) {
		const line = toLine(center, river.points);
		if (!line) continue;
		features.push({
			type: "Feature",
			geometry: { type: "LineString", coordinates: line },
			properties: { id: river.id, widthKm: river.widthKm }
		});
	}
	return { type: "FeatureCollection", features };
}

export function roadsGeoJSON(model: BattleMapModel): FeatureCollection<LineStringGeometry, RoadProperties> {
	const center = model.env.geo.center;
	const features: Feature<LineStringGeometry, RoadProperties>[] = [];
	for (const edge of model.env.network.edges) {
		const line = toLine(center, edge.points);
		if (!line) continue;
		features.push({
			type: "Feature",
			geometry: { type: "LineString", coordinates: line },
			properties: { id: edge.id, roadClass: edge.roadClass, number: edge.number, km: edge.km }
		});
	}
	return { type: "FeatureCollection", features };
}

/** Placement data for the DOM settlement labels and installation badges. */
export function settlementMarkers(model: BattleMapModel): SettlementMarker[] {
	const center = model.env.geo.center;
	const settlements = model.env.settlements;
	const dense = settlements.length > 160;
	const stride = dense ? Math.max(1, Math.ceil(settlements.length / 120)) : 1;
	const markers: SettlementMarker[] = [];
	let villageCounter = 0;
	for (const s of settlements) {
		if (s.kind === "village" && dense) {
			villageCounter++;
			if (villageCounter % stride !== 0) continue;
		}
		markers.push({
			id: s.id,
			name: s.name,
			kind: s.kind,
			point: { x: s.point.x, y: s.point.y },
			lngLat: localToLngLat(center, s.point)
		});
	}
	return markers;
}

export function footprintsGeoJSON(
	model: BattleMapModel,
	selectedKey: string | null = null
): FeatureCollection<PolygonGeometry, FootprintProperties> {
	const center = model.env.geo.center;
	const features: Feature<PolygonGeometry, FootprintProperties>[] = [];
	for (const unit of model.units) {
		if (unit.destroyed) continue;
		const ring = toRing(center, unit.footprint.polygon);
		if (!ring) continue;
		features.push({
			type: "Feature",
			geometry: { type: "Polygon", coordinates: [ring] },
			properties: {
				key: unit.key,
				name: unit.name,
				side: unit.side,
				posture: unit.posture,
				destroyed: false,
				clipped: unit.footprint.clippedByRiver,
				selected: unit.key === selectedKey
			}
		});
	}
	return { type: "FeatureCollection", features };
}

export function marchRoutesGeoJSON(
	model: BattleMapModel,
	selectedKey: string | null = null
): FeatureCollection<LineStringGeometry, MarchRouteProperties> {
	const center = model.env.geo.center;
	const features: Feature<LineStringGeometry, MarchRouteProperties>[] = [];
	for (const unit of model.units) {
		if (unit.destroyed || unit.posture !== "march") continue;
		const route = unit.footprint.route;
		if (!route || route.length < 2) continue;
		const line = toLine(center, route);
		if (!line) continue;
		features.push({
			type: "Feature",
			geometry: { type: "LineString", coordinates: line },
			properties: {
				key: unit.key,
				side: unit.side,
				selected: unit.key === selectedKey,
				routeStatus: unit.routeStatus
			}
		});
	}
	return { type: "FeatureCollection", features };
}

export function marchDestinationsGeoJSON(
	model: BattleMapModel,
	selectedKey: string | null = null
): FeatureCollection<PointGeometry, MarchDestinationProperties> {
	const center = model.env.geo.center;
	const features: Feature<PointGeometry, MarchDestinationProperties>[] = [];
	for (const unit of model.units) {
		if (unit.destroyed || unit.posture !== "march") continue;
		const route = unit.footprint.route;
		if (!route || route.length < 2) continue;
		const end = route[route.length - 1]!;
		const coord = finiteLngLat(center, end);
		if (!coord) continue;
		features.push({
			type: "Feature",
			geometry: { type: "Point", coordinates: coord },
			properties: {
				key: unit.key,
				side: unit.side,
				selected: unit.key === selectedKey,
				routeStatus: unit.routeStatus
			}
		});
	}
	return { type: "FeatureCollection", features };
}

export function rangeRingsGeoJSON(
	model: BattleMapModel,
	selectedKey: string | null = null
): FeatureCollection<PolygonGeometry, RangeRingProperties> {
	const center = model.env.geo.center;
	const features: Feature<PolygonGeometry, RangeRingProperties>[] = [];
	for (const unit of model.units) {
		if (unit.destroyed) continue;
		const radius = Math.min(RANGE_RING_MAX_KM, unit.rangeKm);
		if (!(radius > 0)) continue;
		const ring = toRing(center, circlePolygon(unit.position, radius, RANGE_RING_STEPS));
		if (!ring) continue;
		features.push({
			type: "Feature",
			geometry: { type: "Polygon", coordinates: [ring] },
			properties: {
				key: unit.key,
				side: unit.side,
				selected: unit.key === selectedKey,
				rangeKm: radius
			}
		});
	}
	return { type: "FeatureCollection", features };
}

/** Reach rings around airfield settlements for the air-support layer. */
export function airfieldRingsGeoJSON(
	model: BattleMapModel
): FeatureCollection<PolygonGeometry, AirfieldRingProperties> {
	const center = model.env.geo.center;
	const features: Feature<PolygonGeometry, AirfieldRingProperties>[] = [];
	for (const settlement of model.env.settlements) {
		if (settlement.kind !== "airfield") continue;
		const ring = toRing(center, circlePolygon(settlement.point, AIRFIELD_REACH_KM, RANGE_RING_STEPS));
		if (!ring) continue;
		features.push({
			type: "Feature",
			geometry: { type: "Polygon", coordinates: [ring] },
			properties: { id: settlement.id, name: settlement.name }
		});
	}
	return { type: "FeatureCollection", features };
}

/** Air units' strike lines to the opposing side's centroid. */
export function airStrikeLinesGeoJSON(
	model: BattleMapModel
): FeatureCollection<LineStringGeometry, AirStrikeProperties> {
	const center = model.env.geo.center;
	const features: Feature<LineStringGeometry, AirStrikeProperties>[] = [];
	for (const unit of model.units) {
		if (unit.destroyed || unit.meta.symbol !== "air") continue;
		const target = unit.side === "attacker" ? model.defenderCentroid : model.attackerCentroid;
		const line = toLine(center, [unit.position, target]);
		if (!line) continue;
		features.push({
			type: "Feature",
			geometry: { type: "LineString", coordinates: line },
			properties: { key: unit.key, side: unit.side }
		});
	}
	return { type: "FeatureCollection", features };
}

export function airUnitRangesGeoJSON(
	model: BattleMapModel,
	selectedKey: string | null = null
): FeatureCollection<PolygonGeometry, AirUnitRangeProperties> {
	const center = model.env.geo.center;
	const features: Feature<PolygonGeometry, AirUnitRangeProperties>[] = [];
	for (const unit of model.units) {
		if (unit.destroyed || unit.meta.symbol !== "air") continue;
		const radius = Math.min(AIR_UNIT_RANGE_MAX_KM, unit.rangeKm * AIR_UNIT_RANGE_FACTOR);
		if (!(radius > 0)) continue;
		const ring = toRing(center, circlePolygon(unit.position, radius, RANGE_RING_STEPS));
		if (!ring) continue;
		features.push({
			type: "Feature",
			geometry: { type: "Polygon", coordinates: [ring] },
			properties: {
				key: unit.key,
				side: unit.side,
				selected: unit.key === selectedKey,
				rangeKm: radius
			}
		});
	}
	return { type: "FeatureCollection", features };
}

/** Bounding box of the battle sector (local EXTENT converted to lon/lat). */
export function sectorBounds(model: BattleMapModel): LngLatBounds {
	const center = model.env.geo.center;
	const corners: Pt[] = [
		{ x: -EXTENT.halfW, y: -EXTENT.halfH },
		{ x: EXTENT.halfW, y: -EXTENT.halfH },
		{ x: EXTENT.halfW, y: EXTENT.halfH },
		{ x: -EXTENT.halfW, y: EXTENT.halfH }
	];
	let minLon = Infinity;
	let minLat = Infinity;
	let maxLon = -Infinity;
	let maxLat = -Infinity;
	for (const corner of corners) {
		const [lon, lat] = localToLngLat(center, corner);
		minLon = Math.min(minLon, lon);
		minLat = Math.min(minLat, lat);
		maxLon = Math.max(maxLon, lon);
		maxLat = Math.max(maxLat, lat);
	}
	return [
		[minLon, minLat],
		[maxLon, maxLat]
	];
}

/** Tags drawn under a unit counter, including the transient NO-FIRE marker. */
export function unitDisplayTags(unit: BattleUnit, reducedMotion: boolean): string[] {
	const tags = unit.destroyed ? ["DEST"] : [...unit.tags];
	if (!reducedMotion && unit.posture === "march" && !tags.includes("NO-FIRE")) tags.push("NO-FIRE");
	if (!unit.destroyed && unit.posture === "reserve" && !tags.includes("NO-FIRE")) tags.push("NO-FIRE");
	return tags;
}

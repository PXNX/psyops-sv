// src/lib/utils/strategic-map.ts
// Pure helpers for the optional MapLibre "strategic view" on the map page.
// The world-regions GeoJSON is joined once with the live region owners and
// state colours into a single FeatureCollection; MapLibre then only ever
// renders that collection, so nothing here runs per frame.

/** [longitude, latitude] */
export type LonLat = [number, number];
export type Ring = LonLat[];
export type PolygonCoordinates = Ring[];
export type MultiPolygonCoordinates = PolygonCoordinates[];

export interface RegionGeometry {
	type: "MultiPolygon";
	coordinates: MultiPolygonCoordinates;
}

/** The shape of src/lib/assets/world-regions.geojson (one feature per region). */
export interface WorldRegionFeature {
	type: "Feature";
	id?: number;
	properties?: { regionId?: number } | null;
	geometry: RegionGeometry;
}

export interface WorldRegionCollection {
	type: "FeatureCollection";
	features: WorldRegionFeature[];
}

export interface StrategicProperties {
	regionId: number;
	stateId: number | null;
	/** The owning state's map colour, or the neutral unowned fill. */
	color: string;
}

export interface StrategicFeature {
	type: "Feature";
	id: number;
	properties: StrategicProperties;
	geometry: RegionGeometry;
}

export interface StrategicCollection {
	type: "FeatureCollection";
	features: StrategicFeature[];
}

/** Neutral fill for regions without an owner (or a state without a colour). */
export const UNOWNED_FILL = "#33415a";

/**
 * The region id of a GeoJSON feature: `properties.regionId` when present, else
 * the feature `id`. Numeric strings are accepted; anything that is not a
 * positive integer yields null.
 */
export function regionIdOf(feature: {
	id?: number | string | null;
	properties?: { regionId?: number | string | null } | null;
}): number | null {
	const raw = feature.properties?.regionId ?? feature.id;
	const id = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN;
	return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * One feature per region, carrying its owner's map colour. Regions missing
 * from `regionMap` (or owned by nobody) get the neutral fill. Built once per
 * page load: the result feeds a single MapLibre GeoJSON source.
 */
export function buildStrategicFeatures(
	collection: WorldRegionCollection,
	regionMap: Record<number, { stateId: number | null } | undefined>,
	stateColorMap: Record<number, string | undefined>
): StrategicCollection {
	const features: StrategicFeature[] = [];
	for (const feature of collection.features) {
		const regionId = regionIdOf(feature);
		if (regionId == null || !feature.geometry) continue;
		const stateId = regionMap[regionId]?.stateId ?? null;
		const color = (stateId != null ? stateColorMap[stateId] : undefined) ?? UNOWNED_FILL;
		features.push({
			type: "Feature",
			id: regionId,
			properties: { regionId, stateId, color },
			geometry: feature.geometry
		});
	}
	return { type: "FeatureCollection", features };
}

/** [[west, south], [east, north]] over every coordinate, for fitBounds. */
export function strategicBounds(collection: StrategicCollection): [LonLat, LonLat] | null {
	let west = Infinity;
	let south = Infinity;
	let east = -Infinity;
	let north = -Infinity;
	for (const feature of collection.features) {
		for (const polygon of feature.geometry.coordinates) {
			for (const ring of polygon) {
				for (const [lon, lat] of ring) {
					if (lon < west) west = lon;
					if (lon > east) east = lon;
					if (lat < south) south = lat;
					if (lat > north) north = lat;
				}
			}
		}
	}
	if (!Number.isFinite(west) || !Number.isFinite(south)) return null;
	return [
		[west, south],
		[east, north]
	];
}

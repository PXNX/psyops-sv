// src/lib/component/battle/world-regions.ts
// Lazy, shared loader for the world-regions GeoJSON. The globe and the map
// both need it; caching the promise means one fetch and one parse per page.

export interface RawRegionGeometry {
	type?: string;
	coordinates?: unknown;
}

export interface RawRegionFeature {
	properties?: { regionId?: number };
	geometry?: RawRegionGeometry;
}

let regionsPromise: Promise<RawRegionFeature[]> | null = null;

export function loadWorldRegionFeatures(): Promise<RawRegionFeature[]> {
	if (!regionsPromise) {
		regionsPromise = (async () => {
			const asset = await import("#lib/assets/world-regions.geojson?url");
			const response = await fetch(asset.default);
			if (!response.ok) throw new Error(`world regions: HTTP ${response.status}`);
			const data = (await response.json()) as { features?: RawRegionFeature[] };
			return Array.isArray(data.features) ? data.features : [];
		})().catch((error) => {
			regionsPromise = null;
			throw error;
		});
	}
	return regionsPromise;
}

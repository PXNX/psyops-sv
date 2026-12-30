// src/lib/component/battle/battle-sector.ts
// Loads an optional baked sector asset shipped under /battle-sectors/<id>.json.
// Missing/invalid assets simply fall back to the generated tactical map.

import { parseBakedSector, verifySectorChecksum, type BakedSector } from "#lib/tactical/geodata.js";

const cache = new Map<number, Promise<BakedSector | null>>();

export function loadBakedSector(regionId: number): Promise<BakedSector | null> {
	let pending = cache.get(regionId);
	if (!pending) {
		pending = (async () => {
			try {
				const response = await fetch(`/battle-sectors/${regionId}.json`, {
					headers: { accept: "application/json" }
				});
				if (!response.ok) return null;
				const raw: unknown = await response.json();
				const sector = parseBakedSector(raw);
				if (!sector || !verifySectorChecksum(sector)) return null;
				return sector;
			} catch {
				return null;
			}
		})();
		cache.set(regionId, pending);
	}
	return pending;
}

export function clearBakedSectorCache() {
	cache.clear();
}

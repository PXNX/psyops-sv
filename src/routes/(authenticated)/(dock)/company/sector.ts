// Route-local display helpers shared by the company directory and profile.
// A company has no sector column: its trade is read off the works it runs, so
// the label is always derived from real factory rows (never stored or faked).

/** Human name for each factory type, grouped into sectors a directory can show. */
export const FACTORY_SECTOR_LABELS: Record<string, string> = {
	mine: "Mining",
	refinery: "Refining",
	armaments: "Armaments",
	fabrication: "Fabrication",
	equipment: "Industrial equipment",
	general: "General industry",
	dockyard: "Shipbuilding",
	aviation_plant: "Aviation",
	heavy_vehicle_plant: "Vehicles",
	ammunition_plant: "Ammunition",
	missile_plant: "Missiles",
	radar_plant: "Radar"
};

/**
 * The sector a company is filed under: the type most of its works share.
 * Ties go to whichever type was counted first; no works means no sector.
 */
export function companySector(factoryTypes: readonly string[]): string | null {
	const counts = new Map<string, number>();
	for (const type of factoryTypes) counts.set(type, (counts.get(type) ?? 0) + 1);

	let best: string | null = null;
	let bestCount = 0;
	for (const [type, count] of counts) {
		if (count > bestCount) {
			best = type;
			bestCount = count;
		}
	}
	return best ? (FACTORY_SECTOR_LABELS[best] ?? null) : null;
}

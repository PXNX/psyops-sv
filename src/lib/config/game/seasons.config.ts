// src/lib/config/game/seasons.config.ts
// Rotating, fictional scenarios layered on top of the persistent world. They
// score ordinary play; they never change the rules of the main game.

export interface ScenarioSeason {
	id: string;
	name: string;
	tagline: string;
	blurb: string;
	/** Fictional framing — no real-world claim is made about any participant. */
	briefing: string;
	icon: string;
	featured?: boolean;
}

export const SCENARIO_SEASONS: ScenarioSeason[] = [
	{
		id: "putin_vs_west",
		name: "Putin vs. the West",
		tagline: "A fictional standoff across a divided continent",
		blurb:
			"Pick a side in an alternate-history confrontation between Moscow and the Western capitals. Diplomacy, sanctions and covert action count as much as tanks.",
		briefing:
			"A fictional scenario, not a claim about real events or people. The map is the game's world; the outcome is written entirely by the players.",
		icon: "🌍",
		featured: true
	},
	{
		id: "arctic_corridor",
		name: "Arctic Corridor",
		tagline: "The northern shipping race",
		blurb:
			"Ice, ports and rare earths. Keep the sea lanes open while rivals try to box you in from the north.",
		briefing: "An invented race for influence in a frozen frontier. No real-world route or territory is represented.",
		icon: "🧊"
	},
	{
		id: "silent_week",
		name: "The Silent Week",
		tagline: "A contest fought in the cables",
		blurb:
			"Seven days of darkness. Recon, intrusion and influence win more ground here than a battalion ever could.",
		briefing: "A fictional exercise in signal and deception, scored from the same operations you already run.",
		icon: "🕸️"
	}
];

export function isScenarioSeasonId(value: string): boolean {
	return SCENARIO_SEASONS.some((season) => season.id === value);
}

/** Points awarded for activity log kinds during a season. */
export const SEASON_SCORING: Record<string, number> = {
	production: 1,
	factory: 1,
	wage: 1,
	training: 2,
	event: 2,
	decoration: 3,
	spy: 4,
	cyber: 4,
	battle: 6
};

export function seasonPoints(kind: string): number {
	return SEASON_SCORING[kind] ?? 0;
}

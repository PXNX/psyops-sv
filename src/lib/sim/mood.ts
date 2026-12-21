/**
 * Civilian mood of a Chronicle polity: how its people feel about the way it
 * is run, as one 0-100 number and the influence factors behind it.
 *
 * This is the bridge's read side - the same world that already simulates
 * granaries, wars and councils can speak for a real state's civilian mood.
 * Everything is derived from observable world state (never stored), so a
 * mood can be recomputed at any tick from the same save.
 */
import { clamp, isAtWar, personById, politySettlements } from "./derived";
import type { World } from "./types";

export type MoodLabel = "content" | "steady" | "uneasy" | "restless";

export interface MoodFactor {
	key: string;
	label: string;
	/** Signed contribution to the score around the neutral 50. */
	value: number;
	/** One line of why, for the state page's tooltip. */
	blurb: string;
}

export interface PolityMood {
	score: number;
	label: MoodLabel;
	factors: MoodFactor[];
}

/** A house with nothing wrong and nothing right sits at this mood. */
export const MOOD_BASE = 50;

export const MOOD_LABELS: { label: MoodLabel; from: number; blurb: string }[] = [
	{ label: "content", from: 70, blurb: "Civilians are comfortable and expect the council to last." },
	{ label: "steady", from: 50, blurb: "The mood holds - no confidence, no crisis." },
	{ label: "uneasy", from: 30, blurb: "Grumbles are turning into demands." },
	{ label: "restless", from: 0, blurb: "The streets expect the council to fall." }
];

export function moodLabel(score: number): MoodLabel {
	return (MOOD_LABELS.find((entry) => score >= entry.from) ?? MOOD_LABELS.at(-1)!).label;
}

const avg = (ns: number[]) => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0);
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The mood of one polity, with each factor capped independently so a single
 * crisis cannot drown out the rest of the picture.
 */
export function polityMood(world: World, polityId: string): PolityMood {
	const polity = world.polities.find((p) => p.id === polityId);
	if (!polity) return { score: MOOD_BASE, label: moodLabel(MOOD_BASE), factors: [] };

	const towns = politySettlements(world, polityId);
	const ruler = polity.rulerId ? personById(world, polity.rulerId) : undefined;
	const unrest = avg(towns.map((s) => s.unrest));
	const food = avg(towns.map((s) => s.foodSecurity));
	const war = isAtWar(world, polityId);
	const popularity = ruler?.popularity ?? 0.5;

	const factors: MoodFactor[] = [
		{
			key: "legitimacy",
			label: "Council legitimacy",
			value: round1(clamp((polity.legitimacy - 0.5) * 40, -20, 20)),
			blurb: `The governed accept the council's rule ${Math.round(polity.legitimacy * 100)}%.`
		},
		{
			key: "unrest",
			label: "Street unrest",
			value: round1(clamp((0.5 - unrest) * 30, -15, 15)),
			blurb: `Towns average ${Math.round(unrest * 100)}% unrest.`
		},
		{
			key: "food",
			label: "Granaries",
			value: round1(clamp((food - 0.5) * 30, -15, 15)),
			blurb: `Average food security is ${Math.round(food * 100)}%.`
		},
		{
			key: "war",
			label: "War",
			value: war ? -12 : 0,
			blurb: war ? "The polity is fighting a war." : "No war is bleeding it."
		},
		{
			key: "taxes",
			label: "Taxes",
			value: round1(clamp((0.15 - polity.taxRate) * 40, -8, 8)),
			blurb: `The council takes ${Math.round(polity.taxRate * 100)}% of harvest and trade.`
		},
		{
			key: "ruler",
			label: "The ruler's standing",
			value: round1(clamp((popularity - 0.5) * 20, -10, 10)),
			blurb: ruler ? `${ruler.name} is ${Math.round(popularity * 100)}% popular.` : "The seal sits empty."
		}
	];

	const score = Math.round(clamp(MOOD_BASE + factors.reduce((sum, f) => sum + f.value, 0), 0, 100));
	return { score, label: moodLabel(score), factors };
}

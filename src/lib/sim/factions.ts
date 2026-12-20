/**
 * Court parties: the three blocs an oligarch falls into.
 *
 * Party is identity read from traits, never stored - a compassionate house
 * sits with the Hearth, an ambitious one under the Banner, a greedy one in
 * the Ledger. It is not just a label: the council's current edict gives each
 * house a little standing or takes it away (see factionStanding), and since
 * standing feeds influence, a long run of edicts one way can lift a whole
 * bloc and change who holds the seal.
 */
import type { Edict, Person } from "./types";

export type Faction = "hearth" | "banner" | "ledger";

export const FACTION_LABEL: Record<Faction, string> = {
	hearth: "Hearth",
	banner: "Banner",
	ledger: "Ledger"
};

export const FACTION_BLURB: Record<Faction, string> = {
	hearth: "the party of the granary and the almshouse: relief, amnesty, a full town before a full purse",
	banner: "the party of the muster and the wall: levies, fortresses, and a name that carries",
	ledger: "the party of the counting house: low taxes, investment, and books that balance"
};

/** Influence gained when the edict follows the party's line, lost when it offends it. */
export const FACTION_STANDING_BONUS = 0.3;
export const FACTION_STANDING_PENALTY = 0.2;

const STANCE: Record<Faction, { favors: Edict[]; opposes: Edict[] }> = {
	hearth: { favors: ["release_grain", "amnesty"], opposes: ["levy_militia", "raise_taxes"] },
	banner: { favors: ["levy_militia", "fortify"], opposes: ["cut_taxes", "amnesty"] },
	ledger: { favors: ["cut_taxes", "invest", "balanced"], opposes: ["raise_taxes", "levy_militia"] }
};

/** Which court party a notable belongs to, from whichever drive dominates. */
export function factionOf(person: Person): Faction {
	const { ambition, compassion, greed } = person.traits;
	if (compassion >= ambition && compassion >= greed) return "hearth";
	if (ambition >= greed) return "banner";
	return "ledger";
}

/** Standing a magnate gains or loses from how the council's edict treats their party. */
export function factionStanding(person: Person, edict: Edict): number {
	const stance = STANCE[factionOf(person)];
	if (stance.favors.includes(edict)) return FACTION_STANDING_BONUS;
	if (stance.opposes.includes(edict)) return -FACTION_STANDING_PENALTY;
	return 0;
}

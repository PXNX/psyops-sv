/**
 * The oligarch's own action: what a great house does with its month.
 *
 * Bots score these actions from their traits and the town's condition and
 * take the best one. A human player's oligarch runs through the very same
 * function - the only difference is who chooses the action. Keeping the
 * effects here (and not in the player layer) is what makes a player's house
 * indistinguishable from a bot's in the ledger.
 */
import { clamp, militaryPower, polityById, settlementById } from "./derived";
import { adjustRelationship, fmt, refreshDerived } from "./helpers";
import { hasLaw } from "./laws";
import { SeededRng } from "./rng";
import type { Person, Settlement, World } from "./types";

/** Grain one person eats in a month; shared with interventions.ts. */
export const MONTHLY_NEED = 0.85 * 30; // per person

export type OligarchAction = "hoard" | "release" | "fund_militia" | "speculate" | "build";

export const OLIGARCH_ACTIONS: readonly OligarchAction[] = ["hoard", "release", "fund_militia", "speculate", "build"];

export interface ScoredAction {
	action: OligarchAction;
	score: number;
}

/**
 * The bot's brain, exposed so the player's court can show the same advice:
 * score every action from traits and the town's condition, best first.
 * A score under 0.45 means the house would rather keep counsel.
 */
export function scoreOligarchActions(world: World, person: Person): ScoredAction[] {
	const home = settlementById(world, person.settlementId);
	const polity = world.polities.find((p) => p.id === home?.polityId);
	if (!home || !polity || !person.estate) return [];
	refreshDerived(home);
	const t = person.traits;
	const atWar = world.wars.some(
		(w) => w.status === "active" && (w.attackerId === polity.id || w.defenderId === polity.id)
	);
	const rivalStronger = world.polities.some(
		(p) => p.id !== polity.id && militaryPower(world, p.id) > militaryPower(world, polity.id) * 1.3
	);
	const scores: ScoredAction[] = [
		{
			action: "hoard",
			// Granary inspectors make hoarding in a lean month a losing game.
			score:
				t.greed * 0.7 +
				(home.monthsOfFood < 1.4 ? 0.35 : 0) +
				t.caution * 0.25 -
				t.compassion * 0.5 -
				(hasLaw(polity, "anti_hoarding") ? 0.3 : 0)
		},
		{
			action: "release",
			score:
				t.compassion * 0.75 +
				t.ambition * 0.45 +
				(home.monthsOfFood < 1.5 ? 0.5 : 0) -
				t.greed * 0.35 +
				(hasLaw(polity, "anti_hoarding") ? 0.2 : 0)
		},
		{
			action: "fund_militia",
			score: t.ambition * 0.55 + t.caution * 0.5 + (atWar ? 0.55 : rivalStronger ? 0.35 : 0) - t.compassion * 0.2
		},
		{
			action: "speculate",
			score:
				t.greed * 0.65 +
				person.skills.trade * 0.55 +
				(home.flow.foodImported + home.flow.foodExported > home.population ? 0.25 : 0) -
				t.caution * 0.3
		},
		{
			action: "build",
			score: person.skills.admin * 0.55 + t.ambition * 0.4 + (polity.treasury > 5000 ? 0.25 : 0)
		}
	];
	return scores.sort((a, b) => b.score - a.score);
}

/**
 * Execute one oligarch action with exactly the effects the monthly bot loop
 * has always used: grain into or out of the estate granary, coin into loyal
 * spears, a grain-route wager, or paid works. `rng` is the world's own stream.
 */
export function applyOligarchAction(world: World, person: Person, action: OligarchAction, rng: SeededRng): string {
	const home = settlementById(world, person.settlementId);
	const polity = world.polities.find((p) => p.id === home?.polityId);
	if (!home || !polity || !person.estate) return "No house to act for.";
	const locals = world.people.filter((p) => p.alive && p.settlementId === home.id && p.id !== person.id);
	switch (action) {
		case "hoard": {
			const qty = Math.min(home.food * 0.08, 60 + person.wealth * 0.02);
			if (qty > 1) {
				home.food -= qty;
				person.estate.granary += qty;
				refreshDerived(home);
				person.popularity = clamp(person.popularity - 0.05, 0, 1);
				person.lastDecision = `Bought up ${fmt(qty)} units of grain for the estate granary while ${home.name} holds ${home.monthsOfFood.toFixed(1)} months.`;
				for (const local of locals.slice(0, 2)) adjustRelationship(world, person.id, local.id, -0.04);
				return person.lastDecision;
			}
			person.lastDecision = "Would hoard grain, but the granaries are bare.";
			return person.lastDecision;
		}
		case "release": {
			const need = Math.max(0, home.population * MONTHLY_NEED * 1.6 - home.food);
			const qty = Math.min(person.estate.granary, need);
			if (qty > 1) {
				person.estate.granary -= qty;
				home.food += qty;
				refreshDerived(home);
				person.popularity = clamp(person.popularity + 0.08, 0, 1);
				person.lastDecision = `Opened the estate granary: ${fmt(qty)} units given to ${home.name}.`;
				for (const local of locals.slice(0, 3)) adjustRelationship(world, person.id, local.id, 0.05);
				return person.lastDecision;
			}
			person.lastDecision = "Offered grain, but the estate granary is empty.";
			return person.lastDecision;
		}
		case "fund_militia": {
			const spend = Math.min(person.wealth * 0.25, 500);
			if (spend > 20) {
				person.wealth -= spend;
				person.estate.loyalMilitia += Math.round(spend / 6);
				home.militia += Math.round(spend / 6);
				person.lastDecision = `Spent ${fmt(spend)} coin raising ${Math.round(spend / 6)} loyal spears.`;
				return person.lastDecision;
			}
			person.lastDecision = "Considered levies, but the coffers are thin.";
			return person.lastDecision;
		}
		case "speculate": {
			const volume = home.flow.foodImported + home.flow.foodExported;
			const gain = Math.max(-120, volume * 0.004 * (0.6 + rng.next()) - 60);
			person.wealth = Math.max(0, person.wealth + gain);
			person.lastDecision =
				gain >= 0
					? `Cornered the grain routes through ${home.name} and cleared ${fmt(gain)} coin.`
					: `Backed the wrong grain caravan and lost ${fmt(-gain)} coin.`;
			return person.lastDecision;
		}
		case "build": {
			const spend = Math.min(person.wealth * 0.2, 420);
			if (spend > 20) {
				person.wealth -= spend;
				if (
					world.wars.some(
						(w) => w.status === "active" && (w.attackerId === home.polityId || w.defenderId === home.polityId)
					) ||
					(world.polities.some(
						(p) => p.id !== home.polityId && militaryPower(world, p.id) > militaryPower(world, home.polityId) * 1.3
					) &&
						rng.chance(0.5))
				) {
					home.fortification = clamp(home.fortification + 0.015, 0, 0.95);
					person.lastDecision = `Paid for walls and watches at ${home.name} (${fmt(spend)} coin).`;
				} else {
					home.infrastructure = clamp(home.infrastructure + 0.015, 0.05, 1);
					person.lastDecision = `Paid for roads, wharves and granaries at ${home.name} (${fmt(spend)} coin).`;
				}
				person.popularity = clamp(person.popularity + 0.02, 0, 1);
				return person.lastDecision;
			}
			person.lastDecision = "Surveyed works at home; none were funded.";
			return person.lastDecision;
		}
	}
}

/** What an oligarch action would do, for the court's preview text. */
export function describeOligarchAction(action: OligarchAction, person: Person, home: Settlement | undefined): string {
	switch (action) {
		case "hoard":
			return `Buy grain from ${home?.name ?? "the town"} into your estate granary. Popularity falls; you eat when others cannot.`;
		case "release":
			return `Open your estate granary to ${home?.name ?? "the town"}. Popularity rises with every sack given out.`;
		case "fund_militia":
			return `Spend up to a quarter of your purse (${fmt(Math.min(person.wealth * 0.25, 500))} coin) on loyal spears and the town militia.`;
		case "speculate":
			return "Wager on the grain routes. Skill in trade raises the odds; the purse carries the losses.";
		case "build":
			return "Pay for walls or works in your town. The choice follows need: war raises walls, peace raises markets.";
	}
}

/** Convenience for the UI: the polity a person lives under. */
export function polityOfPerson(world: World, person: Person) {
	const home = settlementById(world, person.settlementId);
	return home ? polityById(world, home.polityId) : undefined;
}

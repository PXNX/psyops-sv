/**
 * Shared simulation helpers: event recording, derived-state refresh, needs,
 * and the explainable scoring functions people and polities act on.
 *
 * Determinism contract: no Math.random(), no Date.now(), no iteration over
 * object key sets whose insertion order could vary. Every loop walks arrays
 * in stored order; every choice is an argmax over deterministic scores.
 */
import { formatDate } from "./calendar";
import {
	avgFoodSecurity,
	avgMonthsOfFood,
	clamp,
	distance,
	foodPriceOf,
	foodSecurityOf,
	getRelation,
	isAtWar,
	militaryPower,
	monthsOfFoodOf,
	personById,
	settlementById
} from "./derived";
import type { EventCategory, HistoryEvent, Person, Settlement, World } from "./types";

export function addEvent(
	world: World,
	category: EventCategory,
	title: string,
	summary: string,
	refs: Partial<Pick<HistoryEvent, "settlementId" | "polityId" | "personId">> = {}
): void {
	world.counters.event++;
	world.history.push({
		id: `e${world.counters.event}`,
		tick: world.tick,
		date: formatDate(world.tick),
		category,
		title,
		summary,
		...refs
	});
	if (world.history.length > 5000) world.history.splice(0, world.history.length - 5000);
}

/** Recompute cached derived fields after a settlement's stocks change. */
export function refreshDerived(s: Settlement): void {
	s.monthsOfFood = monthsOfFoodOf(s);
	s.priceFood = foodPriceOf(s);
	s.foodSecurity = foodSecurityOf(s);
}

export function disasterFactor(s: Settlement): number {
	if (!s.disaster) return 1;
	const base: Record<string, number> = {
		drought: 0.45,
		flood: 0.6,
		blight: 0.55,
		epidemic: 0.92,
		"harsh winter": 0.5,
		wildfire: 0.35,
		earthquake: 0.55,
		locusts: 0.4
	};
	const f = base[s.disaster.kind] ?? 0.7;
	return 1 - s.disaster.severity * (1 - f);
}

/** Kill a notable through the single death path: oligarch estates break up, others are chronicled. */
export function killNotable(world: World, person: Person, cause: string, home?: Settlement): void {
	if (!person.alive) return;
	person.alive = false;
	person.health = 0;
	const settlement = home ?? world.settlements.find((s) => s.id === person.settlementId);
	if (person.isOligarch && person.estate && settlement) {
		const estate = person.estate;
		// An heir keeps the estate together: kin first (same family name),
		// otherwise the town's ablest notable, measured by what a house needs -
		// standing, schooling and a head for administration. No die is cast,
		// so succession itself never perturbs the RNG stream.
		const surname = person.name.split(" ").at(-1) ?? "";
		const townsfolk = world.people.filter(
			(p) => p.alive && !p.isOligarch && p.settlementId === settlement.id && p.id !== person.id
		);
		const kin = townsfolk.filter((p) => (p.name.split(" ").at(-1) ?? "") === surname);
		const pool = kin.length > 0 ? kin : townsfolk;
		const heir = pool.toSorted(
			(a, b) => b.influence + b.skills.admin * 2 + b.education - (a.influence + a.skills.admin * 2 + a.education)
		)[0];
		if (heir) {
			// Most of the estate passes intact; the rest pays the funeral,
			// the debts and the town militia.
			heir.isOligarch = true;
			heir.role = "oligarch";
			heir.estate = {
				land: clamp(estate.land * 0.6, 0.05, 0.6),
				granary: estate.granary * 0.7,
				guildShares: estate.guildShares * 0.7,
				loyalMilitia: Math.round(estate.loyalMilitia * 0.6)
			};
			heir.wealth += person.wealth * 0.4;
			heir.popularity = clamp(heir.popularity + 0.1, 0, 1);
			settlement.food += estate.granary * 0.3;
			settlement.militia += Math.round(estate.loyalMilitia * 0.4);
			refreshDerived(settlement);
			addEvent(
				world,
				"oligarch",
				`${heir.name} inherits the estate of ${person.name}`,
				`${person.name} of ${settlement.name ?? "the marches"} died (${cause}) at ${person.age}. ${
					kin.length > 0 ? "Kin" : "The ablest townsman"
				} ${heir.name} takes up the land, the granary and the loyal spears; the rest pays the funeral and the militia.`,
				{ personId: heir.id, settlementId: settlement.id, polityId: settlement.polityId }
			);
		} else {
			settlement.food += estate.granary * 0.6;
			settlement.militia += Math.round(estate.loyalMilitia * 0.5);
			refreshDerived(settlement);
			const peers = world.people.filter(
				(p) => p.alive && p.isOligarch && p.estate && p.settlementId === settlement.id && p.id !== person.id
			);
			const landShare = estate.land / Math.max(1, peers.length);
			for (const peer of peers) {
				if (peer.estate) peer.estate.land = clamp(peer.estate.land + landShare, 0, 0.6);
			}
			addEvent(
				world,
				"oligarch",
				`${person.name} dies; the estate is broken up`,
				`${person.name} of ${settlement.name ?? "the marches"} died (${cause}) at ${person.age} with no heir to take it up. Grain, land and loyal spears scatter to rivals and the town militia.`,
				{ personId: person.id, settlementId: settlement.id, polityId: settlement.polityId }
			);
		}
	} else {
		addEvent(
			world,
			"population",
			`${person.name} dies (${cause}) at ${person.age}`,
			`${person.name}, ${person.role} of ${settlement?.name ?? "the marches"}, is entered in the reckoning.`,
			{ personId: person.id, settlementId: person.settlementId }
		);
	}
}

/** The flavour of a notable's brain, read from the traits themselves. */
export type Temperament = "kind" | "neutral" | "bold";

/**
 * Kind houses put compassion before greed, bold ones ambition before
 * caution, everyone else sits in the middle. World generation deliberately
 * draws all three flavours for oligarchs, but the label always follows the
 * stronger margin, so a magnate with both streaks reads as what dominates.
 */
export function temperamentOf(person: Person): Temperament {
	const { ambition, greed, compassion, caution } = person.traits;
	const kindness = compassion - greed;
	const daring = ambition - caution;
	if (Math.max(kindness, daring) < 0.3) return "neutral";
	return kindness >= daring ? "kind" : "bold";
}

export const TEMPERAMENT_LABEL: Record<Temperament, string> = {
	kind: "Kind",
	neutral: "Neutral",
	bold: "Bold"
};

export const TEMPERAMENT_BLURB: Record<Temperament, string> = {
	kind: "generous, warm, and slow to hold a grudge",
	neutral: "steady, neither soft nor reckless",
	bold: "ambitious, impatient with caution, quick to risk"
};

/**
 * Move two people's opinion of each other. A kind person feels the same
 * events differently: slights are half as bitter, kindness a little warmer -
 * that forgiving temperament is exactly what a low-greed, high-compassion
 * house should show in the world.
 */
export function adjustRelationship(world: World, aId: string, bId: string, delta: number): void {
	const a = personById(world, aId);
	const b = personById(world, bId);
	if (!a || !b || aId === bId) return;
	const felt = temperamentOf(a) === "kind" ? (delta < 0 ? delta * 0.5 : delta * 1.25) : delta;
	const next = clamp((a.relationships[bId] ?? 0) + felt, -1, 1);
	a.relationships[bId] = next;
	b.relationships[a.id] = next;
}

export function capitalise(text: string): string {
	return text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
}

export function fmt(n: number): string {
	return Math.round(n).toLocaleString("en-US");
}

/** How well a person's needs are being met at home, right now. */
export function computeNeeds(world: World, person: Person): Person["needs"] {
	const home = settlementById(world, person.settlementId);
	if (!home) return person.needs;
	const food = clamp(
		0.12 +
			home.foodSecurity * 0.8 -
			Math.max(0, home.priceFood - 3) * 0.04 -
			clamp(1 - person.wealth / 250, 0, 1) * 0.18,
		0,
		1
	);
	const safety = clamp(
		1 - home.unrest * 0.7 - (isAtWar(world, home.polityId) ? 0.22 : 0) - (home.disaster?.severity ?? 0) * 0.25,
		0,
		1
	);
	const incomeBase =
		person.role === "merchant" || person.role === "artisan"
			? home.infrastructure
			: person.role === "oligarch"
				? clamp((person.estate?.land ?? 0) * 3, 0, 1)
				: 0.45 + home.infrastructure * 0.3;
	const income = clamp(incomeBase * 0.75 + clamp(person.wealth / 600, 0, 0.35), 0, 1);
	const status = person.isOligarch
		? clamp(person.influence / 14, 0, 1)
		: clamp(person.wealth / (person.wealth + 400), 0, 1);
	return { food, safety, income, status };
}

export interface OptionScore {
	settlementId: string;
	total: number;
	food: number;
	safety: number;
	income: number;
	status: number;
	kin: number;
	distanceCost: number;
	beliefPrice: number;
	confidence: number;
}

/**
 * Score every settlement the way this person sees it — through their
 * beliefs, weighted by their traits. This is the decision core for
 * migration and goals: people move toward grain they believe is cheap and
 * safety they believe is real, and both beliefs can be wrong.
 */
export function explainPersonDecision(world: World, person: Person): OptionScore[] {
	const home = settlementById(world, person.settlementId);
	if (!home) return [];
	const t = person.traits;
	const wFood = 0.3 + 0.08 * (1 - t.greed);
	const wSafety = 0.22 + 0.14 * t.caution - 0.08 * t.ambition;
	const wIncome = 0.16 + 0.16 * t.greed;
	const wStatus = 0.1 + 0.2 * t.ambition;
	const wKin = 0.12;

	const options: OptionScore[] = world.settlements.map((target) => {
		const belief = person.beliefs[target.id] ?? {
			foodPrice: 3,
			safety: 0.5,
			confidence: 0.3,
			tick: 0
		};
		const food = clamp(1.15 - belief.foodPrice / 5, 0, 1);
		const safety = belief.safety;
		const incomeRole =
			person.role === "merchant" || person.role === "artisan"
				? target.infrastructure
				: person.role === "farmer"
					? target.fertility / 1.4
					: person.role === "soldier"
						? 0.4 + (target.militia / Math.max(1, target.population)) * 6
						: 0.35 + target.infrastructure * 0.45;
		const income = clamp(incomeRole, 0, 1);
		const status = person.isOligarch
			? clamp(target.infrastructure * 0.6 + (target.id === home.id ? 0.25 : 0.1), 0, 1)
			: clamp(target.infrastructure * 0.5 + 0.2, 0, 1);
		let kinSum = 0;
		for (const other of world.people) {
			if (other.alive && other.settlementId === target.id && other.id !== person.id) {
				kinSum += Math.max(0, other.relationships[person.id] ?? 0);
			}
		}
		const kin = clamp(0.4 + kinSum * 0.12, 0, 1);
		const dist = distance(home, target);
		const distanceCost = target.id === home.id ? 0 : (dist / 110) * (0.1 + 0.22 * t.caution);
		const leavingCost = target.id === home.id ? 0 : person.isOligarch ? 0.06 + t.caution * 0.05 : 0;
		// Educated people drift toward schooled towns: schools for their
		// children, presses for their pamphlets, scribes for their deeds.
		const wSchool = 0.04 + person.education * 0.14;
		const total =
			wFood * food +
			wSafety * safety +
			wIncome * income +
			wStatus * status +
			wKin * kin +
			wSchool * target.education -
			distanceCost -
			leavingCost;
		return {
			settlementId: target.id,
			total,
			food,
			safety,
			income,
			status,
			kin,
			distanceCost,
			beliefPrice: belief.foodPrice,
			confidence: belief.confidence
		};
	});
	options.sort((a, b) => b.total - a.total);
	return options;
}

/** Why the person wants what they want, in one auditable sentence. */
export function goalFor(world: World, person: Person, best: OptionScore | undefined): string {
	const home = settlementById(world, person.settlementId);
	if (!home || !best) return "Endure";
	if (best.settlementId !== home.id) {
		const target = settlementById(world, best.settlementId);
		const what =
			best.food >= best.safety && best.food >= best.income
				? `grain believed cheaper (price ${best.beliefPrice.toFixed(1)})`
				: best.safety >= best.income
					? "safety believed greater"
					: "work believed easier to find";
		return `Move to ${target?.name ?? "elsewhere"} — ${what}`;
	}
	const n = person.needs;
	const lowest = (Object.keys(n) as (keyof typeof n)[]).reduce((acc, k) => (n[k] < n[acc] ? k : acc), "food");
	switch (lowest) {
		case "food":
			return "Secure grain at home";
		case "safety":
			return "Make home safer";
		case "income":
			return "Increase income";
		case "status":
			return "Raise standing at home";
	}
}

export interface TensionFactor {
	label: string;
	value: number;
}

/**
 * Why two polities might go to war. Pure scoring over observable state —
 * grain stress, rivalry, distrust, military opportunism, leader ambition,
 * and how close their settlements sit. The engine declares war when this
 * crosses a threshold; the explainer shows its working.
 */
export function explainWarTension(world: World, aId: string, bId: string): { total: number; factors: TensionFactor[] } {
	const rel = getRelation(world, aId, bId);
	const factors: TensionFactor[] = [];
	const monthsA = avgMonthsOfFood(world, aId);
	const monthsB = avgMonthsOfFood(world, bId);
	const grainStress = clamp(1.6 - monthsA + (1.6 - monthsB), 0, 2) * 0.18;
	factors.push({ label: "grain stress in both polities", value: grainStress });
	const fedVsHungry = (monthsA > 2.5 && monthsB < 1.2) || (monthsB > 2.5 && monthsA < 1.2) ? 0.14 : 0;
	factors.push({ label: "a fed polity eyes a hungry neighbour", value: fedVsHungry });
	factors.push({ label: "accumulated rivalry", value: (rel?.rivalry ?? 0.3) * 0.35 });
	factors.push({ label: "distrust between councils", value: ((1 - (rel?.trust ?? 0)) / 2) * 0.2 });

	const powA = militaryPower(world, aId);
	const powB = militaryPower(world, bId);
	const ratio = Math.max(powA, powB) / Math.max(1, Math.min(powA, powB));
	factors.push({
		label: "military opportunism (one side much stronger)",
		value: ratio > 1.35 ? 0.18 : 0
	});

	const rulers = [aId, bId]
		.map((id) => world.polities.find((p) => p.id === id)?.rulerId)
		.map((id) => (id ? personById(world, id) : undefined))
		.filter((p): p is Person => !!p);
	const ambition = rulers.length > 0 ? rulers.reduce((sum, p) => sum + p.traits.ambition, 0) / rulers.length : 0.4;
	factors.push({ label: "ambition of the council heads", value: ambition * 0.18 });

	const settlementsA = world.settlements.filter((s) => s.polityId === aId);
	const settlementsB = world.settlements.filter((s) => s.polityId === bId);
	let minDist = Infinity;
	for (const sa of settlementsA) {
		for (const sb of settlementsB) minDist = Math.min(minDist, distance(sa, sb));
	}
	factors.push({ label: "border proximity", value: minDist < 35 ? 0.12 : minDist < 55 ? 0.06 : 0 });

	const total = factors.reduce((sum, f) => sum + f.value, 0);
	return { total, factors };
}

/** Influence of an oligarch: land, coin, loyal spears, popularity, competence. */
export function computeInfluence(person: Person): number {
	if (!person.isOligarch || !person.estate) return clamp(person.popularity + person.wealth / 5000, 0, 3);
	return (
		person.estate.land * 2.2 +
		person.wealth / 900 +
		person.estate.loyalMilitia / 60 +
		person.popularity * 2 +
		person.skills.admin * 1.5
	);
}

/** Average (population-weighted) food security of a polity, for stability. */
export function polityFoodSecurity(world: World, polityId: string): number {
	return avgFoodSecurity(world, polityId);
}

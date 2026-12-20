/**
 * The chronicler's hand: the world plays itself, and the watcher may spend
 * influence to nudge it here and there.
 *
 * Every act rides a mechanism the simulation already runs on instead of
 * introducing a parallel system: an edict is the council's own executive
 * posture, patronage is the research pipeline's points, brokered peace is
 * the war settlement the exhaustion rule already uses, and relief is the
 * same granary release a hungry polity performs by edict. Influence is
 * earned once a season (grantInfluence is called from the daily tick), so
 * the world stays autonomous and interference stays occasional.
 */
import { clamp, polityById, settlementById } from "./derived";
import { addEvent, fmt, refreshDerived } from "./helpers";
import { MONTHLY_NEED } from "./monthly";
import { SeededRng } from "./rng";
import { TECH_DEFS, techLevel } from "./science";
import { endWar } from "./war";
import { INFLUENCE_EVERY_DAYS, INFLUENCE_MAX, type Edict, type TechId, type World } from "./types";

/** Research points one endowment seats (roughly a season of scribes). */
export const PATRONAGE_POINTS = 12;

/** Earn one influence point per season of simulated time, up to the cap. */
export function grantInfluence(world: World): void {
	if (world.influence >= INFLUENCE_MAX) {
		// At the cap, keep the clock current so a spent point is not refilled
		// immediately from banked progress.
		world.lastInfluenceTick = Math.max(world.lastInfluenceTick, world.tick);
		return;
	}
	if (world.tick - world.lastInfluenceTick >= INFLUENCE_EVERY_DAYS) {
		world.influence++;
		world.lastInfluenceTick = world.tick;
	}
}

/** Days until the next influence point, or null when at the cap. */
export function daysToInfluence(world: World): number | null {
	if (world.influence >= INFLUENCE_MAX) return null;
	return Math.max(0, INFLUENCE_EVERY_DAYS - (world.tick - world.lastInfluenceTick));
}

function spendInfluence(world: World): boolean {
	if (world.influence <= 0) return false;
	world.influence--;
	return true;
}

const EDICT_LABELS: Record<Edict, string> = {
	balanced: "a balanced council",
	release_grain: "opening the granaries",
	raise_taxes: "raising taxes",
	cut_taxes: "cutting taxes",
	levy_militia: "levying the militia",
	fortify: "fortifying the towns",
	invest: "investing in roads and markets",
	amnesty: "proclaiming an amnesty"
};

/** Override a polity's monthly edict; the council may change it again later. */
export function decreeEdict(world: World, polityId: string, edict: Edict): boolean {
	const polity = polityById(world, polityId);
	if (!polity || polity.edict === edict || !spendInfluence(world)) return false;
	polity.edict = edict;
	polity.edictReason = "The chronicler's whisper overrides the council's own reckoning.";
	addEvent(
		world,
		"politics",
		`${polity.name} heeds a whispered counsel`,
		`The council adopts ${EDICT_LABELS[edict]} at the chronicler's urging. Whether it survives the next reckoning is the council's to decide.`,
		{ polityId: polity.id }
	);
	return true;
}

/** Endow a chair for one art: points into it and the scribes' focus onto it. */
export function patronizeResearch(world: World, polityId: string, tech: TechId): boolean {
	const polity = polityById(world, polityId);
	if (!polity || techLevel(polity, tech) >= 1 || !spendInfluence(world)) return false;
	polity.research[tech] = (polity.research[tech] ?? 0) + PATRONAGE_POINTS;
	polity.researchFocus = tech;
	polity.researchReason = `A chronicler's endowment seats scribes for ${TECH_DEFS[tech].name}.`;
	addEvent(
		world,
		"science",
		`${polity.name} receives an endowment`,
		`Anonymous coin endows a chair for ${TECH_DEFS[tech].name} in ${polity.name}: the scribes gain ${PATRONAGE_POINTS} points of progress.`,
		{ polityId: polity.id }
	);
	return true;
}

/** Broker peace in an active war through the same settlement the war uses. */
export function brokerPeace(world: World, warId: string): boolean {
	const war = world.wars.find((w) => w.id === warId && w.status === "active");
	if (!war || !spendInfluence(world)) return false;
	const rng = SeededRng.fromState(world.rngState);
	endWar(world, war, rng, true);
	world.rngState = rng.state;
	return true;
}

/** Open a polity's granary (and purse, if short) for one settlement. */
export function sendRelief(world: World, settlementId: string): boolean {
	const s = settlementById(world, settlementId);
	if (!s) return false;
	const polity = polityById(world, s.polityId);
	if (!polity || world.influence <= 0) return false;
	const need = Math.max(0, s.population * MONTHLY_NEED * 1.6 - s.food);
	const fromReserve = Math.min(polity.grainReserve, need);
	const price = Math.max(0.5, s.priceFood);
	const bought = Math.min(polity.treasury, (need - fromReserve) * price);
	const given = fromReserve + bought / price;
	if (given < 1) return false;
	spendInfluence(world);
	polity.grainReserve -= fromReserve;
	polity.treasury -= bought;
	s.food += given;
	refreshDerived(s);
	polity.legitimacy = clamp(polity.legitimacy + 0.02, 0, 1);
	addEvent(
		world,
		"economy",
		`Relief reaches ${s.name}`,
		`${polity.name} opens its granary${bought > 0 ? " and buys grain" : ""} for ${s.name}: ${fmt(given)} grain reaches the hungry. The council's legitimacy rises.`,
		{ settlementId: s.id, polityId: polity.id }
	);
	return true;
}

/**
 * A festival: the town's spirits lift and the council's standing with it.
 * It rides the same stability/unrest the monthly reckoning moves, so its
 * effect fades the way any other mood does.
 */
export function holdFestival(world: World, settlementId: string): boolean {
	const s = settlementById(world, settlementId);
	if (!s || !spendInfluence(world)) return false;
	const polity = polityById(world, s.polityId);
	s.stability = clamp(s.stability + 0.12, 0, 1);
	s.unrest = clamp(s.unrest - 0.12, 0, 1);
	if (polity) polity.legitimacy = clamp(polity.legitimacy + 0.04, 0, 1);
	addEvent(
		world,
		"politics",
		`A festival fills ${s.name}`,
		`On the chronicler's coin, ${s.name} keeps a week of feasts and games. Unrest cools, the town steadies and ${polity?.name ?? "the council"} basks in it.`,
		{ settlementId: s.id, polityId: s.polityId }
	);
	return true;
}

/**
 * A monument: stone that outlives the mood. It rides the same public-works
 * infrastructure the town already leans on, so the bonus persists through
 * every later reckoning instead of fading like a festival.
 */
export function commissionMonument(world: World, settlementId: string): boolean {
	const s = settlementById(world, settlementId);
	if (!s || !spendInfluence(world)) return false;
	const polity = polityById(world, s.polityId);
	s.infrastructure = clamp(s.infrastructure + 0.05, 0, 1);
	s.stability = clamp(s.stability + 0.04, 0, 1);
	if (polity) polity.legitimacy = clamp(polity.legitimacy + 0.05, 0, 1);
	addEvent(
		world,
		"politics",
		`A monument rises in ${s.name}`,
		`Masons and carvers raise a lasting work in ${s.name} on the chronicler's coin. ${polity?.name ?? "The council"} gains standing with the town, and the town gains a thing that outlives the mood.`,
		{ settlementId: s.id, polityId: s.polityId }
	);
	return true;
}

/**
 * Pure derived values shared by world generation, the engine and the UI.
 * Nothing here mutates state or draws random numbers.
 */
import { hasLaw, MINISTRY_LABELS, type LawMinistry } from "./laws";
import { techLevel } from "./science";
import type { Company, Loan, Person, Polity, Role, Settlement, World } from "./types";

export const FOOD_PER_PERSON_DAY = 0.85;

export function clamp(v: number, min: number, max: number): number {
	return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

export function distance(a: Settlement, b: Settlement): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Grain on hand, expressed in months of consumption for the population. */
export function monthsOfFoodOf(s: Settlement): number {
	const monthlyNeed = s.population * FOOD_PER_PERSON_DAY * 30;
	return monthlyNeed <= 0 ? 0 : s.food / monthlyNeed;
}

/** Scarcity price of grain: cheap in surplus, brutal in shortage. */
export function foodPriceOf(s: Settlement): number {
	const months = monthsOfFoodOf(s);
	return clamp(3 / (0.15 + months), 0.4, 18);
}

/** 0..1: how reliably the settlement can feed itself right now. */
export function foodSecurityOf(s: Settlement): number {
	return clamp(monthsOfFoodOf(s) / 3, 0, 1);
}

/** Total unprocessed refuse on hand, all streams. */
export function wasteTotal(s: Settlement): number {
	const w = s.waste;
	return w.timber + w.stone + w.ore + w.organic + w.goods;
}

/**
 * Refuse burden per head, weighted: organic rot is nasty but self-clearing,
 * so it counts at a quarter; ash, slag, scrap and broken goods count in
 * full. Above ~1.5 the town sickens and curses; above ~4 it revolts.
 */
export function wasteBurden(s: Settlement): number {
	if (s.population <= 0) return 0;
	const w = s.waste;
	const weighted = w.timber + w.stone + w.ore + w.goods + w.organic * 0.25;
	return weighted / s.population;
}

/**
 * Average skill of the alive notables of one role in a settlement. Falls
 * back to `fallback` when no notable of that role lives there — the
 * unnamed majority is assumed middling-competent, never masterful.
 */
export function roleSkillAvg(
	world: World,
	settlementId: string,
	role: Role,
	skill: keyof Person["skills"],
	fallback = 0.55
): number {
	let sum = 0;
	let n = 0;
	for (const p of world.people) {
		if (p.alive && p.settlementId === settlementId && p.role === role) {
			sum += p.skills[skill];
			n++;
		}
	}
	return n > 0 ? sum / n : fallback;
}

/** Average personal schooling of the alive notables of one role in a place. */
export function roleEducationAvg(world: World, settlementId: string, role: Role, fallback = 0.3): number {
	let sum = 0;
	let n = 0;
	for (const p of world.people) {
		if (p.alive && p.settlementId === settlementId && p.role === role) {
			sum += p.education;
			n++;
		}
	}
	return n > 0 ? sum / n : fallback;
}

export function settlementById(world: World, id: string): Settlement | undefined {
	return world.settlements.find((s) => s.id === id);
}

export function polityById(world: World, id: string): Polity | undefined {
	return world.polities.find((p) => p.id === id);
}

export function personById(world: World, id: string): Person | undefined {
	return world.people.find((p) => p.id === id);
}

export function politySettlements(world: World, polityId: string): Settlement[] {
	return world.settlements.filter((s) => s.polityId === polityId);
}

export function settlementPeople(world: World, settlementId: string): Person[] {
	return world.people.filter((p) => p.alive && p.settlementId === settlementId);
}

export function polityPeople(world: World, polityId: string): Person[] {
	const ids = new Set(politySettlements(world, polityId).map((s) => s.id));
	return world.people.filter((p) => p.alive && ids.has(p.settlementId));
}

export function totalPopulation(world: World): number {
	return Math.round(world.settlements.reduce((sum, s) => sum + s.population, 0));
}

export function relationKey(a: string, b: string): string {
	return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function getRelation(world: World, a: string, b: string) {
	return world.relations[relationKey(a, b)];
}

export function warsInvolving(world: World, polityId: string) {
	return world.wars.filter((w) => w.status === "active" && (w.attackerId === polityId || w.defenderId === polityId));
}

export function isAtWar(world: World, polityId: string): boolean {
	return warsInvolving(world, polityId).length > 0;
}

/** Population-weighted average months of food across a polity. */
export function avgMonthsOfFood(world: World, polityId: string): number {
	const list = politySettlements(world, polityId);
	const pop = list.reduce((sum, s) => sum + s.population, 0);
	if (pop <= 0) return 0;
	return list.reduce((sum, s) => sum + monthsOfFoodOf(s) * s.population, 0) / pop;
}

export function avgFoodSecurity(world: World, polityId: string): number {
	const list = politySettlements(world, polityId);
	const pop = list.reduce((sum, s) => sum + s.population, 0);
	if (pop <= 0) return 0;
	return list.reduce((sum, s) => sum + foodSecurityOf(s) * s.population, 0) / pop;
}

/**
 * Extra military weight a polity gets from seated oligarchs' loyal militia:
 * a player's house fights with the same spears a bot's house does. Bot seats
 * are left out on purpose - the simulation already counts their houses'
 * levies in the settlement militia, and this only adds what a person's own
 * loyal spears bring on top.
 */
export function playerHouseStrength(world: World, polityId: string): number {
	let total = 0;
	for (const seat of world.players ?? []) {
		if (!seat.alive || seat.kind === "bot") continue;
		const person = world.people.find((p) => p.id === seat.personId);
		const home = person ? world.settlements.find((s) => s.id === person.settlementId) : undefined;
		if (!person || home?.polityId !== polityId || !person.estate) continue;
		total += person.estate.loyalMilitia * (0.6 + person.skills.warfare * 0.8);
	}
	return total;
}

/**
 * Military power of a polity: militia numbers bent by the warfare skill of
 * its notable people, its food logistics, and (for a defender) fortifications.
 * Logistics is the quiet killer: hungry armies lose.
 */
export function militaryPower(world: World, polityId: string, defending = false): number {
	const settlements = politySettlements(world, polityId);
	const militia = settlements.reduce((sum, s) => sum + s.militia, 0) + playerHouseStrength(world, polityId);
	if (militia <= 0) return 0;
	const people = polityPeople(world, polityId);
	const skill = people.length > 0 ? people.reduce((sum, p) => sum + p.skills.warfare, 0) / people.length : 0.3;
	const logistics = clamp(avgMonthsOfFood(world, polityId) / 1.5, 0.25, 1.3);
	const pop = settlements.reduce((sum, s) => sum + s.population, 0);
	const avgFort = pop > 0 ? settlements.reduce((sum, s) => sum + s.fortification * s.population, 0) / pop : 0;
	// Technology: metallurgy puts weapons in hands, tactics makes numbers
	// count, engineering multiplies every wall when defending. A standing
	// army drills the numbers up a notch; an arms monopoly sharpens the
	// steel behind them.
	const polity = world.polities.find((p) => p.id === polityId);
	const arms =
		1 +
		0.18 * techLevel(polity, "metallurgy") +
		0.16 * techLevel(polity, "steelworking") +
		0.22 * techLevel(polity, "tactics") +
		(hasLaw(polity, "arms_monopoly")
			? 0.18 * techLevel(polity, "metallurgy") + 0.12 * techLevel(polity, "steelworking")
			: 0);
	const fortFactor = defending
		? 1 + avgFort * (0.6 + 0.5 * techLevel(polity, "engineering") + 0.3 * techLevel(polity, "siege_engineering"))
		: 1;
	const standingFactor = hasLaw(polity, "standing_army") ? 1.15 : 1;
	return militia * (0.7 + skill * 0.6) * logistics * fortFactor * arms * standingFactor;
}

export function companyById(world: World, id: string): Company | undefined {
	return world.companies.find((c) => c.id === id);
}

export function companiesOfPolity(world: World, polityId: string): Company[] {
	return world.companies.filter((c) => c.polityId === polityId);
}

export function companiesOwnedBy(world: World, personId: string): Company[] {
	return world.companies.filter((c) => c.ownerId === personId && !c.dissolved);
}

export function loansForBank(world: World, bankId: string): Loan[] {
	return world.loans.filter((l) => l.bankId === bankId);
}

export function outstandingOf(loan: Loan): number {
	return Math.max(0, loan.principal - loan.repaid);
}

/** Canonical JSON (sorted keys) for hashing: same world, same hash, anywhere. */
export function canonical(value: unknown): string {
	if (value === null || typeof value !== "object") return JSON.stringify(value);
	if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
	const keys = Object.keys(value as Record<string, unknown>).sort();
	return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`).join(",")}}`;
}

/** FNV-1a over the canonical form of a world. The determinism fingerprint. */
export function stateHash(world: World): string {
	const text = canonical(world);
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return (h >>> 0).toString(16).padStart(8, "0");
}

/** Roles that normally staff each ministry; used to name the minister. */
export const MINISTRY_ROLES: Record<LawMinistry, string[]> = {
	economy: ["merchant", "oligarch"],
	foreign_affairs: ["merchant"],
	defense: ["soldier"],
	infrastructure: ["artisan"],
	education: ["scribe", "priest"],
	health: ["priest", "scribe"]
};

export const MINISTRY_ORDER: readonly LawMinistry[] = [
	"economy",
	"foreign_affairs",
	"defense",
	"infrastructure",
	"education",
	"health"
];

/**
 * The person who heads a ministry in this polity: a plausible office
 * holder from the existing population (role first, then admin skill),
 * never the president/ruler. Deterministic; ties break on id order.
 * Shared by the legislative automation and the leaders roster, so the
 * minister named in a law event is the minister the UI shows.
 * `excludeIds` lets a caller filling several offices (the roster) take
 * the next-best person instead of naming the same minister twice; the
 * law automation calls without it and gets the first choice.
 */
export function findMinister(
	world: World,
	polity: Polity,
	ministry: LawMinistry,
	excludeIds?: ReadonlySet<string>
): Person | undefined {
	const wanted = MINISTRY_ROLES[ministry];
	const candidates = polityPeople(world, polity.id).filter(
		(p) => p.alive && p.id !== polity.rulerId && !(excludeIds?.has(p.id) ?? false)
	);
	candidates.sort((a, b) => {
		const rank = (role: string) => {
			const i = wanted.indexOf(role);
			return i === -1 ? wanted.length : i;
		};
		return rank(a.role) - rank(b.role) || b.skills.admin - a.skills.admin || a.id.localeCompare(b.id);
	});
	return candidates[0];
}

/**
 * Stable portrait seed for a person, derived from their id: the same
 * notable always looks the same, across saves and sessions. Drives the
 * deterministic CommanderPortrait artwork.
 */
export function portraitSeed(personId: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < personId.length; i++) {
		h ^= personId.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return (h >>> 0) % 100000;
}

export interface SeniorLeader {
	person: Person;
	polity: Polity;
	office: "president" | "minister";
	ministry?: LawMinistry;
	/** Display title, e.g. "President of Vey Charter" / "Economy Minister of Vey Charter". */
	title: string;
}

/**
 * Senior political leaders of every polity: its president (the ruler)
 * and one minister per ministry. These are the offices that decide
 * laws — the same people the legislative automation names. A person
 * holds at most one ministry here; the presidency is separate.
 */
export function seniorLeaders(world: World): SeniorLeader[] {
	const leaders: SeniorLeader[] = [];
	for (const polity of world.polities) {
		const ruler = polity.rulerId ? personById(world, polity.rulerId) : undefined;
		if (ruler?.alive) {
			leaders.push({ person: ruler, polity, office: "president", title: `President of ${polity.name}` });
		}
		const taken = new Set<string>(ruler ? [ruler.id] : []);
		for (const ministry of MINISTRY_ORDER) {
			// Same selection as the law automation, skipping people already
			// placed in an earlier office (next-best minister, never a
			// parallel ranking of our own).
			const minister = findMinister(world, polity, ministry, taken);
			if (!minister) continue;
			taken.add(minister.id);
			leaders.push({
				person: minister,
				polity,
				office: "minister",
				ministry,
				title: `${MINISTRY_LABELS[ministry]} Minister of ${polity.name}`
			});
		}
	}
	return leaders;
}

/** Senior leaders grouped by polity, for roster displays. */
export function leadersByPolity(world: World): {
	polity: Polity;
	president?: SeniorLeader;
	ministers: SeniorLeader[];
}[] {
	const all = seniorLeaders(world);
	return world.polities.map((polity) => ({
		polity,
		president: all.find((l) => l.polity.id === polity.id && l.office === "president"),
		ministers: all.filter((l) => l.polity.id === polity.id && l.office === "minister")
	}));
}

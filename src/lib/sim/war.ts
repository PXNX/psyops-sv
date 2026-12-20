/**
 * Warfare: monthly between-polity conflict driven by explainWarTension.
 * Battles compare military power (numbers × skill × food logistics ×
 * fortification), cost people and exhaustion on both sides, and can flip
 * border settlements. Peace comes from exhaustion or empty granaries —
 * hungry polities make peace, fed ones sometimes do not.
 */
import { clamp, getRelation, militaryPower, polityById, politySettlements, settlementById } from "./derived";
import { addEvent, capitalise, explainWarTension, fmt, refreshDerived } from "./helpers";
import { techLevel } from "./science";
import type { SeededRng } from "./rng";
import type { Settlement, War, World } from "./types";

function closestSettlementPair(world: World, aId: string, bId: string): Settlement | undefined {
	const aList = politySettlements(world, aId);
	const bList = politySettlements(world, bId);
	let best: Settlement | undefined;
	let bestDist = Infinity;
	for (const sa of aList) {
		for (const sb of bList) {
			const d = Math.hypot(sa.x - sb.x, sa.y - sb.y);
			if (d < bestDist) {
				bestDist = d;
				best = sb;
			}
		}
	}
	// Attacker strikes the defender settlement nearest its own territory.
	return best ?? bList[0];
}

function applyLosses(world: World, polityId: string, popLoss: number, militiaLoss: number): void {
	const settlements = politySettlements(world, polityId);
	const pop = settlements.reduce((sum, s) => sum + s.population, 0);
	if (pop <= 0) return;
	for (const s of settlements) {
		const share = s.population / pop;
		s.population = Math.max(0, s.population - popLoss * share);
		s.militia = Math.max(0, Math.round(s.militia - militiaLoss * share - s.militia * 0.01));
		s.flow.deaths += popLoss * share;
		refreshDerived(s);
	}
}

export function endWar(world: World, war: War, rng: SeededRng, brokered = false): void {
	war.status = "ended";
	war.endedTick = world.tick;
	const rel = getRelation(world, war.attackerId, war.defenderId);
	if (rel) {
		rel.state = "truce";
		rel.warId = null;
		rel.sinceTick = world.tick;
		rel.truceUntil = world.tick + 360;
		rel.rivalry = clamp(rel.rivalry + 0.1, 0, 1);
		rel.trust = clamp(rel.trust - 0.15, -1, 1);
	}
	for (const id of [war.attackerId, war.defenderId]) {
		const polity = world.polities.find((p) => p.id === id);
		if (polity) polity.lastWarTick = world.tick;
	}
	const atk = world.polities.find((p) => p.id === war.attackerId);
	const def = world.polities.find((p) => p.id === war.defenderId);
	let reparations = "";
	const diff = war.attackerGains - war.defenderGains;
	if (diff !== 0 && atk && def) {
		const loser = diff > 0 ? def : atk;
		const winner = diff > 0 ? atk : def;
		const amount = Math.min(Math.max(0, loser.treasury) * 0.15, 1500);
		if (amount > 0) {
			loser.treasury -= amount;
			winner.treasury += amount;
			reparations = ` ${capitalise(loser.name)} pays ${fmt(amount)} coin in reparations.`;
		}
	}
	war.outcome =
		diff > 0
			? `${atk?.name} keeps the gains of the war.`
			: diff < 0
				? `${def?.name} holds its ground.`
				: "An exhausted peace: neither side can prove victory.";
	if (rng.next() < 0.5) war.outcome += " The chronicle calls it the quiet settlement.";
	addEvent(
		world,
		"war",
		brokered
			? `The chronicler brokers peace between ${atk?.name} and ${def?.name}`
			: `Peace between ${atk?.name} and ${def?.name}`,
		`${war.outcome}${reparations} ${
			brokered
				? "A whisper ends the fighting; a year's truce binds both councils."
				: "A year's truce binds both councils."
		}`,
		{ polityId: war.attackerId }
	);
}

function battle(world: World, war: War, rng: SeededRng): void {
	const target = settlementById(world, war.targetSettlementId);
	war.battles++;
	const atkSiege = techLevel(polityById(world, war.attackerId), "siege_engineering");
	const atkPow = militaryPower(world, war.attackerId) * (1 + atkSiege * 0.3);
	const defPow = militaryPower(world, war.defenderId, true);
	const ratio = atkPow / Math.max(1, atkPow + defPow) + rng.gauss() * 0.07;

	const popA = politySettlements(world, war.attackerId).reduce((sum, s) => sum + s.population, 0);
	const popB = politySettlements(world, war.defenderId).reduce((sum, s) => sum + s.population, 0);
	const atkLossPop = Math.max(0, popA * (0.0012 + (1 - ratio) * 0.002));
	const defLossPop = Math.max(0, popB * (0.0012 + ratio * 0.002));
	const atkLossMil = Math.max(1, atkPow * 0.04 * (1 - ratio + 0.4));
	const defLossMil = Math.max(1, defPow * 0.04 * (ratio + 0.4));
	applyLosses(world, war.attackerId, atkLossPop, atkLossMil);
	applyLosses(world, war.defenderId, defLossPop, defLossMil);
	war.attackerLosses += atkLossPop;
	war.defenderLosses += defLossPop;
	war.attackerExhaustion += atkLossPop / Math.max(1, popA) + 0.008;
	war.defenderExhaustion += defLossPop / Math.max(1, popB) + 0.008;

	// Notable soldiers occasionally do not come home.
	for (const person of world.people) {
		if (!person.alive || person.role !== "soldier") continue;
		const home = settlementById(world, person.settlementId);
		if (!home || (home.polityId !== war.attackerId && home.polityId !== war.defenderId)) continue;
		if (rng.chance(0.01)) {
			person.alive = false;
			person.health = 0;
			addEvent(
				world,
				"war",
				`${person.name} falls in the war of ${world.polities.find((p) => p.id === war.attackerId)?.name} and ${world.polities.find((p) => p.id === war.defenderId)?.name}`,
				`${person.name} of ${home.name} does not return from the ${war.cause.includes("grain") ? "grain roads" : "border war"}.`,
				{ personId: person.id, settlementId: home.id, polityId: home.polityId }
			);
		}
	}

	// Capture: a clearly stronger attacker takes the border settlement.
	if (atkPow > defPow * 1.45 && rng.chance(0.35)) {
		const victim = closestSettlementPair(world, war.attackerId, war.defenderId);
		if (victim) {
			victim.polityId = war.attackerId;
			victim.stability = clamp(victim.stability - 0.3, 0, 1);
			victim.unrest = clamp(victim.unrest + 0.3, 0, 1);
			war.attackerGains++;
			const next = closestSettlementPair(world, war.attackerId, war.defenderId);
			if (next) war.targetSettlementId = next.id;
			const rel = getRelation(world, war.attackerId, war.defenderId);
			if (rel) rel.rivalry = clamp(rel.rivalry + 0.15, 0, 1);
			addEvent(
				world,
				"war",
				`${victim.name} falls to ${world.polities.find((p) => p.id === war.attackerId)?.name}`,
				`After ${war.battles} battles, ${victim.name} opens its gates. Its granaries now fill another council's reserve, and its oligarchs learn new manners.`,
				{ settlementId: victim.id, polityId: war.attackerId }
			);
			refreshDerived(victim);
			if (!next) {
				// Total conquest: the defender no longer exists as a polity.
				endWar(world, war, rng);
			}
		}
		return;
	}

	if ((atkLossPop + defLossPop > (popA + popB) * 0.004 || rng.chance(0.25)) && target) {
		const atkName = world.polities.find((p) => p.id === war.attackerId)?.name;
		const defName = world.polities.find((p) => p.id === war.defenderId)?.name;
		addEvent(
			world,
			"war",
			`Battle before ${target.name}`,
			`${atkName} and ${defName} meet outside ${target.name}. The ${ratio > 0.5 ? atkName : defName} line bends less; ${fmt(atkLossPop + defLossPop)} people do not go home.`,
			{ settlementId: target.id, polityId: war.attackerId }
		);
	}
}

/**
 * Open a war between two polities: the relation flips, the border target is
 * picked, both town militias swell, and the chronicle records the cause.
 * Shared by the monthly bot declaration and a player ruler's order, so a war
 * started by a person is the same object as one started by a council.
 */
export function startWar(world: World, attackerId: string, defenderId: string, cause: string): War | null {
	const attacker = world.polities.find((p) => p.id === attackerId);
	const defender = world.polities.find((p) => p.id === defenderId);
	const rel = getRelation(world, attackerId, defenderId);
	if (!attacker || !defender || !rel || rel.state === "war") return null;
	const target = closestSettlementPair(world, attacker.id, defender.id);
	if (!target) return null;
	world.counters.war++;
	const war: War = {
		id: `w${world.counters.war}`,
		attackerId: attacker.id,
		defenderId: defender.id,
		targetSettlementId: target.id,
		cause,
		startedTick: world.tick,
		endedTick: null,
		battles: 0,
		attackerLosses: 0,
		defenderLosses: 0,
		attackerGains: 0,
		defenderGains: 0,
		attackerExhaustion: 0,
		defenderExhaustion: 0,
		status: "active",
		outcome: ""
	};
	world.wars.push(war);
	rel.state = "war";
	rel.warId = war.id;
	rel.sinceTick = world.tick;
	rel.trust = clamp(rel.trust - 0.4, -1, 1);
	attacker.lastWarTick = world.tick;
	defender.lastWarTick = world.tick;
	for (const polity of [attacker, defender]) {
		for (const s of politySettlements(world, polity.id)) {
			s.militia += Math.round(s.population * 0.008);
		}
	}
	addEvent(
		world,
		"war",
		`${capitalise(attacker.name)} declares war on ${defender.name}`,
		`The councils cite ${cause}. Spears gather on the roads toward ${target.name}; the granaries will decide what the swords cannot.`,
		{ settlementId: target.id, polityId: attacker.id }
	);
	return war;
}

export function runWarMonthly(world: World, rng: SeededRng): void {
	// Rivalry drifts: trade cools it, hunger heats it.
	for (const rel of Object.values(world.relations)) {
		rel.rivalry = clamp(rel.rivalry - rel.trade * 0.004 + (rel.state === "war" ? 0.002 : 0), 0, 1);
		if (rel.state === "truce" && world.tick >= rel.truceUntil) {
			rel.state = "peace";
			rel.sinceTick = world.tick;
		}
	}

	for (const war of world.wars.filter((w) => w.status === "active")) {
		battle(world, war, rng);
		if (war.status !== "active") continue;
		const monthsA =
			politySettlements(world, war.attackerId).reduce((sum, s) => sum + s.monthsOfFood * s.population, 0) /
			Math.max(
				1,
				politySettlements(world, war.attackerId).reduce((sum, s) => sum + s.population, 0)
			);
		const monthsB =
			politySettlements(world, war.defenderId).reduce((sum, s) => sum + s.monthsOfFood * s.population, 0) /
			Math.max(
				1,
				politySettlements(world, war.defenderId).reduce((sum, s) => sum + s.population, 0)
			);
		if (
			war.attackerExhaustion > 0.18 ||
			war.defenderExhaustion > 0.18 ||
			monthsA < 0.45 ||
			monthsB < 0.45 ||
			world.tick - war.startedTick > 720
		) {
			endWar(world, war, rng);
		}
	}

	// Declarations.
	for (const rel of Object.values(world.relations)) {
		if (rel.state !== "peace" || world.tick < rel.truceUntil) continue;
		const { total, factors } = explainWarTension(world, rel.a, rel.b);
		if (total < 0.6 || !rng.chance(0.2)) continue;
		const atk = world.polities.find((p) => p.id === rel.a);
		const def = world.polities.find((p) => p.id === rel.b);
		if (!atk || !def) continue;
		// The stronger side initiates.
		const attacker = militaryPower(world, rel.a) >= militaryPower(world, rel.b) ? atk : def;
		const defender = attacker === atk ? def : atk;
		const sorted = factors.toSorted((x, y) => y.value - x.value);
		startWar(world, attacker.id, defender.id, sorted[0].label);
	}
}

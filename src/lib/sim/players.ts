/**
 * Players inside the Chronicle world.
 *
 * The player is not a special class above the simulation: they are one more
 * oligarch, with the same estate, purse, popularity, influence, militia and
 * council succession the bots live under. What changes is only who chooses:
 * where a bot scores its monthly action from its traits, a seated human picks
 * the action, and if their oligarch holds the council seal they set the
 * edicts, laws, taxes and wars that the bot ruler would otherwise decide.
 * Everything else keeps running on its own, so a world is playable alone or
 * shared by several players, with bots filling every other office.
 *
 * Every action mutates plain world state and draws chance from the world's
 * own SeededRng (never Math.random), so an action sequence is as replayable
 * as a tick sequence.
 */
import {
	clamp,
	findMinister,
	getRelation,
	MINISTRY_ORDER,
	personById,
	polityById,
	politySettlements,
	settlementById
} from "./derived";
import { applyOligarchAction, describeOligarchAction, scoreOligarchActions, type OligarchAction } from "./estate";
import { addEvent, fmt, refreshDerived } from "./helpers";
import { LAW_DEFS } from "./laws";
import { SeededRng } from "./rng";
import { endWar, startWar } from "./war";
import type { Edict, LawId, Person, PlayerOfficeKind, PlayerSeat, Polity, World } from "./types";

/** Councils defer to a seated ruler for this long after their last order. */
export const RULER_DEFERENCE_DAYS = 90;
/** A newly enthroned player ruler cannot be outbid for this long. */
export const RULER_GRACE_DAYS = 180;
/** An oligarch acts once a month; a ruler may also use one council order a month. */
export const HOUSE_ACTION_DAYS = 30;
/** Proclamations are free but paced, so the chronicle stays readable. */
export const PROCLAIM_DAYS = 7;

const SEAT_COLORS = ["#e0a458", "#7fa3c0", "#b5563c", "#7fb069", "#9a86d8", "#5fb4a5"];
const FOUNDING_FIRST = ["Aldric", "Berta", "Cassian", "Odilia", "Hendrik", "Maren", "Tomas", "Ilsa", "Rurik", "Petra"];
const FOUNDING_LAST = ["Vane", "Kell", "Marlowe", "Ivers", "Hallow", "Fenwick", "Orso", "Amber", "Renn", "Voss"];

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

export function seatByAccount(world: World, accountId: string): PlayerSeat | undefined {
	return world.players.find((seat) => seat.accountId === accountId && seat.alive);
}

/** Living seats driven by people rather than the simulation. */
export function humanSeats(world: World): PlayerSeat[] {
	return world.players.filter((seat) => seat.alive && seat.kind !== "bot");
}

/**
 * True when any person has ever held a seat here. Only human seats make a
 * world shared; bot seats are part of the world itself. Dead human seats
 * still count, so a shared world stays server-owned after its player dies.
 */
export function hasHumanSeats(world: World): boolean {
	return world.players.some((seat) => seat.kind !== "bot");
}

export function seatById(world: World, seatId: string): PlayerSeat | undefined {
	return world.players.find((seat) => seat.id === seatId);
}

export function seatPerson(world: World, seat: PlayerSeat): Person | undefined {
	return personById(world, seat.personId);
}

/** The living seat that speaks through this notable, if any. */
export function seatOfPerson(world: World, personId: string): PlayerSeat | undefined {
	return world.players.find((seat) => seat.personId === personId && seat.alive);
}

/** True when the notable is spoken for by a person (bots must not choose for them). */
export function isPlayerPerson(world: World, personId: string): boolean {
	return world.players.some((seat) => seat.alive && seat.kind !== "bot" && seat.personId === personId);
}

/** The office a seated person holds right now, read from the same functions bots use. */
export function officeOf(world: World, person: Person, polity: Polity | undefined): PlayerOfficeKind {
	if (!person.alive || !polity) return "citizen";
	if (polity.rulerId === person.id) return "ruler";
	for (const ministry of MINISTRY_ORDER) {
		if (findMinister(world, polity, ministry)?.id === person.id) return "minister";
	}
	return person.isOligarch ? "magnate" : "citizen";
}

export function seatOffice(world: World, seat: PlayerSeat): PlayerOfficeKind {
	const person = seatPerson(world, seat);
	return person ? officeOf(world, person, polityById(world, seat.polityId)) : "citizen";
}

/** True when this polity's council seal is held by a person. */
export function isPlayerRuler(world: World, polityId: string): boolean {
	const polity = polityById(world, polityId);
	if (!polity?.rulerId) return false;
	return world.players.some((seat) => seat.alive && seat.kind !== "bot" && seat.personId === polity.rulerId);
}

/**
 * A player ruler who has acted recently: the council automation steps back
 * from edicts and laws so the player's choices survive for a season instead
 * of being overwritten by the bots at the next monthly reckoning.
 */
export function playerHoldsReins(world: World, polityId: string, window = RULER_DEFERENCE_DAYS): boolean {
	const polity = polityById(world, polityId);
	if (!polity?.rulerId) return false;
	return world.players.some(
		(seat) =>
			seat.alive && seat.kind !== "bot" && seat.personId === polity.rulerId && world.tick - seat.lastOrderTick < window
	);
}

/** Days until this house may act again (0 = ready now). */
export function daysUntilHouseAction(world: World, seat: PlayerSeat): number {
	return Math.max(0, HOUSE_ACTION_DAYS - (world.tick - seat.lastActionTick));
}

/** Days until this ruler may give another council order (0 = ready now). */
export function daysUntilCouncilOrder(world: World, seat: PlayerSeat): number {
	return Math.max(0, HOUSE_ACTION_DAYS - (world.tick - seat.lastCouncilTick));
}

/**
 * Give every oligarch without a living seat a bot seat. The simulation
 * already chooses for unseated houses; the seat only makes that explicit, so
 * the roster shows the whole world and a person can take any magnate over.
 * Called at world creation, on load and each monthly reckoning (heirs are
 * promoted by the normal succession). Deterministic and RNG-free: ids and
 * colours derive from the person alone. Dead bot seats are pruned here.
 */
export function ensureBotSeats(world: World): void {
	world.players = world.players.filter((seat) => seat.alive || seat.kind !== "bot");
	const seated = new Set(world.players.filter((seat) => seat.alive).map((seat) => seat.personId));
	for (const [index, person] of world.people.entries()) {
		if (!person.alive || !person.isOligarch || seated.has(person.id)) continue;
		const home = settlementById(world, person.settlementId);
		const polity = home ? polityById(world, home.polityId) : undefined;
		if (!home || !polity) continue;
		world.players.push({
			id: `bot-${person.id}`,
			kind: "bot",
			accountId: `bot:${person.id}`,
			personId: person.id,
			name: person.name,
			title: "Magnate",
			bio: "",
			color: SEAT_COLORS[index % SEAT_COLORS.length],
			polityId: polity.id,
			settlementId: home.id,
			joinedTick: 0,
			lastSeenTick: 0,
			lastActionTick: 0,
			lastOrderTick: 0,
			lastCouncilTick: 0,
			lastProclaimTick: 0,
			office: officeOf(world, person, polity),
			officeSinceTick: 0,
			ordersIssued: 0,
			alive: true
		});
	}
}

// ---------------------------------------------------------------------------
// Joining and leaving
// ---------------------------------------------------------------------------

export interface JoinOptions {
	accountId: string;
	/** The settlement to live in when founding a new house. */
	settlementId?: string;
	/** Adopt an existing living oligarch instead of founding a new house. */
	personId?: string;
	name?: string;
	title?: string;
	bio?: string;
	color?: string;
}

export type JoinResult = { ok: true; seat: PlayerSeat } | { ok: false; error: string };

/**
 * Seat a player in the world as an oligarch. Either adopt an existing living
 * magnate (the world keeps its history, estate and grudges) or found a new
 * house in a settlement, generated from the world's own RNG like any notable.
 * One living seat per account per world.
 */
export function joinWorld(world: World, opts: JoinOptions): JoinResult {
	if (seatByAccount(world, opts.accountId)) return { ok: false, error: "You already hold a seat in this world." };
	const rng = SeededRng.fromState(world.rngState);
	world.counters.seat++;

	let person: Person | undefined;
	if (opts.personId) {
		person = personById(world, opts.personId);
		if (!person || !person.alive) return { ok: false, error: "That magnate is no longer alive." };
		if (!person.isOligarch) return { ok: false, error: "Only an oligarch's house can be taken up." };
		const holder = seatOfPerson(world, person.id);
		if (holder && holder.kind !== "bot") return { ok: false, error: "Another player already speaks for that magnate." };
		// A bot's seat is handed over, not duplicated: the person keeps their
		// estate and history, the simulation just stops choosing for them.
		if (holder) world.players = world.players.filter((seat) => seat.id !== holder.id);
	} else {
		const settlement = opts.settlementId ? settlementById(world, opts.settlementId) : undefined;
		if (!settlement) return { ok: false, error: "Pick a settlement to make your home." };
		const polity = polityById(world, settlement.polityId);
		if (!polity) return { ok: false, error: "That settlement has no council." };
		world.counters.person++;
		const name = opts.name?.trim().slice(0, 40) || `${rng.pick(FOUNDING_FIRST)} ${rng.pick(FOUNDING_LAST)}`;
		person = {
			id: `p${world.counters.person}`,
			name,
			settlementId: settlement.id,
			role: "oligarch",
			age: rng.int(26, 48),
			lifespan: rng.int(72, 96),
			alive: true,
			wealth: Math.round(rng.range(900, 1600)),
			health: rng.range(0.8, 1),
			education: rng.range(0.45, 0.7),
			popularity: rng.range(0.35, 0.5),
			influence: 0,
			isOligarch: true,
			estate: {
				land: rng.range(0.06, 0.1),
				granary: Math.round(rng.range(150, 500)),
				guildShares: 1,
				loyalMilitia: rng.int(10, 30)
			},
			skills: {
				farming: rng.range(0.2, 0.5),
				trade: rng.range(0.3, 0.7),
				warfare: rng.range(0.3, 0.75),
				craft: rng.range(0.2, 0.5),
				admin: rng.range(0.35, 0.75)
			},
			traits: {
				ambition: rng.range(0.2, 0.9),
				greed: rng.range(0.1, 0.8),
				compassion: rng.range(0.1, 0.9),
				caution: rng.range(0.1, 0.9)
			},
			needs: { food: 0.8, safety: 0.8, status: 0.6, income: 0.7 },
			beliefs: {},
			relationships: {},
			lastGoal: "Make a name",
			lastDecision: "Arrived in the reckoning with a name, a purse and a house."
		};
		for (const target of world.settlements) {
			person.beliefs[target.id] =
				target.id === settlement.id
					? { foodPrice: target.priceFood, safety: 1 - target.unrest, confidence: 0.95, tick: world.tick }
					: {
							foodPrice: Math.max(0.3, target.priceFood * (1 + rng.gauss() * 0.35)),
							safety: clamp(0.55 + rng.gauss() * 0.2, 0.05, 0.95),
							confidence: 0.35,
							tick: world.tick
						};
		}
		for (const other of world.people) {
			if (other.alive && other.isOligarch && other.settlementId === settlement.id && rng.chance(0.5)) {
				const trust = rng.range(-0.25, 0.5);
				person.relationships[other.id] = trust;
				other.relationships[person.id] = trust;
			}
		}
		world.people.push(person);
	}

	const home = settlementById(world, person.settlementId);
	const polity = home ? polityById(world, home.polityId) : undefined;
	if (!home || !polity) return { ok: false, error: "That house has no town or council behind it." };

	const color = /^#[0-9a-f]{6}$/i.test(opts.color ?? "")
		? String(opts.color)
		: SEAT_COLORS[(world.counters.seat - 1) % SEAT_COLORS.length];
	const seat: PlayerSeat = {
		id: `seat${world.counters.seat}`,
		kind: "player",
		accountId: opts.accountId,
		personId: person.id,
		name: opts.name?.trim().slice(0, 40) || person.name,
		title: opts.title?.trim().slice(0, 60) || "Free Magnate",
		bio: opts.bio?.trim().slice(0, 400) ?? "",
		color,
		polityId: polity.id,
		settlementId: home.id,
		joinedTick: world.tick,
		lastSeenTick: world.tick,
		lastActionTick: -HOUSE_ACTION_DAYS,
		lastOrderTick: -RULER_DEFERENCE_DAYS,
		lastCouncilTick: -HOUSE_ACTION_DAYS,
		lastProclaimTick: -PROCLAIM_DAYS,
		office: officeOf(world, person, polity),
		officeSinceTick: world.tick,
		ordersIssued: 0,
		alive: true
	};
	world.players.push(seat);
	world.rngState = rng.state;
	addEvent(
		world,
		"politics",
		`${seat.name} takes up a house in ${home.name}`,
		`A notable joins the council of ${polity.name}, styling themselves ${seat.title}. The bots keep every other office; the chamber will learn what this one wants.`,
		{ personId: person.id, settlementId: home.id, polityId: polity.id }
	);
	return { ok: true, seat };
}

/**
 * Withdraw a player's living seat. The person stays in the world and goes
 * back to the bots' keeping - the character does not vanish with the player.
 */
export function leaveWorld(world: World, accountId: string): boolean {
	const seat = seatByAccount(world, accountId);
	if (!seat) return false;
	world.players = world.players.filter((s) => s.id !== seat.id);
	const person = personById(world, seat.personId);
	if (person?.alive) {
		addEvent(
			world,
			"politics",
			`${seat.name} withdraws from public life`,
			`${seat.name} gives up the seat of ${seat.title} and leaves ${settlementById(world, seat.settlementId)?.name ?? "the marches"} to its own devices. The house remains; the hand on it changes.`,
			{ personId: person.id, settlementId: seat.settlementId, polityId: seat.polityId }
		);
	}
	// The house goes back to the bots' keeping, with a bot seat again.
	ensureBotSeats(world);
	return true;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type CouncilOrder =
	| { kind: "decree"; edict: Edict }
	| { kind: "law"; lawId: LawId }
	| { kind: "tax"; rate: number }
	| { kind: "declare_war"; polityId: string }
	| { kind: "peace"; warId: string }
	| { kind: "levy" };

export type PlayerAction =
	| { kind: "estate"; action: OligarchAction }
	| { kind: "council"; order: CouncilOrder }
	| { kind: "proclaim"; text: string }
	| { kind: "style"; title?: string; bio?: string; color?: string };

export interface CouncilOrderDef {
	kind: CouncilOrder["kind"];
	label: string;
	blurb: string;
}

/** The council orders the court UI lists for a seated ruler. */
export const COUNCIL_ORDER_DEFS: CouncilOrderDef[] = [
	{
		kind: "decree",
		label: "Set the edict",
		blurb: "Choose the council's executive posture. Bots keep it for a season."
	},
	{ kind: "law", label: "Pass or repeal a law", blurb: "Put a standing law in force or strike one from the books." },
	{ kind: "tax", label: "Set the tax rate", blurb: "Turn the screw up or down; the towns have opinions." },
	{ kind: "levy", label: "Requisition grain", blurb: "Buy grain at half price into the treasury. Unrest follows." },
	{
		kind: "declare_war",
		label: "Declare war",
		blurb: "Open a war on another polity. The army you have is the one you fight with."
	},
	{ kind: "peace", label: "Sue for peace", blurb: "End an active war with a year's truce." }
];

export interface ActionResult {
	ok: boolean;
	message: string;
}

function fail(message: string): ActionResult {
	return { ok: false, message };
}

/** The bot's own advice for this house, best first (the court shows it). */
export function houseAdvice(world: World, seat: PlayerSeat) {
	const person = seatPerson(world, seat);
	if (!person) return [];
	const home = settlementById(world, person.settlementId);
	return scoreOligarchActions(world, person).map((entry) => ({
		action: entry.action,
		score: entry.score,
		label: ESTATE_LABELS[entry.action],
		blurb: describeOligarchAction(entry.action, person, home)
	}));
}

export const ESTATE_LABELS: Record<OligarchAction, string> = {
	hoard: "Hoard grain",
	release: "Release grain",
	fund_militia: "Fund the militia",
	speculate: "Speculate on the routes",
	build: "Build in the town"
};

/**
 * Apply one player action. Mutates the world on success; on failure nothing
 * changes. Estate and council actions are paced at one a month each, exactly
 * the cadence the bots act on.
 */
export function applyPlayerAction(world: World, accountId: string, action: PlayerAction): ActionResult {
	const seat = seatByAccount(world, accountId);
	if (!seat) return fail("You hold no seat in this world. Join first.");
	const person = seatPerson(world, seat);
	if (!person || !person.alive) return fail("The notable behind your seat is gone. Take up an heir's seat.");
	const polity = polityById(world, seat.polityId);
	if (!polity) return fail("Your polity no longer exists.");
	seat.lastSeenTick = world.tick;

	switch (action.kind) {
		case "estate": {
			if (daysUntilHouseAction(world, seat) > 0) {
				return fail(
					`Your house has already acted this month. ${daysUntilHouseAction(world, seat)} days until the next reckoning.`
				);
			}
			const rng = SeededRng.fromState(world.rngState);
			const outcome = applyOligarchAction(world, person, action.action, rng);
			world.rngState = rng.state;
			seat.lastActionTick = world.tick;
			seat.lastOrderTick = world.tick;
			seat.ordersIssued++;
			addEvent(world, "oligarch", `${seat.name}: ${ESTATE_LABELS[action.action].toLowerCase()}`, outcome, {
				personId: person.id,
				settlementId: person.settlementId,
				polityId: polity.id
			});
			return { ok: true, message: outcome };
		}
		case "council": {
			if (polity.rulerId !== person.id)
				return fail(
					"Only the ruler of a polity can give that order. The seal is won by influence, like everyone else."
				);
			if (daysUntilCouncilOrder(world, seat) > 0) {
				return fail(
					`The council has already been ordered this month. ${daysUntilCouncilOrder(world, seat)} days until the next.`
				);
			}
			const rng = SeededRng.fromState(world.rngState);
			const result = applyCouncilOrder(world, seat, person, polity, action.order, rng);
			if (!result.ok) return result;
			world.rngState = rng.state;
			seat.lastCouncilTick = world.tick;
			seat.lastOrderTick = world.tick;
			seat.ordersIssued++;
			return result;
		}
		case "proclaim": {
			const text = action.text.trim().slice(0, 280);
			if (text.length < 3) return fail("Say something worth recording.");
			const wait = PROCLAIM_DAYS - (world.tick - seat.lastProclaimTick);
			if (wait > 0) return fail(`You spoke recently. ${wait} days until the chronicle is ready for another word.`);
			seat.lastProclaimTick = world.tick;
			seat.lastOrderTick = world.tick;
			person.popularity = clamp(person.popularity + 0.005, 0, 1);
			addEvent(world, "politics", `${seat.title} ${seat.name} proclaims`, text, {
				personId: person.id,
				settlementId: seat.settlementId,
				polityId: polity.id
			});
			return { ok: true, message: "Your words are in the chronicle." };
		}
		case "style": {
			if (action.title !== undefined) {
				const title = action.title.trim().slice(0, 60);
				if (title.length > 0 && title !== seat.title) {
					seat.title = title;
					addEvent(
						world,
						"politics",
						`${seat.name} now styles themselves ${title}`,
						`The honorific changes; the house, the purse and the enemies stay the same.`,
						{ personId: person.id, polityId: polity.id }
					);
				}
			}
			if (action.bio !== undefined) seat.bio = action.bio.trim().slice(0, 400);
			if (action.color !== undefined && /^#[0-9a-f]{6}$/i.test(action.color)) seat.color = action.color;
			seat.lastOrderTick = world.tick;
			return { ok: true, message: "Your style is updated." };
		}
	}
}

function applyCouncilOrder(
	world: World,
	seat: PlayerSeat,
	person: Person,
	polity: Polity,
	order: CouncilOrder,
	rng: SeededRng
): ActionResult {
	switch (order.kind) {
		case "decree": {
			if (polity.edict === order.edict) return fail("The council already holds that posture.");
			polity.edict = order.edict;
			polity.edictReason = `${seat.name} sets the council's posture; the ministers obey for now.`;
			addEvent(
				world,
				"politics",
				`${seat.name} decrees ${order.edict.replace("_", " ")} in ${polity.name}`,
				`The council seal turns the executive posture to ${order.edict.replace("_", " ")}. Bots keep the offices the player does not, so whether it survives is another question.`,
				{ personId: person.id, polityId: polity.id }
			);
			return { ok: true, message: `${polity.name} now follows the ${order.edict.replace("_", " ")} posture.` };
		}
		case "law": {
			const def = LAW_DEFS[order.lawId];
			const held = polity.laws.includes(order.lawId);
			if (held) {
				polity.laws = polity.laws.filter((id) => id !== order.lawId);
				polity.legitimacy = clamp(polity.legitimacy + 0.01, 0, 1);
				polity.lawReason = `${seat.name} ordered the repeal of the ${def.name}.`;
				addEvent(
					world,
					"politics",
					`${seat.name} repeals the ${def.name}`,
					`The council of ${polity.name} strikes the ${def.name} from the books at ${seat.name}'s word.`,
					{ personId: person.id, polityId: polity.id }
				);
			} else {
				polity.laws.push(order.lawId);
				const legitimacy = def.channel === "parliament" ? 0.02 : def.channel === "president" ? -0.03 : 0;
				polity.legitimacy = clamp(polity.legitimacy + legitimacy, 0, 1);
				polity.lawReason = `${seat.name} pushed the ${def.name} through the council.`;
				addEvent(
					world,
					"politics",
					`${seat.name} enacts the ${def.name}`,
					`${def.blurb} ${seat.name} carries it through the council of ${polity.name} by force of will.`,
					{ personId: person.id, polityId: polity.id }
				);
			}
			polity.lastLawTick = world.tick;
			return { ok: true, message: held ? `${def.name} repealed.` : `${def.name} is now law.` };
		}
		case "tax": {
			const rate = clamp(order.rate, 0.04, 0.3);
			if (Math.abs(rate - polity.taxRate) < 0.001) return fail("The rate is already what you set.");
			const raised = rate > polity.taxRate;
			polity.taxRate = rate;
			polity.legitimacy = clamp(polity.legitimacy + (raised ? -0.02 : 0.02), 0, 1);
			addEvent(
				world,
				"economy",
				`${polity.name} sets its tax at ${Math.round(rate * 100)}%`,
				`${seat.name} signs the rate into the ledger. The towns will pay it or complain - usually both.`,
				{ personId: person.id, polityId: polity.id }
			);
			return { ok: true, message: `Tax rate is now ${Math.round(rate * 100)}%.` };
		}
		case "levy": {
			let taken = 0;
			let paid = 0;
			for (const s of politySettlements(world, polity.id)) {
				const spare = Math.max(0, s.food - s.population * 0.85 * 30);
				const qty = Math.min(spare * 0.5, s.population * 0.85 * 10);
				if (qty <= 0) continue;
				s.food -= qty;
				taken += qty;
				paid += qty * s.priceFood * 0.5;
				s.unrest = clamp(s.unrest + 0.04, 0, 1);
				refreshDerived(s);
			}
			if (taken < 1) return fail("The granaries are too bare to requisition from.");
			polity.treasury += paid;
			addEvent(
				world,
				"economy",
				`${polity.name} requisitions grain`,
				`${seat.name} buys ${fmt(taken)} grain at half price into the treasury (${fmt(paid)} coin). The towns are fed less tonight and say so.`,
				{ personId: person.id, polityId: polity.id }
			);
			return { ok: true, message: `${fmt(taken)} grain requisitioned for ${fmt(paid)} coin.` };
		}
		case "declare_war": {
			const target = polityById(world, order.polityId);
			if (!target) return fail("No such polity.");
			if (target.id === polity.id) return fail("You cannot declare war on yourself.");
			const rel = getRelation(world, polity.id, target.id);
			if (!rel) return fail("The two councils have no relations.");
			if (rel.state === "war") return fail("You are already at war with them.");
			if (rel.state === "truce" && world.tick < rel.truceUntil) return fail("A truce still binds you to them.");
			const war = startWar(world, polity.id, target.id, `the ambition of ${seat.name}`);
			if (!war) return fail("There was no border to march on.");
			polity.legitimacy = clamp(polity.legitimacy - 0.03, 0, 1);
			return { ok: true, message: `War declared on ${target.name}.` };
		}
		case "peace": {
			const war = world.wars.find(
				(w) =>
					w.id === order.warId && w.status === "active" && (w.attackerId === polity.id || w.defenderId === polity.id)
			);
			if (!war) return fail("That war is not yours to end.");
			endWar(world, war, rng, true);
			return { ok: true, message: "A truce is signed. The fighting stops - for now." };
		}
	}
}

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

/** Daily: dead seats are retired so the roster never lies. */
export function runPlayersDaily(world: World): void {
	for (const seat of world.players) {
		if (!seat.alive) continue;
		const person = personById(world, seat.personId);
		if (!person || !person.alive) {
			seat.alive = false;
			// A bot seat is just the simulation's bookkeeping; its death is
			// already chronicled by the world. Only a person's seat is an event.
			if (seat.kind === "bot") continue;
			addEvent(
				world,
				"politics",
				`The seat of ${seat.name} falls vacant`,
				`${seat.name} is gone from the reckoning. The house passes to heirs and the seat awaits a successor.`,
				{ personId: seat.personId, settlementId: seat.settlementId, polityId: seat.polityId }
			);
		}
	}
}

/** Monthly: the seat's office and grace clock follow the polity the bots read too. */
export function runPlayersMonthly(world: World): void {
	// Heirs promoted since the last reckoning get their bot seat here.
	ensureBotSeats(world);
	for (const seat of world.players) {
		if (!seat.alive) continue;
		const person = personById(world, seat.personId);
		if (!person || !person.alive) {
			seat.alive = false;
			continue;
		}
		const polity = polityById(world, seat.polityId);
		if (!polity) continue;
		const office = seatOffice(world, seat);
		if (office !== seat.office) {
			seat.office = office;
			seat.officeSinceTick = world.tick;
			if (office === "minister" && seat.kind !== "bot") {
				addEvent(
					world,
					"politics",
					`${seat.name} takes a ministry in ${polity.name}`,
					`The council of ${polity.name} names ${seat.name} to its cabinet. The bots keep the other chairs.`,
					{ personId: person.id, polityId: polity.id }
				);
			}
		}
	}
}

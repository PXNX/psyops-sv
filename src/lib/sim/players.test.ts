import { describe, expect, test } from "@rstest/core";
import { playerHouseStrength } from "./derived";
import { deserializeWorld, serializeWorld, stepDays } from "./engine";
import { militaryPower, stateHash } from "./derived";
import {
	applyPlayerAction,
	daysUntilHouseAction,
	hasHumanSeats,
	isPlayerPerson,
	joinWorld,
	leaveWorld,
	playerHoldsReins,
	seatByAccount,
	seatOfPerson,
	seatPerson
} from "./players";
import { createWorld } from "./world";

function joined(seed = "players") {
	const world = createWorld(seed);
	const settlement = world.settlements[0];
	const result = joinWorld(world, { accountId: "user-1", name: "Mara Vey", settlementId: settlement.id });
	if (!result.ok) throw new Error(result.error);
	return { world, seat: result.seat, settlement };
}

describe("player houses", () => {
	test("joining founds a real oligarch house, one seat per account", () => {
		const { world, seat } = joined();
		const person = seatPerson(world, seat);
		expect(person?.isOligarch).toBe(true);
		expect(person?.estate).not.toBeNull();
		expect(seatByAccount(world, "user-1")?.id).toBe(seat.id);
		expect(seatOfPerson(world, seat.personId)?.id).toBe(seat.id);

		const again = joinWorld(world, { accountId: "user-1", settlementId: world.settlements[1].id });
		expect(again.ok).toBe(false);
	});

	test("adopting an existing magnate keeps their estate and history", () => {
		const world = createWorld("adopt");
		const candidate = world.people.find((p) => p.alive && p.isOligarch);
		expect(candidate).toBeDefined();
		const wealth = candidate!.wealth;
		const result = joinWorld(world, { accountId: "user-2", personId: candidate!.id, title: "Warden" });
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.seat.personId).toBe(candidate!.id);
		expect(seatPerson(world, result.seat)?.wealth).toBe(wealth);
		// A second player cannot speak for the same person.
		expect(joinWorld(world, { accountId: "user-3", personId: candidate!.id }).ok).toBe(false);
	});

	test("an oligarch acts once a month, through the same action code as the bots", () => {
		const { world, seat } = joined("cadence");
		expect(daysUntilHouseAction(world, seat)).toBe(0);
		const first = applyPlayerAction(world, "user-1", { kind: "estate", action: "fund_militia" });
		expect(first.ok).toBe(true);
		expect(daysUntilHouseAction(world, seat)).toBe(30);
		const second = applyPlayerAction(world, "user-1", { kind: "estate", action: "hoard" });
		expect(second.ok).toBe(false);
		stepDays(world, 30);
		expect(daysUntilHouseAction(world, seat)).toBe(0);
		expect(applyPlayerAction(world, "user-1", { kind: "estate", action: "build" }).ok).toBe(true);
	});

	test("the same seed and the same actions replay identically", () => {
		const play = () => {
			const world = createWorld("replay");
			joinWorld(world, { accountId: "user-9", name: "Odo Renn", settlementId: world.settlements[2].id });
			applyPlayerAction(world, "user-9", { kind: "estate", action: "speculate" });
			stepDays(world, 40);
			applyPlayerAction(world, "user-9", { kind: "estate", action: "hoard" });
			return stateHash(world);
		};
		expect(play()).toBe(play());
	});

	test("a seated house adds its loyal spears to the polity's military power", () => {
		const { world, seat } = joined("host");
		const person = seatPerson(world, seat)!;
		const polity = world.polities.find((p) => p.id === seat.polityId)!;
		const before = playerHouseStrength(world, polity.id);
		person.estate!.loyalMilitia += 500;
		expect(playerHouseStrength(world, polity.id)).toBeGreaterThan(before);
		expect(militaryPower(world, polity.id)).toBeGreaterThan(0);
	});

	test("leaving hands the house back to the bots", () => {
		const { world, seat } = joined("leave");
		expect(leaveWorld(world, "user-1")).toBe(true);
		expect(seatByAccount(world, "user-1")).toBeUndefined();
		const handedBack = seatOfPerson(world, seat.personId);
		expect(handedBack?.kind).toBe("bot");
		expect(handedBack?.accountId).toBe(`bot:${seat.personId}`);
		expect(world.people.some((p) => p.id === seat.personId && p.alive)).toBe(true);
	});

	test("every oligarch starts bot-seated, and a person can take one over", () => {
		const world = createWorld("bot-seats");
		const oligarchs = world.people.filter((p) => p.alive && p.isOligarch);
		const botSeats = world.players.filter((s) => s.alive && s.kind === "bot");
		expect(botSeats.length).toBe(oligarchs.length);
		expect(botSeats.every((s) => s.accountId.startsWith("bot:"))).toBe(true);
		expect(hasHumanSeats(world)).toBe(false);

		const target = botSeats[0];
		const result = joinWorld(world, { accountId: "user-5", personId: target.personId });
		expect(result.ok).toBe(true);
		expect(hasHumanSeats(world)).toBe(true);
		// The bot seat was handed over, not duplicated.
		expect(world.players.some((s) => s.id === target.id)).toBe(false);
		expect(seatOfPerson(world, target.personId)?.kind).toBe("player");

		leaveWorld(world, "user-5");
		expect(hasHumanSeats(world)).toBe(false);
		expect(world.players.some((s) => s.kind === "bot" && s.personId === target.personId)).toBe(true);
	});

	test("a bot seat does not freeze the bot it represents", () => {
		const world = createWorld("bot-acts");
		const bot = world.players.find((s) => s.kind === "bot" && s.alive)!;
		expect(isPlayerPerson(world, bot.personId)).toBe(false);
	});
});

describe("player rulers", () => {
	function ruled(seed = "rule") {
		const { world, seat } = joined(seed);
		const polity = world.polities.find((p) => p.id === seat.polityId)!;
		polity.rulerId = seat.personId;
		seat.office = "ruler";
		seat.officeSinceTick = world.tick;
		return { world, seat, polity };
	}

	test("non-rulers cannot give council orders", () => {
		const { world, seat } = joined("no-seal");
		const result = applyPlayerAction(world, "user-1", { kind: "council", order: { kind: "tax", rate: 0.2 } });
		expect(result.ok).toBe(false);
		expect(world.polities.find((p) => p.id === seat.polityId)?.taxRate).not.toBe(0.2);
	});

	test("a decree sticks because the bots defer to a seated ruler", () => {
		const { world, polity } = ruled("decree");
		const result = applyPlayerAction(world, "user-1", {
			kind: "council",
			order: { kind: "decree", edict: "release_grain" }
		});
		expect(result.ok).toBe(true);
		expect(polity.edict).toBe("release_grain");
		expect(playerHoldsReins(world, polity.id)).toBe(true);
		stepDays(world, 60);
		expect(polity.edict).toBe("release_grain");
	});

	test("the ruler legislates, taxes, declares war and makes peace", () => {
		const { world, seat, polity } = ruled("orders");
		const other = world.polities.find((p) => p.id !== polity.id)!;
		const law = applyPlayerAction(world, "user-1", {
			kind: "council",
			order: { kind: "law", lawId: "public_works" }
		});
		expect(law.ok).toBe(true);
		expect(polity.laws).toContain("public_works");
		stepDays(world, 30);

		const tax = applyPlayerAction(world, "user-1", { kind: "council", order: { kind: "tax", rate: 0.22 } });
		expect(tax.ok).toBe(true);
		expect(polity.taxRate).toBeCloseTo(0.22, 5);
		stepDays(world, 30);

		const war = applyPlayerAction(world, "user-1", {
			kind: "council",
			order: { kind: "declare_war", polityId: other.id }
		});
		expect(war.ok).toBe(true);
		const active = world.wars.find(
			(w) => w.status === "active" && w.attackerId === polity.id && w.defenderId === other.id
		);
		expect(active).toBeDefined();
		stepDays(world, 30);

		const peace = applyPlayerAction(world, "user-1", {
			kind: "council",
			order: { kind: "peace", warId: active!.id }
		});
		expect(peace.ok).toBe(true);
		expect(active!.status).toBe("ended");
		void seat;
	});

	test("proclamations are recorded and paced", () => {
		const { world } = joined("speech");
		const first = applyPlayerAction(world, "user-1", { kind: "proclaim", text: "The granaries will open." });
		expect(first.ok).toBe(true);
		expect(world.history.some((e) => e.title.includes("proclaims"))).toBe(true);
		expect(applyPlayerAction(world, "user-1", { kind: "proclaim", text: "Again!" }).ok).toBe(false);
		stepDays(world, 7);
		expect(applyPlayerAction(world, "user-1", { kind: "proclaim", text: "Again!" }).ok).toBe(true);
	});

	test("a dead magnate's seat is retired, not silently reused", () => {
		const { world, seat } = joined("death");
		const person = seatPerson(world, seat)!;
		person.alive = false;
		stepDays(world, 1);
		expect(seat.alive).toBe(false);
		expect(seatByAccount(world, "user-1")).toBeUndefined();
		// The account may take up a new seat afterwards.
		expect(joinWorld(world, { accountId: "user-1", settlementId: world.settlements[1].id }).ok).toBe(true);
	});
});

describe("save migration for player seats", () => {
	test("old worlds resume with no human seats, bot seats and a seat counter", () => {
		const world = createWorld("old-world");
		const raw = JSON.parse(serializeWorld(world)) as Record<string, unknown>;
		raw.version = 5;
		delete raw.players;
		delete (raw.counters as Record<string, unknown>).seat;
		const migrated = deserializeWorld(JSON.stringify(raw));
		expect(migrated.version).toBe(6);
		expect(migrated.counters.seat).toBe(0);
		expect(hasHumanSeats(migrated)).toBe(false);
		expect(migrated.players.length).toBeGreaterThan(0);
		expect(migrated.players.every((seat) => seat.kind === "bot")).toBe(true);
		stepDays(migrated, 30);
	});
});

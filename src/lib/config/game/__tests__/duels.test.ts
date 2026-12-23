// The rules two players share: turns, points, the clock and the rating.
import { describe, expect, it } from "@rstest/core";
import {
	DUEL,
	DUEL_MAPS,
	duelTargets,
	missTurn,
	otherSide,
	passTurn,
	playDuel,
	ratingSwing,
	scenarioReachable,
	startDuel
} from "../../index";

const { battle } = DUEL_MAPS[0]!;
const [first, second] = [battle.sides[0]!.id, battle.sides[1]!.id];

describe("a duel's turns", () => {
	it("hands the board over and scores the cities held", () => {
		const { state, verdict } = passTurn(battle, startDuel(battle));
		expect(state).toMatchObject({ side: second, turn: 1, points: { [first]: 1, [second]: 0 } });
		expect(verdict).toBeNull();
		expect(passTurn(battle, state).state).toMatchObject({ side: first, turn: 2 });
	});

	it("takes orders for the side to move only", () => {
		const state = startDuel(battle);
		const enemy = state.units.find((unit) => unit.side === second)!;
		const [hex] = scenarioReachable(battle, state, enemy);
		expect(playDuel(battle, state, { do: "move", unitId: enemy.id, ...hex! }).error).toBeTruthy();
	});

	it("ends the turn by itself after the last order", () => {
		let state = startDuel(battle);
		const own = state.units.filter((unit) => unit.side === first);
		for (const { id } of own) {
			expect(state.side).toBe(first);
			const unit = state.units.find((candidate) => candidate.id === id)!;
			const [hex] = scenarioReachable(battle, state, unit);
			const played = playDuel(battle, state, { do: "move", unitId: id, q: hex!.q, r: hex!.r });
			expect(played.error).toBeUndefined();
			state = played.state;
		}
		expect(state.side).toBe(second);
		expect(state.units.every((unit) => !unit.acted)).toBe(true);
	});

	it("wins by destroying the last unit, and shows the blow", () => {
		const start = startDuel(battle);
		const attacker = start.units.find((unit) => unit.side === first)!;
		const target = { ...start.units.find((unit) => unit.side === second)!, q: attacker.q + 1, r: attacker.r, hp: 1 };
		const state = { ...start, units: [attacker, target] };
		expect([...duelTargets(battle, state, attacker).keys()]).toEqual([target.id]);
		const { state: after, verdict } = playDuel(battle, state, {
			do: "attack",
			unitId: attacker.id,
			targetId: target.id
		});
		expect(verdict).toEqual({ winner: first, reason: "elimination" });
		expect(after.blow).toEqual({ unitId: attacker.id, targetId: target.id, q: target.q, r: target.r, damage: 1 });
	});

	it("decides on points only once both sides had their turn", () => {
		const start = startDuel(battle);
		const near = { ...start, points: { [first]: DUEL.POINTS_TO_WIN - 1, [second]: 0 } };
		const half = passTurn(battle, near);
		expect(half.verdict).toBeNull();
		expect(passTurn(battle, half.state).verdict).toEqual({ winner: first, reason: "points" });
	});

	it("always ends, in a draw when nothing separates the sides", () => {
		let state = { ...startDuel(battle), owners: {} };
		let verdict = null;
		let turns = 0;
		while (!verdict && turns++ < 100) ({ state, verdict } = passTurn(battle, state));
		expect(turns).toBe(DUEL.ROUNDS * 2);
		expect(verdict).toEqual({ winner: null, reason: "rounds" });
	});

	it("forgives one missed turn, not two in a row", () => {
		const once = missTurn(battle, startDuel(battle));
		expect(once.verdict).toBeNull();
		const back = passTurn(battle, once.state).state;
		expect(missTurn(battle, back).verdict).toEqual({ winner: second, reason: "clock" });
		const played = passTurn(battle, playDuel(battle, back, { do: "end" }).state).state;
		expect(missTurn(battle, played).verdict).toBeNull();
	});
});

describe("duel maps", () => {
	it("have two sides that both hold ground and units", () => {
		for (const { battle: map } of DUEL_MAPS) {
			expect(map.sides).toHaveLength(2);
			expect(otherSide(map, map.sides[0]!.id)).toBe(map.sides[1]!.id);
			const { owners, units } = startDuel(map);
			for (const { id } of map.sides) {
				expect(Object.values(owners)).toContain(id);
				expect(units.some((unit) => unit.side === id)).toBe(true);
			}
		}
	});
});

describe("ratings", () => {
	it("pay more for beating a stronger player", () => {
		expect(ratingSwing(1_000, 1_000)).toBe(DUEL.RATING_K / 2);
		expect(ratingSwing(1_000, 1_400)).toBeGreaterThan(ratingSwing(1_400, 1_000));
		expect(ratingSwing(3_000, 100)).toBe(1);
	});
});

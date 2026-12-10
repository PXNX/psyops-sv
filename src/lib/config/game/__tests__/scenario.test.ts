// Scenario battles: the maps are valid, and movement, combat and the AI turn
// obey the small rule set the page plays by.
import { describe, expect, it } from "@rstest/core";
import {
	SCENARIO_BATTLES,
	SCENARIO_DIFFICULTIES,
	applyScenarioAttack,
	applyScenarioMove,
	scenarioAiTurn,
	scenarioAttackDamage,
	scenarioBattleFor,
	scenarioDifficulty,
	scenarioOutcome,
	scenarioReachable,
	scenarioTileAt,
	scenarioUnitSpec,
	startScenarioRun
} from "../seasons.config.js";

const battle = scenarioBattleFor("putin_vs_west")!;

describe("scenario maps", () => {
	it("defines a valid map for every scenario", () => {
		for (const [id, map] of Object.entries(SCENARIO_BATTLES)) {
			expect(map.id).toBe(id);
			expect(map.sides.length).toBeGreaterThanOrEqual(2);
			const sideIds = new Set(map.sides.map((side) => side.id));
			expect(new Set([...sideIds]).size).toBe(sideIds.size);
			for (const unit of map.units) {
				expect(sideIds.has(unit.side)).toBe(true);
				const tile = scenarioTileAt(map, unit.q, unit.r);
				expect(tile, `${id} unit at ${unit.q},${unit.r}`).toBeTruthy();
				expect(tile!.terrain).not.toBe("sea");
				expect(scenarioUnitSpec(unit.kind).id).toBe(unit.kind);
			}
			for (const tile of map.tiles) {
				if (tile.owner) expect(sideIds.has(tile.owner)).toBe(true);
				if (tile.terrain === "city") expect(tile.name).toBeTruthy();
			}
			// No two units start on the same hex.
			const keys = map.units.map((unit) => `${unit.q},${unit.r}`);
			expect(new Set(keys).size).toBe(keys.length);
		}
	});

	it("has no duplicate tiles", () => {
		for (const map of Object.values(SCENARIO_BATTLES)) {
			const keys = map.tiles.map((tile) => `${tile.q},${tile.r}`);
			expect(new Set(keys).size).toBe(keys.length);
		}
	});
});

describe("scenario run", () => {
	it("starts with the player's side, hp and city owners", () => {
		const run = startScenarioRun(battle, "moscow");
		expect(run.side).toBe("moscow");
		expect(run.turn).toBe(1);
		expect(run.outcome).toBe("playing");
		expect(run.units).toHaveLength(battle.units.length);
		expect(run.units.every((unit) => unit.hp === scenarioUnitSpec(unit.kind).hp)).toBe(true);
		expect(run.owners["1,1"]).toBe("moscow");
		expect(run.owners["6,3"]).toBe("west");
	});
});

describe("movement", () => {
	it("reaches only land within the unit's move range", () => {
		const run = startScenarioRun(battle, "moscow");
		const armour = run.units.find((unit) => unit.kind === "armour")!;
		const reach = scenarioReachable(battle, run, armour);
		expect(reach.length).toBeGreaterThan(0);
		for (const hex of reach) {
			const tile = scenarioTileAt(battle, hex.q, hex.r);
			expect(tile).toBeTruthy();
			expect(tile!.terrain).not.toBe("sea");
			expect(
				Math.max(Math.abs(hex.q - armour.q), Math.abs(hex.r - armour.r), Math.abs(hex.q + hex.r - armour.q - armour.r))
			).toBeLessThanOrEqual(scenarioUnitSpec("armour").move);
		}
	});

	it("cannot stack two units on one hex", () => {
		const run = startScenarioRun(battle, "moscow");
		const armour = run.units.find((unit) => unit.kind === "armour")!;
		const reach = scenarioReachable(battle, run, armour);
		const occupied = new Set(run.units.filter((unit) => unit.id !== armour.id).map((unit) => `${unit.q},${unit.r}`));
		expect(reach.some((hex) => occupied.has(`${hex.q},${hex.r}`))).toBe(false);
	});

	it("rejects an out-of-reach move and accepts a reachable one", () => {
		const run = startScenarioRun(battle, "moscow");
		const armour = run.units.find((unit) => unit.kind === "armour")!;
		const reach = scenarioReachable(battle, run, armour)[0]!;
		expect(applyScenarioMove(battle, run, armour.id, 7, 4).error).toBeTruthy();
		const moved = applyScenarioMove(battle, run, armour.id, reach.q, reach.r);
		expect(moved.error).toBeUndefined();
		expect(moved.state.units.find((unit) => unit.id === armour.id)).toMatchObject({
			q: reach.q,
			r: reach.r,
			acted: true
		});
	});

	it("captures a city it walks onto", () => {
		const run = startScenarioRun(battle, "moscow");
		// Put a unit next to the neutral city and take it.
		const city = battle.tiles.find((tile) => tile.terrain === "city" && !tile.owner)!;
		run.units = [
			{ id: "test-1", side: "moscow", kind: "armour", q: city.q - 1, r: city.r, hp: 12, acted: false },
			{ id: "west-1", side: "west", kind: "infantry", q: 7, r: 4, hp: 10, acted: false }
		];
		const result = applyScenarioMove(battle, run, "test-1", city.q, city.r);
		expect(result.error).toBeUndefined();
		expect(result.state.owners[`${city.q},${city.r}`]).toBe("moscow");
	});
});

describe("combat", () => {
	it("damages the defender and marks the attacker as done", () => {
		const run = startScenarioRun(battle, "moscow");
		run.units = [
			{ id: "m-1", side: "moscow", kind: "armour", q: 2, r: 2, hp: 12, acted: false },
			{ id: "w-1", side: "west", kind: "infantry", q: 3, r: 2, hp: 10, acted: false }
		];
		const result = applyScenarioAttack(battle, run, "m-1", "w-1");
		expect(result.error).toBeUndefined();
		expect(result.state.units.find((unit) => unit.id === "m-1")!.acted).toBe(true);
		expect(result.state.units.find((unit) => unit.id === "w-1")!.hp).toBeLessThan(10);
	});

	it("refuses non-adjacent targets and own units", () => {
		const run = startScenarioRun(battle, "moscow");
		run.units = [
			{ id: "m-1", side: "moscow", kind: "armour", q: 0, r: 0, hp: 12, acted: false },
			{ id: "m-2", side: "moscow", kind: "infantry", q: 1, r: 0, hp: 10, acted: false },
			{ id: "w-1", side: "west", kind: "infantry", q: 4, r: 0, hp: 10, acted: false }
		];
		expect(applyScenarioAttack(battle, run, "m-1", "w-1").error).toBeTruthy();
		expect(applyScenarioAttack(battle, run, "m-1", "m-2").error).toBeTruthy();
	});

	it("removes a destroyed unit and reports the win", () => {
		const run = startScenarioRun(battle, "moscow");
		run.units = [
			{ id: "m-1", side: "moscow", kind: "armour", q: 2, r: 2, hp: 12, acted: false },
			{ id: "w-1", side: "west", kind: "artillery", q: 3, r: 2, hp: 1, acted: false }
		];
		const result = applyScenarioAttack(battle, run, "m-1", "w-1");
		expect(result.state.units).toHaveLength(1);
		expect(result.state.outcome).toBe("won");
	});
});

describe("AI turn", () => {
	it("acts with every enemy unit, resets acted and advances the turn", () => {
		const run = startScenarioRun(battle, "moscow");
		// Put the sides next to each other so the AI attacks.
		run.units = [
			{ id: "m-1", side: "moscow", kind: "infantry", q: 2, r: 2, hp: 10, acted: false },
			{ id: "w-1", side: "west", kind: "infantry", q: 3, r: 2, hp: 10, acted: false }
		];
		const after = scenarioAiTurn(battle, run);
		expect(after.turn).toBe(2);
		expect(after.units.every((unit) => !unit.acted)).toBe(true);
		expect(after.units.find((unit) => unit.id === "m-1")!.hp).toBeLessThan(10);
	});

	it("moves toward the player when far away", () => {
		const run = startScenarioRun(battle, "moscow");
		run.units = [
			{ id: "m-1", side: "moscow", kind: "infantry", q: 1, r: 1, hp: 10, acted: false },
			{ id: "w-1", side: "west", kind: "infantry", q: 6, r: 3, hp: 10, acted: false }
		];
		const before = run.units.find((unit) => unit.id === "w-1")!;
		const after = scenarioAiTurn(battle, run);
		const moved = after.units.find((unit) => unit.id === "w-1")!;
		expect(Math.abs(moved.q - before.q) + Math.abs(moved.r - before.r)).toBeGreaterThan(0);
	});
});

describe("difficulty", () => {
	const attacker = { id: "m-1", side: "moscow", kind: "armour", q: 0, r: 0, hp: 12, acted: false };
	const defender = { id: "w-1", side: "west", kind: "infantry", q: 1, r: 0, hp: 10, acted: false };

	it("gives the player a bonus on easy and the AI one on hard", () => {
		const normal = scenarioAttackDamage(attacker, defender, 0, "normal", "moscow");
		expect(scenarioAttackDamage(attacker, defender, 0, "easy", "moscow")).toBeGreaterThan(normal);
		expect(scenarioAttackDamage(attacker, defender, 0, "hard", "moscow")).toBeLessThan(normal);
	});

	it("the AI's defence bonus on hard softens the player's attack", () => {
		const normal = scenarioAttackDamage(attacker, defender, 0, "normal", "moscow");
		const hard = scenarioAttackDamage(attacker, defender, 0, "hard", "moscow");
		// attack stays 6, but the defender's defence is raised before halving.
		expect(hard).toBeLessThan(normal);
	});

	it("starts a run with the chosen difficulty and falls back to normal", () => {
		expect(startScenarioRun(battle, "moscow", "hard").difficulty).toBe("hard");
		expect(startScenarioRun(battle, "moscow").difficulty).toBe("normal");
		expect(scenarioDifficulty("nonsense").id).toBe("normal");
		for (const option of SCENARIO_DIFFICULTIES) expect(scenarioDifficulty(option.id).id).toBe(option.id);
	});
});

describe("outcome", () => {
	it("is lost without player units and won without enemy units", () => {
		const run = startScenarioRun(battle, "moscow");
		expect(scenarioOutcome({ ...run, units: run.units.filter((unit) => unit.side === "west") })).toBe("lost");
		expect(scenarioOutcome({ ...run, units: run.units.filter((unit) => unit.side === "moscow") })).toBe("won");
		expect(scenarioOutcome(run)).toBe("playing");
	});
});

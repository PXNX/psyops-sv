// src/lib/utils/fleet-replay.test.ts
// The sea-log replay is a pure mapping from logged hits to shells: these
// checks pin the filtering, determinism, layout and the ballistic path so the
// canvas can never drift from the log it is replaying.
import { describe, expect, it } from "@rstest/core";
import { FLEET_REPLAY, buildFleetReplay, fleetShotAt, type FleetReplayShip } from "./fleet-replay.js";

const ships: FleetReplayShip[] = [
	{ id: 1, name: "FNS Vanguard", q: 5, r: 5, stateId: 1, shipClass: "frigate", status: "idle" },
	{ id: 2, name: "SNS Ironclad", q: 6, r: 5, stateId: 2, shipClass: "destroyer", status: "idle" },
	{ id: 3, name: "FNS Meridian", q: 5, r: 6, stateId: 1, shipClass: "carrier", status: "sunk" }
];

const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute));
const fire = (attackerId: number, targetId: number, damage: number, minute: number) => ({
	kind: "fleet_fire",
	createdAt: at(minute),
	data: { attackerId, targetId, damage }
});

describe("fleet replay", () => {
	it("ignores non-fire events, malformed payloads and unknown ships", () => {
		const scene = buildFleetReplay(
			[
				{ kind: "port_built", createdAt: at(1), data: null },
				{ kind: "fleet_fire", createdAt: at(2), data: { attackerId: "x", targetId: 2, damage: 5 } },
				{ kind: "fleet_fire", createdAt: at(3), data: { attackerId: 1, targetId: 99, damage: 5 } },
				{ kind: "fleet_fire", createdAt: at(4), data: { attackerId: 1, targetId: 2, damage: 0 } },
				fire(1, 2, 7, 5)
			],
			ships,
			1
		);
		expect(scene.shots).toHaveLength(1);
		expect(scene.shots[0]!.damage).toBe(7);
	});

	it("keeps only actions involving the viewer's state", () => {
		const unseen = buildFleetReplay([fire(2, 3, 9, 1)], ships, 99);
		expect(unseen.shots).toHaveLength(0);
		expect(unseen.duration).toBe(0);
		// The same hit is visible from both sides of the fight.
		expect(buildFleetReplay([fire(2, 3, 9, 1)], ships, 2).shots).toHaveLength(1);
		expect(buildFleetReplay([fire(2, 3, 9, 1)], ships, 1).shots).toHaveLength(1);
	});

	it("is deterministic and follows the log's order", () => {
		const events = [fire(1, 2, 5, 3), fire(1, 2, 8, 1), fire(3, 2, 2, 2)];
		const a = buildFleetReplay(events, ships, 1);
		const b = buildFleetReplay([...events].reverse(), ships, 1);
		expect(a).toEqual(b);
		expect(a.shots.map((s) => s.start)).toEqual([0, FLEET_REPLAY.shotSeconds, FLEET_REPLAY.shotSeconds * 2]);
	});

	it("lays tokens out inside the frame and separates ships sharing a hex", () => {
		const extra: FleetReplayShip = { id: 4, name: "FNS Second", q: 5, r: 5, stateId: 1, shipClass: "corvette" };
		const scene = buildFleetReplay([fire(1, 2, 5, 1), fire(4, 2, 5, 2), fire(3, 2, 4, 3)], [...ships, extra], 1);
		expect(scene.tokens).toHaveLength(4);
		for (const token of scene.tokens) {
			expect(token.x).toBeGreaterThanOrEqual(0);
			expect(token.x).toBeLessThanOrEqual(1);
			expect(token.y).toBeGreaterThanOrEqual(0);
			expect(token.y).toBeLessThanOrEqual(1);
		}
		const first = scene.tokens.find((t) => t.id === 1)!;
		const second = scene.tokens.find((t) => t.id === 4)!;
		expect(first.x !== second.x || first.y !== second.y).toBe(true);
		expect(scene.hexes).toHaveLength(3);
		expect(scene.tokens.find((t) => t.id === 3)!.side).toBe("own");
		expect(scene.tokens.find((t) => t.id === 2)!.side).toBe("contact");
		expect(scene.tokens.find((t) => t.id === 3)!.sunk).toBe(true);
	});

	it("caps the shot count and ends after the last impact", () => {
		const events = Array.from({ length: 30 }, (_, i) => fire(1, 2, 5, i));
		const scene = buildFleetReplay(events, ships, 1);
		expect(scene.shots).toHaveLength(FLEET_REPLAY.maxShots);
		const last = scene.shots.at(-1)!;
		expect(last.start).toBe((FLEET_REPLAY.maxShots - 1) * FLEET_REPLAY.shotSeconds);
		expect(scene.duration).toBeCloseTo(last.start + last.flight + FLEET_REPLAY.tail, 10);
	});

	it("flies each shell along its ballistic path", () => {
		const scene = buildFleetReplay([fire(1, 2, 9, 1)], ships, 1);
		const shot = scene.shots[0]!;
		expect(fleetShotAt(shot, -0.1)).toBeNull();
		expect(fleetShotAt(shot, shot.start + shot.flight + 0.1)).toBeNull();
		const launch = fleetShotAt(shot, shot.start)!.pos;
		expect(launch.x).toBeCloseTo(shot.from.x, 6);
		expect(launch.y).toBeCloseTo(shot.from.y, 6);
		const impact = fleetShotAt(shot, shot.start + shot.flight)!.pos;
		expect(impact.x).toBeCloseTo(shot.to.x, 6);
		expect(impact.y).toBeCloseTo(shot.to.y, 6);
	});
});

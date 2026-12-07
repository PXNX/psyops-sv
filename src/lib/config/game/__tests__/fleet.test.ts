// Sea zones, hull strength and port blockades: the pure maths the map uses.
import { describe, expect, it } from "@rstest/core";
import {
	HEX_BOUNDS,
	SEA_ZONES,
	forceHullStrength,
	hullStrength,
	portBlockadedByMines,
	seaZoneCentre,
	seaZoneHexes,
	seaZoneIds,
	seaZoneName,
	seaZoneOf
} from "../fleet.config";
import { AIRCRAFT } from "../aircraft.config";
import { airCombatStrength } from "../range.config";

describe("sea zones", () => {
	it("covers every hex of the theatre exactly once", () => {
		const ids = new Set(seaZoneIds());
		expect(ids.size).toBe(SEA_ZONES.cols * SEA_ZONES.rows);
		for (let q = HEX_BOUNDS.minQ; q <= HEX_BOUNDS.maxQ; q++) {
			for (let r = HEX_BOUNDS.minR; r <= HEX_BOUNDS.maxR; r++) expect(ids.has(seaZoneOf({ q, r }))).toBe(true);
		}
		const total = seaZoneIds().reduce((sum, id) => sum + seaZoneHexes(id).length, 0);
		const expected = (HEX_BOUNDS.maxQ - HEX_BOUNDS.minQ + 1) * (HEX_BOUNDS.maxR - HEX_BOUNDS.minR + 1);
		expect(total).toBe(expected);
	});

	it("keeps each zone's hexes inside its own zone", () => {
		for (const id of seaZoneIds()) {
			for (const h of seaZoneHexes(id)) expect(seaZoneOf(h)).toBe(id);
		}
	});

	it("names every zone uniquely", () => {
		const names = seaZoneIds().map((id) => seaZoneName(id));
		expect(new Set(names).size).toBe(names.length);
		expect(names.every((n) => n !== "")).toBe(true);
	});

	it("puts the centre inside the zone", () => {
		for (const id of seaZoneIds()) expect(seaZoneOf(seaZoneCentre(id))).toBe(id);
	});
});

describe("hull strength", () => {
	it("scales with remaining health", () => {
		expect(hullStrength("frigate", 100)).toBeGreaterThan(hullStrength("frigate", 40));
		expect(hullStrength("frigate", 0)).toBeGreaterThan(0); // firepower still counts
	});

	it("rates a carrier above a corvette", () => {
		expect(hullStrength("carrier")).toBeGreaterThan(hullStrength("corvette"));
	});

	it("sums a force and ignores unknown classes", () => {
		const force = forceHullStrength([
			{ shipClass: "frigate", health: 100 },
			{ shipClass: "corvette", health: 50 },
			{ shipClass: "not_a_ship", health: 100 }
		]);
		expect(force).toBe(hullStrength("frigate", 100) + hullStrength("corvette", 50));
	});
});

describe("port blockade", () => {
	const port = { q: 10, r: 10, stateId: 1 };
	it("is blockaded by a hostile mine on or next to it", () => {
		expect(portBlockadedByMines(port, [{ q: 11, r: 10, stateId: 2 }], [1])).toBe(true);
	});
	it("ignores own and allied mines", () => {
		expect(portBlockadedByMines(port, [{ q: 10, r: 10, stateId: 1 }], [1])).toBe(false);
		expect(portBlockadedByMines(port, [{ q: 10, r: 11, stateId: 3 }], [1, 3])).toBe(false);
	});
	it("ignores mines further away", () => {
		expect(portBlockadedByMines(port, [{ q: 13, r: 10, stateId: 2 }], [1])).toBe(false);
	});
});

describe("air combat strength", () => {
	const base = { q: 10, r: 10 };
	it("is zero out of range", () => {
		const far = { q: 10 + AIRCRAFT.fighterjet.rangeHexes + 1, r: 10 };
		expect(airCombatStrength("fighterjet", 100, 100, base, far)).toBe(0);
	});
	it("scales with health and fuel", () => {
		const target = { q: 11, r: 10 };
		const full = airCombatStrength("fighterjet", 100, 100, base, target);
		expect(full).toBeGreaterThan(airCombatStrength("fighterjet", 50, 100, base, target));
		expect(full).toBeGreaterThan(airCombatStrength("fighterjet", 100, 20, base, target));
		expect(airCombatStrength("fighterjet", 0, 100, base, target)).toBe(0);
		expect(airCombatStrength("fighterjet", 100, 0, base, target)).toBe(0);
	});
	it("without a known base it still projects strength", () => {
		expect(airCombatStrength("bomber", 100, 100, null, { q: 0, r: 0 })).toBeGreaterThan(0);
	});
});

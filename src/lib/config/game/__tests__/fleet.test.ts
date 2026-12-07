// Sea zones, hull strength and port blockades: the pure maths the map uses.
import { describe, expect, it } from "@rstest/core";
import {
	HEX_BOUNDS,
	SEA_ZONES,
	AIRSPACE,
	SHIP_RANKS,
	SHIP_VETERANCY,
	SHIP_XP_CAP,
	aggregateShipRank,
	airspaceSectorCentre,
	airspaceSectorHexes,
	airspaceSectorIds,
	airspaceSectorOf,
	classifyCoastRings,
	coastRingsFromPath,
	forceHullStrength,
	gainShipExperience,
	hullStrength,
	inInlandWater,
	isAirspaceSectorId,
	isSeaZoneId,
	nextShipRank,
	portBlockadedByMines,
	seaZoneCentre,
	seaZoneHexes,
	seaZoneIds,
	seaZoneName,
	seaZoneOf,
	shipRank,
	shipRankMix,
	shipRankProgress,
	shipXpAward,
	toggleSector,
	FLEET_DOCTRINES,
	FLEET_DOCTRINE_IDS,
	FLAGSHIP,
	DEFAULT_FLEET_DOCTRINE,
	DOCTRINE_FIT_BONUS,
	doctrineFit,
	doctrineModifiers,
	fleetDoctrine,
	flagshipBonus
} from "../fleet.config";
import { isCoastal } from "../naval.config";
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

	it("recognises only real zone ids", () => {
		expect(isSeaZoneId("SZ-A1")).toBe(true);
		expect(isSeaZoneId("SZ-Z9")).toBe(false);
		expect(isSeaZoneId("LR-A1")).toBe(false);
	});
});

describe("airspace sectors", () => {
	it("covers every hex of the theatre exactly once", () => {
		const ids = new Set(airspaceSectorIds());
		expect(ids.size).toBe(AIRSPACE.cols * AIRSPACE.rows);
		const expected = (HEX_BOUNDS.maxQ - HEX_BOUNDS.minQ + 1) * (HEX_BOUNDS.maxR - HEX_BOUNDS.minR + 1);
		const total = [...ids].reduce((sum, id) => sum + airspaceSectorHexes(id).length, 0);
		expect(total).toBe(expected);
	});

	it("keeps each sector's hexes inside its own sector", () => {
		for (const id of airspaceSectorIds()) {
			for (const h of airspaceSectorHexes(id)) expect(airspaceSectorOf(h)).toBe(id);
		}
	});

	it("puts the centre inside the sector", () => {
		for (const id of airspaceSectorIds()) expect(airspaceSectorOf(airspaceSectorCentre(id))).toBe(id);
	});

	it("recognises only real sector ids", () => {
		expect(isAirspaceSectorId("LR-A1")).toBe(true);
		expect(isAirspaceSectorId("LR-H16")).toBe(true);
		expect(isAirspaceSectorId("LR-Z99")).toBe(false);
		expect(isAirspaceSectorId("SZ-A1")).toBe(false);
	});

	it("toggles a sector in an assignment set", () => {
		expect(toggleSector([], "SZ-A1")).toEqual(["SZ-A1"]);
		expect(toggleSector(["SZ-A1", "SZ-B2"], "SZ-A1")).toEqual(["SZ-B2"]);
		expect(toggleSector(["SZ-B2"], "SZ-B2")).toEqual([]);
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

describe("ship crew veterancy", () => {
	it("moves up the rank ladder at its thresholds", () => {
		expect(shipRank(0).id).toBe("green");
		expect(shipRank(SHIP_RANKS[1]!.minXp - 1).id).toBe("green");
		expect(shipRank(SHIP_RANKS[1]!.minXp).id).toBe("seasoned");
		expect(shipRank(SHIP_RANKS[2]!.minXp).id).toBe("veteran");
		expect(shipRank(SHIP_RANKS[3]!.minXp).id).toBe("elite");
		expect(shipRank(SHIP_RANKS[4]!.minXp).id).toBe("crack");
		expect(shipRank(SHIP_XP_CAP).id).toBe("crack");
		expect(shipRank(-50).id).toBe("green");
	});

	it("ladders monotonically: more XP never lowers the rank or its bonuses", () => {
		let previous = shipRank(0);
		for (let xp = 0; xp <= SHIP_XP_CAP; xp += 25) {
			const rank = shipRank(xp);
			expect(rank.minXp).toBeGreaterThanOrEqual(previous.minXp);
			expect(rank.damage).toBeGreaterThanOrEqual(previous.damage);
			expect(rank.defence).toBeGreaterThanOrEqual(previous.defence);
			expect(rank.repairSpeed).toBeGreaterThanOrEqual(previous.repairSpeed);
			previous = rank;
		}
	});

	it("reports progress to the next rank and stops at the top", () => {
		const start = shipRankProgress(0);
		expect(start.rank.id).toBe("green");
		expect(start.next?.id).toBe("seasoned");
		expect(start.into).toBe(0);
		expect(start.percent).toBe(0);

		const halfway = shipRankProgress(SHIP_RANKS[1]!.minXp / 2);
		expect(halfway.into).toBe(SHIP_RANKS[1]!.minXp / 2);
		expect(halfway.needed).toBe(SHIP_RANKS[1]!.minXp);
		expect(halfway.percent).toBeCloseTo(50, 5);

		const top = shipRankProgress(SHIP_XP_CAP);
		expect(top.next).toBeNull();
		expect(top.percent).toBe(100);
		expect(nextShipRank(SHIP_XP_CAP)).toBeNull();
		expect(nextShipRank(0)?.id).toBe("seasoned");
	});

	it("awards XP by event and caps it", () => {
		expect(shipXpAward("kill")).toBeGreaterThan(0);
		expect(shipXpAward("damage_dealt", 10)).toBeGreaterThan(0);
		expect(shipXpAward("damage_dealt", 10_000)).toBe(SHIP_VETERANCY.maxDamageDealt);
		expect(shipXpAward("damage_taken", 0)).toBe(0);
		expect(shipXpAward("mission_success")).toBeGreaterThan(shipXpAward("mission_failure"));
		expect(shipXpAward("minesweeping")).toBe(SHIP_VETERANCY.minesweeping);
		expect(shipXpAward("minesweeping")).toBeGreaterThan(shipXpAward("minelaying"));
		expect(gainShipExperience(SHIP_XP_CAP - 1, 100)).toBe(SHIP_XP_CAP);
		expect(gainShipExperience(10, -5)).toBe(10);
		expect(gainShipExperience(10, 5)).toBe(15);
	});

	it("aggregates a group's rank and mix", () => {
		const empty = aggregateShipRank([]);
		expect(empty.total).toBe(0);
		expect(empty.rank.id).toBe("green");

		const group = aggregateShipRank([0, SHIP_RANKS[2]!.minXp, SHIP_RANKS[2]!.minXp, SHIP_XP_CAP]);
		expect(group.total).toBe(4);
		expect(group.counts.green).toBe(1);
		expect(group.counts.veteran).toBe(2);
		expect(group.counts.crack).toBe(1);
		expect(shipRankMix(group)).toContain("2 Veteran");
		expect(shipRankMix(group)).toContain("1 Crack");
		expect(shipRankMix(empty)).toBe("");

		// The aggregate rank follows the average, not the best ship.
		expect(aggregateShipRank([0, 0, 0, 100]).rank.id).toBe("green");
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

describe("coast rings", () => {
	// A mainland outline with a lake hole inside it, an island in that lake,
	// and a separate island off the coast.
	const mainland = [
		{ x: 0, y: 0 },
		{ x: 20, y: 0 },
		{ x: 20, y: 20 },
		{ x: 0, y: 20 }
	];
	const lake = [
		{ x: 6, y: 6 },
		{ x: 12, y: 6 },
		{ x: 12, y: 12 },
		{ x: 6, y: 12 }
	];
	const lakeIsland = [
		{ x: 8, y: 8 },
		{ x: 10, y: 8 },
		{ x: 10, y: 10 },
		{ x: 8, y: 10 }
	];
	const seaIsland = [
		{ x: 30, y: 0 },
		{ x: 32, y: 0 },
		{ x: 32, y: 2 },
		{ x: 30, y: 2 }
	];

	it("treats a ring contained in the outline as inland water, not coast", () => {
		const { sea, inland } = classifyCoastRings([mainland, lake]);
		expect(sea).toEqual([mainland]);
		expect(inland).toEqual([lake]);
	});

	it("keeps separate outlines and sea islands as coast", () => {
		const { sea, inland } = classifyCoastRings([mainland, lake, seaIsland]);
		expect(sea).toContainEqual(mainland);
		expect(sea).toContainEqual(seaIsland);
		expect(inland).toEqual([lake]);
	});

	it("does not count an island in a lake as sea coast", () => {
		const { sea, inland } = classifyCoastRings([mainland, lake, lakeIsland]);
		expect(sea).toEqual([mainland]);
		expect(inland).toEqual([lake]);
	});

	it("recognises lake water by point", () => {
		const { inland } = classifyCoastRings([mainland, lake]);
		expect(inInlandWater({ x: 9, y: 9 }, inland)).toBe(true);
		expect(inInlandWater({ x: 18, y: 18 }, inland)).toBe(false);
	});

	it("parses a region path: a lake subpath is not coast", () => {
		const { sea, inland } = coastRingsFromPath("M0 0L20 0L20 20L0 20ZM6 6L12 6L12 12L6 12Z");
		expect(sea.length).toBe(1);
		expect(inland.length).toBe(1);
		expect(inInlandWater({ x: 9, y: 9 }, inland)).toBe(true);
	});

	it("leaves a plain coast with no inland water", () => {
		const { rings, sea, inland } = coastRingsFromPath("M0 0L20 0L20 20L0 20Z");
		expect(rings).toBe(1);
		expect(sea.length).toBe(1);
		expect(inland).toEqual([]);
	});
});

describe("coastal regions", () => {
	it("does not count a lake shore as coastal", () => {
		expect(isCoastal({ id: 1, terrain: "lake" })).toBe(false);
		expect(isCoastal({ id: 1, terrain: "lakes" })).toBe(false);
	});
	it("counts a sea coast as coastal", () => {
		expect(isCoastal({ id: 1, terrain: "shore" })).toBe(true);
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

describe("fleet doctrines", () => {
	it("defines every doctrine consistently", () => {
		expect(FLEET_DOCTRINE_IDS.length).toBeGreaterThanOrEqual(4);
		for (const id of FLEET_DOCTRINE_IDS) {
			const doctrine = FLEET_DOCTRINES[id];
			expect(doctrine.id).toBe(id);
			expect(doctrine.label.length).toBeGreaterThan(0);
			expect(doctrine.favoured.length).toBeGreaterThan(0);
			expect(doctrine.damage).toBeGreaterThan(0);
			expect(doctrine.defence).toBeGreaterThan(0);
			expect(doctrine.repair).toBeGreaterThan(0);
		}
	});

	it("falls back to the default for unknown ids", () => {
		expect(fleetDoctrine(null).id).toBe(DEFAULT_FLEET_DOCTRINE);
		expect(fleetDoctrine("nonsense").id).toBe(DEFAULT_FLEET_DOCTRINE);
		expect(fleetDoctrine("wolfpack").id).toBe("wolfpack");
	});

	it("measures how much of a fleet fits the doctrine", () => {
		const gunline = FLEET_DOCTRINES.gunline;
		expect(doctrineFit(gunline, [])).toBe(0);
		expect(doctrineFit(gunline, ["carrier", "support_ship"])).toBe(0.5);
		expect(doctrineFit(gunline, ["carrier", "helipad"])).toBe(1);
		const wolfpack = FLEET_DOCTRINES.wolfpack;
		expect(doctrineFit(wolfpack, ["torpedo_sub", "vls_sub"])).toBe(1);
	});

	it("adds a fit bonus on top of the doctrine's base values", () => {
		const capital = doctrineModifiers("gunline", ["carrier"]);
		const mixed = doctrineModifiers("gunline", ["carrier", "support_ship"]);
		const none = doctrineModifiers("gunline", []);
		expect(none.damage).toBeCloseTo(FLEET_DOCTRINES.gunline.damage, 10);
		expect(capital.damage).toBeCloseTo(FLEET_DOCTRINES.gunline.damage * (1 + DOCTRINE_FIT_BONUS), 10);
		expect(mixed.damage).toBeGreaterThan(none.damage);
		expect(mixed.damage).toBeLessThan(capital.damage);
	});

	it("keeps the doctrines distinct: punch, staying power and repair", () => {
		const wolf = doctrineModifiers("wolfpack", ["torpedo_sub"]);
		const screen = doctrineModifiers("carrier_screen", ["support_ship"]);
		const guard = doctrineModifiers("coastal_guard", ["support_ship"]);
		expect(wolf.damage).toBeGreaterThan(screen.damage);
		expect(wolf.defence).toBeLessThan(screen.defence);
		expect(screen.defence).toBeGreaterThan(1);
		expect(guard.repair).toBeGreaterThan(screen.repair);
		expect(doctrineModifiers(undefined, []).damage).toBeCloseTo(FLEET_DOCTRINES.gunline.damage, 10);
	});
});

describe("flagship", () => {
	it("passes half the flagship crew's edge to the fleet", () => {
		const green = flagshipBonus(SHIP_RANKS[0]!.minXp);
		expect(green.damage).toBe(1);
		expect(green.defence).toBeCloseTo(1 + FLAGSHIP.cohesion, 10);
		const crack = flagshipBonus(SHIP_RANKS[4]!.minXp);
		expect(crack.damage).toBeCloseTo(1 + (SHIP_RANKS[4]!.damage - 1) * FLAGSHIP.crewShare, 10);
		expect(crack.defence).toBeCloseTo(1 + (SHIP_RANKS[4]!.defence - 1) * FLAGSHIP.crewShare + FLAGSHIP.cohesion, 10);
	});

	it("grows with the flagship's experience", () => {
		const bonuses = SHIP_RANKS.map((rank) => flagshipBonus(rank.minXp));
		for (let i = 1; i < bonuses.length; i++) {
			expect(bonuses[i]!.damage).toBeGreaterThanOrEqual(bonuses[i - 1]!.damage);
			expect(bonuses[i]!.defence).toBeGreaterThanOrEqual(bonuses[i - 1]!.defence);
		}
		expect(bonuses.at(-1)!.damage).toBeGreaterThan(bonuses[0]!.damage);
		expect(bonuses.at(-1)!.defence).toBeGreaterThan(bonuses[0]!.defence);
	});
});

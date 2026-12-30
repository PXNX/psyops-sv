import { describe, expect, it } from "@rstest/core";
import {
	buildBattleMapModel,
	buildEnvironment,
	buildFootprint,
	buildRivers,
	buildRoadNetwork,
	buildTerrainGrid,
	buildTurnLog,
	catalogFor,
	clipPolygonHalfPlane,
	combatResultFor,
	footprintComposition,
	geoJsonPolygonRings,
	globeMarkers,
	latestCombatResult,
	NATIONS,
	orthographic,
	parseScenario,
	polygonArea,
	projectLocal,
	rotateGlobe,
	routeAlongRoads,
	scenarioUnitFrom,
	serializeScenario,
	turnState,
	unprojectLocal,
	type BattleMapInput,
	type TacticalGeography
} from "../index";
import { circlePolygon, type Pt } from "../geo";

const geo: TacticalGeography = {
	battleId: 7,
	regionId: 42,
	regionName: "Testland",
	center: { lat: 54.5, lon: 22.3 },
	radiusKm: 60,
	terrain: "forest",
	infrastructure: 3,
	fortifications: 2,
	airbase: 1,
	radar: 1,
	neighbors: [
		{
			id: 1,
			name: "Northia",
			lat: 55.2,
			lon: 22.7,
			distanceKm: 68,
			terrain: "plains",
			infrastructure: 3,
			airbase: 1,
			radar: 0
		},
		{
			id: 2,
			name: "Eastmark",
			lat: 54.4,
			lon: 23.4,
			distanceKm: 72,
			terrain: "hills",
			infrastructure: 1,
			airbase: 0,
			radar: 1
		},
		{
			id: 3,
			name: "Southvale",
			lat: 53.7,
			lon: 21.8,
			distanceKm: 88,
			terrain: "urban",
			infrastructure: 4,
			airbase: 0,
			radar: 0
		}
	]
};

const battleInput = (): BattleMapInput => ({
	battle: {
		id: 7,
		regionId: 42,
		terrain: "forest",
		phase: "active",
		status: "ongoing",
		startedAt: "2026-12-29T08:00:00Z",
		fortification: 2,
		fortificationReduction: 4
	},
	attacker: {
		name: "Redland",
		formations: [
			{
				key: "g:1",
				name: "1st Tank Battalion",
				kind: "division",
				commander: "Col. Orlov",
				strength: 140,
				maxStrength: 200,
				organization: 72,
				combatWidth: 8,
				isEngaged: true,
				units: [
					{ unitType: "armor", strength: 60, maxStrength: 100, organization: 70, attack: 50, defense: 40 },
					{ unitType: "armor", strength: 80, maxStrength: 100, organization: 74, attack: 50, defense: 40 }
				]
			}
		],
		units: []
	},
	defender: {
		name: "Blueland",
		formations: [
			{
				key: "u:2",
				name: "2nd Infantry Battalion",
				kind: null,
				strength: 80,
				maxStrength: 100,
				organization: 90,
				combatWidth: 2,
				isEngaged: true,
				units: [{ unitType: "infantry", strength: 80, maxStrength: 100, organization: 90, attack: 15, defense: 20 }]
			}
		],
		units: []
	},
	rounds: [
		{
			number: 2,
			attackerDamage: 12,
			defenderDamage: 5,
			attackersEngaged: 2,
			defendersEngaged: 1,
			at: "2026-12-29T10:00:00Z"
		},
		{
			number: 1,
			attackerDamage: 8,
			defenderDamage: 6,
			attackersEngaged: 2,
			defendersEngaged: 1,
			at: "2026-12-29T09:00:00Z"
		}
	],
	conditions: { weather: "clear", night: false, cover: "forest" },
	geography: geo
});

describe("projection", () => {
	it("round-trips local coordinates", () => {
		const p = { x: 12.5, y: -7.25 };
		const ll = unprojectLocal(geo.center, p);
		const back = projectLocal(geo.center, ll);
		expect(back.x).toBeCloseTo(p.x, 6);
		expect(back.y).toBeCloseTo(p.y, 6);
	});

	it("shows the centre of the globe and hides the antipode", () => {
		expect(orthographic(geo.center.lat, geo.center.lon, geo.center, 200)).toMatchObject({ x: 0, y: 0, visible: true });
		const back = orthographic(-geo.center.lat, geo.center.lon + 180, geo.center, 200);
		expect(back.visible).toBe(false);
	});

	it("rotates the globe centre by screen drag", () => {
		const moved = rotateGlobe(geo.center, 100, -50, 200);
		expect(moved.lon).toBeLessThan(geo.center.lon);
		expect(moved.lat).toBeLessThan(geo.center.lat);
	});
});

describe("rivers and footprints", () => {
	it("clips a footprint along a river and keeps the unit side", () => {
		const rivers = [
			{
				id: 1,
				points: [
					{ x: 0, y: -20 },
					{ x: 0, y: 20 }
				] as Pt[],
				widthKm: 0.5
			}
		];
		const position = { x: -2, y: 0 };
		const full = buildFootprint({
			position,
			posture: "defend",
			facing: { x: 1, y: 0 },
			combatWidth: 4,
			strength: 100,
			rivers: []
		});
		const clipped = buildFootprint({
			position,
			posture: "defend",
			facing: { x: 1, y: 0 },
			combatWidth: 4,
			strength: 100,
			rivers
		});
		expect(clipped.clippedByRiver).toBe(true);
		expect(clipped.riverId).toBe(1);
		expect(clipped.areaKm2).toBeLessThan(full.areaKm2);
		for (const p of clipped.polygon) expect(p.x).toBeLessThanOrEqual(1e-6);
	});

	it("stretches a March footprint along the road route", () => {
		const route: Pt[] = [
			{ x: -20, y: 0 },
			{ x: 0, y: 2 },
			{ x: 20, y: 5 }
		];
		const march = buildFootprint({
			position: route[0]!,
			posture: "march",
			facing: { x: 1, y: 0 },
			combatWidth: 4,
			strength: 100,
			route,
			rivers: []
		});
		const defend = buildFootprint({
			position: route[0]!,
			posture: "defend",
			facing: { x: 1, y: 0 },
			combatWidth: 4,
			strength: 100,
			rivers: []
		});
		expect(march.spread.widthKm).toBeGreaterThan(40);
		expect(march.spread.heightKm).toBeLessThan(march.spread.widthKm);
		expect(march.areaKm2).toBeGreaterThan(defend.areaKm2 * 1.2);
		expect(march.routeKm).toBeGreaterThan(40);
	});

	it("gives each posture a distinct shape", () => {
		const base = { position: { x: 0, y: 0 }, facing: { x: 1, y: 0 }, combatWidth: 4, strength: 100, rivers: [] };
		const attack = buildFootprint({ ...base, posture: "attack" });
		const defend = buildFootprint({ ...base, posture: "defend" });
		const screen = buildFootprint({ ...base, posture: "screen" });
		const reserve = buildFootprint({ ...base, posture: "reserve" });
		expect(attack.areaKm2).toBeGreaterThan(defend.areaKm2);
		expect(reserve.areaKm2).toBeLessThan(defend.areaKm2);
		expect(screen.spread.heightKm).toBeGreaterThan(screen.spread.widthKm * 2);
		// Attack reaches forward towards the facing.
		const maxX = Math.max(...attack.polygon.map((p) => p.x));
		const minX = Math.min(...attack.polygon.map((p) => p.x));
		expect(maxX).toBeGreaterThan(Math.abs(minX) * 1.5);
	});

	it("clips a polygon against a half-plane", () => {
		const square = [
			{ x: -5, y: -5 },
			{ x: 5, y: -5 },
			{ x: 5, y: 5 },
			{ x: -5, y: 5 }
		];
		const clipped = clipPolygonHalfPlane(square, { x: 0, y: -10 }, { x: 0, y: 10 }, { x: -1, y: 0 });
		expect(polygonArea(clipped)).toBeCloseTo(50, 5);
		expect(clipped.every((p) => p.x <= 1e-9)).toBe(true);
	});
});

describe("roads and terrain", () => {
	it("builds the same network and routes along roads", () => {
		const a = buildRoadNetwork(geo);
		const b = buildRoadNetwork(geo);
		expect(a.edges.map((e) => e.id)).toEqual(b.edges.map((e) => e.id));
		const from = { x: -18, y: 4 };
		const to = { x: 22, y: -6 };
		const route = routeAlongRoads(a, from, to);
		expect(route.points[0]).toEqual(from);
		expect(route.points[route.points.length - 1]).toEqual(to);
		expect(route.via.length).toBeGreaterThan(0);
		expect(route.km).toBeGreaterThan(Math.hypot(to.x - from.x, to.y - from.y));
	});

	it("generates deterministic terrain with a full composition", () => {
		const gridA = buildTerrainGrid(geo, geo.neighbors);
		const gridB = buildTerrainGrid(geo, geo.neighbors);
		expect(gridA.cells.map((c) => c.cls)).toEqual(gridB.cells.map((c) => c.cls));
		expect(gridA.cells.length).toBe(64 * 44);
		const poly = circlePolygon({ x: 0, y: 0 }, 8, 24);
		const comp = footprintComposition(gridA, poly);
		expect(comp.shares.reduce((s, c) => s + c.share, 0)).toBeCloseTo(1, 6);
		expect(comp.dominantShare).toBeGreaterThan(0);
		expect(buildRivers(geo).length).toBe(2);
	});
});

describe("battle map model", () => {
	it("places formations, builds footprints and objectives", () => {
		const env = buildEnvironment(geo);
		const model = buildBattleMapModel(battleInput(), env);
		expect(model.units).toHaveLength(2);
		const tank = model.units.find((u) => u.side === "attacker")!;
		const inf = model.units.find((u) => u.side === "defender")!;
		expect(tank.posture).toBe("attack");
		expect(inf.posture).toBe("defend");
		expect(tank.tags).toContain("ADV");
		expect(tank.footprint.areaKm2).toBeGreaterThan(0);
		expect(model.objectives.some((o) => o.kind === "city")).toBe(true);
		expect(model.ground.attacker + model.ground.defender + model.ground.neutral).toBe(100);
		expect(model.vp.attacker).toBeGreaterThanOrEqual(0);
	});

	it("routes a March order along the road network", () => {
		const env = buildEnvironment(geo);
		const input = battleInput();
		const model = buildBattleMapModel(input, env, {
			postures: { "g:1": "march" },
			marches: { "g:1": { x: 25, y: -8 } }
		});
		const tank = model.units.find((u) => u.key === "g:1")!;
		expect(tank.posture).toBe("march");
		expect(tank.tags).toContain("MAR");
		expect(tank.footprint.routeKm).toBeGreaterThan(20);
		expect(tank.marchTarget).toEqual({ x: 25, y: -8 });
	});

	it("supports scenario units and save/load round-trip", () => {
		const env = buildEnvironment(geo);
		const catalog = catalogFor("Germany");
		expect(catalog.length).toBeGreaterThan(3);
		const su = scenarioUnitFrom(catalog[0]!, "defender", 1);
		const model = buildBattleMapModel(battleInput(), env, { scenarioUnits: [su] });
		expect(model.units).toHaveLength(3);
		expect(model.units.find((u) => u.key === su.key)?.scenario).toBe(true);

		const json = serializeScenario({
			battleId: 7,
			regionId: 42,
			postures: { "g:1": "march" },
			marches: { "g:1": { x: 25.125, y: -8.5 } },
			sceneOrders: {},
			scenarioUnits: [su]
		});
		const parsed = parseScenario(json);
		expect(parsed?.postures["g:1"]).toBe("march");
		expect(parsed?.marches["g:1"]).toEqual({ x: 25.13, y: -8.5 });
		expect(parsed?.scenarioUnits[0]?.name).toBe(su.name);
		expect(parseScenario("not json")).toBeNull();
	});
});

describe("GeoJSON region extraction and scenario catalogue", () => {
	it("normalises Polygon and MultiPolygon geometries to rings", () => {
		const ring = [
			[0, 0],
			[1, 0],
			[1, 1],
			[0, 0]
		];
		const polygon = geoJsonPolygonRings({ type: "Polygon", coordinates: [ring] });
		expect(polygon).toHaveLength(1);
		expect(polygon[0]).toEqual(ring);
		const multi = geoJsonPolygonRings({ type: "MultiPolygon", coordinates: [[ring], [ring, ring]] });
		expect(multi).toHaveLength(3);
		expect(geoJsonPolygonRings({ type: "Point", coordinates: [0, 0] })).toEqual([]);
		expect(geoJsonPolygonRings(undefined)).toEqual([]);
	});

	it("offers a non-empty catalogue for every nation", () => {
		expect(NATIONS.length).toBeGreaterThanOrEqual(8);
		for (const nation of NATIONS) {
			const list = catalogFor(nation);
			expect(list.length).toBeGreaterThan(0);
			expect(list.every((u) => u.nation === nation && u.points > 0 && u.echelon)).toBe(true);
		}
	});

	it("rejects malformed scenario entries instead of importing them", () => {
		const parsed = parseScenario(
			JSON.stringify({
				version: 1,
				regionId: 1,
				battleId: 2,
				postures: { a: "dance", b: "defend" },
				marches: { a: [1, 2], b: ["x", 2] },
				sceneOrders: { a: "nap", b: "hunt" },
				scenarioUnits: [
					{ key: "s:1", side: "attacker", name: "Good", unitType: "armor", echelon: "XX", points: 200 },
					{ key: "s:2", side: "wrong", name: "Bad" },
					{ key: "s:3", side: "defender" }
				]
			})
		);
		expect(parsed).not.toBeNull();
		expect(parsed?.postures).toEqual({ b: "defend" });
		expect(parsed?.marches).toEqual({ a: { x: 1, y: 2 } });
		expect(parsed?.sceneOrders).toEqual({ b: "hunt" });
		expect(parsed?.scenarioUnits).toHaveLength(1);
		expect(parsed?.scenarioUnits[0]?.name).toBe("Good");
	});
});

describe("globe markers and turn state", () => {
	it("derives markers for every unit and a bounded turn state", () => {
		const env = buildEnvironment(geo);
		const model = buildBattleMapModel(battleInput(), env);
		const markers = globeMarkers(model, model.units[0]!.key);
		expect(markers.filter((m) => m.kind === "unit")).toHaveLength(model.units.length);
		expect(markers.some((m) => m.selected)).toBe(true);
		expect(markers.every((m) => Number.isFinite(m.lat) && Number.isFinite(m.lon))).toBe(true);
		const turn = turnState(battleInput());
		expect(turn.turn).toBe(3);
		expect(turn.roundCount).toBe(2);
		expect(turn.phaseLabel).toBe("Resolve pulse");
	});
});

describe("turn log and combat results", () => {
	it("sorts rounds and writes a combat result", () => {
		const input = battleInput();
		const latest = latestCombatResult(input)!;
		expect(latest.round).toBe(2);
		expect(latest.lines.join(" ")).toContain("Redland");
		const first = combatResultFor(input, input.rounds[1]!);
		expect(first.round).toBe(1);
		expect(first.lines[0]).toContain("engaged 2 units");
		const log = buildTurnLog(input);
		expect(log.some((e) => e.tag === "T2.4 combat")).toBe(true);
		expect(log.some((e) => e.text.includes("Turn 2 WEGO complete"))).toBe(true);
	});
});

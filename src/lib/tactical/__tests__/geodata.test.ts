import { describe, expect, it } from "@rstest/core";
import {
	attributionLines,
	buildSectorFromOverpass,
	finalizeSector,
	parseBakedSector,
	SECTOR_ATTRIBUTION_OSM,
	SECTOR_GRID_COLS,
	SECTOR_GRID_ROWS,
	sectorChecksum,
	sectorContours,
	sectorRoadNetwork,
	sectorRivers,
	sectorSettlements,
	sectorTerrainGrid,
	verifySectorChecksum,
	type BakedSector,
	type SectorPolygon,
	type SectorRiver,
	type SectorRoad
} from "../geodata";
import { buildEnvironment } from "../battle-map";
import { polygonArea, unprojectLocal } from "../geo";
import { routeAlongRoads } from "../roads";
import { cellAt } from "../terrain";
import type { TacticalGeography } from "../types";

const CENTER = { lat: 54.5, lon: 22.3 };
const ll = (x: number, y: number) => unprojectLocal(CENTER, { x, y });
const geom = (points: [number, number][]) => points.map(([x, y]) => ll(x, y));

function makeOverpassFixture() {
	return {
		elements: [
			{ type: "node", id: 1, ...ll(0, 0), tags: { place: "city", name: "Testburg" } },
			{ type: "node", id: 2, ...ll(-15, 0), tags: { place: "town", name: "Smallton" } },
			{ type: "node", id: 3, ...ll(5, 5), tags: { place: "hamlet", name: "Hamlet" } },
			{ type: "node", id: 4, ...ll(0, 70), tags: { place: "village", name: "Outside" } },
			{ type: "node", id: 5, ...ll(3, 3), tags: { place: "town" } },
			{ type: "node", id: 100, ...ll(-25, -10) },
			{
				type: "way",
				id: 10,
				geometry: geom([
					[-30, -5],
					[0, 0]
				]),
				tags: { highway: "motorway", ref: "M1", bridge: "yes" }
			},
			{
				type: "way",
				id: 11,
				geometry: geom([
					[0, 0],
					[20, 15]
				]),
				tags: { highway: "primary", ref: "A2" }
			},
			{
				type: "way",
				id: 12,
				nodes: [1, 100],
				tags: { highway: "secondary" }
			},
			{
				type: "way",
				id: 13,
				geometry: geom([
					[-80, 10],
					[80, 10]
				]),
				tags: { highway: "tertiary", ref: "T3" }
			},
			{
				type: "way",
				id: 14,
				geometry: geom([
					[0, 0],
					[30, 5]
				]),
				tags: { highway: "motorway", ref: "M1" }
			},
			{
				type: "way",
				id: 15,
				geometry: geom([
					[-10, -10],
					[-5, -10]
				]),
				tags: { highway: "residential" }
			},
			{
				type: "way",
				id: 20,
				geometry: geom([
					[-40, -20],
					[0, -10],
					[40, -25]
				]),
				tags: { waterway: "river", name: "Test River" }
			},
			{
				type: "way",
				id: 21,
				geometry: geom([
					[30, 25],
					[40, 30]
				]),
				tags: { waterway: "canal", name: "Test Canal" }
			},
			{
				type: "way",
				id: 30,
				geometry: geom([
					[10, -25],
					[22, -25],
					[22, -15],
					[10, -15],
					[10, -25]
				]),
				tags: { natural: "water" }
			},
			{
				type: "way",
				id: 31,
				geometry: geom([
					[-20, 5],
					[-8, 5],
					[-8, 12],
					[-20, 12],
					[-20, 5]
				]),
				tags: { landuse: "residential" }
			},
			{
				type: "way",
				id: 40,
				geometry: geom([
					[50, -20],
					[70, -20],
					[70, 5],
					[50, 5],
					[50, -20]
				]),
				tags: { natural: "water" }
			},
			{
				type: "way",
				id: 41,
				geometry: geom([
					[-35, 20],
					[-25, 20],
					[-25, 28],
					[-35, 28],
					[-35, 20]
				]),
				tags: {}
			},
			{
				type: "relation",
				id: 50,
				tags: { type: "multipolygon", natural: "water" },
				members: [{ type: "way", ref: 41, role: "outer" }]
			}
		]
	};
}

const OPTS = { regionId: 42, center: CENTER, name: "Testland Sector" };

const geo: TacticalGeography = {
	battleId: 7,
	regionId: 47,
	regionName: "Testland",
	center: CENTER,
	radiusKm: 60,
	terrain: "forest",
	infrastructure: 3,
	fortifications: 2,
	airbase: 1,
	radar: 1,
	neighbors: []
};

const minimalRaw = () => ({
	version: 1,
	regionId: 7,
	center: { lat: 50, lon: 10 },
	extent: { halfW: 10, halfH: 8 },
	attribution: [{ ...SECTOR_ATTRIBUTION_OSM }],
	roads: [],
	rivers: [],
	polygons: [],
	places: []
});

function withoutChecksum(sector: BakedSector): Omit<BakedSector, "checksum"> {
	const copy: BakedSector = { ...sector };
	delete copy.checksum;
	return copy;
}

describe("buildSectorFromOverpass", () => {
	const sector = buildSectorFromOverpass(makeOverpassFixture(), OPTS);

	it("classifies, clips and sorts roads, rivers, polygons and places", () => {
		expect(sector.version).toBe(1);
		expect(sector.regionId).toBe(42);
		expect(sector.name).toBe("Testland Sector");
		expect(sector.center).toEqual(CENTER);
		expect(sector.extent).toEqual({ halfW: 55, halfH: 38 });

		expect(sector.roads.map((r) => r.id)).toEqual(["rd-10", "rd-11", "rd-12", "rd-13", "rd-14"]);
		const motorway = sector.roads.find((r) => r.id === "rd-10")!;
		expect(motorway.roadClass).toBe("motorway");
		expect(motorway.ref).toBe("M1");
		expect(motorway.bridge).toBe(true);
		expect(motorway.tunnel).toBeUndefined();
		expect(motorway.points[0]![0]).toBeCloseTo(-30, 3);
		expect(motorway.points[0]![1]).toBeCloseTo(-5, 3);
		expect(motorway.points[1]![0]).toBeCloseTo(0, 3);
		expect(motorway.points[1]![1]).toBeCloseTo(0, 3);

		const primary = sector.roads.find((r) => r.id === "rd-11")!;
		expect(primary.roadClass).toBe("primary");
		expect(primary.ref).toBe("A2");

		// Resolved from way.nodes via the node index, meeting the city at (0, 0).
		const secondary = sector.roads.find((r) => r.id === "rd-12")!;
		expect(secondary.roadClass).toBe("secondary");
		expect(secondary.points[0]![0]).toBeCloseTo(0, 3);
		expect(secondary.points[0]![1]).toBeCloseTo(0, 3);
		expect(secondary.points[1]![0]).toBeCloseTo(-25, 3);
		expect(secondary.points[1]![1]).toBeCloseTo(-10, 3);

		// Tertiary maps to secondary and the polyline is clipped to the extent.
		const tertiary = sector.roads.find((r) => r.id === "rd-13")!;
		expect(tertiary.roadClass).toBe("secondary");
		expect(tertiary.ref).toBe("T3");
		expect(tertiary.points[0]![0]).toBeCloseTo(-55, 3);
		expect(tertiary.points[0]![1]).toBeCloseTo(10, 3);
		expect(tertiary.points[1]![0]).toBeCloseTo(55, 3);
		expect(tertiary.points[1]![1]).toBeCloseTo(10, 3);
		expect(sector.roads.some((r) => r.id === "rd-15")).toBe(false);
		for (const road of sector.roads) {
			for (const [x, y] of road.points) {
				expect(Math.abs(x)).toBeLessThanOrEqual(55 + 1e-6);
				expect(Math.abs(y)).toBeLessThanOrEqual(38 + 1e-6);
			}
		}

		expect(sector.rivers.map((r) => r.id)).toEqual(["rv-20", "rv-21"]);
		expect(sector.rivers.map((r) => r.widthKm)).toEqual([0.8, 0.35]);
		expect(sector.rivers[0]!.name).toBe("Test River");
		expect(sector.rivers[1]!.name).toBe("Test Canal");
		expect(sector.rivers[0]!.points[0]![0]).toBeCloseTo(-40, 3);
		expect(sector.rivers[0]!.points[0]![1]).toBeCloseTo(-20, 3);

		expect(sector.polygons.map((p) => p.id)).toEqual(["poly-30", "poly-31", "poly-40", "poly-rel-50"]);
		expect(sector.polygons.map((p) => p.kind)).toEqual(["water", "urban", "water", "water"]);
		const closedWater = sector.polygons.find((p) => p.id === "poly-30")!;
		expect(closedWater.points).toHaveLength(1);
		expect(closedWater.points[0]!.length).toBeGreaterThanOrEqual(4);
		const clippedWater = sector.polygons.find((p) => p.id === "poly-40")!;
		for (const [x] of clippedWater.points[0]!) expect(x).toBeLessThanOrEqual(55 + 1e-6);
		const clippedArea = polygonArea(clippedWater.points[0]!.map(([x, y]) => ({ x, y })));
		expect(clippedArea).toBeGreaterThan(120);
		expect(clippedArea).toBeLessThan(130);
		const relationWater = sector.polygons.find((p) => p.id === "poly-rel-50")!;
		const relationArea = polygonArea(relationWater.points[0]!.map(([x, y]) => ({ x, y })));
		expect(relationArea).toBeGreaterThan(75);
		expect(relationArea).toBeLessThan(85);

		expect(sector.places.map((p) => p.name)).toEqual(["Testburg", "Smallton", "Hamlet"]);
		expect(sector.places.map((p) => p.kind)).toEqual(["city", "town", "village"]);
		expect(sector.places[0]!.x).toBeCloseTo(0, 3);
		expect(sector.places[0]!.y).toBeCloseTo(0, 3);

		expect(sector.attribution).toEqual([SECTOR_ATTRIBUTION_OSM]);
		const lines = attributionLines(sector);
		expect(lines).toHaveLength(1);
		expect(lines[0]).toContain("© OpenStreetMap contributors");
		expect(lines[0]).toContain("ODbL 1.0");
		expect(lines[0]).toContain("https://www.openstreetmap.org/copyright");
	});

	it("is deterministic and checksum-stable across runs and element order", () => {
		const again = buildSectorFromOverpass(makeOverpassFixture(), OPTS);
		expect(again.checksum).toBe(sector.checksum);
		expect(again.checksum).toMatch(/^[0-9a-f]{16}$/);
		expect(verifySectorChecksum(sector)).toBe(true);
		const { checksum, ...rest } = sector;
		expect(typeof checksum).toBe("string");
		expect(sectorChecksum(rest)).toBe(checksum);

		const fixture = makeOverpassFixture();
		const reversed = buildSectorFromOverpass({ elements: [...fixture.elements].reverse() }, OPTS);
		expect(reversed.checksum).toBe(sector.checksum);

		// Round-trip through JSON and the strict parser.
		const reloaded = parseBakedSector(JSON.parse(JSON.stringify(sector)));
		expect(reloaded).toEqual(sector);
		expect(reloaded?.checksum).toBe(sector.checksum);
		expect(verifySectorChecksum(reloaded!)).toBe(true);
	});

	it("produces a valid empty sector from an empty Overpass document", () => {
		const empty = buildSectorFromOverpass({}, OPTS);
		expect(empty.roads).toEqual([]);
		expect(empty.rivers).toEqual([]);
		expect(empty.polygons).toEqual([]);
		expect(empty.places).toEqual([]);
		expect(verifySectorChecksum(empty)).toBe(true);
		expect(parseBakedSector(JSON.parse(JSON.stringify(empty)))).toEqual(empty);
	});
});

describe("parseBakedSector", () => {
	it("accepts valid sectors, extent tolerance and optional fields", () => {
		const minimal = parseBakedSector(minimalRaw());
		expect(minimal).not.toBeNull();
		expect(minimal?.extent).toEqual({ halfW: 10, halfH: 8 });

		const road = {
			id: "r1",
			roadClass: "primary",
			points: [
				[-10.2, 0],
				[10.2, 8.2]
			]
		};
		const withRoad = parseBakedSector({ ...minimalRaw(), roads: [road] });
		expect(withRoad?.roads).toHaveLength(1);
		expect(withRoad?.roads[0]?.points[0]).toEqual([-10.2, 0]);

		const withHeight = parseBakedSector({
			...minimalRaw(),
			heightmap: { cols: 2, rows: 2, values: [0, 0.25, 0.5, 1], minMeters: 0, maxMeters: 100 }
		});
		expect(withHeight?.heightmap?.values).toHaveLength(4);

		const withClasses = parseBakedSector({
			...minimalRaw(),
			terrainClasses: Array.from({ length: SECTOR_GRID_COLS * SECTOR_GRID_ROWS }, () => "clear")
		});
		expect(withClasses?.terrainClasses).toHaveLength(SECTOR_GRID_COLS * SECTOR_GRID_ROWS);
	});

	it("rejects malformed sectors without throwing", () => {
		const base = minimalRaw();
		const road = {
			id: "r1",
			roadClass: "primary",
			points: [
				[0, 0],
				[1, 1]
			]
		};
		const ring = [
			[0, 0],
			[1, 0],
			[0, 1]
		];
		const badInputs: unknown[] = [
			null,
			undefined,
			42,
			"sector",
			[],
			{},
			{ ...base, version: 2 },
			{ ...base, regionId: "seven" },
			{ ...base, center: { lat: Number.NaN, lon: 10 } },
			{ ...base, center: { lat: 91, lon: 10 } },
			{ ...base, extent: { halfW: 0, halfH: 8 } },
			{ ...base, attribution: [{ source: "OSM", license: "ODbL", url: "" }] },
			{ ...base, attribution: "none" },
			{ ...base, roads: "none" },
			{ ...base, roads: [{ ...road, roadClass: "tertiary" }] },
			{ ...base, roads: [{ ...road, points: [[0, 0]] }] },
			{
				...base,
				roads: [
					{
						...road,
						points: [
							[0, 0],
							[20, 0]
						]
					}
				]
			},
			{ ...base, roads: [{ ...road, bridge: "yes" }] },
			{ ...base, roads: [road, { ...road }] },
			{
				...base,
				rivers: [
					{
						id: "rv1",
						widthKm: 0,
						points: [
							[0, 0],
							[1, 1]
						]
					}
				]
			},
			{
				...base,
				rivers: [
					{
						id: "rv1",
						widthKm: 0.5,
						points: [
							[0, 0],
							[1, 1]
						]
					},
					{
						id: "rv1",
						widthKm: 0.5,
						points: [
							[0, 0],
							[1, 1]
						]
					}
				]
			},
			{ ...base, polygons: [{ id: "p1", kind: "forest", points: [ring] }] },
			{
				...base,
				polygons: [
					{
						id: "p1",
						kind: "water",
						points: [
							[
								[0, 0],
								[1, 0]
							]
						]
					}
				]
			},
			{ ...base, polygons: [{ id: "p1", kind: "water", points: [] }] },
			{ ...base, places: [{ name: "X", kind: "hamlet", x: 0, y: 0 }] },
			{ ...base, places: [{ name: "X", kind: "town", x: 20, y: 0 }] },
			{ ...base, places: [{ name: "", kind: "town", x: 0, y: 0 }] },
			{ ...base, heightmap: { cols: 2, rows: 2, values: [0, 0.25, 0.5], minMeters: 0, maxMeters: 10 } },
			{ ...base, heightmap: { cols: 2, rows: 2, values: [0, 0.25, 0.5, 1.5], minMeters: 0, maxMeters: 10 } },
			{ ...base, heightmap: { cols: 2, rows: 2, values: [0, 0.25, 0.5, 1], minMeters: 100, maxMeters: 10 } },
			{ ...base, heightmap: { cols: 1, rows: 2, values: [0, 1], minMeters: 0, maxMeters: 10 } },
			{ ...base, terrainClasses: Array.from({ length: 10 }, () => "clear") },
			{ ...base, terrainClasses: Array.from({ length: SECTOR_GRID_COLS * SECTOR_GRID_ROWS }, () => "lava") },
			{ ...base, checksum: 123 }
		];
		for (const bad of badInputs) {
			expect(() => parseBakedSector(bad)).not.toThrow();
			expect(parseBakedSector(bad)).toBeNull();
		}
	});
});

describe("sectorRoadNetwork", () => {
	const sector = buildSectorFromOverpass(makeOverpassFixture(), OPTS);

	it("merges endpoints, builds adjacency and routes along the graph", () => {
		const net = sectorRoadNetwork(sector);
		expect(net.nodes).toHaveLength(7);
		const center = net.nodes.find((n) => n.point.x === 0 && n.point.y === 0)!;
		expect(center).toBeDefined();
		expect(center.kind).toBe("city");
		expect(center.name).toBe("Testburg");

		expect(net.edges.map((e) => e.id)).toEqual(["e0", "e1", "e2", "e3", "e4"]);
		expect(net.edges[0]!.roadClass).toBe("motorway");
		expect(net.edges[0]!.number).toBe("M1");
		expect(net.edges[1]!.number).toBe("A2");
		expect(net.edges[2]!.number).toBe("S-1");
		expect(net.adjacency.get(center.id)).toHaveLength(4);
		for (const node of net.nodes) expect(net.adjacency.has(node.id)).toBe(true);
		for (const edge of net.edges) {
			expect(net.nodes.some((n) => n.id === edge.from)).toBe(true);
			expect(net.nodes.some((n) => n.id === edge.to)).toBe(true);
			expect(edge.km).toBeGreaterThan(0);
		}
		for (const edge of net.edges) {
			if (edge.from === edge.to) continue;
			expect(net.adjacency.get(edge.from)!.some((l) => l.to === edge.to && l.edge === edge)).toBe(true);
			expect(net.adjacency.get(edge.to)!.some((l) => l.to === edge.from && l.edge === edge)).toBe(true);
		}

		const from = { x: -29, y: -5 };
		const to = { x: 19, y: 15 };
		const route = routeAlongRoads(net, from, to);
		expect(route.points[0]).toEqual(from);
		expect(route.points[route.points.length - 1]).toEqual(to);
		expect(route.via).toHaveLength(3);
		expect(route.via[1]).toBe(center.id);
		expect(route.km).toBeGreaterThan(Math.hypot(to.x - from.x, to.y - from.y));

		const again = sectorRoadNetwork(sector);
		expect(again.edges.map((e) => e.id)).toEqual(net.edges.map((e) => e.id));
		expect(again.nodes).toEqual(net.nodes);
	});

	it("returns a single centre node when the sector has no roads", () => {
		const empty = parseBakedSector(minimalRaw())!;
		const net = sectorRoadNetwork(empty);
		expect(net.nodes).toHaveLength(1);
		expect(net.nodes[0]).toMatchObject({ id: "c", point: { x: 0, y: 0 }, kind: "city" });
		expect(net.edges).toEqual([]);
		expect(net.adjacency.get("c")).toEqual([]);
	});
});

describe("sectorRivers and sectorSettlements", () => {
	const sector = buildSectorFromOverpass(makeOverpassFixture(), OPTS);

	it("adapts rivers to numeric ids and clamped points", () => {
		const rivers = sectorRivers(sector);
		expect(rivers.map((r) => r.id)).toEqual([1, 2]);
		expect(rivers.map((r) => r.widthKm)).toEqual([0.8, 0.35]);
		expect(rivers[0]!.points[0]!.x).toBeCloseTo(-40, 3);
		expect(rivers[0]!.points[0]!.y).toBeCloseTo(-20, 3);
		for (const river of rivers) {
			for (const p of river.points) {
				expect(p.x).toBeGreaterThanOrEqual(-55);
				expect(p.x).toBeLessThanOrEqual(55);
				expect(p.y).toBeGreaterThanOrEqual(-38);
				expect(p.y).toBeLessThanOrEqual(38);
			}
		}
	});

	it("builds settlements from baked places plus the centre and installations", () => {
		const settlements = sectorSettlements(sector, geo);
		expect(settlements.map((s) => s.id)).toEqual(["center", "airbase", "radar", "p1", "p2"]);
		expect(settlements.map((s) => s.kind)).toEqual(["city", "airfield", "radar", "town", "village"]);
		expect(settlements[0]).toMatchObject({ id: "center", name: "Testburg", point: { x: 0, y: 0 } });
		expect(settlements[3]).toMatchObject({ name: "Smallton", kind: "town" });
		expect(settlements[4]).toMatchObject({ name: "Hamlet", kind: "village" });
		expect(settlements.filter((s) => s.name === "Testburg")).toHaveLength(1);

		const empty = parseBakedSector(minimalRaw())!;
		const fallback = sectorSettlements(empty, geo);
		expect(fallback.map((s) => s.id)).toEqual(["center", "airbase", "radar"]);
		expect(fallback[0]).toMatchObject({ name: "Testland", point: { x: 0, y: 0 }, kind: "city" });
	});
});

describe("sectorTerrainGrid", () => {
	const sector = buildSectorFromOverpass(makeOverpassFixture(), OPTS);

	it("builds a deterministic 64x44 grid and overlays urban and water polygons", () => {
		const grid = sectorTerrainGrid(sector, geo);
		expect(grid.cols).toBe(SECTOR_GRID_COLS);
		expect(grid.rows).toBe(SECTOR_GRID_ROWS);
		expect(grid.cols1).toBe(SECTOR_GRID_COLS + 1);
		expect(grid.rows1).toBe(SECTOR_GRID_ROWS + 1);
		expect(grid.cells).toHaveLength(SECTOR_GRID_COLS * SECTOR_GRID_ROWS);
		expect(grid.vertices).toHaveLength((SECTOR_GRID_COLS + 1) * (SECTOR_GRID_ROWS + 1));

		expect(cellAt(grid, -14, 8.5)?.cls).toBe("urban");
		expect(cellAt(grid, 16, -20)?.cls).toBe("water");
		expect(cellAt(grid, 40, -30)?.cls).not.toBe("water");
		expect(cellAt(grid, 40, -30)?.cls).not.toBe("urban");

		const again = sectorTerrainGrid(sector, geo);
		expect(again.cells.map((c) => c.cls)).toEqual(grid.cells.map((c) => c.cls));
		expect(Array.isArray(sectorContours(sector, geo))).toBe(true);
	});

	it("resamples a heightmap bilinearly and derives elevations and classes", () => {
		const values: number[] = [];
		for (let r = 0; r < SECTOR_GRID_ROWS + 1; r++) {
			for (let c = 0; c < SECTOR_GRID_COLS + 1; c++) values.push(r <= 21 ? 0.1 : 0.9);
		}
		const heightSector = finalizeSector({
			...withoutChecksum(sector),
			heightmap: {
				cols: SECTOR_GRID_COLS + 1,
				rows: SECTOR_GRID_ROWS + 1,
				values,
				minMeters: 20,
				maxMeters: 920
			}
		});
		expect(parseBakedSector(JSON.parse(JSON.stringify(heightSector)))).toEqual(heightSector);

		const grid = sectorTerrainGrid(heightSector, geo);
		expect(grid.vertices[0]).toBeCloseTo(0.1, 5);
		const lastRowOffset = SECTOR_GRID_ROWS * grid.cols1;
		expect(grid.vertices[lastRowOffset]).toBeCloseTo(0.9, 5);

		const topCell = grid.cells.find((c) => c.col === 5 && c.row === 2)!;
		expect(topCell.elev).toBeCloseTo(0.1, 4);
		expect(topCell.cls).toBe("clear");

		const transitionCell = grid.cells.find((c) => c.col === 5 && c.row === 21)!;
		expect(transitionCell.cls).toBe("restricted");

		const bottomCell = grid.cells.find((c) => c.col === 60 && c.row === 42)!;
		expect(bottomCell.elev).toBeCloseTo(0.9, 4);
		expect(bottomCell.cls).toBe("restricted");

		// Polygons still override height-derived classes.
		expect(cellAt(grid, -14, 8.5)?.cls).toBe("urban");
		expect(cellAt(grid, 16, -20)?.cls).toBe("water");

		expect(sectorContours(heightSector, geo).length).toBeGreaterThan(0);
	});

	it("honours baked terrainClasses as the base class", () => {
		const classes = Array.from({ length: SECTOR_GRID_COLS * SECTOR_GRID_ROWS }, () => "forest" as const);
		const classSector = finalizeSector({ ...withoutChecksum(sector), terrainClasses: classes });
		const grid = sectorTerrainGrid(classSector, geo);
		expect(cellAt(grid, 40, -30)?.cls).toBe("forest");
		expect(cellAt(grid, -14, 8.5)?.cls).toBe("urban");
		expect(cellAt(grid, 16, -20)?.cls).toBe("water");
	});
});

describe("cap priorities and checksum guards", () => {
	it("keeps a balanced class mix and important features when caps are exceeded", () => {
		const roads: SectorRoad[] = Array.from({ length: 4096 }, (_, i) => ({
			id: `rd-${String(i).padStart(5, "0")}`,
			roadClass: "secondary" as const,
			points: [
				[0, 0],
				[1, 0],
				[2, 0]
			] as [number, number][]
		}));
		roads.push({
			id: "rd-zz-motorway",
			roadClass: "motorway",
			points: [
				[0, 0],
				[5, 5],
				[10, 10]
			]
		});
		roads.push({
			id: "rd-zz-bridge",
			roadClass: "secondary",
			bridge: true,
			points: [
				[10, 0],
				[10, 20]
			]
		});
		const rivers: SectorRiver[] = Array.from({ length: 2048 }, (_, i) => ({
			id: `rv-${String(i).padStart(5, "0")}`,
			widthKm: 0.15,
			points: [
				[-20, 0],
				[20, 0]
			] as [number, number][]
		}));
		rivers.push({
			id: "rv-zz-river",
			widthKm: 0.8,
			points: [
				[-30, 10],
				[30, 10]
			]
		});
		const polygons: SectorPolygon[] = Array.from({ length: 5000 }, (_, i) => ({
			id: `poly-u-${String(i).padStart(5, "0")}`,
			kind: "urban" as const,
			points: [
				[
					[0, 0],
					[1, 0],
					[1, 1],
					[0, 1]
				] as [number, number][]
			]
		}));
		polygons.push({
			id: "poly-zz-water",
			kind: "water",
			points: [
				[
					[-30, -20],
					[30, -20],
					[30, 20],
					[-30, 20]
				]
			]
		});
		const sector = finalizeSector({
			...minimalRaw(),
			version: 1 as const,
			roads,
			rivers,
			polygons
		});
		expect(sector.roads).toHaveLength(4096);
		expect(sector.roads.some((r) => r.id === "rd-zz-motorway")).toBe(true);
		expect(sector.roads.some((r) => r.id === "rd-zz-bridge")).toBe(true);
		expect(new Set(sector.roads.map((r) => r.roadClass)).size).toBeGreaterThan(1);
		expect(sector.rivers).toHaveLength(2048);
		expect(sector.rivers.some((r) => r.id === "rv-zz-river")).toBe(true);
		expect(sector.rivers.some((r) => r.widthKm === 0.15)).toBe(true);
		expect(sector.polygons).toHaveLength(4096);
		expect(sector.polygons.some((p) => p.id === "poly-zz-water")).toBe(true);
		expect(sector.polygons.some((p) => p.kind === "urban")).toBe(true);
	});

	it("buildEnvironment ignores a sector with a mismatched checksum", () => {
		const sector = buildSectorFromOverpass(makeOverpassFixture(), OPTS);
		expect(verifySectorChecksum(sector)).toBe(true);
		const tampered: BakedSector = { ...sector, checksum: "0000000000000000" };
		const env = buildEnvironment({ ...geo, regionId: 48 }, tampered);
		expect(env.source).toBe("procedural");
		expect(env.sector).toBeNull();
	});

	it("assigns multipolygon holes to the correct outer ring", () => {
		const data = {
			elements: [
				{
					type: "way",
					id: 60,
					geometry: geom([
						[-30, -20],
						[-5, -20],
						[-5, 5],
						[-30, 5],
						[-30, -20]
					]),
					tags: {}
				},
				{
					type: "way",
					id: 61,
					geometry: geom([
						[5, -20],
						[30, -20],
						[30, 5],
						[5, 5],
						[5, -20]
					]),
					tags: {}
				},
				{
					type: "way",
					id: 62,
					geometry: geom([
						[-22, -12],
						[-12, -12],
						[-12, -2],
						[-22, -2],
						[-22, -12]
					]),
					tags: {}
				},
				{
					type: "relation",
					id: 63,
					tags: { type: "multipolygon", natural: "water" },
					members: [
						{ type: "way", ref: 60, role: "outer" },
						{ type: "way", ref: 61, role: "outer" },
						{ type: "way", ref: 62, role: "inner" }
					]
				}
			]
		};
		const sector = buildSectorFromOverpass(data, OPTS);
		const first = sector.polygons.find((p) => p.id === "poly-rel-63-1");
		const second = sector.polygons.find((p) => p.id === "poly-rel-63-2");
		expect(first).toBeDefined();
		expect(second).toBeDefined();
		expect(first!.points).toHaveLength(2);
		expect(second!.points).toHaveLength(1);
		// The hole belongs to the western outer ring (negative x), not the eastern one.
		expect(Math.max(...first!.points[0]!.map(([x]) => x))).toBeLessThan(0);
		expect(Math.max(...second!.points[0]!.map(([x]) => x))).toBeGreaterThan(0);
	});
});

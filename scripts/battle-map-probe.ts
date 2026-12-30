#!/usr/bin/env bun
// scripts/battle-map-probe.ts — `bun run probe:battle`
//
// Deterministic probe for the tactical battle-map engine. Runs a fixed matrix
// of battle sectors and formations through environment building, posture
// footprints (defend/attack/screen/march/reserve, river clipping), scenario
// round-trips, globe markers and turn logs, asserts invariants, prints timing
// for the hot rebuild path and a stable SHA-256 digest of the whole matrix so
// behavioural changes are reviewable in diffs/CI.
//
//   bun --smol scripts/battle-map-probe.ts
//   bun run probe:battle
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import {
	EXTENT,
	buildBattleMapModel,
	buildContours,
	buildEnvironment,
	buildRoadNetwork,
	buildSectorFromOverpass,
	buildTerrainGrid,
	catalogFor,
	geoJsonPolygonRings,
	globeMarkers,
	hash32,
	latestCombatResult,
	mulberry32,
	orthographic,
	parseBakedSector,
	parseScenario,
	scenarioUnitFrom,
	serializeScenario,
	turnState,
	verifySectorChecksum,
	type BattleMapInput,
	type MapOverrides,
	type Posture,
	type TacticalGeography
} from "../src/lib/tactical/index.js";

const TERRAINS = [
	"plains",
	"forest",
	"hills",
	"mountain",
	"urban",
	"city",
	"town",
	"lake",
	"shore",
	"desert",
	"fields",
	"jungle"
];
const POSTURES: Posture[] = ["defend", "attack", "screen", "march", "reserve"];
const MOCKUP_FILES = [
	"1000245246.jpg",
	"1000245247.jpg",
	"1000245248.jpg",
	"1000245249.jpg",
	"1000245250.jpg",
	"1000245251.jpg",
	"1000245252.jpg",
	"1000245253.jpg",
	"1000245254.png",
	"1000245255.png",
	"1000245258.mp4",
	"1000245259.mp4"
];

let checks = 0;
function assert(condition: unknown, message: string): asserts condition {
	if (!condition) throw new Error(`probe invariant failed: ${message}`);
	checks++;
}

function makeGeography(battleId: number, terrain: string, neighborCount: number): TacticalGeography {
	const rng = mulberry32(hash32(battleId, terrain.length, neighborCount, 0xa11));
	const baseLat = 48 + rng() * 10;
	const baseLon = 10 + rng() * 16;
	const neighbors = Array.from({ length: neighborCount }, (_, i) => {
		const angle = (i / Math.max(1, neighborCount)) * Math.PI * 2 + rng() * 0.4;
		const km = 45 + rng() * 90;
		return {
			id: 1000 + battleId * 20 + i,
			name: `Neighbour ${i + 1}`,
			lat: baseLat + (Math.cos(angle) * km) / 110.57,
			lon: baseLon + (Math.sin(angle) * km) / (111.32 * Math.cos((baseLat * Math.PI) / 180)),
			distanceKm: km,
			terrain: TERRAINS[(battleId + i) % TERRAINS.length]!,
			infrastructure: i % 4,
			airbase: i % 5 === 0 ? 1 : 0,
			radar: i % 4 === 1 ? 1 : 0
		};
	});
	return {
		battleId,
		regionId: 100 + battleId,
		regionName: `Sector ${battleId}`,
		center: { lat: baseLat, lon: baseLon },
		radiusKm: 60,
		terrain,
		infrastructure: battleId % 5,
		fortifications: battleId % 4,
		airbase: battleId % 3 === 0 ? 1 : 0,
		radar: battleId % 2,
		neighbors
	};
}

function makeInput(geo: TacticalGeography): BattleMapInput {
	const rng = mulberry32(hash32(geo.battleId, 0xb0b));
	const types = ["infantry", "armor", "mechanized", "artillery", "air_defence", "marine", "commando"];
	{
		const attackerCount = 1 + Math.floor(rng() * 4);
		const defenderCount = 1 + Math.floor(rng() * 4);
		const formations = (side: "attacker" | "defender", count: number) =>
			Array.from({ length: count }, (_, i) => {
				const unitType = types[(geo.battleId + i + (side === "attacker" ? 0 : 3)) % types.length]!;
				const strength = 40 + Math.floor(rng() * 61);
				return {
					key: `${side === "attacker" ? "g" : "u"}:${geo.battleId}-${i}`,
					name: `${side === "attacker" ? "Attacker" : "Defender"} ${i + 1} (${unitType})`,
					kind: i === 0 ? ("division" as const) : null,
					strength,
					maxStrength: 100,
					organization: 30 + Math.floor(rng() * 71),
					combatWidth: 1 + Math.floor(rng() * 4),
					isEngaged: i !== count - 1,
					destroyed: false,
					units: [{ unitType, strength, maxStrength: 100, organization: 60 }]
				};
			});
		const rounds = Array.from({ length: 3 }, (_, i) => ({
			number: i + 1,
			attackerDamage: Math.floor(rng() * 20),
			defenderDamage: Math.floor(rng() * 20),
			attackersEngaged: 1 + Math.floor(rng() * 3),
			defendersEngaged: 1 + Math.floor(rng() * 3),
			at: new Date(Date.UTC(2026, 11, 29, 9 + i)).toISOString()
		}));
		return {
			battle: {
				id: geo.battleId,
				regionId: geo.regionId,
				terrain: geo.terrain,
				phase: "active",
				status: "ongoing",
				startedAt: "2026-12-29T08:00:00Z",
				fortification: geo.fortifications,
				fortificationReduction: Math.min(50, geo.fortifications * 2)
			},
			attacker: { name: "Redland", formations: formations("attacker", attackerCount) },
			defender: { name: "Blueland", formations: formations("defender", defenderCount) },
			rounds,
			conditions: { weather: "clear", night: geo.battleId % 2 === 0, cover: "open" },
			forecast: null,
			geography: geo,
			viewerSide: "defender"
		};
	}
}

function finitePoint(p: { x: number; y: number }) {
	return Number.isFinite(p.x) && Number.isFinite(p.y);
}

function digest(value: unknown) {
	return createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);
}

function runMatrix() {
	const rows: unknown[] = [];
	let clipped = 0;
	let marchCount = 0;
	let totalUnits = 0;
	const modelTimes: number[] = [];
	const envTimes: number[] = [];
	const catalogUnit = catalogFor("Germany")[0]!;
	assert(catalogUnit, "Germany catalog has units");
	const parsedScenario = parseScenario(
		serializeScenario({
			battleId: 1,
			regionId: 101,
			postures: { "g:1-0": "march" },
			marches: { "g:1-0": { x: 12.34, y: -6.78 } },
			sceneOrders: { "g:1-0": "hunt" },
			scenarioUnits: [scenarioUnitFrom(catalogUnit, "attacker", 1)]
		})
	);
	assert(parsedScenario?.postures["g:1-0"] === "march", "scenario postures round-trip");
	assert(
		parsedScenario?.marches["g:1-0"]?.x === 12.34 && parsedScenario?.marches["g:1-0"]?.y === -6.78,
		"scenario march target round-trip"
	);
	assert(parsedScenario?.sceneOrders["g:1-0"] === "hunt", "scenario order round-trip");
	assert(parsedScenario?.scenarioUnits.length === 1, "scenario unit round-trip");

	for (let battleId = 1; battleId <= 12; battleId++) {
		const terrain = TERRAINS[(battleId - 1) % TERRAINS.length]!;
		const neighborCount = [0, 3, 6, 9][battleId % 4]!;
		const geo = makeGeography(battleId, terrain, neighborCount);

		// Determinism of the uncached building blocks.
		const gridA = buildTerrainGrid(geo, geo.neighbors);
		const gridB = buildTerrainGrid(geo, geo.neighbors);
		assert(digest(gridA.cells.map((c) => c.cls)) === digest(gridB.cells.map((c) => c.cls)), "terrain is deterministic");
		assert(
			digest(buildRoadNetwork(geo).edges) === digest(buildRoadNetwork(geo).edges),
			"road network is deterministic"
		);
		assert(digest(buildContours(gridA)) === digest(buildContours(gridB)), "contours are deterministic");

		const t0 = performance.now();
		const env = buildEnvironment(geo);
		envTimes.push(performance.now() - t0);
		assert(buildEnvironment(geo) === env, "environment is cached per sector");
		assert(env.grid.cells.length === env.grid.cols * env.grid.rows, "terrain grid size");
		assert(env.rivers.length === 2, "two rivers generated");
		assert(
			env.grid.cells.every(
				(c) => c.x >= -EXTENT.halfW && c.x <= EXTENT.halfW && c.y >= -EXTENT.halfH && c.y <= EXTENT.halfH
			),
			"grid centres stay inside extent"
		);

		// Every road node must be reachable from the centre.
		const seen = new Set<string>(["c"]);
		const queue = ["c"];
		while (queue.length) {
			const cur = queue.shift()!;
			for (const link of env.network.adjacency.get(cur) ?? []) {
				if (seen.has(link.to)) continue;
				seen.add(link.to);
				queue.push(link.to);
			}
		}
		assert(seen.size === env.network.nodes.length, `road graph is connected (${geo.regionId})`);

		const input = makeInput(geo);
		const overrides: MapOverrides = { postures: {}, marches: {} };
		for (const side of ["attacker", "defender"] as const) {
			input[side].formations.forEach((f, i) => {
				overrides.postures![f.key] = POSTURES[(battleId + i + (side === "attacker" ? 0 : 2)) % POSTURES.length]!;
			});
		}
		const firstUnit = input.attacker.formations[0]!;
		overrides.marches![firstUnit.key] = { x: 18, y: -7 };

		const m0 = performance.now();
		const model = buildBattleMapModel(input, env, overrides);
		modelTimes.push(performance.now() - m0);
		const model2 = buildBattleMapModel(input, env, overrides);
		assert(
			digest(model.units.map((u) => [u.key, u.posture, u.position, u.footprint.polygon, u.composition.dominant])) ===
				digest(model2.units.map((u) => [u.key, u.posture, u.position, u.footprint.polygon, u.composition.dominant])),
			"model build is deterministic"
		);
		assert(
			model.units.length === input.attacker.formations.length + input.defender.formations.length,
			"all formations placed"
		);
		assert(model.ground.attacker + model.ground.defender + model.ground.neutral === 100, "ground share sums to 100");
		assert(env.source === "procedural" && Array.isArray(env.attribution), "procedural environment metadata");

		for (const u of model.units) {
			totalUnits++;
			assert(finitePoint(u.position), "unit position finite");
			assert(
				Math.abs(u.position.x) <= EXTENT.halfW && Math.abs(u.position.y) <= EXTENT.halfH,
				"unit position inside frame"
			);
			assert(u.footprint.polygon.length >= 3, "footprint has a polygon");
			assert(u.footprint.polygon.every(finitePoint), "footprint vertices finite");
			assert(u.footprint.areaKm2 > 0.05, "footprint has positive area");
			assert(u.footprint.spread.widthKm > 0 && u.footprint.spread.heightKm > 0, "footprint spread positive");
			const share = u.composition.shares.reduce((s, c) => s + c.share, 0);
			assert(Math.abs(share - 1) < 1e-6, "terrain shares sum to 1");
			assert(/^[A-Z0-9]{30}$/.test(u.sidc), "unit has a 30-char alphanumeric SIDC");
			assert(u.symbology.functionId.length > 0, "unit symbology has a function id");
			if (u.side === "attacker") assert(u.symbology.affiliation === "hostile", "attacker maps to hostile affiliation");
			else assert(u.symbology.affiliation === "friend", "defender maps to friend affiliation");
			if (u.gapCrossing) {
				assert(
					["bridge", "ford", "assault_boat", "bypass", "not_crossable"].includes(u.gapCrossing.method),
					"gap crossing method valid"
				);
				assert(
					u.gapCrossing.bridgeheadRadiusKm >= 0 && u.gapCrossing.crossingTimeMin >= 0,
					"gap crossing values finite"
				);
			}
			if (u.footprint.clippedByRiver) clipped++;
			if (u.posture === "march") {
				marchCount++;
				assert(u.footprint.route && u.footprint.route.length >= 2, "march has a road route");
				assert((u.footprint.routeKm ?? 0) > 0, "march route length positive");
				assert(
					u.footprint.route![0]!.x === u.position.x && u.footprint.route![0]!.y === u.position.y,
					"march route starts at unit"
				);
				assert(u.footprint.spread.widthKm + u.footprint.spread.heightKm > 8, "march footprint stretches out");
				assert(u.marchPlan, "march unit has an ATP 4-16 plan");
				assert(["green", "amber", "red", "black"].includes(u.routeStatus ?? ""), "march route status valid");
				assert(u.marchPlan.roadSpaceKm > 0 && u.marchPlan.etaMinutes > 0, "march plan positive values");
				assert(u.marchPlan.checkpoints.length >= 2, "march plan has start/release checkpoints");
				assert(u.marchPlan.movementCreditMin >= 0 && u.marchPlan.passTimeMin >= 0, "march plan times finite");
			}
		}
		assert(model.objectives.length > 0, "objectives exist");
		assert(
			model.objectives.every((o) => ["attacker", "defender", "contested", "neutral"].includes(o.owner)),
			"objective owner valid"
		);
		assert(model.casualties.attacker >= 0 && model.casualties.defender >= 0, "casualties non-negative");
		assert(model.vp.attacker >= 0 && model.vp.defender >= 0, "victory points non-negative");

		const markers = globeMarkers(model, model.units[0]!.key);
		assert(markers.length >= model.units.length, "globe markers include units");
		assert(
			markers.every((m) => Number.isFinite(m.lat) && Number.isFinite(m.lon)),
			"globe marker coordinates finite"
		);
		const centre = orthographic(geo.center.lat, geo.center.lon, geo.center, 200);
		assert(centre.visible, "globe centre visible");
		const combat = latestCombatResult(input);
		assert(combat && combat.lines.length > 0, "combat result generated");
		const turn = turnState(input);
		assert(turn.turn >= 1 && turn.turn <= 24, "turn in range");

		rows.push({
			battleId,
			terrain,
			grid: digest(gridA.cells.map((c) => c.cls)),
			units: model.units.map((u) => ({
				key: u.key,
				posture: u.posture,
				area: Math.round(u.footprint.areaKm2 * 100) / 100,
				spread: [
					Math.round(u.footprint.spread.widthKm * 100) / 100,
					Math.round(u.footprint.spread.heightKm * 100) / 100
				],
				clipped: u.footprint.clippedByRiver,
				terrain: u.composition.dominant,
				routeKm: u.footprint.routeKm == null ? null : Math.round(u.footprint.routeKm * 100) / 100,
				sidc: u.sidc,
				routeStatus: u.routeStatus,
				marchPlan: u.marchPlan
					? [
							u.marchPlan.routeStatus,
							Math.round(u.marchPlan.roadSpaceKm * 100) / 100,
							Math.round(u.marchPlan.etaMinutes)
						]
					: null,
				gap: u.gapCrossing?.method ?? null
			})),
			objectives: model.objectives.map((o) => [o.id, o.owner, o.points]),
			ground: model.ground,
			vp: model.vp,
			turn: turn.turn
		});
	}

	// World map GeoJSON extraction: every feature should yield usable rings.
	const geojson = JSON.parse(readFileSync("src/lib/assets/world-regions.geojson", "utf8")) as {
		features: { properties?: { regionId?: number }; geometry?: { type?: string; coordinates?: unknown } }[];
	};
	assert(geojson.features.length === 1038, `world-regions has 1038 features (got ${geojson.features.length})`);
	let polygonFeatures = 0;
	let multiPolygonFeatures = 0;
	let ringCount = 0;
	for (const feature of geojson.features) {
		const rings = geoJsonPolygonRings(feature.geometry);
		if (feature.geometry?.type === "Polygon") polygonFeatures++;
		if (feature.geometry?.type === "MultiPolygon") multiPolygonFeatures++;
		ringCount += rings.length;
		assert(rings.length >= 1, `region ${feature.properties?.regionId} has rings`);
		for (const ring of rings) {
			assert(ring.length >= 3, `region ${feature.properties?.regionId} ring has >= 3 points`);
			assert(
				ring.every(
					([lon, lat]) =>
						typeof lon === "number" && typeof lat === "number" && Number.isFinite(lon) && Number.isFinite(lat)
				),
				`region ${feature.properties?.regionId} coordinates finite`
			);
		}
	}
	assert(
		multiPolygonFeatures === 1038,
		`all regions parse (${polygonFeatures} Polygon, ${multiPolygonFeatures} MultiPolygon)`
	);

	assert(clipped > 0, `matrix includes river-clipped footprints (got ${clipped})`);
	assert(marchCount > 0, `matrix includes march footprints (got ${marchCount})`);

	// Baked-sector environment smoke: Overpass fixture -> deterministic sector -> baked environment.
	{
		const geoBaked = makeGeography(77, "plains", 2);
		const lat = geoBaked.center.lat;
		const lon = geoBaked.center.lon;
		const overpass = {
			elements: [
				{
					type: "way",
					id: 1,
					tags: { highway: "primary", ref: "A-1" },
					geometry: [
						{ lat: lat - 0.08, lon: lon - 0.08 },
						{ lat, lon },
						{ lat: lat + 0.08, lon: lon + 0.08 }
					]
				},
				{
					type: "way",
					id: 2,
					tags: { waterway: "river", name: "Test River" },
					geometry: [
						{ lat: lat + 0.1, lon: lon - 0.1 },
						{ lat, lon: lon + 0.02 },
						{ lat: lat - 0.1, lon: lon + 0.1 }
					]
				},
				{ type: "node", id: 3, lat, lon: lon - 0.005, tags: { place: "town", name: "Baked Town" } }
			]
		};
		const sector = buildSectorFromOverpass(overpass, {
			regionId: geoBaked.regionId,
			center: geoBaked.center,
			name: geoBaked.regionName
		});
		const bakedEnv = buildEnvironment(geoBaked, sector);
		assert(bakedEnv.source === "baked", "baked sector environment used");
		assert(bakedEnv.attribution.length > 0, "baked sector carries attribution");
		assert(bakedEnv.network.edges.length > 0, "baked sector provides roads");
		assert(bakedEnv.rivers.length > 0, "baked sector provides rivers");
		assert(
			bakedEnv.settlements.some((s) => s.name === "Baked Town"),
			"baked sector provides places"
		);
		assert(bakedEnv.grid.cells.length === 64 * 44, "baked terrain grid has canonical size");
	}

	// Shipped Berlin sector asset (if present): schema, checksum, heightmap and environment smoke.
	const samplePath = "static/battle-sectors/2.json";
	if (existsSync(samplePath)) {
		const sample = parseBakedSector(JSON.parse(readFileSync(samplePath, "utf8")));
		assert(sample, "static Berlin sector parses");
		assert(verifySectorChecksum(sample), "static Berlin sector checksum verifies");
		assert(
			sample.roads.length > 0 && sample.rivers.length > 0 && sample.polygons.length > 0,
			"Berlin sector has features"
		);
		assert(
			sample.attribution.some((a) => /OpenStreetMap/.test(a.source) || /OpenStreetMap/.test(a.credit)),
			"Berlin sector carries OSM attribution"
		);
		if (sample.heightmap) {
			assert(sample.heightmap.cols === 128 && sample.heightmap.rows === 88, "Berlin heightmap dimensions");
			assert(sample.heightmap.maxMeters > sample.heightmap.minMeters, "Berlin heightmap has relief");
			assert(new Set(sample.heightmap.values).size > 100, "Berlin heightmap is not constant");
		}
		const geoBerlin: TacticalGeography = {
			battleId: 2,
			regionId: 2,
			regionName: "Berlin",
			center: sample.center,
			radiusKm: 60,
			terrain: "urban",
			infrastructure: 4,
			fortifications: 1,
			airbase: 1,
			radar: 1,
			neighbors: []
		};
		const berlinEnv = buildEnvironment(geoBerlin, sample);
		assert(berlinEnv.source === "baked", "Berlin asset builds a baked environment");
		assert(berlinEnv.network.edges.length > 100, "Berlin road network has edges");
		assert(berlinEnv.rivers.length > 100, "Berlin river network has rivers");
		assert(berlinEnv.grid.cells.length === 64 * 44, "Berlin terrain grid size");
		const tampered = { ...sample, checksum: "0000000000000000" };
		const fallbackEnv = buildEnvironment({ ...geoBerlin, battleId: 902 }, tampered);
		assert(fallbackEnv.source === "procedural", "tampered sector checksum falls back to procedural");
		const roadClasses = new Set(sample.roads.map((r) => r.roadClass));
		assert(roadClasses.size >= 3, `Berlin sector has a balanced road mix (got ${[...roadClasses].join(",")})`);
	}

	// The reference mockups the console is built from are part of the repo.
	for (const file of MOCKUP_FILES) {
		const path = `mockup/${file}`;
		assert(existsSync(path), `mockup file exists: ${path}`);
		assert(statSync(path).size > 1000, `mockup file is not empty: ${path}`);
	}

	const median = (values: number[]) => {
		const sorted = [...values].sort((a, b) => a - b);
		return sorted[Math.floor(sorted.length / 2)] ?? 0;
	};
	return {
		fixtures: 12,
		units: totalUnits,
		clipped,
		marchCount,
		ringCount,
		polygonFeatures,
		multiPolygonFeatures,
		envMedianMs: Math.round(median(envTimes) * 100) / 100,
		modelMedianMs: Math.round(median(modelTimes) * 100) / 100,
		digest: digest(rows)
	};
}

export interface BattleProbeResult {
	fixtures: number;
	units: number;
	clipped: number;
	marchCount: number;
	ringCount: number;
	polygonFeatures: number;
	multiPolygonFeatures: number;
	envMedianMs: number;
	modelMedianMs: number;
	digest: string;
	checks: number;
	elapsedMs: number;
}

/** Run the full deterministic matrix twice and compare its digest. */
export function runBattleMapProbe(): BattleProbeResult {
	checks = 0;
	const t0 = performance.now();
	const first = runMatrix();
	const second = runMatrix();
	assert(first.digest === second.digest, "two probe runs produce the same digest");
	assert(first.envMedianMs >= 0 && first.modelMedianMs >= 0, "timing recorded");
	return { ...first, checks, elapsedMs: Math.round(performance.now() - t0) };
}

if (import.meta.main) {
	try {
		const result = runBattleMapProbe();
		console.log(
			`battle-map probe OK · ${result.fixtures} fixtures · ${result.units} units (${result.marchCount} march, ${result.clipped} river-clipped) · ` +
				`${result.polygonFeatures} Polygon + ${result.multiPolygonFeatures} MultiPolygon regions (${result.ringCount} rings) · ` +
				`env median ${result.envMedianMs} ms · model median ${result.modelMedianMs} ms · digest ${result.digest} · ` +
				`${result.checks} checks in ${result.elapsedMs} ms`
		);
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	}
}

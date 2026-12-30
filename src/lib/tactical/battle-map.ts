// src/lib/tactical/battle-map.ts
// Pure model behind the battle console: geography, unit placement, posture
// footprints, intel readouts, turn log, casualty list and scenario editing.
// Everything is deterministic so the same battle always draws the same map.

import { clamp, dist, nearestOnPolyline, normalize, perp, polygonCentroid, unprojectLocal, type Pt } from "./geo";
import { buildFootprint, footprintRadius, type Footprint } from "./footprint";
import { hash32, mulberry32 } from "./hash";
import { EXTENT, buildRoadNetwork, routeAlongRoads, type RoadClass, type RoadNetwork } from "./roads";
import {
	attributionLines,
	sectorContours,
	sectorRoadNetwork,
	sectorRivers,
	sectorSettlements,
	sectorTerrainGrid,
	verifySectorChecksum,
	type BakedSector
} from "./geodata";
import {
	analyzeAfterAction,
	assessGapCrossing,
	buildSidc,
	defaultVehicleCount,
	planMarch,
	unitSymbology,
	type AarInput,
	type AarObservation,
	type GapCrossingAssessment,
	type MarchPlan,
	type RouteStatus,
	type SymbologyFields
} from "./doctrine";
import {
	buildContours,
	buildRivers,
	buildSettlements,
	buildTerrainGrid,
	footprintComposition,
	TERRAIN_COVER,
	type ContourSegment,
	type RiverLine,
	type TerrainComposition,
	type TerrainGrid
} from "./terrain";
import type { NeighborRegion, Posture, Settlement, Side, TacticalGeography } from "./types";

export type SymbolKind =
	| "infantry"
	| "armor"
	| "mechanized"
	| "artillery"
	| "air_defence"
	| "air"
	| "recon"
	| "engineer"
	| "hq"
	| "marine"
	| "paratrooper"
	| "mountaineer"
	| "commando";

export interface UnitTypeMeta {
	label: string;
	short: string;
	symbol: SymbolKind;
	rangeKm: number;
}

export const UNIT_TYPE_META: Record<string, UnitTypeMeta> = {
	infantry: { label: "Infantry", short: "INF", symbol: "infantry", rangeKm: 12 },
	armor: { label: "Armour", short: "ARM", symbol: "armor", rangeKm: 16 },
	mechanized: { label: "Mechanised", short: "MECH", symbol: "mechanized", rangeKm: 16 },
	artillery: { label: "Artillery", short: "ART", symbol: "artillery", rangeKm: 30 },
	air_defence: { label: "Air defence", short: "AD", symbol: "air_defence", rangeKm: 42 },
	marine: { label: "Marines", short: "MAR", symbol: "marine", rangeKm: 12 },
	paratrooper: { label: "Paratroopers", short: "ABN", symbol: "paratrooper", rangeKm: 14 },
	mountaineer: { label: "Mountaineers", short: "MTN", symbol: "mountaineer", rangeKm: 12 },
	commando: { label: "Kommandoeinheit", short: "CMD", symbol: "commando", rangeKm: 14 },
	fighter_squadron: { label: "Fighters", short: "AIR", symbol: "air", rangeKm: 150 },
	bomber_squadron: { label: "Bombers", short: "AIR", symbol: "air", rangeKm: 170 }
};

export const unitTypeMeta = (unitType: string): UnitTypeMeta =>
	UNIT_TYPE_META[unitType] ?? {
		label: unitType,
		short: unitType.slice(0, 4).toUpperCase(),
		symbol: "infantry",
		rangeKm: 12
	};

export interface FormationUnitInput {
	unitType: string;
	strength: number;
	maxStrength?: number;
	organization: number;
	attack?: number;
	defense?: number;
	combatWidth?: number;
	destroyed?: boolean;
}

export interface FormationInput {
	key: string;
	name: string;
	kind: "division" | "airgroup" | null;
	commander?: string | null;
	isMine?: boolean;
	isEngaged?: boolean;
	destroyed?: boolean;
	memberCount?: number;
	standingCount?: number;
	strength: number;
	maxStrength: number;
	organization: number;
	combatWidth: number;
	units?: FormationUnitInput[];
	airSupport?: number;
	supports?: string | null;
}

export interface SideInput {
	id?: number;
	name: string;
	formations: FormationInput[];
	strength?: number;
	standing?: number;
	destroyed?: number;
	damageDealt?: number;
	units?: { name?: string; unitType: string; destroyed?: boolean }[];
}

export interface RoundInput {
	number: number;
	attackerDamage: number;
	defenderDamage: number;
	attackersEngaged: number;
	defendersEngaged: number;
	at?: string | Date | null;
}

export interface BattleMapInput {
	battle: {
		id: number;
		regionId: number;
		terrain: string;
		phase: "preparation" | "planning" | "active" | "ended" | string;
		status: string;
		startedAt: string | Date;
		endedAt?: string | Date | null;
		fortification: number;
		fortificationReduction: number;
	};
	attacker: SideInput;
	defender: SideInput;
	rounds: RoundInput[];
	conditions: { weather: string; night: boolean; cover: string };
	forecast?: {
		projectedWinner: "attacker" | "defender" | "stalemate";
		roundsRemaining: number | null;
		confidence: "low" | "medium" | "high";
		avgAttackerDamage: number;
		avgDefenderDamage: number;
		sampleSize: number;
		lead: "attacker" | "defender" | "even";
	} | null;
	geography: TacticalGeography;
	viewerSide?: Side | null;
}

export interface BattleEnvironment {
	geo: TacticalGeography;
	seed: number;
	network: RoadNetwork;
	rivers: RiverLine[];
	grid: TerrainGrid;
	contours: ContourSegment[];
	settlements: Settlement[];
	/** Baked real-geodata sector when one was supplied; null for the generated fallback. */
	sector: BakedSector | null;
	source: "baked" | "procedural";
	attribution: string[];
}

const ENV_CACHE = new Map<string, BattleEnvironment>();

/** Build (and cache) the static geography of a battle sector, preferring baked geodata when present. */
export function buildEnvironment(geo: TacticalGeography, sector: BakedSector | null = null): BattleEnvironment {
	const key = [
		geo.battleId,
		geo.regionId,
		geo.terrain,
		geo.center.lat,
		geo.center.lon,
		geo.infrastructure,
		geo.airbase,
		geo.radar,
		geo.neighbors.map((n) => n.id).join(","),
		sector
			? `sector:${sector.checksum ?? `${sector.roads.length}:${sector.rivers.length}:${sector.places.length}`}`
			: "procedural"
	].join("|");
	const cached = ENV_CACHE.get(key);
	if (cached) return cached;

	let network = buildRoadNetwork(geo);
	let rivers = buildRivers(geo);
	let grid = buildTerrainGrid(geo, geo.neighbors);
	let contours = buildContours(grid);
	let settlements = buildSettlements(geo, network);
	let source: BattleEnvironment["source"] = "procedural";
	let attribution: string[] = [];

	if (sector && (!sector.checksum || verifySectorChecksum(sector))) {
		try {
			const sectorNetwork = sectorRoadNetwork(sector);
			const sectorRiversList = sectorRivers(sector);
			const sectorGrid = sectorTerrainGrid(sector, geo);
			const sectorContourList = sectorContours(sector, geo);
			const sectorSettlementList = sectorSettlements(sector, geo);
			network = sectorNetwork.edges.length ? sectorNetwork : buildRoadNetwork(geo);
			rivers = sectorRiversList.length ? sectorRiversList : buildRivers(geo);
			grid = sectorGrid;
			contours = sectorContourList.length ? sectorContourList : buildContours(sectorGrid);
			settlements = sectorSettlementList.length ? sectorSettlementList : buildSettlements(geo, network);
			attribution = attributionLines(sector);
			source = "baked";
		} catch {
			network = buildRoadNetwork(geo);
			rivers = buildRivers(geo);
			grid = buildTerrainGrid(geo, geo.neighbors);
			contours = buildContours(grid);
			settlements = buildSettlements(geo, network);
			source = "procedural";
			attribution = [];
		}
	}

	const env: BattleEnvironment = {
		geo,
		seed: hash32(geo.battleId, geo.regionId, 0x5eed),
		network,
		rivers,
		grid,
		contours,
		settlements,
		sector: source === "baked" ? sector : null,
		source,
		attribution
	};
	if (ENV_CACHE.size > 3) ENV_CACHE.delete(ENV_CACHE.keys().next().value!);
	ENV_CACHE.set(key, env);
	return env;
}

export interface BattleUnit {
	key: string;
	name: string;
	side: Side;
	nation: string;
	kind: "division" | "airgroup" | "unit" | "scenario";
	unitType: string;
	unitTypes: string[];
	meta: UnitTypeMeta;
	strength: number;
	maxStrength: number;
	strengthPct: number;
	organization: number;
	supply: number;
	memberCount: number;
	standingCount: number;
	combatWidth: number;
	attack: number;
	defense: number;
	commander: string | null;
	isMine: boolean;
	destroyed: boolean;
	isEngaged: boolean;
	position: Pt;
	posture: Posture;
	facing: Pt;
	marchTarget: Pt | null;
	footprint: Footprint;
	composition: TerrainComposition;
	terrainCover: number;
	tags: string[];
	pips: number;
	rangeKm: number;
	echelon: "I" | "II" | "X" | "XX";
	scenario: boolean;
	crowded: boolean;
	stackCount: number;
	suppression: number;
	nightFighting: boolean;
	thermal: boolean;
	activeProtection: boolean;
	airSupport: number;
	higherHq: string;
	sceneOrder?: SceneOrder;
	/** APP-6/MIL-STD-2525-shaped symbology fields and provisional 30-char SIDC. */
	symbology: SymbologyFields;
	sidc: string;
	/** ATP 4-16-inspired March plan (null unless marching on a road route). */
	marchPlan: MarchPlan | null;
	routeStatus: RouteStatus | null;
	/** FM 3-34-inspired gap crossing assessment when the footprint touches a river. */
	gapCrossing: GapCrossingAssessment | null;
}

export type SceneOrder = "move" | "fast" | "stop" | "hold_fire" | "hunt" | "garrison";

export interface ObjectivePoint {
	id: string;
	name: string;
	kind: Settlement["kind"];
	point: Pt;
	owner: Side | "contested" | "neutral";
	points: number;
}

export interface BattleMapModel {
	env: BattleEnvironment;
	units: BattleUnit[];
	objectives: ObjectivePoint[];
	ground: { attacker: number; defender: number; neutral: number };
	casualties: { attacker: number; defender: number; names: { name: string; side: Side }[] };
	vp: { attacker: number; defender: number };
	attackerCentroid: Pt;
	defenderCentroid: Pt;
}

export interface MapOverrides {
	postures?: Record<string, Posture>;
	marches?: Record<string, Pt>;
	sceneOrders?: Record<string, SceneOrder>;
	scenarioUnits?: ScenarioUnit[];
}

const clampPt = (p: Pt, pad = 6): Pt => ({
	x: clamp(p.x, -EXTENT.halfW + pad, EXTENT.halfW - pad),
	y: clamp(p.y, -EXTENT.halfH + pad, EXTENT.halfH - pad)
});

function sideZones(battleId: number) {
	const rng = mulberry32(hash32(battleId, 0x2a1e));
	const angle = (rng() - 0.5) * 1.3;
	const dir = { x: Math.cos(angle), y: Math.sin(angle) };
	const side = perp(dir);
	const lane = (rng() - 0.5) * 8;
	return {
		attacker: clampPt({ x: -dir.x * 20 + side.x * lane, y: -dir.y * 20 + side.y * lane }),
		defender: clampPt({ x: dir.x * 20 - side.x * lane, y: dir.y * 20 - side.y * lane }),
		dir,
		side
	};
}

function placeSide(center: Pt, dir: Pt, side4: Pt, battleId: number, sideIndex: number, count: number): Pt[] {
	const out: Pt[] = [];
	const rot = (hash32(battleId, sideIndex, 0x77) % 1000) / 1000;
	for (let i = 0; i < count; i++) {
		const rng = mulberry32(hash32(battleId, sideIndex, i, 0x31));
		const golden = i * 2.39996 + rot * Math.PI * 2;
		const r = Math.sqrt((i + 0.55) / Math.max(1, count));
		const along = Math.cos(golden) * r * 14 + (rng() - 0.5) * 2.4;
		const across = Math.sin(golden) * r * 8.5 + (rng() - 0.5) * 2.4;
		const p = {
			x: center.x + dir.x * along + side4.x * across,
			y: center.y + dir.y * along + side4.y * across
		};
		out.push(clampPt(p, 7));
	}
	return out;
}

const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

function formationUnitType(f: FormationInput): string {
	if (!f.units?.length) return f.kind === "airgroup" ? "fighter_squadron" : "infantry";
	const counts = new Map<string, number>();
	for (const u of f.units) counts.set(u.unitType, (counts.get(u.unitType) ?? 0) + 1);
	let best = f.units[0]!.unitType;
	let bestCount = 0;
	for (const [type, n] of counts) {
		if (n > bestCount || (n === bestCount && type < best)) {
			best = type;
			bestCount = n;
		}
	}
	return best;
}

function unitEchelon(f: FormationInput): "I" | "II" | "X" | "XX" {
	if (f.kind === "division") return "XX";
	if (f.kind === "airgroup") return "X";
	return "II";
}

function tagsFor(unit: Omit<BattleUnit, "tags">): string[] {
	const tags: string[] = [];
	if (unit.destroyed) return ["DEST"];
	if (unit.posture === "march") tags.push("MAR");
	if (unit.posture === "reserve") tags.push("RES");
	if (unit.strengthPct < 60) tags.push("DIS");
	if (unit.organization < 50) tags.push("EMP");
	if (unit.posture === "attack") tags.push("ADV");
	const meta = unit.meta;
	if (meta.symbol === "air_defence") tags.push("AD");
	else if (meta.symbol === "air") tags.push("AIR");
	else if (meta.symbol === "mechanized") tags.push("MECH");
	else if (meta.symbol === "artillery") tags.push("ART");
	else if (meta.symbol === "engineer") tags.push("ENG");
	return [...new Set(tags)].slice(0, 4);
}

const ROAD_WORST_ORDER: Record<RoadClass, number> = { motorway: 0, trunk: 1, primary: 2, secondary: 3 };

function worstRoadClass(classes: RoadClass[]): RoadClass | undefined {
	if (!classes.length) return undefined;
	let worst = classes[0]!;
	for (const cls of classes) {
		if (ROAD_WORST_ORDER[cls] > ROAD_WORST_ORDER[worst]) worst = cls;
	}
	return worst;
}

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
	const orient = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
	const o1 = orient(a, b, c);
	const o2 = orient(a, b, d);
	const o3 = orient(c, d, a);
	const o4 = orient(c, d, b);
	return o1 * o2 < 0 && o3 * o4 < 0;
}

/** How many distinct major rivers (not minor streams) a route crosses. */
function countRiverCrossings(route: Pt[], rivers: RiverLine[]): number {
	if (route.length < 2) return 0;
	let count = 0;
	for (const river of rivers) {
		if (river.widthKm < 0.35) continue;
		let crossed = false;
		for (let i = 0; i < route.length - 1 && !crossed; i++) {
			for (let j = 0; j < river.points.length - 1; j++) {
				if (segmentsCross(route[i]!, route[i + 1]!, river.points[j]!, river.points[j + 1]!)) {
					crossed = true;
					break;
				}
			}
		}
		if (crossed) count++;
	}
	return count;
}

function nearestRiver(position: Pt, rivers: RiverLine[]): { distance: number; widthKm: number } | null {
	let best: { distance: number; widthKm: number } | null = null;
	for (const river of rivers) {
		const nearest = nearestOnPolyline(position, river.points);
		if (!nearest) continue;
		if (!best || nearest.distance < best.distance) best = { distance: nearest.distance, widthKm: river.widthKm };
	}
	return best;
}

/** Build the full battle map model (environment + placed units + intel). */
export function buildBattleMapModel(
	input: BattleMapInput,
	env: BattleEnvironment,
	overrides: MapOverrides = {}
): BattleMapModel {
	type UnitDerivedKey =
		| "footprint"
		| "composition"
		| "terrainCover"
		| "tags"
		| "crowded"
		| "stackCount"
		| "symbology"
		| "sidc"
		| "marchPlan"
		| "routeStatus"
		| "gapCrossing";

	const { battle, attacker, defender } = input;
	const seed = env.seed;
	const zones = sideZones(battle.id);
	const attackerPlaced = placeSide(zones.attacker, zones.dir, zones.side, battle.id, 0, attacker.formations.length);
	const defenderPlaced = placeSide(
		zones.defender,
		{ x: -zones.dir.x, y: -zones.dir.y },
		zones.side,
		battle.id,
		1,
		defender.formations.length
	);

	const attackerCentroid =
		attackerPlaced.length > 0
			? {
					x: avg(attackerPlaced.map((p) => p.x)),
					y: avg(attackerPlaced.map((p) => p.y))
				}
			: zones.attacker;
	const defenderCentroid =
		defenderPlaced.length > 0
			? {
					x: avg(defenderPlaced.map((p) => p.x)),
					y: avg(defenderPlaced.map((p) => p.y))
				}
			: zones.defender;

	const raw: Omit<BattleUnit, UnitDerivedKey>[] = [];

	const addFormation = (side: Side, f: FormationInput, position: Pt, nation: string, index: number) => {
		const unitType = formationUnitType(f);
		const meta = unitTypeMeta(unitType);
		const strengthPct = f.maxStrength > 0 ? clamp((f.strength / f.maxStrength) * 100, 0, 100) : 100;
		const destroyed = !!f.destroyed || f.standingCount === 0 || f.strength <= 0;
		const org = clamp(Math.round(f.organization ?? 0), 0, 100);
		const unitTypes = [...new Set((f.units ?? []).map((u) => u.unitType))];
		const unitAttack = avg((f.units ?? []).map((u) => u.attack ?? 0).filter((n) => n > 0));
		const unitDefense = avg((f.units ?? []).map((u) => u.defense ?? 0).filter((n) => n > 0));
		const baseAttack =
			unitAttack || (meta.symbol === "armor" ? 45 : meta.symbol === "artillery" ? 40 : meta.symbol === "air" ? 65 : 20);
		const baseDefense = unitDefense || (meta.symbol === "armor" ? 38 : meta.symbol === "air" ? 30 : 22);
		const postureOverride = overrides.postures?.[f.key];
		const defPosture: Posture = destroyed
			? "reserve"
			: f.isEngaged === false || (f.isEngaged === undefined && f.standingCount === 0)
				? "reserve"
				: side === "attacker"
					? "attack"
					: "defend";
		const posture = postureOverride ?? defPosture;
		const memberCount = f.memberCount ?? f.units?.length ?? 1;
		const standingCount = f.standingCount ?? (destroyed ? 0 : memberCount);
		const scenario = false;
		raw.push({
			key: f.key,
			name: f.name,
			side,
			nation,
			kind: f.kind ?? "unit",
			unitType,
			unitTypes: unitTypes.length ? unitTypes : [unitType],
			meta,
			strength: f.strength,
			maxStrength: f.maxStrength,
			strengthPct: destroyed ? 0 : strengthPct,
			organization: org,
			supply: clamp(Math.round(58 + org * 0.42), 0, 100),
			memberCount,
			standingCount,
			combatWidth: Math.max(1, f.combatWidth ?? 1),
			attack: Math.round(baseAttack),
			defense: Math.round(baseDefense),
			commander: f.commander ?? null,
			isMine: !!f.isMine,
			destroyed,
			isEngaged: f.isEngaged ?? posture !== "reserve",
			position,
			posture,
			facing: { x: 1, y: 0 },
			marchTarget: overrides.marches?.[f.key] ?? null,
			sceneOrder: overrides.sceneOrders?.[f.key],
			pips: destroyed ? 0 : clamp(Math.ceil(strengthPct / 20), 1, 5),
			rangeKm: meta.rangeKm,
			echelon: unitEchelon(f),
			scenario,
			suppression: clamp(100 - org, 0, 100),
			nightFighting: ["armor", "mechanized", "air", "commando"].includes(meta.symbol),
			thermal: ["armor", "mechanized", "air", "artillery"].includes(meta.symbol),
			activeProtection: ["armor", "mechanized"].includes(meta.symbol),
			airSupport: f.airSupport ?? 1,
			higherHq: f.commander
				? `Commander ${f.commander}`
				: `${side === "attacker" ? attacker.name : defender.name} command`,
			index
		} as Omit<BattleUnit, UnitDerivedKey> & {
			index: number;
		});
	};

	attacker.formations.forEach((f, i) => addFormation("attacker", f, attackerPlaced[i]!, attacker.name, i));
	defender.formations.forEach((f, i) => addFormation("defender", f, defenderPlaced[i]!, defender.name, i));

	// Scenario editor units (local, not persisted to the database).
	const scenarioUnits = overrides.scenarioUnits ?? [];
	const scenarioSideCounts = { attacker: 0, defender: 0 };
	for (const su of scenarioUnits) {
		const side = su.side;
		const idx = scenarioSideCounts[side]++;
		const rng = mulberry32(hash32(battle.id, side === "attacker" ? 0xaa : 0xbb, idx, 0x12));
		const zone = side === "attacker" ? zones.attacker : zones.defender;
		const p = clampPt({
			x: zone.x + zones.dir.x * (rng() - 0.5) * 16 + zones.side.x * (rng() - 0.5) * 12,
			y: zone.y + zones.dir.y * (rng() - 0.5) * 16 + zones.side.y * (rng() - 0.5) * 12
		});
		const meta = unitTypeMeta(su.unitType);
		const posture = overrides.postures?.[su.key] ?? "defend";
		raw.push({
			key: su.key,
			name: su.name,
			side,
			nation: su.nation,
			kind: "scenario",
			unitType: su.unitType,
			unitTypes: [su.unitType],
			meta,
			strength: 100,
			maxStrength: 100,
			strengthPct: 100,
			organization: 85,
			supply: 90,
			memberCount: su.echelon === "XX" || su.echelon === "X" ? 6 : 3,
			standingCount: su.echelon === "XX" || su.echelon === "X" ? 6 : 3,
			combatWidth: su.unitType === "armor" ? 4 : 2,
			attack: meta.symbol === "armor" ? 48 : meta.symbol === "artillery" ? 42 : 24,
			defense: meta.symbol === "armor" ? 40 : 26,
			commander: null,
			isMine: side === input.viewerSide,
			destroyed: false,
			isEngaged: true,
			position: p,
			posture,
			facing: { x: 1, y: 0 },
			marchTarget: overrides.marches?.[su.key] ?? null,
			sceneOrder: overrides.sceneOrders?.[su.key],
			pips: 5,
			rangeKm: meta.rangeKm,
			echelon: su.echelon,
			scenario: true,
			suppression: 15,
			nightFighting: ["armor", "mechanized", "air"].includes(meta.symbol),
			thermal: ["armor", "mechanized", "air", "artillery"].includes(meta.symbol),
			activeProtection: ["armor", "mechanized"].includes(meta.symbol),
			airSupport: 1,
			higherHq: `${side === "attacker" ? attacker.name : defender.name} (scenario)`
		} as (typeof raw)[number]);
	}

	// First pass: facing and footprint.
	const units: BattleUnit[] = [];
	for (const u of raw) {
		const enemyCentroid = u.side === "attacker" ? defenderCentroid : attackerCentroid;
		let facing = normalize({ x: enemyCentroid.x - u.position.x, y: enemyCentroid.y - u.position.y });
		if (!Number.isFinite(facing.x) || (facing.x === 0 && facing.y === 0)) facing = { x: 1, y: 0 };
		let marchTarget: Pt | null = u.marchTarget;
		let route: Pt[] | null = null;
		let roadRoute = null as ReturnType<typeof routeAlongRoads> | null;
		if (u.posture === "march") {
			if (!marchTarget) {
				marchTarget = clampPt(enemyCentroid, 10);
				// Offset the default destination slightly so two units do not share one point.
				const jitter = mulberry32(hash32(seed, u.name.length, u.position.x * 10, u.position.y * 10));
				marchTarget = clampPt(
					{ x: marchTarget.x + (jitter() - 0.5) * 14, y: marchTarget.y + (jitter() - 0.5) * 10 },
					8
				);
			}
			facing = normalize({ x: marchTarget.x - u.position.x, y: marchTarget.y - u.position.y });
			roadRoute = routeAlongRoads(env.network, u.position, marchTarget);
			route = roadRoute.points;
		}
		const footprint = buildFootprint({
			position: u.position,
			posture: u.posture,
			facing,
			combatWidth: u.combatWidth,
			strength: u.strengthPct,
			route,
			marchTarget,
			rivers: env.rivers
		});
		const composition = footprintComposition(env.grid, footprint.polygon);
		const terrainCover = TERRAIN_COVER[composition.dominant];
		const unit: BattleUnit = {
			...u,
			facing,
			marchTarget,
			footprint,
			composition,
			terrainCover,
			tags: [],
			crowded: false,
			stackCount: 1,
			symbology: {
				affiliation: u.side === "attacker" ? "hostile" : "friend",
				symbolSet: "land_unit",
				echelon: "battalion",
				status: "present",
				functionId: "UNK"
			},
			sidc: "",
			marchPlan: null,
			routeStatus: null,
			gapCrossing: null
		};
		unit.tags = tagsFor(unit);

		const engineerSupport =
			unit.kind === "division" ||
			unit.meta.symbol === "mechanized" ||
			unit.meta.symbol === "commando" ||
			unit.unitTypes.some((type) => type === "mechanized" || type === "commando");

		// ATP 4-16-inspired March plan for road-stretched footprints.
		if (unit.posture === "march" && !unit.destroyed && footprint.routeKm != null && footprint.routeKm > 0) {
			const roadClass = worstRoadClass(roadRoute?.roadClasses ?? []);
			const plan = planMarch({
				routeKm: footprint.routeKm,
				combatWidth: unit.combatWidth,
				vehicleCount: defaultVehicleCount(unit.combatWidth),
				roadClass,
				weather: input.conditions.weather,
				night: input.conditions.night,
				terrainClass: composition.dominant,
				riverCrossings: countRiverCrossings(footprint.route ?? route ?? [], env.rivers),
				engineerSupport,
				threatLevel: unit.side === "attacker" ? "medium" : "low"
			});
			unit.marchPlan = plan;
			unit.routeStatus = plan.routeStatus;
			unit.tags = [...new Set([...unit.tags, plan.routeStatus.toUpperCase()])].slice(0, 5);
		}

		// FM 3-34-inspired gap crossing assessment when the footprint touches a river.
		if (!unit.destroyed) {
			const nearest = nearestRiver(unit.position, env.rivers);
			const radius = footprintRadius(unit.combatWidth, unit.strengthPct);
			if (nearest && (footprint.clippedByRiver || nearest.distance <= radius * 1.6 + nearest.widthKm + 1.3)) {
				const bridgingAssets =
					unit.posture === "attack" && engineerSupport
						? "hasty"
						: unit.posture === "defend" && engineerSupport
							? "deliberate"
							: "none";
				unit.gapCrossing = assessGapCrossing({
					riverWidthKm: nearest.widthKm,
					terrain: composition.dominant,
					bridgingAssets,
					engineerSupport,
					threatLevel: unit.posture === "attack" ? "high" : "medium",
					bridgeAvailable: false
				});
			}
		}

		unit.symbology = unitSymbology(unit);
		unit.sidc = buildSidc(unit.symbology);
		units.push(unit);
	}

	// Stacking / crowding: footprints close enough to share ground.
	for (const u of units) {
		if (u.destroyed) continue;
		let count = 0;
		for (const other of units) {
			if (other === u || other.destroyed) continue;
			if (dist(u.position, other.position) <= footprintRadius(u.combatWidth, u.strengthPct) * 1.9) count++;
		}
		u.stackCount = count + 1;
		u.crowded = count > 0;
	}

	// Ground share and objectives.
	const standing = units.filter((u) => !u.destroyed);
	let aCells = 0;
	let dCells = 0;
	let nCells = 0;
	for (const cell of env.grid.cells) {
		let bestSide: Side | null = null;
		let bestD = Infinity;
		for (const u of standing) {
			const d = dist(cell, u.position);
			if (d < bestD) {
				bestD = d;
				bestSide = u.side;
			}
		}
		if (!bestSide || bestD > 46) nCells++;
		else if (bestSide === "attacker") aCells++;
		else dCells++;
	}
	const totalCells = Math.max(1, aCells + dCells + nCells);
	const ground = {
		attacker: Math.round((aCells / totalCells) * 100),
		defender: Math.round((dCells / totalCells) * 100),
		neutral: Math.max(0, 100 - Math.round((aCells / totalCells) * 100) - Math.round((dCells / totalCells) * 100))
	};

	const objectivePoints: Record<Settlement["kind"], number> = {
		city: 60,
		town: 35,
		village: 20,
		airfield: 25,
		radar: 15,
		port: 20
	};
	const objectives: ObjectivePoint[] = env.settlements.map((s) => {
		let bestA = Infinity;
		let bestD = Infinity;
		for (const u of standing) {
			const d = dist(u.position, s.point);
			if (u.side === "attacker") bestA = Math.min(bestA, d);
			else bestD = Math.min(bestD, d);
		}
		let owner: ObjectivePoint["owner"] = "neutral";
		if (bestA < 30 && bestD < 30 && bestA < 15 && bestD < 15) owner = "contested";
		else if (bestA <= bestD && bestA < 34) owner = "attacker";
		else if (bestD < bestA && bestD < 34) owner = "defender";
		return {
			id: s.id,
			name: s.name,
			kind: s.kind,
			point: s.point,
			owner,
			points: objectivePoints[s.kind]
		};
	});

	const casualtyList: { name: string; side: Side }[] = [];
	for (const u of units) {
		if (u.destroyed) {
			casualtyList.push({ name: u.name, side: u.side });
			for (const m of input[u.side].units ?? []) {
				if (m.destroyed && m.name) casualtyList.push({ name: m.name, side: u.side });
			}
		}
	}
	const casualties = {
		attacker: units.filter((u) => u.side === "attacker" && u.destroyed).length,
		defender: units.filter((u) => u.side === "defender" && u.destroyed).length,
		names: casualtyList
	};

	const attackerDamage = units
		.filter((u) => u.side === "defender")
		.reduce((s, u) => s + Math.max(0, u.maxStrength - u.strength), 0);
	const defenderDamage = units
		.filter((u) => u.side === "attacker")
		.reduce((s, u) => s + Math.max(0, u.maxStrength - u.strength), 0);
	const vp = {
		attacker: Math.round(defenderDamage / 25) + casualties.defender * 2,
		defender: Math.round(attackerDamage / 25) + casualties.attacker * 2
	};

	return {
		env,
		units,
		objectives,
		ground,
		casualties,
		vp,
		attackerCentroid,
		defenderCentroid
	};
}

/** Build only the footprint for a unit after an interactive posture or march change. */
export function recomputeUnitFootprint(
	unit: BattleUnit,
	env: BattleEnvironment,
	posture: Posture,
	marchTarget: Pt | null
): Footprint {
	const route =
		posture === "march" && marchTarget ? routeAlongRoads(env.network, unit.position, marchTarget).points : null;
	return buildFootprint({
		position: unit.position,
		posture,
		facing: unit.facing,
		combatWidth: unit.combatWidth,
		strength: unit.strengthPct,
		route,
		marchTarget,
		rivers: env.rivers
	});
}

// ── Turn log, combat results and clock ────────────────────────────────────

export interface CombatResult {
	round: number;
	title: string;
	lines: string[];
}

const formatClock = (date: Date, offsetHours: number) => {
	const d = new Date(date.getTime() + offsetHours * 3_600_000);
	const pad = (n: number) => String(n).padStart(2, "0");
	const h = d.getUTCHours();
	return `${pad(h)}:${pad(d.getUTCMinutes())} ${h >= 6 && h < 20 ? "Day" : "Night"}`;
};

export function combatResultFor(
	input: Pick<BattleMapInput, "attacker" | "defender" | "rounds">,
	round: RoundInput
): CombatResult {
	const a = input.attacker.name;
	const d = input.defender.name;
	const lines: string[] = [];
	const first = round.attackerDamage >= round.defenderDamage ? a : d;
	const second = first === a ? d : a;
	const lead = Math.abs(round.attackerDamage - round.defenderDamage);
	lines.push(
		`${a} engaged ${round.attackersEngaged} unit${round.attackersEngaged === 1 ? "" : "s"}, ${d} engaged ${round.defendersEngaged} unit${round.defendersEngaged === 1 ? "" : "s"}.`
	);
	lines.push(
		`${first} got the first blow in. ${a} dealt ${round.attackerDamage}, ${d} dealt ${round.defenderDamage}.` +
			(lead === 0 ? " The exchange was even." : ` ${second} lost ground.`)
	);
	const destroyed = [
		...input.attacker.formations.filter((f) => f.destroyed).map((f) => f.name),
		...input.defender.formations.filter((f) => f.destroyed).map((f) => f.name)
	];
	if (destroyed.length) lines.push(`Destroyed: ${destroyed.slice(0, 3).join("; ")}.`);
	if (round.attackerDamage === 0 && round.defenderDamage === 0) {
		lines.push("Both sides held their fire; the front did not move.");
	}
	return { round: round.number, title: `Turn ${round.number}: 1 combat result`, lines };
}

export interface TurnLogEntry {
	round: number;
	tag: string;
	text: string;
	current?: boolean;
}

export function buildTurnLog(input: BattleMapInput): TurnLogEntry[] {
	const rounds = [...input.rounds].sort((x, y) => x.number - y.number);
	const start = new Date(input.battle.startedAt);
	const entries: TurnLogEntry[] = [];
	const a = input.attacker.name;
	const d = input.defender.name;
	entries.push({
		round: 0,
		tag: "T0.0 setup",
		text: `${a} attacked ${input.geography.regionName} (${input.battle.terrain}); ${d} defends. Fortification level ${input.battle.fortification} (${input.battle.fortificationReduction}% damage reduction).`
	});
	const roundCount = Math.max(1, rounds.length);
	for (const r of rounds) {
		entries.push({
			round: r.number,
			tag: `T${r.number}.4 combat`,
			text: `${a} engaged ${r.attackersEngaged} vs ${d} ${r.defendersEngaged}. Damage ${r.attackerDamage} / ${r.defenderDamage}.`
		});
		entries.push({
			round: r.number,
			tag: `T${r.number}.6 clock`,
			text: `Turn ${r.number} WEGO complete (60 min). Clock ${formatClock(start, r.number)}.`
		});
	}
	if (rounds.length === 0) {
		entries.push({
			round: 0,
			tag: "T1.0 order",
			text: `${input.battle.phase === "preparation" ? "Order phase open: both sides hand in orders." : "No rounds fought yet."}`
		});
	}
	void roundCount;
	return entries;
}

/** FM 3-0 AAR-inspired learning points for the battle console. */
export function afterActionObservations(model: BattleMapModel, rounds: RoundInput[]): AarObservation[] {
	const input: AarInput = {
		units: model.units.map((u) => ({
			name: u.name,
			side: u.side,
			posture: u.posture,
			strengthPct: u.strengthPct,
			organization: u.organization,
			supply: u.supply,
			stackCount: u.stackCount,
			crowded: u.crowded,
			terrain: u.composition.dominant,
			clippedByRiver: u.footprint.clippedByRiver,
			attack: u.attack,
			defense: u.defense
		})),
		objectives: model.objectives.map((o) => ({ name: o.name, owner: o.owner, points: o.points })),
		casualtyCounts: { attacker: model.casualties.attacker, defender: model.casualties.defender },
		ground: model.ground,
		rounds: rounds.map((r) => ({
			number: r.number,
			attackerDamage: r.attackerDamage,
			defenderDamage: r.defenderDamage,
			attackersEngaged: r.attackersEngaged,
			defendersEngaged: r.defendersEngaged
		}))
	};
	return analyzeAfterAction(input);
}

/** Latest combat result, or the one for a particular round. */
export function latestCombatResult(input: BattleMapInput, roundNumber?: number | null): CombatResult | null {
	const rounds = [...input.rounds].sort((x, y) => x.number - y.number);
	if (!rounds.length) return null;
	const round =
		roundNumber != null
			? (rounds.find((r) => r.number === roundNumber) ?? rounds[rounds.length - 1]!)
			: rounds[rounds.length - 1]!;
	return combatResultFor(input, round);
}

export function turnState(input: BattleMapInput) {
	const rounds = [...input.rounds].sort((x, y) => x.number - y.number);
	const lastRound = rounds[rounds.length - 1]?.number ?? 0;
	const turn = clamp(lastRound + (input.battle.phase === "ended" ? 0 : 1), 1, 24);
	const start = new Date(input.battle.startedAt);
	const clock = input.battle.phase === "preparation" ? "Order phase" : formatClock(start, lastRound);
	const phaseLabel =
		input.battle.phase === "preparation"
			? "Order phase"
			: input.battle.phase === "planning"
				? "Planning"
				: input.battle.phase === "active"
					? input.battle.phase === "active" && rounds.length
						? "Resolve pulse"
						: "Order phase"
					: "Ended";
	return { turn, maxTurns: 24, clock, phaseLabel, roundCount: rounds.length };
}

// ── Scenario editor unit database ─────────────────────────────────────────

export interface CatalogUnit {
	id: string;
	nation: string;
	name: string;
	unitType: string;
	echelon: "I" | "II" | "X" | "XX";
	points: number;
}

export interface ScenarioUnit {
	key: string;
	id: string;
	nation: string;
	side: Side;
	name: string;
	unitType: string;
	echelon: "I" | "II" | "X" | "XX";
	points: number;
}

type CatalogRow = [name: string, unitType: string, echelon: "I" | "II" | "X" | "XX", points: number];

const NATION_ROWS: Record<string, CatalogRow[]> = {
	Germany: [
		["PzBtl 363 (Leopard 2A6)", "armor", "II", 220],
		["PzBtl 104", "armor", "II", 190],
		["PzGrenBtl 112", "mechanized", "II", 160],
		["PzArtBtl 131", "artillery", "II", 140],
		["AufklBtl 8", "infantry", "II", 90],
		["PzPiBtl 8", "mechanized", "II", 85],
		["Panzerbrigade 37", "mechanized", "XX", 520]
	],
	Poland: [
		["1 Batalion Czołgów", "armor", "II", 200],
		["17 Batalion Zmechanizowany", "mechanized", "II", 155],
		["18 Pułk Artylerii", "artillery", "II", 135],
		["18 Batalion Saperów", "mechanized", "II", 80],
		["18 Batalion Rozpoznawczy", "infantry", "II", 85],
		["18 Dywizja Zmechanizowana", "mechanized", "XX", 500]
	],
	Lithuania: [
		["Grand Duchess Birutė Uhlan Bn", "armor", "II", 170],
		["King Mindaugas Hussar Bn", "mechanized", "II", 145],
		["General Romualdas Giedraitis Arty Bn", "artillery", "II", 120],
		["Engineer Battalion", "mechanized", "II", 75],
		["Iron Wolf Brigade", "mechanized", "XX", 450]
	],
	Latvia: [
		["1st Mechanised Infantry Bn", "mechanized", "II", 150],
		["2nd Mechanised Infantry Bn", "mechanized", "II", 140],
		["Artillery Battalion", "artillery", "II", 120],
		["Combat Support Battalion", "infantry", "II", 80],
		["1st Mechanised Brigade", "mechanized", "XX", 440]
	],
	Estonia: [
		["Scouts Battalion", "infantry", "II", 120],
		["Kalev Infantry Battalion", "infantry", "II", 135],
		["Artillery Battalion", "artillery", "II", 115],
		["Engineer Battalion", "mechanized", "II", 75],
		["1st Infantry Brigade", "infantry", "XX", 420]
	],
	Belarus: [
		["1st Tank Battalion", "armor", "II", 185],
		["2nd Motor Rifle Battalion", "mechanized", "II", 140],
		["Artillery Group", "artillery", "II", 130],
		["Reconnaissance Company", "infantry", "II", 80],
		["120th Mechanised Brigade", "mechanized", "XX", 470]
	],
	Russia: [
		["1st Motor Rifle Battalion", "mechanized", "II", 150],
		["2nd Tank Battalion", "armor", "II", 195],
		["Artillery Battalion (2S19)", "artillery", "II", 145],
		["Air Defence Battery (Pantsir)", "air_defence", "II", 130],
		["Reconnaissance Company", "infantry", "II", 85],
		["Tank Regiment", "armor", "XX", 540]
	],
	"United Kingdom": [
		["Royal Tank Regiment Sqn", "armor", "II", 190],
		["1st Battalion The Rifles", "mechanized", "II", 150],
		["29 Commando Regiment RA", "artillery", "II", 135],
		["20th Armoured Brigade", "armor", "XX", 510]
	],
	"United States": [
		["1st Battalion, 68th Armor", "armor", "II", 205],
		["1st Battalion, 6th Infantry", "mechanized", "II", 155],
		["1st Battalion, 77th Field Artillery", "artillery", "II", 145],
		["Air Defence Battery (Patriot)", "air_defence", "II", 140],
		["Brigade Combat Team", "mechanized", "XX", 560]
	]
};

export const NATIONS = Object.keys(NATION_ROWS);

export const CATALOG: CatalogUnit[] = NATIONS.flatMap((nation) =>
	NATION_ROWS[nation]!.map(([name, unitType, echelon, points], i) => ({
		id: `${nation.toLowerCase().replace(/[^a-z]+/g, "-")}-${i}`,
		nation,
		name,
		unitType,
		echelon,
		points
	}))
);

export function catalogFor(nation: string): CatalogUnit[] {
	return CATALOG.filter((u) => u.nation === nation);
}

export function scenarioUnitFrom(catalog: CatalogUnit, side: Side, seq: number): ScenarioUnit {
	return {
		key: `s:${catalog.id}:${side}:${seq}`,
		id: catalog.id,
		nation: catalog.nation,
		side,
		name: catalog.name,
		unitType: catalog.unitType,
		echelon: catalog.echelon,
		points: catalog.points
	};
}

// ── Save / load local scenario JSON ───────────────────────────────────────

export interface ScenarioFile {
	version: 1;
	regionId: number;
	battleId: number;
	postures: Record<string, Posture>;
	marches: Record<string, [number, number]>;
	sceneOrders: Record<string, SceneOrder>;
	scenarioUnits: ScenarioUnit[];
}

export function serializeScenario(input: {
	battleId: number;
	regionId: number;
	postures: Record<string, Posture>;
	marches: Record<string, Pt>;
	sceneOrders: Record<string, SceneOrder>;
	scenarioUnits: ScenarioUnit[];
}): string {
	const marches: Record<string, [number, number]> = {};
	for (const [key, p] of Object.entries(input.marches)) {
		marches[key] = [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100];
	}
	const file: ScenarioFile = {
		version: 1,
		regionId: input.regionId,
		battleId: input.battleId,
		postures: input.postures,
		marches,
		sceneOrders: input.sceneOrders,
		scenarioUnits: input.scenarioUnits
	};
	return JSON.stringify(file, null, 2);
}

const POSTURE_SET = new Set<Posture>(["defend", "attack", "screen", "march", "reserve"]);
const ORDER_SET = new Set<SceneOrder>(["move", "fast", "stop", "hold_fire", "hunt", "garrison"]);

export interface ParsedScenario {
	regionId: number;
	battleId: number;
	postures: Record<string, Posture>;
	marches: Record<string, Pt>;
	sceneOrders: Record<string, SceneOrder>;
	scenarioUnits: ScenarioUnit[];
}

export function parseScenario(text: string): ParsedScenario | null {
	try {
		const raw = JSON.parse(text) as Partial<ScenarioFile>;
		if (!raw || typeof raw !== "object") return null;
		const postures: Record<string, Posture> = {};
		for (const [key, value] of Object.entries(raw.postures ?? {})) {
			if (typeof value === "string" && POSTURE_SET.has(value as Posture)) postures[key] = value as Posture;
		}
		const marches: Record<string, Pt> = {};
		for (const [key, value] of Object.entries(raw.marches ?? {})) {
			if (
				Array.isArray(value) &&
				value.length === 2 &&
				value.every((n) => typeof n === "number" && Number.isFinite(n))
			) {
				marches[key] = { x: value[0]!, y: value[1]! };
			}
		}
		const sceneOrders: Record<string, SceneOrder> = {};
		for (const [key, value] of Object.entries(raw.sceneOrders ?? {})) {
			if (typeof value === "string" && ORDER_SET.has(value as SceneOrder)) sceneOrders[key] = value as SceneOrder;
		}
		const scenarioUnits: ScenarioUnit[] = [];
		if (Array.isArray(raw.scenarioUnits)) {
			for (const u of raw.scenarioUnits) {
				if (!u || typeof u !== "object") continue;
				const item = u as Partial<ScenarioUnit>;
				if (typeof item.key !== "string" || typeof item.name !== "string") continue;
				if (item.side !== "attacker" && item.side !== "defender") continue;
				scenarioUnits.push({
					key: item.key,
					id: typeof item.id === "string" ? item.id : item.key,
					nation: typeof item.nation === "string" ? item.nation : "Unknown",
					side: item.side,
					name: item.name,
					unitType: typeof item.unitType === "string" ? item.unitType : "infantry",
					echelon: item.echelon === "XX" || item.echelon === "X" || item.echelon === "I" ? item.echelon : "II",
					points: typeof item.points === "number" ? item.points : 100
				});
			}
		}
		return {
			regionId: typeof raw.regionId === "number" ? raw.regionId : 0,
			battleId: typeof raw.battleId === "number" ? raw.battleId : 0,
			postures,
			marches,
			sceneOrders,
			scenarioUnits
		};
	} catch {
		return null;
	}
}

// ── Globe markers ─────────────────────────────────────────────────────────

export interface GlobeMarker {
	kind: "unit" | "airfield" | "radar" | "port" | "objective";
	side: Side | null;
	name: string;
	lat: number;
	lon: number;
	rangeKm: number;
	selected?: boolean;
}

export function globeMarkers(model: BattleMapModel, selectedKey: string | null): GlobeMarker[] {
	const { geo } = model.env;
	const out: GlobeMarker[] = [];
	for (const u of model.units) {
		if (u.destroyed) continue;
		const ll = unprojectLocal(geo.center, u.position);
		out.push({
			kind: "unit",
			side: u.side,
			name: u.name,
			lat: ll.lat,
			lon: ll.lon,
			rangeKm: u.rangeKm,
			selected: u.key === selectedKey
		});
	}
	for (const s of model.env.settlements) {
		if (s.kind === "city" || s.kind === "airfield" || s.kind === "radar" || s.kind === "port") {
			const ll = unprojectLocal(geo.center, s.point);
			out.push({
				kind: s.kind === "city" ? "objective" : s.kind,
				side: null,
				name: s.name,
				lat: ll.lat,
				lon: ll.lon,
				rangeKm: s.kind === "airfield" ? 120 : 0
			});
		}
	}
	// Neighbouring regions' airfields and radars show up as operational sites.
	for (const n of geo.neighbors) {
		const pt = projectNeighbor(geo, n);
		const ll = unprojectLocal(geo.center, pt);
		if ((n.airbase ?? 0) > 0) {
			out.push({ kind: "airfield", side: null, name: `${n.name} Airfield`, lat: ll.lat, lon: ll.lon, rangeKm: 100 });
		}
		if ((n.radar ?? 0) > 0) {
			out.push({ kind: "radar", side: null, name: `${n.name} Radar`, lat: ll.lat, lon: ll.lon, rangeKm: 70 });
		}
	}
	return out;
}

function projectNeighbor(geo: TacticalGeography, n: NeighborRegion): Pt {
	const rx = EXTENT.halfW * 0.9;
	const ry = EXTENT.halfH * 0.88;
	const p = { x: 0, y: 0 };
	// Keep this in sync with roads.neighborPoint without importing a cycle.
	const kx = Math.cos((geo.center.lat * Math.PI) / 180) * 111.32;
	const x = (n.lon - geo.center.lon) * kx;
	const y = -(n.lat - geo.center.lat) * 110.57;
	const m = Math.max(1, Math.hypot(x / rx, y / ry));
	p.x = m > 1 ? x / m : x;
	p.y = m > 1 ? y / m : y;
	return p;
}

/** Approximate area-weighted centroid of a footprint polygon for labels. */
export function footprintLabelPoint(unit: BattleUnit): Pt {
	return unit.posture === "march" && unit.footprint.route?.length
		? polygonCentroid(unit.footprint.polygon)
		: unit.position;
}

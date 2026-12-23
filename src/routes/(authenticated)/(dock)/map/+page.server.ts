// src/routes/(authenticated)/(dock)/map/+page.server.ts
// The situational-awareness map: the political/heatmap base layers plus, for
// the viewer's side, own forces, hostile forces known through fresh intel
// (fog of war elsewhere), battles with their axes of attack, and recon cover.
import type { IntelPicture } from "#lib/server/services/military/intel.js";
import { recentlyStruckRegions } from "#lib/server/services/military/strike.js";
import { db } from "#lib/server/db.js";
import { recentPings } from "#lib/server/live/index.js";
import type { LiveEvent } from "#lib/config/index.js";
import {
	regions,
	states,
	blocs,
	wars,
	residences,
	powerPlants,
	militaryUnits,
	battles,
	regionBorders,
	reconMissions,
	seaPorts,
	seaDocks,
	fleetShips,
	fleetHexes,
	fleetSectors,
	fleets,
	fleetDockQueue,
	fleetEvents,
	commanders,
	navalMines,
	unitGroups
} from "#lib/server/schema.js";
import { sql, eq, and, desc, inArray } from "drizzle-orm";
import { SeaIntelError, launchSeaIntel, seaIntelOptions, seaPicture } from "#lib/server/services/military/sea-intel.js";
import { fleetActions } from "#lib/server/services/military/fleet-page.js";
import { fleetAuthority } from "#lib/server/services/military/fleet.js";
import { commanderActions } from "#lib/server/services/military/commander-page.js";
import { airbasesOf } from "#lib/server/services/military/airbases.js";
import { amphibiousActions } from "#lib/server/services/military/amphibious-page.js";
import { fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import {
	ReconError,
	enemiesOf,
	launchRecon,
	platformBlockedReason,
	picturesByRegion,
	resolveReconMissions,
	sensorCooldownEndsAt,
	viewerSide
} from "#lib/server/services/military/recon.js";
import {
	AIRCRAFT_IDS,
	SENSORS,
	SENSOR_IDS,
	UNIT_CATEGORIES,
	isCoastal,
	regionCover,
	type SensorId
} from "#lib/config/index.js";
import { getSnapshot, listSnapshotSummaries } from "#lib/server/services/world-snapshots.js";

type FriendlyForce = { total: number; mine: number; ally: boolean; byType: Record<string, number> };
type PictureSummary = {
	confidence: number;
	level: string;
	knownUnits: number;
	dominant: string | null;
	categories: Record<string, { coverage: number; count: number | null; estimated: boolean }>;
	observedAt: string | null;
	firing: number;
	sensors: string[];
	buildings: IntelPicture["buildings"];
};

/** What the viewer's side knows: forces, intel, battles and recon in flight. */
async function situation(userId: string) {
	await resolveReconMissions(db).catch((err) => console.error("Recon resolve failed:", err));
	const side = await viewerSide(db, userId);
	const now = new Date();

	const ongoing = await db
		.select({
			id: battles.id,
			regionId: battles.regionId,
			attackerStateId: battles.attackerStateId,
			defenderStateId: battles.defenderStateId,
			phase: battles.phase
		})
		.from(battles)
		.where(eq(battles.status, "ongoing"));

	// Axis of attack: the attacker's nearest region bordering the battle.
	const borderRows = await db
		.select({ a: regionBorders.regionId, b: regionBorders.neighborId, km: regionBorders.distanceKm })
		.from(regionBorders);
	const regionRows = await db
		.select({ id: regions.id, stateId: regions.stateId, lat: regions.latitude, lon: regions.longitude })
		.from(regions);
	const owner = new Map(regionRows.map((r) => [r.id, r.stateId]));
	const coords = new Map(regionRows.map((r) => [r.id, [Number(r.lat), Number(r.lon)] as const]));
	// Great-circle distance in km, for attacks that don't come from next door.
	const distanceKm = (a: number, b: number) => {
		const [la1, lo1] = coords.get(a) ?? [0, 0];
		const [la2, lo2] = coords.get(b) ?? [0, 0];
		const rad = Math.PI / 180;
		const h =
			Math.sin(((la2 - la1) * rad) / 2) ** 2 +
			Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin(((lo2 - lo1) * rad) / 2) ** 2;
		return 12742 * Math.asin(Math.sqrt(h));
	};
	const battlesOut = ongoing.map((b) => {
		let origin: number | null = null;
		let best = Infinity;
		for (const r of borderRows) {
			const other = r.a === b.regionId ? r.b : r.b === b.regionId ? r.a : null;
			if (other == null || owner.get(other) !== b.attackerStateId) continue;
			const km = Number(r.km);
			if (km < best) {
				best = km;
				origin = other;
			}
		}
		// No bordering region of the attacker's: draw the axis from its nearest
		// region anywhere (an attack across the sea or from a far front).
		if (origin == null) {
			for (const r of regionRows) {
				if (r.stateId !== b.attackerStateId) continue;
				const km = distanceKm(r.id, b.regionId);
				if (km < best) {
					best = km;
					origin = r.id;
				}
			}
		}
		const mine = !side
			? null
			: side.stateIds.includes(b.attackerStateId)
				? ("attacker" as const)
				: side.stateIds.includes(b.defenderStateId)
					? ("defender" as const)
					: null;
		return { ...b, originRegionId: origin, mine };
	});

	if (!side) {
		return {
			side: null,
			enemyStateIds: [] as number[],
			friendly: {} as Record<number, FriendlyForce>,
			pictures: {} as Record<number, PictureSummary>,
			contested: [] as number[],
			battles: battlesOut,
			inFlight: [] as { regionId: number; sensor: string; completesAt: string }[],
			sensors: [] as {
				id: string;
				label: string;
				short: string;
				cost: number;
				durationMinutes: number;
				cooldownEndsAt: string | null;
				blockedReason: string | null;
			}[]
		};
	}

	const [enemies, friendlyRows, pictures, inFlight, sensors] = await Promise.all([
		enemiesOf(db, side),
		db
			.select({
				regionId: militaryUnits.regionId,
				unitType: militaryUnits.unitType,
				stateId: militaryUnits.stateId,
				ownerId: militaryUnits.ownerId
			})
			.from(militaryUnits)
			.where(and(inArray(militaryUnits.stateId, side.stateIds), sql`${militaryUnits.health} > 0`)),
		picturesByRegion(db, side.stateIds, { now }),
		db
			.select({
				regionId: reconMissions.targetRegionId,
				sensor: reconMissions.sensor,
				completesAt: reconMissions.completesAt
			})
			.from(reconMissions)
			.where(and(inArray(reconMissions.stateId, side.stateIds), eq(reconMissions.status, "in_progress"))),
		Promise.all(
			SENSOR_IDS.map(async (id) => ({
				id,
				label: SENSORS[id].label,
				short: SENSORS[id].short,
				cost: SENSORS[id].cost,
				durationMinutes: SENSORS[id].durationMinutes,
				cooldownEndsAt: (await sensorCooldownEndsAt(db, userId, side, id, now))?.toISOString() ?? null,
				blockedReason: await platformBlockedReason(db, side, id, now)
			}))
		)
	]);

	const friendly: Record<number, FriendlyForce> = {};
	for (const u of friendlyRows) {
		const f = (friendly[u.regionId] ??= { total: 0, mine: 0, ally: false, byType: {} });
		f.total++;
		if (u.ownerId === userId) f.mine++;
		if (u.stateId !== side.stateId) f.ally = true;
		f.byType[u.unitType] = (f.byType[u.unitType] ?? 0) + 1;
	}

	const picturesOut: Record<number, PictureSummary> = {};
	for (const [regionId, p] of pictures) {
		const dominant =
			UNIT_CATEGORIES.map((c) => [c, p.categories[c].count ?? 0] as const)
				.filter(([, n]) => n > 0)
				.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
		picturesOut[regionId] = {
			confidence: p.confidence,
			level: p.level,
			knownUnits: p.knownUnits,
			dominant,
			categories: p.categories,
			observedAt: p.latestObservedAt,
			firing: p.firingPositions?.count ?? 0,
			sensors: [...new Set(p.sensors.map((s) => s.sensor))],
			buildings: p.buildings
		};
	}

	// Contested: enemy regions on your side's border, and battles you're in.
	const contested = new Set<number>();
	for (const r of borderRows) {
		const [sa, sb] = [owner.get(r.a), owner.get(r.b)];
		if (sa && sb && side.stateIds.includes(sa) && enemies.has(sb)) contested.add(r.b);
		if (sa && sb && side.stateIds.includes(sb) && enemies.has(sa)) contested.add(r.a);
	}
	for (const b of battlesOut) if (b.mine) contested.add(b.regionId);

	return {
		side: { stateId: side.stateId, stateIds: side.stateIds },
		enemyStateIds: [...enemies],
		friendly,
		pictures: picturesOut,
		contested: [...contested],
		battles: battlesOut,
		inFlight: inFlight.map((m) => ({ ...m, completesAt: m.completesAt.toISOString() })),
		sensors
	};
}

export const actions: Actions = {
	// Fleet and group orders are issued from the map overlay as well as the
	// Forces page. The map's own sea-intel action below overrides the fleet one.
	...fleetActions,
	...commanderActions,
	...amphibiousActions,
	launchRecon: async ({ request, locals }) => {
		const form = await request.formData();
		const sensor = String(form.get("sensor") ?? "") as SensorId;
		const regionId = Number(form.get("regionId"));
		if (!SENSOR_IDS.includes(sensor) || !Number.isInteger(regionId)) return fail(400, { error: "Choose a sensor." });
		try {
			await launchRecon(db, { userId: locals.account!.id, regionId, sensor });
		} catch (err) {
			if (err instanceof ReconError) return fail(400, { error: err.message });
			throw err;
		}
		return { success: true };
	},
	launchSeaIntel: async ({ request, locals }) => {
		const form = await request.formData();
		const sensor = String(form.get("sensor") ?? "");
		const q = Number(form.get("q"));
		const r = Number(form.get("r"));
		if (!Number.isInteger(q) || !Number.isInteger(r)) return fail(400, { error: "Choose a hex first." });
		try {
			await launchSeaIntel(db, {
				userId: locals.account!.id,
				q,
				r,
				sensor: sensor as never
			});
			return { success: true, message: `Intel pass launched over hex ${q},${r}.` };
		} catch (err) {
			if (err instanceof SeaIntelError) return fail(400, { error: err.message });
			throw err;
		}
	}
};

/** Pick an exact snapshot for a day, else the closest one saved. */
function pickSnapshot(
	snapshots: Awaited<ReturnType<typeof listSnapshotSummaries>>,
	requested: string
): { selected: (typeof snapshots)[number] | null; nearest: boolean } {
	if (!requested || !snapshots.length) return { selected: snapshots[0] ?? null, nearest: false };
	const exact = snapshots.find((s) => s.capturedAt.toISOString().startsWith(requested));
	if (exact) return { selected: exact, nearest: false };
	const wanted = Date.parse(`${requested}T00:00:00Z`);
	if (!Number.isFinite(wanted)) return { selected: snapshots[0]!, nearest: false };
	const selected = snapshots.reduce((best, s) =>
		Math.abs(s.capturedAt.getTime() - wanted) < Math.abs(best.capturedAt.getTime() - wanted) ? s : best
	);
	return { selected, nearest: true };
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const requested = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("history") ?? "")
		? url.searchParams.get("history")!.slice(0, 10)
		: "";
	const snapshots = await listSnapshotSummaries(db, 365).catch(() => []);
	const { selected, nearest } = pickSnapshot(snapshots, requested);
	const dates = snapshots.map((s) => s.capturedAt.toISOString().slice(0, 10));
	const history = {
		requested,
		selected: requested && selected ? { id: selected.id, at: selected.capturedAt.toISOString() } : null,
		nearest,
		dates,
		minDate: dates.at(-1) ?? "",
		maxDate: dates[0] ?? ""
	};

	try {
		// All map queries are independent, so run them in parallel
		const [currentUserRegionId, allRegions, allStates, allBlocs, activeWars, residentCounts, ppByState, sa, seaFleet] =
			await Promise.all([
				// ── Current user's region, so the map can open centred on it ────
				(async () => {
					if (!locals.account) return null;
					const [residence] = await db
						.select({ regionId: residences.regionId })
						.from(residences)
						.where(eq(residences.userId, locals.account.id))
						.limit(1);
					return residence?.regionId ?? null;
				})(),

				// ── Core: regions + states (unchanged) ──────────────────────────
				db
					.select({
						id: regions.id,
						stateId: regions.stateId,
						latitude: regions.latitude,
						longitude: regions.longitude,
						terrain: regions.terrain,
						rating: regions.rating,
						education: regions.education,
						infrastructure: regions.infrastructure,
						economy: regions.economy,
						hospitals: regions.hospitals,
						fortifications: regions.fortifications,
						radar: regions.radar,
						airbase: regions.airbase,
						oil: regions.oil,
						aluminium: regions.aluminium,
						rubber: regions.rubber,
						tungsten: regions.tungsten,
						steel: regions.steel,
						chromium: regions.chromium
					})
					.from(regions),

				db
					.select({
						id: states.id,
						name: states.name,
						description: states.description,
						population: states.population,
						rating: states.rating,
						blocId: states.blocId,
						background: states.background
					})
					.from(states),

				// ── Blocs: fetch id + name + color for every bloc ───────────────
				db
					.select({
						id: blocs.id,
						name: blocs.name,
						color: blocs.color
					})
					.from(blocs),

				// ── Wars: collect attacker & defender state IDs for active wars ─
				db
					.select({
						attackerId: wars.attackerId,
						defenderId: wars.defenderId
					})
					.from(wars)
					.where(sql`${wars.status} = 'active'`),

				// ── Residents: count per region ─────────────────────────────────
				db
					.select({
						regionId: residences.regionId,
						count: sql<number>`count(*)`.as("count")
					})
					.from(residences)
					.groupBy(residences.regionId),

				// ── Power plants: count per region (powerPlants belong to a state,
				//    but we need them per-region. powerPlants has stateId, not regionId.
				//    The closest semantic fit: count powerplants per *state*, then
				//    spread that count evenly across the state's regions so the heatmap
				//    highlights states with more plants. If your powerPlants table ever
				//    adds a regionId column you can group directly on that instead.) ──
				db
					.select({
						stateId: powerPlants.stateId,
						count: sql<number>`count(*)`.as("count")
					})
					.from(powerPlants)
					.groupBy(powerPlants.stateId),

				// ── Situational awareness for the viewer's side ────────────────
				locals.account ? situation(locals.account.id) : Promise.resolve(null),

				// ── The spatial naval layer: ports, ships and minefields ───────
				Promise.all([
					db.select().from(seaPorts),
					db.select().from(fleetShips),
					db.select().from(navalMines),
					db
						.select({
							id: militaryUnits.id,
							regionId: militaryUnits.regionId,
							unitType: militaryUnits.unitType,
							stateId: militaryUnits.stateId,
							fuel: militaryUnits.fuel,
							health: militaryUnits.health,
							isTraining: militaryUnits.isTraining
						})
						.from(militaryUnits)
						.where(inArray(militaryUnits.unitType, AIRCRAFT_IDS)),
					db.select().from(seaDocks)
				]).then(([ports, ships, mines, aircraft, docks]) => ({ ports, ships, mines, aircraft, docks }))
			]);

		// blocColorMap: stateId → bloc colour string.
		// blocNameMap: stateId → bloc name string.
		// States that have no bloc simply won't appear in these maps.
		const blocById = new Map<number, { name: string; color: string }>();
		for (const b of allBlocs) {
			blocById.set(b.id, { name: b.name, color: b.color });
		}
		const blocColorMap: Record<number, string> = {};
		const blocNameMap: Record<number, string> = {};
		for (const s of allStates) {
			if (s.blocId && blocById.has(s.blocId)) {
				blocColorMap[s.id] = blocById.get(s.blocId)!.color;
				blocNameMap[s.id] = blocById.get(s.blocId)!.name;
			}
		}

		const warAttackerStateIds = new Set<number>();
		const warDefenderStateIds = new Set<number>();
		for (const w of activeWars) {
			warAttackerStateIds.add(w.attackerId);
			warDefenderStateIds.add(w.defenderId);
		}

		const residentCountMap = new Map<number, number>();
		for (const rc of residentCounts) {
			residentCountMap.set(rc.regionId, rc.count);
		}

		const ppStateMap = new Map<number, number>();
		for (const pp of ppByState) {
			ppStateMap.set(pp.stateId, pp.count);
		}

		// ── Assemble regionMap ──────────────────────────────────────────
		const regionMap: Record<
			number,
			{
				stateId: number | null;
				latitude: number;
				longitude: number;
				terrain: string | null;
				rating: number;
				education: number | null;
				infrastructure: number | null;
				economy: number | null;
				hospitals: number | null;
				fortifications: number | null;
				radar: number | null;
				airbase: number | null;
				cover: string;
				resources: {
					oil: number;
					aluminium: number;
					rubber: number;
					tungsten: number;
					steel: number;
					chromium: number;
				};
				residentCount: number;
				powerplantCount: number;
			}
		> = {};

		// Fog of war: installations in enemy regions are only known through a
		// fresh recon pass that saw them; otherwise they show as unknown.
		const enemyStates = new Set(sa?.enemyStateIds ?? []);
		const seen = (r: (typeof allRegions)[number]) => {
			if (!r.stateId || !enemyStates.has(r.stateId)) return { ...r, known: true as const };
			const b = sa?.pictures[r.id]?.buildings;
			return b ? { ...r, ...b, known: true as const } : { ...r, known: false as const };
		};

		for (const raw of allRegions) {
			const r = seen(raw);
			regionMap[r.id] = {
				stateId: r.stateId,
				latitude: Number(r.latitude),
				longitude: Number(r.longitude),
				terrain: r.terrain,
				rating: r.rating || 0,
				education: r.known ? r.education || 0 : null,
				infrastructure: r.known ? r.infrastructure || 0 : null,
				economy: r.known ? r.economy || 0 : null,
				hospitals: r.known ? r.hospitals || 0 : null,
				fortifications: r.known ? r.fortifications || 0 : null,
				radar: r.known ? r.radar || 0 : null,
				// Airbases are installations too: enemy ones only through intel.
				airbase: r.known ? r.airbase || 0 : null,
				// Terrain is public; derived from the real data, not what intel saw.
				cover: regionCover(raw),
				resources: {
					oil: r.oil || 0,
					aluminium: r.aluminium || 0,
					rubber: r.rubber || 0,
					tungsten: r.tungsten || 0,
					steel: r.steel || 0,
					chromium: r.chromium || 0
				},
				residentCount: residentCountMap.get(r.id) ?? 0,
				// powerplants are per-state; attribute the state's total to every
				// region belonging to that state so the heatmap lights up the state.
				powerplantCount: r.stateId ? (ppStateMap.get(r.stateId) ?? 0) : 0
			};
		}

		// ── State colour map (unchanged logic) ─────────────────────────
		const stateColorMap: Record<number, string> = {};
		const colors = [
			"#ef4444",
			"#f59e0b",
			"#10b981",
			"#3b82f6",
			"#8b5cf6",
			"#ec4899",
			"#14b8a6",
			"#f97316",
			"#06b6d4",
			"#6366f1",
			"#a855f7",
			"#84cc16",
			"#f43f5e",
			"#0ea5e9",
			"#d946ef",
			"#22c55e",
			"#eab308",
			"#dc2626",
			"#7c3aed",
			"#2563eb"
		];
		// A state's own colour when it picked one (the edit form defaults to
		// #6366f1, so that one doesn't count), otherwise a stable palette pick.
		allStates.forEach((state) => {
			const own = state.background && /^#[0-9a-f]{6}$/i.test(state.background) ? state.background : null;
			stateColorMap[state.id] = own && own.toLowerCase() !== "#6366f1" ? own : colors[state.id % colors.length];
		});

		const command = locals.account ? await fleetAuthority(db, locals.account.id).catch(() => null) : null;
		const canCommand = !!command;
		const viewerFleets = command ? await db.select().from(fleets).where(eq(fleets.stateId, command.stateId)) : [];
		const viewerFleetHexes = viewerFleets.length
			? await db
					.select()
					.from(fleetHexes)
					.where(
						inArray(
							fleetHexes.fleetId,
							viewerFleets.map((f) => f.id)
						)
					)
			: [];
		const viewerFleetSectors = viewerFleets.length
			? await db
					.select()
					.from(fleetSectors)
					.where(
						inArray(
							fleetSectors.fleetId,
							viewerFleets.map((f) => f.id)
						)
					)
			: [];
		// Wings and divisions for the aerial mode's sector/division assignment.
		const viewerGroups = command
			? await db
					.select({
						id: unitGroups.id,
						name: unitGroups.name,
						kind: unitGroups.kind,
						airSectorId: unitGroups.airSectorId,
						supportsGroupId: unitGroups.supportsGroupId
					})
					.from(unitGroups)
					.where(eq(unitGroups.stateId, command.stateId))
					.orderBy(unitGroups.id)
			: [];
		const seaIntel = sa?.side?.stateIds ? await seaPicture(db, sa.side.stateIds) : {};
		// Sensor menu for the selected-hex intel form (cooldowns are per player).
		const seaSensorOptions = locals.account
			? await seaIntelOptions(db, locals.account.id, { q: 0, r: 0 })
			: { sensors: [], inFlight: [] };
		const sideIds = new Set(sa?.side?.stateIds ?? []);
		const enemyIds = new Set(sa?.enemyStateIds ?? []);
		const visibleSeaShips = seaFleet.ships.filter((s) => !enemyIds.has(s.stateId) || !!seaIntel[`${s.q},${s.r}`]);
		// Enemy aircraft are only known through a fresh picture of their region;
		// own and allied wings are always ours to see. Neutral wings stay hidden.
		const visibleAircraft = seaFleet.aircraft.filter(
			(a) => sideIds.has(a.stateId) || (enemyIds.has(a.stateId) && !!sa?.pictures?.[a.regionId])
		);
		// A paradrop is flown by the viewer's paratroopers, airlifted by a ready
		// transport aircraft of the state (amphibious.ts).
		const paratroopers = locals.account
			? await db
					.select({
						id: militaryUnits.id,
						name: militaryUnits.name,
						regionId: militaryUnits.regionId,
						health: militaryUnits.health
					})
					.from(militaryUnits)
					.where(
						and(
							eq(militaryUnits.ownerId, locals.account.id),
							eq(militaryUnits.unitType, "paratrooper"),
							eq(militaryUnits.isTraining, false),
							sql`${militaryUnits.health} > 0`
						)
					)
			: [];
		const transportsReady = visibleAircraft.filter(
			(a) =>
				sideIds.has(a.stateId) && a.unitType === "transport_aircraft" && !a.isTraining && a.fuel > 0 && a.health > 0
		).length;
		// Docks and their queues are the owner's business; ports themselves are public.
		const viewerDocks = seaFleet.docks.filter((d) => sideIds.has(d.stateId));
		const dockQueue = viewerDocks.length
			? await db
					.select()
					.from(fleetDockQueue)
					.where(
						and(
							inArray(
								fleetDockQueue.dockId,
								viewerDocks.map((d) => d.id)
							),
							inArray(fleetDockQueue.status, ["queued", "building"])
						)
					)
					.orderBy(fleetDockQueue.id)
			: [];
		const dockPort = new Map(viewerDocks.map((d) => [d.id, d.portId]));
		// The fleet log is per side: only events your side (or an ally) logged.
		const seaEvents = sa?.side?.stateIds?.length
			? await db
					.select({
						id: fleetEvents.id,
						kind: fleetEvents.kind,
						q: fleetEvents.q,
						r: fleetEvents.r,
						message: fleetEvents.message,
						createdAt: fleetEvents.createdAt
					})
					.from(fleetEvents)
					.where(inArray(fleetEvents.stateId, sa.side.stateIds))
					.orderBy(desc(fleetEvents.createdAt))
					.limit(30)
			: [];
		const commanderIds = viewerFleets.map((f) => f.commanderId).filter((id): id is number => id != null);
		const fleetCommanders = commanderIds.length
			? await db
					.select({
						id: commanders.id,
						name: commanders.name,
						portrait: commanders.portrait,
						experience: commanders.experience
					})
					.from(commanders)
					.where(inArray(commanders.id, commanderIds))
			: [];
		const airbases = sa?.side?.stateId ? await airbasesOf(db, sa.side.stateId) : [];

		const result = {
			regionMap,
			stateColorMap,
			states: allStates,
			// New data for the four additional map layers
			blocColorMap,
			blocNameMap,
			warAttackerStateIds,
			warDefenderStateIds,
			currentUserRegionId,
			sa,
			pings: sa?.side ? await recentPings(db, sa.side.stateId) : [],
			canCommand,
			// Airstrikes in the last 24 h (public: an air raid is no secret).
			strikes: Object.fromEntries(await recentlyStruckRegions(db)),
			sea: {
				ports: seaFleet.ports.map((p) => ({
					id: p.id,
					stateId: p.stateId,
					regionId: p.regionId,
					q: p.q,
					r: p.r,
					name: p.name,
					level: p.level,
					fuelStock: p.fuelStock
				})),
				intel: seaIntel,
				sensors: seaSensorOptions.sensors,
				aircraft: visibleAircraft,
				paratroopers,
				transportsReady,
				ships: visibleSeaShips.map((s) => ({
					id: s.id,
					name: s.name,
					stateId: s.stateId,
					fleetId: s.fleetId,
					shipClass: s.shipClass,
					q: s.q,
					r: s.r,
					health: s.health,
					// Fuel is the hull's own business; an enemy contact shows none.
					fuel: sideIds.has(s.stateId) ? s.fuel : null,
					// Crew quality is only known for your own side's hulls.
					experience: sideIds.has(s.stateId) ? s.experience : null,
					kills: sideIds.has(s.stateId) ? s.kills : null,
					status: s.status
				})),
				mines: seaFleet.mines.map((m) => ({ id: m.id, stateId: m.stateId, q: m.q, r: m.r, strength: m.strength })),
				docks: viewerDocks.map((d) => ({ id: d.id, portId: d.portId, stateId: d.stateId, level: d.level })),
				dockQueue: dockQueue.map((q) => ({
					id: q.id,
					dockId: q.dockId,
					portId: dockPort.get(q.dockId) ?? null,
					kind: q.kind,
					shipClass: q.shipClass,
					status: q.status,
					completesAt: q.completesAt?.toISOString() ?? null
				})),
				events: seaEvents.map((e) => ({
					id: e.id,
					kind: e.kind,
					q: e.q,
					r: e.r,
					message: e.message,
					createdAt: e.createdAt.toISOString()
				})),
				commanders: fleetCommanders,
				airbases,
				regionsForEez: allRegions.map((r) => ({
					id: r.id,
					latitude: Number(r.latitude),
					longitude: Number(r.longitude)
				})),
				coastalRegions: allRegions
					.filter((r) => isCoastal(r) && r.stateId)
					.map((r) => ({
						id: r.id,
						stateId: r.stateId!,
						latitude: Number(r.latitude),
						longitude: Number(r.longitude)
					})),
				fleets: viewerFleets,
				fleetHexes: viewerFleetHexes,
				fleetSectors: viewerFleetSectors,
				airWings: viewerGroups.filter((g) => g.kind === "airgroup"),
				divisions: viewerGroups.filter((g) => g.kind === "division")
			},
			history
		};

		// ── History mode: replay a saved day on the same map ───────────────
		// Terrain and coordinates are static, so keep the live geometry and
		// swap in the snapshot's owners, people and allegiances. Tactical data
		// is hidden because it has no meaning for a past day.
		// The picker only knows ids and dates; fetch the one full row we replay.
		const snapshot = requested && selected ? await getSnapshot(db, selected.id).catch(() => null) : null;
		if (snapshot) {
			const owners = new Map(snapshot.regions.map((r) => [r.id, r.stateId]));
			const residents = new Map(snapshot.regions.map((r) => [r.id, r.residents ?? 0]));
			const snapshotStates = new Set(snapshot.states.map((s) => s.id));
			for (const [id, r] of Object.entries(result.regionMap)) {
				const rid = Number(id);
				const owner = owners.has(rid) ? owners.get(rid)! : null;
				result.regionMap[rid] = {
					...r,
					stateId: owner && snapshotStates.has(owner) ? owner : null,
					residentCount: residents.get(rid) ?? 0,
					education: 0,
					infrastructure: 0,
					economy: 0,
					hospitals: 0,
					fortifications: 0,
					radar: 0,
					airbase: 0,
					powerplantCount: 0,
					resources: { oil: 0, aluminium: 0, rubber: 0, tungsten: 0, steel: 0, chromium: 0 }
				};
			}
			const blocById = new Map(snapshot.blocs.map((b) => [b.id, b]));
			const historicColors: Record<number, string> = {};
			const historicBlocColors: Record<number, string> = {};
			const historicBlocNames: Record<number, string> = {};
			for (const s of snapshot.states) {
				const bloc = s.blocId ? blocById.get(s.blocId) : undefined;
				if (bloc) {
					historicBlocColors[s.id] = bloc.color;
					historicBlocNames[s.id] = bloc.name;
				}
				historicColors[s.id] = bloc?.color ?? stateColorMap[s.id] ?? "#6366f1";
			}
			result.stateColorMap = historicColors;
			result.blocColorMap = historicBlocColors;
			result.blocNameMap = historicBlocNames;
			result.states = snapshot.states.map((s) => ({
				id: s.id,
				name: s.name,
				description: null,
				population: s.population,
				rating: 0,
				blocId: s.blocId ?? null,
				background: null
			}));
			result.sa = null;
			result.canCommand = false;
			result.strikes = {};
			result.warAttackerStateIds = new Set<number>();
			result.warDefenderStateIds = new Set<number>();
			result.sea = {
				...result.sea,
				ports: [],
				ships: [],
				mines: [],
				docks: [],
				dockQueue: [],
				events: [],
				commanders: [],
				airbases: [],
				intel: {},
				sensors: [],
				aircraft: [],
				paratroopers: [],
				transportsReady: 0,
				fleets: [],
				fleetHexes: [],
				fleetSectors: [],
				airWings: [],
				divisions: []
			};
		}

		return result;
	} catch (error) {
		console.error("Error loading map data:", error);
		return {
			history,
			regionMap: {},
			stateColorMap: {},
			states: [],
			blocColorMap: {},
			blocNameMap: {},
			warAttackerStateIds: new Set<number>(),
			warDefenderStateIds: new Set<number>(),
			currentUserRegionId: null,
			sa: null,
			pings: [] as LiveEvent[],
			canCommand: false,
			strikes: {},
			sea: {
				intel: {},
				sensors: [],
				aircraft: [],
				paratroopers: [],
				transportsReady: 0,
				ports: [],
				ships: [],
				mines: [],
				docks: [],
				dockQueue: [],
				events: [],
				commanders: [],
				airbases: [],
				regionsForEez: [],
				coastalRegions: [],
				fleets: [],
				fleetHexes: [],
				fleetSectors: [],
				airWings: [],
				divisions: []
			}
		};
	}
};

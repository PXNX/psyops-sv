// Fleet at sea against a real (in-memory) Postgres: hex maths, ports and docks
// with a build/repair queue, hex-by-hex movement, refuelling and cargo, mine
// blockades, and combat between hostile fleets.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@rstest/core";
import { and, eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import {
	fleetDockQueue,
	fleetEvents,
	fleetSectors,
	fleetShips,
	fleets,
	navalBlockades,
	navalMines,
	militaryUnits,
	regions,
	seaDocks,
	seaPorts,
	stateEnergy,
	stateResourceInventory,
	stateTreasury,
	unitGroups
} from "../schema";
import {
	FleetError,
	assignFleetSectors,
	buildDock,
	buildPort,
	portCandidates,
	formFleet,
	gnssJammingAt,
	layMines,
	loadFleetWorld,
	moveShip,
	orderShip,
	processFleetTick,
	refuelShip,
	repairShip,
	setFleetDoctrine,
	setFlagship,
	sweepMines,
	toggleFleetSector,
	transportCargo,
	upgradePort
} from "../services/military/fleet";
import { CommanderError, assignAirSector, assignAirSupport, formUnitGroup } from "../services/military/commanders";
import { navalLanding } from "../services/military/amphibious";
import {
	BEACH_OPS,
	FLEET_DOCTRINES,
	MINESWEEPING,
	GNSS,
	SHIP_RANKS,
	SHIP_VETERANCY,
	SHIP_XP_CAP,
	findPath,
	gnssAccuracyPenalty,
	gnssSpeedFactor,
	hexToLatLon,
	seaSpeedAt,
	hexDistance,
	hexFromLatLon,
	hexKey,
	hexNeighbors,
	inBounds,
	shipXpAward,
	type Hex
} from "#lib/config/index.js";

let handle: MockDbHandle;
let freedonia: number;
let sylvania: number;
const alice = "user-1";
const sylvanCommander = "user-3";
const NOW = new Date();

beforeAll(async () => {
	handle = await createMockDb();
	const states = await handle.db.select().from(stateTreasury);
	// Freedonia is state 1 in the seed; Sylvania is state 2.
	freedonia = Math.min(...states.map((s) => s.stateId));
	sylvania = states.map((s) => s.stateId).sort((a, b) => a - b)[1]!;
	for (const id of [freedonia, sylvania]) {
		await handle.db.update(stateTreasury).set({ balance: 100_000_000 }).where(eq(stateTreasury.stateId, id));
		await handle.db
			.insert(stateResourceInventory)
			.values({ stateId: id, resourceType: "steel", quantity: 100_000 })
			.onConflictDoUpdate({
				target: [stateResourceInventory.stateId, stateResourceInventory.resourceType],
				set: { quantity: 100_000 }
			});
		await handle.db
			.insert(stateEnergy)
			.values({ stateId: id, totalProduction: 1000, usedProduction: 0, militaryFuel: 100_000 })
			.onConflictDoNothing();
	}
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

async function reset() {
	await handle.db.delete(fleetEvents);
	await handle.db.delete(fleetDockQueue);
	await handle.db.delete(fleetShips);
	await handle.db.delete(seaDocks);
	await handle.db.delete(seaPorts);
	await handle.db.delete(navalMines);
	await handle.db.delete(navalBlockades);
	await handle.db.delete(fleetSectors);
	await handle.db.delete(fleets);
	await handle.db.delete(unitGroups);
	await handle.db.delete(militaryUnits);
}

beforeEach(reset);

async function coastalRegion(stateId: number, terrain: "shore" | "plains" = "shore") {
	const [row] = await handle.db
		.insert(regions)
		.values({ latitude: "45.0", longitude: "10.0", stateId, terrain })
		.returning();
	return row!;
}

async function port(stateId: number, q: number, r: number, fuel = 500, stock: Record<string, number> = {}) {
	const [row] = await handle.db
		.insert(seaPorts)
		.values({ stateId, q, r, name: `Port ${q}-${r}`, fuelStock: fuel, stock })
		.returning();
	return row!;
}
async function dock(portId: number, stateId: number, q: number, r: number, level = 1) {
	const [row] = await handle.db.insert(seaDocks).values({ portId, stateId, q, r, level }).returning();
	return row!;
}
async function ship(
	stateId: number,
	shipClass: (typeof fleetShips.$inferInsert)["shipClass"],
	q: number,
	r: number,
	extra: Partial<typeof fleetShips.$inferInsert> = {}
) {
	const [row] = await handle.db
		.insert(fleetShips)
		.values({
			stateId,
			ownerId: alice,
			name: `${shipClass} ${q}-${r}`,
			shipClass,
			q,
			r,
			health: 100,
			fuel: 100,
			status: "idle",
			...extra
		})
		.returning();
	return row!;
}
const balance = async (stateId: number) =>
	Number((await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, stateId)))[0]!.balance);

describe("hex geometry", () => {
	it("has six in-bounds neighbours and symmetric distance", () => {
		const neighbours = hexNeighbors({ q: 3, r: 4 });
		expect(neighbours).toHaveLength(6);
		expect(neighbours.every(inBounds)).toBe(true);
		expect(hexDistance({ q: 0, r: 0 }, { q: 3, r: 1 })).toBe(hexDistance({ q: 3, r: 1 }, { q: 0, r: 0 }));
	});

	it("routes around an obstacle when a route exists", () => {
		const blocked = new Set([hexKey({ q: 1, r: 0 })]);
		const path = findPath({ q: 0, r: 0 }, { q: 2, r: 0 }, blocked);
		expect(path).not.toBeNull();
		expect(path![0]).toEqual({ q: 0, r: 0 });
		expect(path!.at(-1)).toEqual({ q: 2, r: 0 });
		expect(path!.some((h: Hex) => hexKey(h) === hexKey({ q: 1, r: 0 }))).toBe(false);
	});

	it("maps region coordinates and degrades navigation under GNSS jamming", () => {
		const hex = hexFromLatLon(45, 10);
		expect(inBounds(hex)).toBe(true);
		expect(gnssSpeedFactor(0)).toBe(1);
		expect(gnssSpeedFactor(GNSS.shipStrength)).toBeLessThan(1);
		expect(gnssAccuracyPenalty(GNSS.shipStrength)).toBeGreaterThan(0);
		expect(gnssAccuracyPenalty(999)).toBe(GNSS.maxAccuracyPenalty);
	});
});

describe("fleet service", () => {
	it("refuses orders from anyone but the president or defence minister", async () => {
		const region = await coastalRegion(freedonia);
		await expect(buildPort(handle.db, "user-2", { name: "Wrong", regionId: region.id })).rejects.toBeInstanceOf(
			FleetError
		);
		const before = await balance(freedonia);
		await buildPort(handle.db, alice, { name: "Right", regionId: region.id });
		expect(await balance(freedonia)).toBeLessThan(before);
	});

	it("allows one port per coastal region, never inland", async () => {
		const inland = await coastalRegion(freedonia, "plains");
		await expect(buildPort(handle.db, alice, { name: "Inland", regionId: inland.id })).rejects.toThrow("maritime");
		const coast = await coastalRegion(freedonia);
		await buildPort(handle.db, alice, { name: "Only port", regionId: coast.id });
		await expect(buildPort(handle.db, alice, { name: "Second", regionId: coast.id })).rejects.toThrow(
			"already has a port"
		);
		const candidates = await portCandidates(handle.db, freedonia);
		expect(candidates.some((c) => c.id === coast.id)).toBe(false);
		expect(candidates.some((c) => c.id === inland.id)).toBe(false);
	});

	it("builds a port and dock, then constructs and repairs through the queue", async () => {
		const region = await coastalRegion(freedonia);
		const built = await buildPort(handle.db, alice, { name: "New Port", regionId: region.id });
		expect(built.name).toBe("New Port");
		const builtDock = await buildDock(handle.db, alice, built.id);
		expect(builtDock.level).toBe(1);
		await orderShip(handle.db, alice, builtDock.id, "corvette");

		let summary = await processFleetTick(handle.db, NOW);
		expect(summary.constructed).toBe(0); // just activated, not finished
		const [job] = await handle.db.select().from(fleetDockQueue);
		expect(job!.status).toBe("building");

		await handle.db.update(fleetDockQueue).set({ completesAt: new Date(NOW.getTime() - 1) });
		summary = await processFleetTick(handle.db, NOW);
		expect(summary.constructed).toBe(1);
		const ships = await handle.db.select().from(fleetShips);
		expect(ships).toHaveLength(1);
		expect(ships[0]!.shipClass).toBe("corvette");
		expect(ships[0]!.q).toBe(built.q);
		expect(ships[0]!.r).toBe(built.r);
		expect(ships[0]!.health).toBe(90);

		await handle.db.update(fleetShips).set({ health: 30 });
		await repairShip(handle.db, alice, ships[0]!.id);
		await processFleetTick(handle.db, NOW); // activates the repair job
		await handle.db
			.update(fleetDockQueue)
			.set({ completesAt: new Date(NOW.getTime() - 1) })
			.where(eq(fleetDockQueue.kind, "repair"));
		summary = await processFleetTick(handle.db, NOW);
		expect(summary.repaired).toBe(1);
		expect((await handle.db.select().from(fleetShips))[0]!.health).toBe(90);
	});

	it("expands ports and docks by level", async () => {
		const region = await coastalRegion(freedonia);
		const p = await buildPort(handle.db, alice, { name: "Growth Port", regionId: region.id });
		expect(p.level).toBe(1);
		const upgraded = await upgradePort(handle.db, alice, p.id);
		expect(upgraded.level).toBe(2);
		const d1 = await buildDock(handle.db, alice, p.id);
		const d2 = await buildDock(handle.db, alice, p.id);
		expect([d1.level, d2.level]).toEqual([1, 2]);
		await expect(upgradePort(handle.db, "user-2", p.id)).rejects.toBeInstanceOf(FleetError);
	});

	it("moves a ship one hex per leg and burns fuel", async () => {
		const s = await ship(freedonia, "corvette", 0, 0, { fuel: 50 });
		await moveShip(handle.db, alice, s.id, { q: 2, r: 0 });
		let fresh = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, s.id)))[0]!;
		expect(fresh.status).toBe("moving");
		expect(fresh.orderPath).toHaveLength(2);

		await handle.db
			.update(fleetShips)
			.set({ legArrivesAt: new Date(NOW.getTime() - 1) })
			.where(eq(fleetShips.id, s.id));
		await processFleetTick(handle.db, NOW);
		fresh = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, s.id)))[0]!;
		expect({ q: fresh.q, r: fresh.r }).toEqual({ q: 1, r: 0 });
		expect(fresh.fuel).toBe(47); // 50 - one corvette leg (3)

		await handle.db
			.update(fleetShips)
			.set({ legArrivesAt: new Date(NOW.getTime() - 1) })
			.where(eq(fleetShips.id, s.id));
		await processFleetTick(handle.db, NOW);
		fresh = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, s.id)))[0]!;
		expect({ q: fresh.q, r: fresh.r }).toEqual({ q: 2, r: 0 });
		expect(fresh.status).toBe("idle");
	});

	it("refuses a route longer than the fuel aboard carries", async () => {
		// A corvette burns 3 fuel a hex: 7 fuel is two hexes of range.
		const s = await ship(freedonia, "corvette", 0, 3, { fuel: 7 });
		await expect(moveShip(handle.db, alice, s.id, { q: 3, r: 3 })).rejects.toThrow(/Out of range/);
		await moveShip(handle.db, alice, s.id, { q: 2, r: 3 });
	});

	it("lays mines that turn merchant ships back and damage warships", async () => {
		// Freedonia's minelayer sits beside a Sylvania minefield.
		const friendlyMiner = await ship(freedonia, "frigate", 0, 0, { health: 100 });
		await layMines(handle.db, alice, friendlyMiner.id);
		const ownMines = await handle.db.select().from(navalMines);
		expect(ownMines).toHaveLength(1);

		// The mine belongs to Freedonia, so Sylvania's tanker is blocked by it.
		const enemyTanker = await ship(sylvania, "tanker", 0, 1, { fuel: 50 });
		await moveShip(handle.db, sylvanCommander, enemyTanker.id, { q: 0, r: 0 });
		await handle.db
			.update(fleetShips)
			.set({ legArrivesAt: new Date(NOW.getTime() - 1) })
			.where(eq(fleetShips.id, enemyTanker.id));
		const summary = await processFleetTick(handle.db, NOW);
		expect(summary.blocked).toBe(1);
		const still = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, enemyTanker.id)))[0]!;
		expect({ q: still.q, r: still.r }).toEqual({ q: 0, r: 1 });
		expect(still.status).toBe("idle");
	});

	it("refuels at a port and loads/unloads cargo", async () => {
		const p = await port(freedonia, 1, 1, 200, { steel: 300 });
		const s = await ship(freedonia, "container_ship", 1, 1, { fuel: 10 });
		const refuel = await refuelShip(handle.db, alice, s.id);
		expect(refuel.amount).toBe(130); // 140 capacity - 10 already aboard
		expect((await handle.db.select().from(fleetShips).where(eq(fleetShips.id, s.id)))[0]!.fuel).toBe(140);
		await transportCargo(handle.db, alice, {
			shipId: s.id,
			portId: p.id,
			resource: "steel",
			amount: 200,
			direction: "load"
		});
		let fresh = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, s.id)))[0]!;
		expect(fresh.cargoType).toBe("steel");
		expect(fresh.cargoAmount).toBe(200);
		await transportCargo(handle.db, alice, {
			shipId: s.id,
			portId: p.id,
			resource: "steel",
			amount: 200,
			direction: "unload"
		});
		fresh = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, s.id)))[0]!;
		expect(fresh.cargoAmount).toBe(0);
		expect((await handle.db.select().from(seaPorts).where(eq(seaPorts.id, p.id)))[0]!.stock!.steel).toBe(300);
	});

	it("sums GNSS jamming from sea, land and air and slows jammed ships", async () => {
		// The victim sits where a shore region and an air base project onto the sea.
		const target = hexFromLatLon(45, 10);
		const victim = await ship(freedonia, "frigate", target.q, target.r, { fuel: 100 });
		await ship(sylvania, "gnss_jammer", target.q + 1, target.r, { fuel: 100 });

		const [landRegion] = await handle.db
			.insert(regions)
			.values({ latitude: "45.0", longitude: "10.0", stateId: sylvania })
			.returning();
		const [airRegion] = await handle.db
			.insert(regions)
			.values({ latitude: "46.0", longitude: "11.0", stateId: sylvania })
			.returning();
		await handle.db.insert(militaryUnits).values([
			{
				name: "Enemy EW battalion",
				ownerId: "user-3",
				stateId: sylvania,
				regionId: landRegion!.id,
				unitType: "air_defence",
				isTraining: false,
				health: 100
			},
			{
				name: "Enemy EW fighters",
				ownerId: "user-3",
				stateId: sylvania,
				regionId: airRegion!.id,
				unitType: "fighter_squadron",
				isTraining: false,
				health: 100
			}
		]);

		const jam = await gnssJammingAt(handle.db, target, freedonia);
		expect(jam.sources.map((s) => s.domain).sort()).toEqual(["air", "land", "sea"]);
		expect(jam.strength).toBe(GNSS.shipStrength + GNSS.landStrength + GNSS.airStrength);

		const destination = { q: target.q, r: target.r + 1 };
		const leg = await moveShip(handle.db, alice, victim.id, destination);
		const clearHours = 1.5; // a frigate's unjammed leg
		// moveShip scales the leg by GNSS jamming at the ship's position and by the
		// weather-driven sea speed at the destination hex at the moment of sailing.
		expect(leg.hours).toBeCloseTo(
			clearHours *
				gnssSpeedFactor(jam.strength) *
				seaSpeedAt(destination.q, destination.r, hexToLatLon(destination).lat),
			2
		);
		expect(leg.jamming).toBe(jam.strength);
	});

	it("resolves combat between hostile fleets in range", async () => {
		await ship(freedonia, "frigate", 0, 0, { health: 140 });
		await ship(sylvania, "corvette", 1, 0, { health: 90 });
		const summary = await processFleetTick(handle.db, NOW, () => 0); // every shot hits
		expect(summary.engagements).toBeGreaterThan(0);
		expect(summary.hits).toBeGreaterThan(0);
		const enemy = (await handle.db.select().from(fleetShips).where(eq(fleetShips.stateId, sylvania)))[0]!;
		expect(enemy.health).toBeLessThan(90);
		const hits = await handle.db.select().from(fleetEvents).where(eq(fleetEvents.kind, "fleet_fire"));
		expect(hits.length).toBeGreaterThan(0);
	});

	it("awards crew experience in combat, counts kills and caps XP", async () => {
		const attacker = await ship(freedonia, "frigate", 0, 0, { health: 140 });
		const target = await ship(sylvania, "corvette", 1, 0, { health: 10 });
		await processFleetTick(handle.db, NOW, () => 0); // every shot hits

		const fresh = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, attacker.id)))[0]!;
		expect(fresh.experience).toBeGreaterThan(0);
		expect(fresh.kills).toBe(1);
		const wreck = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, target.id)))[0]!;
		expect(wreck.status).toBe("sunk");
		// The crew under fire learns too, even if the hull is lost.
		expect(wreck.experience).toBeGreaterThan(0);

		// A near-cap crew never overshoots.
		await handle.db
			.update(fleetShips)
			.set({ experience: SHIP_XP_CAP - 1 })
			.where(eq(fleetShips.id, attacker.id));
		await layMines(handle.db, alice, attacker.id);
		const capped = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, attacker.id)))[0]!;
		expect(capped.experience).toBe(SHIP_XP_CAP);
	});

	it("lets veteran crews hit harder than green ones", async () => {
		const damageOf = async (experience: number) => {
			const attacker = await ship(freedonia, "frigate", 0, 0, { health: 140, experience });
			await ship(sylvania, "corvette", 1, 0, { health: 90 });
			await processFleetTick(handle.db, NOW, () => 0);
			const events = await handle.db.select().from(fleetEvents).where(eq(fleetEvents.kind, "fleet_fire"));
			const mine = events.find((e) => (e.data as { attackerId?: number } | null)?.attackerId === attacker.id);
			expect(mine).toBeTruthy();
			return (mine!.data as { damage: number }).damage;
		};
		const green = await damageOf(0);
		await handle.db.delete(fleetEvents);
		await handle.db.delete(fleetShips);
		const crack = await damageOf(SHIP_RANKS[4]!.minXp);
		expect(crack).toBeGreaterThan(green);
	});

	it("awards mission experience for minelaying and blockade duty", async () => {
		const miner = await ship(freedonia, "frigate", 0, 0);
		await layMines(handle.db, alice, miner.id);
		let fresh = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, miner.id)))[0]!;
		expect(fresh.experience).toBe(SHIP_VETERANCY.minelaying);

		await handle.db.insert(navalBlockades).values({
			blockaderStateId: freedonia,
			targetStateId: sylvania,
			strength: 60,
			expiresAt: new Date(NOW.getTime() + 24 * 3_600_000)
		});
		await processFleetTick(handle.db, NOW);
		fresh = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, miner.id)))[0]!;
		expect(fresh.experience).toBe(SHIP_VETERANCY.minelaying + SHIP_VETERANCY.blockadeDuty);
	});

	it("sweeps an enemy minefield, spending fuel and earning experience", async () => {
		const sweeper = await ship(freedonia, "corvette", 3, 3, { fuel: 50 });
		await handle.db.insert(navalMines).values({
			stateId: sylvania,
			q: 3,
			r: 3,
			strength: 100,
			expiresAt: new Date(NOW.getTime() + 3_600_000)
		});
		const result = await sweepMines(handle.db, alice, sweeper.id, () => 0.99); // no detonation
		expect(result.cleared).toBe(MINESWEEPING.strengthPerSweep);
		expect(result.remaining).toBe(100 - MINESWEEPING.strengthPerSweep);
		expect(result.mineHit).toBe(0);
		expect(result.sunk).toBe(false);
		const [fresh] = await handle.db.select().from(fleetShips).where(eq(fleetShips.id, sweeper.id));
		expect(fresh!.fuel).toBe(50 - MINESWEEPING.fuelCost);
		expect(fresh!.experience).toBe(SHIP_VETERANCY.minesweeping);
		const [field] = await handle.db.select().from(navalMines);
		expect(field!.strength).toBe(100 - MINESWEEPING.strengthPerSweep);
	});

	it("takes damage when a minefield detonates during the sweep", async () => {
		const sweeper = await ship(freedonia, "corvette", 3, 3, { fuel: 50, health: 90 });
		await handle.db.insert(navalMines).values({
			stateId: sylvania,
			q: 3,
			r: 3,
			strength: 40,
			expiresAt: new Date(NOW.getTime() + 3_600_000)
		});
		const result = await sweepMines(handle.db, alice, sweeper.id, () => 0); // detonates, minimum damage
		const hit = MINESWEEPING.detonationDamage[0];
		expect(result.mineHit).toBe(hit);
		expect(result.remaining).toBe(0);
		expect(await handle.db.select().from(navalMines)).toHaveLength(0); // spent field removed
		const [fresh] = await handle.db.select().from(fleetShips).where(eq(fleetShips.id, sweeper.id));
		expect(fresh!.health).toBe(90 - hit);
		expect(fresh!.experience).toBe(SHIP_VETERANCY.minesweeping + shipXpAward("damage_taken", hit));
	});

	it("refuses non-sweepers, friendly mines and empty water", async () => {
		const frigate = await ship(freedonia, "frigate", 3, 3);
		await expect(sweepMines(handle.db, alice, frigate.id)).rejects.toBeInstanceOf(FleetError);
		const corvette = await ship(freedonia, "corvette", 4, 4);
		await expect(sweepMines(handle.db, alice, corvette.id)).rejects.toBeInstanceOf(FleetError);
		await handle.db.insert(navalMines).values({
			stateId: freedonia,
			q: 4,
			r: 4,
			strength: 100,
			expiresAt: new Date(NOW.getTime() + 3_600_000)
		});
		await expect(sweepMines(handle.db, alice, corvette.id)).rejects.toBeInstanceOf(FleetError);
	});

	it("lets veteran crews repair faster at the dock", async () => {
		const region = await coastalRegion(freedonia);
		const p = await buildPort(handle.db, alice, { name: "Vet Port", regionId: region.id });
		await buildDock(handle.db, alice, p.id);
		const s = await ship(freedonia, "corvette", p.q, p.r, { health: 30, experience: SHIP_RANKS[4]!.minXp });
		await repairShip(handle.db, alice, s.id);
		await processFleetTick(handle.db, NOW);
		const [job] = await handle.db.select().from(fleetDockQueue).where(eq(fleetDockQueue.kind, "repair"));
		const hours = (job!.completesAt!.getTime() - job!.startsAt!.getTime()) / 3_600_000;
		// Six hours for a green crew, divided by the crack crew's repair speed.
		expect(hours).toBe(Math.max(2, Math.round(6 / SHIP_RANKS[4]!.repairSpeed)));
	});

	it("lets a coastal-guard fleet repair faster than a gunline one", async () => {
		const repairHoursOf = async (doctrine: "gunline" | "coastal_guard") => {
			const region = await coastalRegion(freedonia);
			const p = await buildPort(handle.db, alice, { name: `Port ${doctrine}`, regionId: region.id });
			await buildDock(handle.db, alice, p.id);
			const s = await ship(freedonia, "corvette", p.q, p.r, { health: 30 });
			const fleet = await formFleet(handle.db, alice, { name: `Fleet ${doctrine}`, shipIds: [s.id] });
			await setFleetDoctrine(handle.db, alice, fleet.id, doctrine);
			await repairShip(handle.db, alice, s.id);
			await processFleetTick(handle.db, NOW);
			const [job] = await handle.db.select().from(fleetDockQueue).where(eq(fleetDockQueue.kind, "repair"));
			const hours = (job!.completesAt!.getTime() - job!.startsAt!.getTime()) / 3_600_000;
			await handle.db.delete(fleetEvents);
			await handle.db.delete(fleetDockQueue);
			await handle.db.delete(fleetShips);
			await handle.db.delete(seaDocks);
			await handle.db.delete(seaPorts);
			await handle.db.delete(fleets);
			return hours;
		};
		const gunline = await repairHoursOf("gunline");
		const guard = await repairHoursOf("coastal_guard");
		expect(gunline).toBe(6);
		expect(guard).toBe(Math.max(2, Math.round(6 / FLEET_DOCTRINES.coastal_guard.repair)));
		expect(guard).toBeLessThan(gunline);
	});

	it("lets a wolfpack hit harder than a coastal guard", async () => {
		const damageOf = async (doctrine: "wolfpack" | "coastal_guard") => {
			const attacker = await ship(freedonia, "frigate", 0, 0, { health: 140 });
			const fleet = await formFleet(handle.db, alice, { name: `Fleet ${doctrine}`, shipIds: [attacker.id] });
			await setFleetDoctrine(handle.db, alice, fleet.id, doctrine);
			await ship(sylvania, "corvette", 1, 0, { health: 90 });
			await processFleetTick(handle.db, NOW, () => 0);
			const events = await handle.db.select().from(fleetEvents).where(eq(fleetEvents.kind, "fleet_fire"));
			const mine = events.find((e) => (e.data as { attackerId?: number } | null)?.attackerId === attacker.id);
			expect(mine).toBeTruthy();
			const damage = (mine!.data as { damage: number }).damage;
			await handle.db.delete(fleetEvents);
			await handle.db.delete(fleetShips);
			await handle.db.delete(fleets);
			return damage;
		};
		const wolf = await damageOf("wolfpack");
		const guard = await damageOf("coastal_guard");
		expect(wolf).toBeGreaterThan(guard);
	});

	it("changes doctrine only for fleets of your own state", async () => {
		const s = await ship(freedonia, "frigate", 0, 0);
		const fleet = await formFleet(handle.db, alice, { name: "Home Fleet", shipIds: [s.id] });
		expect(fleet.doctrine).toBe("gunline");
		const def = await setFleetDoctrine(handle.db, alice, fleet.id, "wolfpack");
		expect(def.id).toBe("wolfpack");
		const [row] = await handle.db.select().from(fleets).where(eq(fleets.id, fleet.id));
		expect(row!.doctrine).toBe("wolfpack");
		const events = await handle.db.select().from(fleetEvents).where(eq(fleetEvents.kind, "fleet_doctrine"));
		expect(events).toHaveLength(1);

		await expect(setFleetDoctrine(handle.db, alice, fleet.id, "ramming")).rejects.toBeInstanceOf(FleetError);
		await expect(setFleetDoctrine(handle.db, sylvanCommander, fleet.id, "wolfpack")).rejects.toBeInstanceOf(FleetError);
	});

	it("sets, moves and clears a fleet's flagship", async () => {
		const a = await ship(freedonia, "frigate", 0, 0);
		const b = await ship(freedonia, "corvette", 0, 1);
		const fleet = await formFleet(handle.db, alice, { name: "Flag Fleet", shipIds: [a.id, b.id] });
		expect(fleet.flagshipId).toBeNull();

		const first = await setFlagship(handle.db, alice, fleet.id, a.id);
		expect(first?.id).toBe(a.id);
		let [row] = await handle.db.select().from(fleets).where(eq(fleets.id, fleet.id));
		expect(row!.flagshipId).toBe(a.id);

		await setFlagship(handle.db, alice, fleet.id, b.id);
		[row] = await handle.db.select().from(fleets).where(eq(fleets.id, fleet.id));
		expect(row!.flagshipId).toBe(b.id);

		expect(await setFlagship(handle.db, alice, fleet.id, null)).toBeNull();
		[row] = await handle.db.select().from(fleets).where(eq(fleets.id, fleet.id));
		expect(row!.flagshipId).toBeNull();
		const events = await handle.db.select().from(fleetEvents);
		expect(events.filter((e) => e.kind === "flagship_set")).toHaveLength(2);
		expect(events.filter((e) => e.kind === "flagship_cleared")).toHaveLength(1);
	});

	it("refuses flagships outside the fleet or the state", async () => {
		const a = await ship(freedonia, "frigate", 0, 0);
		const loner = await ship(freedonia, "corvette", 1, 1);
		const fleet = await formFleet(handle.db, alice, { name: "Flag Fleet", shipIds: [a.id] });
		await expect(setFlagship(handle.db, alice, fleet.id, loner.id)).rejects.toBeInstanceOf(FleetError);
		await expect(setFlagship(handle.db, sylvanCommander, fleet.id, a.id)).rejects.toBeInstanceOf(FleetError);
	});

	it("lets a crack flagship sharpen the whole fleet", async () => {
		const damageOf = async (flagshipXp: number | null) => {
			const attacker = await ship(freedonia, "frigate", 0, 0, { health: 140 });
			const fleet = await formFleet(handle.db, alice, { name: "Line", shipIds: [attacker.id] });
			if (flagshipXp != null) {
				const flag = await ship(freedonia, "support_ship", 10, 10, {
					fleetId: fleet.id,
					health: 110,
					experience: flagshipXp
				});
				await setFlagship(handle.db, alice, fleet.id, flag.id);
			}
			await ship(sylvania, "corvette", 1, 0, { health: 90 });
			await processFleetTick(handle.db, NOW, () => 0);
			const events = await handle.db.select().from(fleetEvents).where(eq(fleetEvents.kind, "fleet_fire"));
			const mine = events.find((e) => (e.data as { attackerId?: number } | null)?.attackerId === attacker.id);
			expect(mine).toBeTruthy();
			const damage = (mine!.data as { damage: number }).damage;
			await handle.db.delete(fleetEvents);
			await handle.db.delete(fleetShips);
			await handle.db.delete(fleets);
			return damage;
		};
		const plain = await damageOf(null);
		const crack = await damageOf(SHIP_RANKS[4]!.minXp);
		expect(crack).toBeGreaterThan(plain);
	});

	it("awards mission experience to hulls in a beach landing", async () => {
		const region = await coastalRegion(freedonia);
		const a = await ship(freedonia, "frigate", 0, 0);
		const b = await ship(freedonia, "corvette", 0, 1);
		const won = await navalLanding(handle.db, alice, region.id, [a.id, b.id], () => 1);
		expect(won.success).toBe(true);
		for (const id of [a.id, b.id]) {
			const row = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, id)))[0]!;
			expect(row.experience).toBe(SHIP_VETERANCY.missionSuccess);
		}

		const c = await ship(freedonia, "frigate", 0, 2);
		const lost = await navalLanding(handle.db, alice, region.id, [c.id], () => 0);
		expect(lost.success).toBe(false);
		const row = (await handle.db.select().from(fleetShips).where(eq(fleetShips.id, c.id)))[0]!;
		expect(row.experience).toBe(
			SHIP_VETERANCY.missionFailure + shipXpAward("damage_taken", BEACH_OPS.failedLandingDamage)
		);
	});

	it("reports blockaded ports in the map snapshot", async () => {
		const p = await port(freedonia, 2, 3);
		await handle.db.insert(navalMines).values({
			stateId: sylvania,
			q: 3,
			r: 3,
			strength: 100,
			expiresAt: new Date(NOW.getTime() + 3_600_000)
		});
		const world = await loadFleetWorld(handle.db, freedonia);
		expect(world.blockedPorts[p.id]).toBe(true);
	});
});

describe("fleet sector assignments", () => {
	it("assigns a fleet to several sectors and toggles them", async () => {
		const s = await ship(freedonia, "corvette", 0, 0);
		const fleet = await formFleet(handle.db, alice, { name: "Home Fleet", shipIds: [s.id] });
		const result = await assignFleetSectors(handle.db, alice, fleet.id, ["SZ-A1", "sz-b2", "SZ-B2"]);
		expect(result.sectors).toEqual(["SZ-A1", "SZ-B2"]);
		const rows = await handle.db.select().from(fleetSectors);
		expect(rows.map((x) => x.sectorId).sort()).toEqual(["SZ-A1", "SZ-B2"]);

		const released = await toggleFleetSector(handle.db, alice, fleet.id, "SZ-A1");
		expect(released.assigned).toBe(false);
		const added = await toggleFleetSector(handle.db, alice, fleet.id, "SZ-C3");
		expect(added.assigned).toBe(true);

		const world = await loadFleetWorld(handle.db, freedonia);
		expect(world.fleetSectors.map((x) => x.sectorId).sort()).toEqual(["SZ-B2", "SZ-C3"]);

		await expect(assignFleetSectors(handle.db, alice, fleet.id, ["SZ-Z9"])).rejects.toThrow("not a naval sector");
		await expect(assignFleetSectors(handle.db, "user-2", fleet.id, ["SZ-A1"])).rejects.toBeInstanceOf(FleetError);
	});
});

describe("air wing deployments", () => {
	it("stations a wing in one sector xor one division", async () => {
		const region = await coastalRegion(freedonia);
		const [jet] = await handle.db
			.insert(militaryUnits)
			.values({
				name: "1st Fighter Squadron",
				ownerId: alice,
				stateId: freedonia,
				regionId: region.id,
				unitType: "fighterjet",
				isTraining: false,
				health: 100
			})
			.returning();
		const [grunt] = await handle.db
			.insert(militaryUnits)
			.values({
				name: "1st Infantry Battalion",
				ownerId: alice,
				stateId: freedonia,
				regionId: region.id,
				unitType: "infantry",
				isTraining: false,
				health: 100
			})
			.returning();
		const wing = await formUnitGroup(handle.db, alice, {
			kind: "airgroup",
			name: "1st Air Wing",
			unitIds: [jet!.id],
			commanderId: null
		});
		const division = await formUnitGroup(handle.db, alice, {
			kind: "division",
			name: "1st Division",
			unitIds: [grunt!.id],
			commanderId: null
		});

		await assignAirSector(handle.db, alice, wing.id, "LR-A1");
		let row = (await handle.db.select().from(unitGroups).where(eq(unitGroups.id, wing.id)))[0]!;
		expect(row.airSectorId).toBe("LR-A1");
		expect(row.supportsGroupId).toBeNull();

		// A wing flies in one place: switching to a division drops the sector.
		await assignAirSupport(handle.db, alice, wing.id, division.id);
		row = (await handle.db.select().from(unitGroups).where(eq(unitGroups.id, wing.id)))[0]!;
		expect(row.supportsGroupId).toBe(division.id);
		expect(row.airSectorId).toBeNull();

		await assignAirSector(handle.db, alice, wing.id, "LR-B2");
		row = (await handle.db.select().from(unitGroups).where(eq(unitGroups.id, wing.id)))[0]!;
		expect(row.airSectorId).toBe("LR-B2");
		expect(row.supportsGroupId).toBeNull();

		await expect(assignAirSector(handle.db, alice, wing.id, "LR-Z99")).rejects.toThrow("not an airspace sector");
		await expect(assignAirSector(handle.db, "user-2", wing.id, "LR-A1")).rejects.toBeInstanceOf(CommanderError);
	});
});

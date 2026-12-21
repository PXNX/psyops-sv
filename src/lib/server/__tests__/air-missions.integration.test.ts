// Air power against a real (in-memory) Postgres: who may direct a sortie,
// role and range checks, fuel paid at launch, and the effects once a sortie
// returns (bombing damage, sea recon reports, naval strikes).
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { AIR_MISSIONS, regionHex } from "#lib/config/index.js";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { airMissions, fleetShips, militaryUnits, ministers, regions, seaIntelMissions, states } from "../schema";
import { AirMissionError, launchAirMission, resolveAirMissions } from "../services/military/air-missions";

let handle: MockDbHandle;
let freedonia: number;
let sylvania: number;
let base: { id: number; latitude: string; longitude: string };
let enemyRegion = 0;
const userId = "user-1";
const HOUR = 3600_000;

beforeAll(async () => {
	handle = await createMockDb();
	const all = await handle.db.select().from(states);
	freedonia = all.find((s) => s.name === "Republic of Freedonia")!.id;
	sylvania = all.find((s) => s.name === "Empire of Sylvania")!.id;
	const [baseRow] = await handle.db
		.insert(regions)
		.values({ latitude: "45.0", longitude: "10.0", stateId: freedonia, terrain: "plains", airbase: 1 })
		.returning({ id: regions.id, latitude: regions.latitude, longitude: regions.longitude });
	base = baseRow!;
	const [enemy] = await handle.db
		.insert(regions)
		.values({
			latitude: "46.0",
			longitude: "11.0",
			stateId: sylvania,
			terrain: "plains",
			infrastructure: 5,
			economy: 5
		})
		.returning({ id: regions.id });
	enemyRegion = enemy!.id ?? 0;
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

/** A ready squadron at the airbase. */
async function squadron(unitType: (typeof militaryUnits.$inferInsert)["unitType"], fuel = 200, ownerId = userId) {
	const [row] = await handle.db
		.insert(militaryUnits)
		.values({
			name: `Test ${unitType}`,
			ownerId,
			stateId: freedonia,
			regionId: base.id,
			unitType,
			isTraining: false,
			health: 100,
			fuel
		})
		.returning({ id: militaryUnits.id });
	return row!.id;
}

/** Make every in-flight sortie of this squadron due now. */
async function finishFlight(unitId: number) {
	await handle.db
		.update(airMissions)
		.set({ completesAt: new Date(Date.now() - HOUR) })
		.where(eq(airMissions.unitId, unitId));
}

describe("launching sorties", () => {
	it("only leaders direct air missions", async () => {
		const bomber = await squadron("bomber");
		await expect(
			launchAirMission(handle.db, {
				userId: "user-2",
				unitId: bomber,
				kind: "strategic_bombing",
				targetRegionId: enemyRegion
			})
		).rejects.toBeInstanceOf(AirMissionError);
		await handle.db.insert(ministers).values({ userId: "user-2", stateId: freedonia, ministry: "defense" });
		// A minister still cannot task another player's squadron...
		await expect(
			launchAirMission(handle.db, {
				userId: "user-2",
				unitId: bomber,
				kind: "strategic_bombing",
				targetRegionId: enemyRegion
			})
		).rejects.toThrow(/commander or the president/);
		// ...but can fly one they own.
		const own = await squadron("bomber", 200, "user-2");
		const mission = await launchAirMission(handle.db, {
			userId: "user-2",
			unitId: own,
			kind: "strategic_bombing",
			targetRegionId: enemyRegion
		});
		expect(mission.status).toBe("in_progress");
	});

	it("refuses a mission the squadron's role cannot fly", async () => {
		const fighter = await squadron("fighterjet");
		await expect(
			launchAirMission(handle.db, { userId, unitId: fighter, kind: "strategic_bombing", targetRegionId: enemyRegion })
		).rejects.toThrow(/cannot fly/);
	});

	it("pays fuel at launch and refuses a dry tank", async () => {
		const bomber = await squadron("bomber", 100);
		await launchAirMission(handle.db, {
			userId,
			unitId: bomber,
			kind: "strategic_bombing",
			targetRegionId: enemyRegion
		});
		const [after] = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, bomber));
		expect(after!.fuel).toBe(100 - AIR_MISSIONS.strategic_bombing.fuelCost);

		const dry = await squadron("bomber", 5);
		await expect(
			launchAirMission(handle.db, { userId, unitId: dry, kind: "strategic_bombing", targetRegionId: enemyRegion })
		).rejects.toThrow(/fuel/);
	});

	it("refuses a target beyond the airbase's reach", async () => {
		const [far] = await handle.db
			.insert(regions)
			.values({ latitude: "-40.0", longitude: "170.0", stateId: sylvania, terrain: "plains" })
			.returning({ id: regions.id });
		const bomber = await squadron("bomber");
		await expect(
			launchAirMission(handle.db, { userId, unitId: bomber, kind: "strategic_bombing", targetRegionId: far!.id })
		).rejects.toThrow(/range/i);
	});
});

describe("resolving sorties", () => {
	it("strategic bombing damages the region and pays the crew experience", async () => {
		const bomber = await squadron("bomber");
		const before = (await handle.db.select().from(regions).where(eq(regions.id, enemyRegion)))[0]!;
		await launchAirMission(handle.db, {
			userId,
			unitId: bomber,
			kind: "strategic_bombing",
			targetRegionId: enemyRegion
		});
		await finishFlight(bomber);
		await resolveAirMissions(handle.db, new Date(), () => 0.1);

		const after = (await handle.db.select().from(regions).where(eq(regions.id, enemyRegion)))[0]!;
		expect(after.infrastructure ?? 0).toBeLessThan(before.infrastructure ?? 0);
		expect(after.economy ?? 0).toBeLessThan(before.economy ?? 0);
		const [unit] = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, bomber));
		expect(unit!.experience).toBe(3);
		const [mission] = await handle.db.select().from(airMissions).where(eq(airMissions.unitId, bomber));
		expect(mission!.status).toBe("completed");
		expect(mission!.result).toBeTruthy();
	});

	it("recon files a sea intel report over the hex", async () => {
		const hex = regionHex(base);
		const helicopter = await squadron("helicopter");
		await launchAirMission(handle.db, { userId, unitId: helicopter, kind: "recon", q: hex.q, r: hex.r });
		await finishFlight(helicopter);
		await resolveAirMissions(handle.db, new Date(), () => 0.1);
		const reports = await handle.db.select().from(seaIntelMissions).where(eq(seaIntelMissions.sensor, "air_recon"));
		expect(reports.length).toBeGreaterThanOrEqual(1);
		expect(reports[0]!.q).toBe(hex.q);
	});

	it("naval bombing hits an enemy ship in the hex", async () => {
		const hex = regionHex(base);
		const [ship] = await handle.db
			.insert(fleetShips)
			.values({
				stateId: sylvania,
				ownerId: "user-3",
				name: "Test Sub",
				shipClass: "torpedo_sub",
				q: hex.q,
				r: hex.r,
				health: 100,
				fuel: 100,
				status: "idle"
			})
			.returning({ id: fleetShips.id });
		const navalBomber = await squadron("naval_bomber");
		await launchAirMission(handle.db, { userId, unitId: navalBomber, kind: "naval_bombing", q: hex.q, r: hex.r });
		await finishFlight(navalBomber);
		await resolveAirMissions(handle.db, new Date(), () => 0.1);
		const [target] = await handle.db.select().from(fleetShips).where(eq(fleetShips.id, ship!.id));
		expect(target!.health).toBeLessThan(100);
	});
});

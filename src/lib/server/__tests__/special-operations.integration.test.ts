// Kommando missions against a real (in-memory) Postgres with the demo world:
// authority (owner vs. state leadership), readiness, target and range rules,
// war requirements, costs, cooldowns, and the success/failure outcomes
// (effects, loot, commander wounds, lost teams, casus belli).
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { and, eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import {
	battleParticipants,
	battles,
	commanders,
	fleetEvents,
	militaryUnits,
	ministers,
	regionBorders,
	regionEffects,
	regions,
	stateEffects,
	stateProductInventory,
	states,
	stateTreasury
} from "../schema";
import {
	CommandoError,
	commandoTargets,
	commandoUnits,
	launchMission,
	missionHistory
} from "../services/military/special-operations";
import { COMMANDO, COMMANDO_MISSIONS } from "#lib/config/index.js";

let handle: MockDbHandle;
let freedonia: number;
let sylvania: number;
let ruritania: number;
let region1: typeof regions.$inferSelect;
let region2: typeof regions.$inferSelect;
let region4: typeof regions.$inferSelect;
let region5: typeof regions.$inferSelect;
let region6: typeof regions.$inferSelect;
let region8: typeof regions.$inferSelect;
let ruritaniaRegion: typeof regions.$inferSelect;

const HOUR = 3600_000;
const T = new Date();
const at = (h: number) => new Date(T.getTime() + h * HOUR);
/** Rolls in order: success, detection, attribution, loss, maul (plus mission-specific draws). */
const seq =
	(...xs: number[]) =>
	() =>
		xs.shift() ?? 0.5;
const SUCCESS = () => seq(0.1, 0.9, 0.9, 0.9, 0.9);

let unitSeq = 0;
async function makeUnit(overrides: Partial<typeof militaryUnits.$inferInsert> = {}) {
	unitSeq++;
	const [row] = await handle.db
		.insert(militaryUnits)
		.values({
			name: `Kommando Test ${unitSeq}`,
			ownerId: "user-1",
			stateId: freedonia,
			regionId: region1.id,
			unitType: "commando",
			isTraining: false,
			experience: 40,
			...overrides
		})
		.returning();
	return row!;
}

async function treasury(stateId: number) {
	return (await handle.db.select().from(stateTreasury).where(eq(stateTreasury.stateId, stateId)))[0]!;
}
async function product(stateId: number, type: "explosives" | "ammunition") {
	const [row] = await handle.db
		.select()
		.from(stateProductInventory)
		.where(and(eq(stateProductInventory.stateId, stateId), eq(stateProductInventory.productType, type)));
	return row;
}

beforeAll(async () => {
	handle = await createMockDb();
	const allStates = await handle.db.select().from(states);
	freedonia = allStates.find((s) => s.name === "Republic of Freedonia")!.id;
	sylvania = allStates.find((s) => s.name === "Empire of Sylvania")!.id;
	const rows = await handle.db.select().from(regions).orderBy(regions.id);
	region1 = rows[0]!;
	region2 = rows[1]!;
	region4 = rows[3]!;
	region5 = rows[4]!;
	region6 = rows[5]!;
	region8 = rows[7]!;

	// Plenty of budget and stores for a file full of missions.
	await handle.db.update(stateTreasury).set({ balance: 5_000_000 }).where(eq(stateTreasury.stateId, freedonia));
	await handle.db.insert(stateProductInventory).values([
		{ stateId: freedonia, productType: "explosives", quantity: 100_000 },
		{ stateId: freedonia, productType: "ammunition", quantity: 100_000 },
		{ stateId: sylvania, productType: "ammunition", quantity: 800 }
	]);
	await handle.db.insert(commanders).values({ stateId: sylvania, ownerId: "user-3", name: "Gen. Test", portrait: 1 });

	// A neutral state next door, for peacetime raids.
	const [r] = await handle.db.insert(states).values({ name: "Ruritania" }).returning();
	ruritania = r!.id;
	const [rr] = await handle.db
		.insert(regions)
		.values({ latitude: "49.0000", longitude: "3.0000", stateId: ruritania, terrain: "plains" })
		.returning();
	ruritaniaRegion = rr!;
	await handle.db.insert(regionBorders).values({
		regionId: Math.min(region6.id, rr!.id),
		neighborId: Math.max(region6.id, rr!.id),
		distanceKm: "100.00"
	});
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

describe("authority and readiness", () => {
	it("lets the unit's owner or the state's president/defence minister order a mission", async () => {
		const unit = await makeUnit();
		await expect(
			launchMission(handle.db, {
				userId: "user-2",
				unitId: unit.id,
				kind: "sabotage",
				regionId: region4.id,
				now: T,
				rng: SUCCESS()
			})
		).rejects.toThrow(CommandoError);
		await handle.db.insert(ministers).values({ userId: "user-2", stateId: freedonia, ministry: "defense" });
		try {
			const result = await launchMission(handle.db, {
				userId: "user-2",
				unitId: unit.id,
				kind: "sabotage",
				regionId: region4.id,
				now: T,
				rng: SUCCESS()
			});
			expect(result.success).toBe(true);
		} finally {
			await handle.db.delete(ministers).where(eq(ministers.userId, "user-2"));
		}
	});

	it("refuses a team in training, in battle, or too battered", async () => {
		const training = await makeUnit({ isTraining: true });
		await expect(
			launchMission(handle.db, {
				userId: "user-1",
				unitId: training.id,
				kind: "sabotage",
				regionId: region4.id,
				now: T
			})
		).rejects.toThrow(/training/);

		const fighting = await makeUnit();
		const [battle] = await handle.db.select().from(battles).where(eq(battles.status, "ongoing")).limit(1);
		await handle.db.insert(battleParticipants).values({
			battleId: battle!.id,
			unitId: fighting.id,
			side: "defender",
			currentStrength: 80,
			currentOrganization: 80
		});
		await expect(
			launchMission(handle.db, {
				userId: "user-1",
				unitId: fighting.id,
				kind: "sabotage",
				regionId: region4.id,
				now: T
			})
		).rejects.toThrow(/battle/);

		const battered = await makeUnit({ health: COMMANDO.MIN_HEALTH - 1 });
		await expect(
			launchMission(handle.db, {
				userId: "user-1",
				unitId: battered.id,
				kind: "sabotage",
				regionId: region4.id,
				now: T
			})
		).rejects.toThrow(/battered/);
	});
});

describe("targets and range", () => {
	it("refuses your own side, bloc partners and regions out of reach", async () => {
		const unit = await makeUnit();
		await expect(
			launchMission(handle.db, { userId: "user-1", unitId: unit.id, kind: "sabotage", regionId: region2.id, now: T })
		).rejects.toThrow(/your own side/);

		const [freedoniaRow] = await handle.db.select().from(states).where(eq(states.id, freedonia));
		await handle.db.update(states).set({ blocId: freedoniaRow!.blocId }).where(eq(states.id, ruritania));
		try {
			await expect(
				launchMission(handle.db, {
					userId: "user-1",
					unitId: unit.id,
					kind: "sabotage",
					regionId: ruritaniaRegion.id,
					now: T
				})
			).rejects.toThrow(/your own side/);
		} finally {
			await handle.db.update(states).set({ blocId: null }).where(eq(states.id, ruritania));
		}

		await expect(
			launchMission(handle.db, { userId: "user-1", unitId: unit.id, kind: "sabotage", regionId: region8.id, now: T })
		).rejects.toThrow(/out of range/i);
		// Decapitation teams only cross one border.
		await expect(
			launchMission(handle.db, {
				userId: "user-1",
				unitId: unit.id,
				kind: "decapitation",
				regionId: region5.id,
				now: T
			})
		).rejects.toThrow(/out of range/i);
	});

	it("lists in-reach target regions and ready teams", async () => {
		const unit = await makeUnit();
		const targets = await commandoTargets(handle.db, freedonia, T);
		const sylvaniaTarget = targets.find((t) => t.stateId === sylvania)!;
		expect(sylvaniaTarget.atWar).toBe(true);
		expect(sylvaniaTarget.regions.find((r) => r.regionId === region4.id)?.hops).toBe(1);
		expect(targets.some((t) => t.stateId === freedonia)).toBe(false);

		const units = await commandoUnits(handle.db, "user-1", T);
		expect(units.find((u) => u.id === unit.id)?.ready).toBe(true);
	});
});

describe("war requirements", () => {
	it("needs a war (or casus belli) for decapitation but not sabotage", async () => {
		const unit = await makeUnit();
		await expect(
			launchMission(handle.db, {
				userId: "user-1",
				unitId: unit.id,
				kind: "decapitation",
				regionId: ruritaniaRegion.id,
				now: T
			})
		).rejects.toThrow(/needs a war/i);

		const result = await launchMission(handle.db, {
			userId: "user-1",
			unitId: unit.id,
			kind: "sabotage",
			regionId: ruritaniaRegion.id,
			now: T,
			rng: SUCCESS()
		});
		expect(result.success).toBe(true);
	});
});

describe("costs and cooldowns", () => {
	it("refuses when the treasury or the stores cannot pay, and charges both on success", async () => {
		const unit = await makeUnit();
		const beforeTreasury = (await treasury(freedonia)).balance;
		const beforeExplosives = (await product(freedonia, "explosives"))!.quantity;

		await handle.db.update(stateTreasury).set({ balance: 100 }).where(eq(stateTreasury.stateId, freedonia));
		await expect(
			launchMission(handle.db, { userId: "user-1", unitId: unit.id, kind: "sabotage", regionId: region4.id, now: T })
		).rejects.toThrow(/treasury/i);
		await handle.db.update(stateTreasury).set({ balance: beforeTreasury }).where(eq(stateTreasury.stateId, freedonia));

		await handle.db
			.update(stateProductInventory)
			.set({ quantity: 0 })
			.where(and(eq(stateProductInventory.stateId, freedonia), eq(stateProductInventory.productType, "explosives")));
		await expect(
			launchMission(handle.db, { userId: "user-1", unitId: unit.id, kind: "sabotage", regionId: region4.id, now: T })
		).rejects.toThrow(/explosives/i);
		await handle.db
			.update(stateProductInventory)
			.set({ quantity: beforeExplosives })
			.where(and(eq(stateProductInventory.stateId, freedonia), eq(stateProductInventory.productType, "explosives")));

		const result = await launchMission(handle.db, {
			userId: "user-1",
			unitId: unit.id,
			kind: "sabotage",
			regionId: region4.id,
			now: T,
			rng: SUCCESS()
		});
		expect(result.success).toBe(true);
		expect((await treasury(freedonia)).balance).toBe(beforeTreasury - COMMANDO_MISSIONS.sabotage.cost);
		expect((await product(freedonia, "explosives"))!.quantity).toBe(
			beforeExplosives - COMMANDO_MISSIONS.sabotage.explosives
		);

		// One mission at a time: the same team is refitting.
		await expect(
			launchMission(handle.db, { userId: "user-1", unitId: unit.id, kind: "sabotage", regionId: region4.id, now: T })
		).rejects.toThrow(/refitting/i);
		// ...until its cooldown has passed.
		const later = await launchMission(handle.db, {
			userId: "user-1",
			unitId: unit.id,
			kind: "sabotage",
			regionId: region4.id,
			now: at(COMMANDO_MISSIONS.sabotage.cooldownHours + 1),
			rng: SUCCESS()
		});
		expect(later.success).toBe(true);
	});
});

describe("outcomes", () => {
	it("sabotage leaves an industry effect and trains the team", async () => {
		const unit = await makeUnit({ experience: 10 });
		const result = await launchMission(handle.db, {
			userId: "user-1",
			unitId: unit.id,
			kind: "sabotage",
			regionId: region4.id,
			now: T,
			rng: SUCCESS()
		});
		expect(result.success).toBe(true);
		expect(result.effectEndsAt).toBeTruthy();
		const [effect] = await handle.db
			.select()
			.from(regionEffects)
			.where(and(eq(regionEffects.regionId, region4.id), eq(regionEffects.kind, "industry")));
		expect(effect!.magnitude).toBeCloseTo(COMMANDO_MISSIONS.sabotage.magnitude);
		const [after] = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, unit.id));
		expect(after!.experience).toBe(10 + COMMANDO.UNIT_XP_SUCCESS);
	});

	it("a supply raid cuts supply and carries ammunition home", async () => {
		await handle.db
			.update(stateProductInventory)
			.set({ quantity: 800 })
			.where(and(eq(stateProductInventory.stateId, sylvania), eq(stateProductInventory.productType, "ammunition")));
		const before = (await product(freedonia, "ammunition"))!.quantity;
		const unit = await makeUnit();
		const result = await launchMission(handle.db, {
			userId: "user-1",
			unitId: unit.id,
			kind: "supply_raid",
			regionId: region4.id,
			now: T,
			rng: SUCCESS()
		});
		expect(result.success).toBe(true);
		expect(result.loot?.ammunition).toBe(Math.min(800, COMMANDO.LOOT_AMMUNITION));
		expect((await product(sylvania, "ammunition"))!.quantity).toBe(800 - Math.min(800, COMMANDO.LOOT_AMMUNITION));
		expect((await product(freedonia, "ammunition"))!.quantity).toBe(
			before - COMMANDO_MISSIONS.supply_raid.ammunition + Math.min(800, COMMANDO.LOOT_AMMUNITION)
		);
		const [effect] = await handle.db
			.select()
			.from(regionEffects)
			.where(and(eq(regionEffects.regionId, region4.id), eq(regionEffects.kind, "supply")));
		expect(effect).toBeTruthy();
	});

	it("a radar raid knocks down radar and blinds air defence", async () => {
		await handle.db.update(regions).set({ radar: 2 }).where(eq(regions.id, region4.id));
		const unit = await makeUnit();
		const result = await launchMission(handle.db, {
			userId: "user-1",
			unitId: unit.id,
			kind: "radar_raid",
			regionId: region4.id,
			now: T,
			rng: SUCCESS()
		});
		expect(result.success).toBe(true);
		const [region] = await handle.db.select().from(regions).where(eq(regions.id, region4.id));
		expect(region!.radar).toBe(0);
		const [blind] = await handle.db
			.select()
			.from(stateEffects)
			.where(and(eq(stateEffects.stateId, sylvania), eq(stateEffects.kind, "defence_blinded")));
		expect(blind!.magnitude).toBe(COMMANDO.RADAR_BLIND);
	});

	it("a decapitation wounds an enemy commander", async () => {
		const [officer] = await handle.db
			.select()
			.from(commanders)
			.where(and(eq(commanders.stateId, sylvania), eq(commanders.alive, true)));
		const unit = await makeUnit();
		const result = await launchMission(handle.db, {
			userId: "user-1",
			unitId: unit.id,
			kind: "decapitation",
			regionId: region4.id,
			now: T,
			rng: seq(0.1, 0.9, 0.9, 0.9, 0.9, 0, 0.5)
		});
		expect(result.success).toBe(true);
		expect(result.commander?.id).toBe(officer!.id);
		const [after] = await handle.db.select().from(commanders).where(eq(commanders.id, officer!.id));
		expect(after!.health).toBeLessThan(officer!.health);
	});

	it("a failed, traced raid can lose the team and hand the target a casus belli", async () => {
		const unit = await makeUnit();
		const result = await launchMission(handle.db, {
			userId: "user-1",
			unitId: unit.id,
			kind: "sabotage",
			regionId: ruritaniaRegion.id,
			now: T,
			rng: seq(0.99, 0, 0, 0, 0.9)
		});
		expect(result).toMatchObject({ success: false, detected: true, attributed: true, lost: true });
		const [after] = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, unit.id));
		expect(after!.health).toBe(0);
		const [cb] = await handle.db
			.select()
			.from(stateEffects)
			.where(
				and(
					eq(stateEffects.stateId, ruritania),
					eq(stateEffects.kind, "casus_belli"),
					eq(stateEffects.sourceStateId, freedonia)
				)
			);
		expect(cb).toBeTruthy();
	});

	it("a failed team that is not lost is mauled", async () => {
		const unit = await makeUnit();
		const result = await launchMission(handle.db, {
			userId: "user-1",
			unitId: unit.id,
			kind: "sabotage",
			regionId: ruritaniaRegion.id,
			now: T,
			rng: seq(0.99, 0.99, 0.99, 0.99, 0)
		});
		expect(result).toMatchObject({ success: false, lost: false, mauled: true });
		expect(result.damage).toBeGreaterThanOrEqual(COMMANDO.MAUL_DAMAGE_MIN);
		const [after] = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, unit.id));
		expect(after!.health).toBe(100 - result.damage);
	});
});

describe("ledger", () => {
	it("logs every mission for the state's history", async () => {
		const history = await missionHistory(handle.db, freedonia);
		expect(history.length).toBeGreaterThan(0);
		expect(history[0]!.kind).toMatch(/^commando_/);
		expect(history[0]!.data.unitId).toBeTruthy();
		const rows = await handle.db.select().from(fleetEvents).where(eq(fleetEvents.stateId, freedonia));
		expect(rows.some((r) => r.kind.startsWith("commando_"))).toBe(true);
	});
});

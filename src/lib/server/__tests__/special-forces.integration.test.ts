// Special forces against a real (in-memory) Postgres with the demo world:
// the state-wide commando cap/wartime rule, and paratrooper insertion past
// the front line only under friendly skies.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { battles, militaryUnits, regions, states, unitGroups, wars } from "../schema";
import { battleSide, deployToBattle } from "../services/military/battle-engine";
import { commandoStatus } from "../services/military/special-forces";
import { airspaceSectorOf, regionHex } from "#lib/config/index.js";

let handle: MockDbHandle;
let freedonia: number;
let sylvania: number;
let region1: typeof regions.$inferSelect;
let region2: typeof regions.$inferSelect;
let region3: typeof regions.$inferSelect;
let region6: typeof regions.$inferSelect;
let region7: typeof regions.$inferSelect;

beforeAll(async () => {
	handle = await createMockDb();
	// The seed inserts region1..region5 first, then the terrain spread.
	const rows = await handle.db.select().from(regions).orderBy(regions.id);
	region1 = rows[0]!;
	region2 = rows[1]!;
	region3 = rows[2]!;
	region6 = rows[5]!;
	region7 = rows[6]!;
	freedonia = region1.stateId!;
	sylvania = region3.stateId!;
}, 60_000);

afterAll(async () => {
	await handle?.close();
});

describe("Kommandoeinheit limits", () => {
	it("needs a war and stays under the state-wide cap", async () => {
		const [testState] = await handle.db.insert(states).values({ name: "Special Forces Testland" }).returning();
		const [testRegion] = await handle.db
			.insert(regions)
			.values({ latitude: "10.0000", longitude: "10.0000", stateId: testState!.id, terrain: "plains" })
			.returning();

		// Peace: the elite cannot be raised at all.
		let status = await commandoStatus(handle.db, testState!.id);
		expect(status.atWar).toBe(false);
		expect(status.allowed).toBe(false);
		expect(status.reason).toMatch(/war/i);
		expect(status.cap).toBe(1);

		// At war it may raise one - the whole cap of a tiny army.
		await handle.db
			.insert(wars)
			.values({ attackerId: testState!.id, defenderId: sylvania, declaredBy: "user-1", status: "active" });
		status = await commandoStatus(handle.db, testState!.id);
		expect(status.atWar).toBe(true);
		expect(status.allowed).toBe(true);

		await handle.db.insert(militaryUnits).values({
			name: "1st Test Kommando",
			ownerId: "user-1",
			stateId: testState!.id,
			regionId: testRegion!.id,
			unitType: "commando",
			isTraining: false
		});
		status = await commandoStatus(handle.db, testState!.id);
		expect(status.fielded).toBe(1);
		expect(status.allowed).toBe(false);
		expect(status.reason).toMatch(/cap/i);
	});
});

// ── Deployment console rules ────────────────────────────────────────────────

let unitSeq = 0;

async function makeBattle() {
	const all = await handle.db.select().from(wars).where(eq(wars.status, "active")).limit(1);
	const [row] = await handle.db
		.insert(battles)
		.values({
			warId: all[0]!.id,
			regionId: region2.id,
			attackerStateId: freedonia,
			defenderStateId: sylvania,
			phase: "preparation",
			terrain: "plains",
			status: "ongoing",
			startedBy: "user-1"
		})
		.returning();
	return row!;
}

async function makeUnit(overrides: Partial<typeof militaryUnits.$inferInsert> = {}) {
	unitSeq++;
	const [row] = await handle.db
		.insert(militaryUnits)
		.values({
			name: `SF Test Unit ${unitSeq}`,
			ownerId: "user-1",
			stateId: freedonia,
			regionId: region1.id,
			unitType: "infantry",
			isTraining: false,
			...overrides
		})
		.returning();
	return row!;
}

describe("paratrooper insertion", () => {
	it("bypasses the front line only with air presence over the battle's Luftraum sector", async () => {
		// No airbase in Freedonia's sector and no wing there yet.
		await handle.db.update(regions).set({ airbase: 0 }).where(eq(regions.stateId, freedonia));
		const battle = await makeBattle();
		const sector = airspaceSectorOf(regionHex(region2));

		// A paratrooper in a bordering region is just a land unit: it deploys.
		const bordering = await makeUnit({ unitType: "paratrooper", regionId: region7.id });
		await deployToBattle(handle.db, "user-1", battle.id, [{ kind: "unit", id: bordering.id, stance: "engaged" }]);

		// One parked away from the border cannot, without air presence...
		const far = await makeUnit({ unitType: "paratrooper", regionId: region6.id });
		let eligibility = await battleSide(handle.db, "user-1", battle);
		expect(eligibility.side).toBe("attacker");
		expect(eligibility.airdropRegionIds).toEqual([]);
		await expect(
			deployToBattle(handle.db, "user-1", battle.id, [{ kind: "unit", id: far.id, stance: "engaged" }])
		).rejects.toThrow(/no units in a region/);

		// ...but does once an airgroup is stationed in that sector with a plane.
		const [wing] = await handle.db
			.insert(unitGroups)
			.values({
				stateId: freedonia,
				ownerId: "user-1",
				kind: "airgroup",
				name: "Airdrop Wing",
				airSectorId: sector
			})
			.returning();
		await makeUnit({ unitType: "fighterjet", regionId: region2.id, groupId: wing!.id });

		eligibility = await battleSide(handle.db, "user-1", battle);
		expect(eligibility.airdropRegionIds).toContain(region6.id);
		expect(eligibility.airdropRegionIds).toContain(region7.id);
		const result = await deployToBattle(handle.db, "user-1", battle.id, [
			{ kind: "unit", id: far.id, stance: "engaged" }
		]);
		expect(result.deployed).toBe(1);

		// Air presence does not make marines airborne: they stay amphibious.
		const marine = await makeUnit({ unitType: "marine", regionId: region6.id });
		await expect(
			deployToBattle(handle.db, "user-1", battle.id, [{ kind: "unit", id: marine.id, stance: "engaged" }])
		).rejects.toThrow(/no units in a region/);
	});
});

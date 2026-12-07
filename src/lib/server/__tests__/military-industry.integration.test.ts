// Integration: the state's military industrial base is read from real factory
// rows and counts every owner, not just the state or one company.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq, isNotNull, ne, and } from "drizzle-orm";
import { createMockDb, type MockDatabase } from "#lib/server/mock-db.js";
import { companies, factories, regions } from "#lib/server/schema.js";
import { stateMilitaryIndustry } from "#lib/server/services/military/military-industry.js";
import { militaryIndustryGate, shipIndustryGate } from "#lib/config/index.js";

describe("state military industry", () => {
	let db: MockDatabase;
	let close: () => Promise<void>;
	let stateId: number;
	let companyId: number;
	let otherStateRegionId: number;

	beforeAll(async () => {
		const mock = await createMockDb();
		db = mock.db;
		close = mock.close;

		const [region] = await db
			.select({ id: regions.id, stateId: regions.stateId })
			.from(regions)
			.where(isNotNull(regions.stateId))
			.limit(1);
		stateId = region!.stateId!;
		const [company] = await db.select({ id: companies.id }).from(companies).limit(1);
		companyId = company!.id;
		const [otherRegion] = await db
			.select({ id: regions.id })
			.from(regions)
			.where(and(isNotNull(regions.stateId), ne(regions.stateId, stateId)))
			.limit(1);
		otherStateRegionId = otherRegion!.id;

		await db.insert(factories).values([
			{
				name: "Naval Works",
				companyId,
				regionId: region!.id,
				factoryType: "dockyard",
				resourceOutput: "steel"
			},
			{
				name: "Air Works",
				companyId,
				regionId: region!.id,
				factoryType: "aviation_plant",
				productOutput: "electronics"
			},
			{
				name: "Shell Works",
				companyId,
				regionId: region!.id,
				factoryType: "ammunition_plant",
				productOutput: "ammunition"
			},
			{
				name: "Missile Works",
				companyId,
				regionId: region!.id,
				factoryType: "missile_plant",
				productOutput: "artillery"
			},
			{
				name: "Radar Works",
				companyId,
				regionId: region!.id,
				factoryType: "radar_plant",
				productOutput: "electronics"
			},
			// A plant in another state must not count towards this one.
			{
				name: "Foreign Armour Works",
				companyId,
				regionId: otherStateRegionId,
				factoryType: "heavy_vehicle_plant",
				productOutput: "vehicles"
			}
		]);
	});

	afterAll(async () => {
		await close();
	});

	it("counts plants in the state's regions regardless of owner", async () => {
		const counts = await stateMilitaryIndustry(db, stateId);
		expect(counts.dockyard).toBe(1);
		expect(counts.aviation_plant).toBe(1);
		expect(counts.heavy_vehicle_plant).toBe(0);
		expect(counts.ammunition_plant).toBe(1);
		expect(counts.missile_plant).toBe(1);
		expect(counts.radar_plant).toBe(1);
	});

	it("opens the matching gates and leaves the others closed", async () => {
		const counts = await stateMilitaryIndustry(db, stateId);
		expect(militaryIndustryGate("fighterjet", counts).allowed).toBe(true);
		expect(militaryIndustryGate("armor", counts).allowed).toBe(false);
		expect(shipIndustryGate("capital", counts).allowed).toBe(true);
	});

	it("keeps each state's base separate", async () => {
		const [empty] = await db
			.select({ stateId: regions.stateId })
			.from(regions)
			.where(eq(regions.id, otherStateRegionId));
		const counts = await stateMilitaryIndustry(db, empty!.stateId!);
		expect(counts.heavy_vehicle_plant).toBe(1);
		expect(counts.dockyard).toBe(0);
	});
});

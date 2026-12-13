// src/lib/server/__tests__/onboarding-progress.integration.test.ts
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { accounts, factories, factoryWorkers, militaryUnits, regions, userProfiles } from "../schema";
import { getOnboardingProgress } from "../service/onboarding-progress";

describe("interactive onboarding progress", () => {
	let handle: MockDbHandle;

	beforeAll(async () => {
		handle = await createMockDb();
		await handle.db.insert(accounts).values({ id: "tutorial-user", email: "tutorial@example.com" });
		await handle.db
			.insert(userProfiles)
			.values({ accountId: "tutorial-user", name: "New Commander", onboardingStep: 4 });
	}, 900_000);

	afterAll(async () => {
		await handle?.close();
	});

	it("tracks the first shift and first formation", async () => {
		let progress = await getOnboardingProgress("tutorial-user", handle.db);
		expect(progress.hasJob).toBe(false);
		expect(progress.hasUnit).toBe(false);

		const [factory] = await handle.db.select().from(factories).limit(1);
		const [region] = await handle.db.select().from(regions).limit(1);
		await handle.db
			.insert(factoryWorkers)
			.values({ userId: "tutorial-user", factoryId: factory.id, jobType: "general_worker" });
		await handle.db.insert(militaryUnits).values({
			name: "1st Infantry Battalion",
			ownerId: "tutorial-user",
			stateId: region.stateId!,
			regionId: region.id,
			unitType: "infantry",
			isTraining: true
		});

		progress = await getOnboardingProgress("tutorial-user", handle.db);
		expect(progress.hasJob).toBe(true);
		expect(progress.hasUnit).toBe(true);
	});
});

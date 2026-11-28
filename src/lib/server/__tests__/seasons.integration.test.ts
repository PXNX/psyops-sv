// src/lib/server/__tests__/seasons.integration.test.ts
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { recordActivity } from "../service/aide";
import { joinSeason, listSeasons, runSeasonScoring } from "../service/seasons";

describe("scenario seasons", () => {
	let handle: MockDbHandle;
	const userId = "user-3";
	const now = new Date(Date.now() - 60_000);
	const later = new Date(Date.now() + 60_000);

	beforeAll(async () => {
		handle = await createMockDb();
	}, 900_000);

	afterAll(async () => {
		await handle?.close();
	});

	it("joins once and scores new activity only", async () => {
		const before = await listSeasons(userId, handle.db);
		expect(before.find((s) => s.id === "putin_vs_west")?.joined).toBe(false);

		expect(await joinSeason(userId, "putin_vs_west", handle.db, now)).toBe(true);
		expect(await joinSeason(userId, "putin_vs_west", handle.db, now)).toBe(true);
		await recordActivity(userId, "training", "1st Infantry Battalion passed out.", handle.db);

		const scored = await runSeasonScoring(handle.db, later);
		expect(scored.points).toBeGreaterThanOrEqual(2);
		const after = await listSeasons(userId, handle.db);
		expect(after.find((s) => s.id === "putin_vs_west")?.score).toBeGreaterThanOrEqual(2);
		expect(after.find((s) => s.id === "putin_vs_west")?.joined).toBe(true);

		expect((await runSeasonScoring(handle.db, later)).points).toBe(0);
	});
});

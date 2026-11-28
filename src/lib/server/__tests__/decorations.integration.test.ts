// src/lib/server/__tests__/decorations.integration.test.ts
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { accounts, userProfiles } from "../schema";
import { recordActivity } from "../service/aide";
import { evaluateDecorations, listDecorations } from "../service/decorations";

describe("decorations cabinet", () => {
	let handle: MockDbHandle;

	beforeAll(async () => {
		handle = await createMockDb();
		await handle.db.insert(accounts).values({ id: "decor-user", email: "decor@example.com" });
		await handle.db.insert(userProfiles).values({ accountId: "decor-user", name: "Decorated" });
	}, 900_000);

	afterAll(async () => {
		await handle?.close();
	});

	it("grants a decoration once and lists locked slots too", async () => {
		expect(await evaluateDecorations("decor-user", handle.db)).not.toContain("first_shift");
		await recordActivity("decor-user", "factory", "Clocked in for a shift.", handle.db);

		const granted = await evaluateDecorations("decor-user", handle.db);
		expect(granted).toContain("first_shift");
		expect(await evaluateDecorations("decor-user", handle.db)).toEqual([]);

		const cabinet = await listDecorations("decor-user", handle.db);
		expect(cabinet.length).toBeGreaterThan(8);
		expect(cabinet.find((d) => d.id === "first_shift")?.earned).toBe(true);
		expect(cabinet.find((d) => d.id === "first_dispatch")?.earned).toBe(false);
	});
});

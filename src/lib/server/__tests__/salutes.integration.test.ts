import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { CAREER_KINDS } from "#lib/config/index.js";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { CareerError } from "../services/career";
import { salute, serviceRecord } from "../services/salutes";

const today = new Date(Date.UTC(2026, 11, 23, 12));
const tomorrow = new Date(Date.UTC(2026, 11, 24, 12));

describe("salutes", () => {
	let handle: MockDbHandle;
	beforeAll(async () => {
		handle = await createMockDb();
	});
	afterAll(async () => {
		await handle?.close();
	});

	it("count once a day per pair and are worth something to the player saluted", async () => {
		const both = await Promise.allSettled([1, 2].map(() => salute(handle.db, "user-1", "user-2", today)));
		expect(both.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
		expect(await serviceRecord(handle.db, "user-2", "user-1", today)).toMatchObject({
			xp: CAREER_KINDS.saluted.xp,
			salutes: 1,
			saluted: true
		});
		expect(await serviceRecord(handle.db, "user-2", "user-3", today)).toMatchObject({ saluted: false });
		expect(await salute(handle.db, "user-1", "user-2", tomorrow)).toBe(2);
	});

	it("go to someone else who exists", async () => {
		await expect(salute(handle.db, "user-1", "user-1", today)).rejects.toThrow(CareerError);
		await expect(salute(handle.db, "user-1", "nobody", today)).rejects.toThrow(CareerError);
	});
});

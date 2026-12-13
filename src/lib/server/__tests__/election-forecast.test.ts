import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { states } from "../schema";
import { apportion, campaignOutlook } from "../services/politics/election-scoring";

describe("campaign outlook seat projection", () => {
	it("allocates every seat and respects largest remainders", () => {
		const seats = apportion(
			[
				{ id: 1, share: 50 },
				{ id: 2, share: 30 },
				{ id: 3, share: 20 }
			],
			10
		);
		expect([...seats.values()].reduce((a, b) => a + b, 0)).toBe(10);
		expect(seats.get(1)).toBeGreaterThan(seats.get(2)!);
		expect(seats.get(2)).toBeGreaterThan(seats.get(3)!);
	});

	it("gives leftover seats to the largest remainders", () => {
		const seats = apportion(
			[
				{ id: 1, share: 1 },
				{ id: 2, share: 1 },
				{ id: 3, share: 1 }
			],
			2
		);
		expect([...seats.values()].reduce((a, b) => a + b, 0)).toBe(2);
		expect([...seats.values()].filter((n) => n === 1)).toHaveLength(2);
	});

	it("handles empty slates and zero seats", () => {
		expect([...apportion([], 10).values()]).toHaveLength(0);
		expect([...apportion([{ id: 1, share: 5 }], 0).values()]).toHaveLength(0);
	});
});

let handle: MockDbHandle;
let freedonia: number;

beforeAll(async () => {
	handle = await createMockDb();
	freedonia = (
		await handle.db.select({ id: states.id }).from(states).where(eq(states.name, "Republic of Freedonia"))
	)[0]!.id;
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

describe("campaign outlook against the mock world", () => {
	it("projects a full seat slate without reading cast ballots", async () => {
		const outlook = await campaignOutlook(handle.db, freedonia, 12, new Date());
		expect(outlook).not.toBeNull();
		expect(outlook!.parties.length).toBeGreaterThan(0);
		expect(outlook!.parties.reduce((sum, p) => sum + p.seats, 0)).toBe(12);
		expect(outlook!.electorate).toBeGreaterThan(0);
		const shareTotal = outlook!.parties.reduce((sum, p) => sum + p.share, 0);
		expect(shareTotal).toBeGreaterThan(95);
		expect(shareTotal).toBeLessThanOrEqual(100.5);
		for (const party of outlook!.parties) {
			expect(party.appeal).toBeGreaterThanOrEqual(1);
			expect(party.appeal).toBeLessThanOrEqual(100);
		}
	});
});

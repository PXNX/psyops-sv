// The batched opinion path must score every region exactly like the single
// region path does: regionOpinions() loads all regions, patronage, casualties,
// programmes and employment in one pass, while regionOpinion() asks for one
// region at a time. These tests pin the two to the same answers on a world with
// strikes, programmes, completed civic buildings and a quiet region.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { regionProgrammes, regions, strikes } from "../schema";
import { civicProjects } from "../schema-investments";
import { OPINION_CONFIG } from "#lib/config/game/civic.config.js";
import { regionsCivilianNeeds } from "../services/civilians/supply";
import {
	regionOpinion,
	regionOpinionBreakdown,
	regionOpinions,
	scoreRegionOpinion
} from "../services/politics/civic.service";

const DAY = 86_400_000;
const now = new Date("2026-05-01T12:00:00Z");

let handle: MockDbHandle;
let ids: number[];
let quietId: number;
let struckId: number;
let programmedId: number;

beforeAll(async () => {
	handle = await createMockDb();
	const db = handle.db;
	const all = await db.select({ id: regions.id }).from(regions).orderBy(regions.id);
	const struck = new Set((await db.select({ id: strikes.regionId }).from(strikes)).map((r) => r.id));
	const programmed = new Set(
		(await db.select({ id: regionProgrammes.regionId }).from(regionProgrammes)).map((r) => r.id)
	);

	quietId = all.find((r) => !struck.has(r.id) && !programmed.has(r.id))!.id;
	struckId = all.find((r) => struck.has(r.id))!.id;
	programmedId = all.find((r) => programmed.has(r.id))!.id;

	// Give the struck region civilian casualties, so the casualty penalty is
	// part of what the two paths have to agree on.
	await db.update(strikes).set({ civilianCasualties: 250 }).where(eq(strikes.regionId, struckId));
	// Two finished civic buildings in a region that also runs a programme:
	// patronage saturation and programme points both feed the batch.
	await db.insert(civicProjects).values([
		{
			userId: "user-1",
			regionId: programmedId,
			buildingType: "clinic",
			completed: true,
			startedAt: new Date(now.getTime() - 30 * DAY),
			completesAt: new Date(now.getTime() - 25 * DAY),
			completedAt: new Date(now.getTime() - 25 * DAY)
		},
		{
			userId: "user-2",
			regionId: programmedId,
			buildingType: "clinic",
			completed: true,
			startedAt: new Date(now.getTime() - 20 * DAY),
			completesAt: new Date(now.getTime() - 15 * DAY),
			completedAt: new Date(now.getTime() - 15 * DAY)
		}
	]);

	ids = [...new Set([quietId, struckId, programmedId, all[0]!.id])];
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

/** The per-region answers, keyed by id, for an object diff against the batch. */
async function oneByOne(needs?: Awaited<ReturnType<typeof regionsCivilianNeeds>>) {
	const out: Record<number, number> = {};
	for (const id of ids) out[id] = await regionOpinion(handle.db, id, now, needs?.get(id));
	return out;
}

describe("regionOpinions", () => {
	it("returns the same score as regionOpinion for every region", async () => {
		const needs = await regionsCivilianNeeds(handle.db, ids, now);
		const batched = await regionOpinions(handle.db, ids, now, needs);
		expect(batched.size).toBe(ids.length);
		expect(Object.fromEntries(batched)).toEqual(await oneByOne(needs));
	});

	it("computes the shared needs itself when the caller has none", async () => {
		// The default path derives hardship from regionsCivilianNeeds; a per-region
		// caller with the same needs must land on the same number.
		const needs = await regionsCivilianNeeds(handle.db, ids, now);
		const batched = await regionOpinions(handle.db, ids, now);
		expect(Object.fromEntries(batched)).toEqual(await oneByOne(needs));
	});

	it("scores a region with no strikes or programmes like any other", async () => {
		expect(await handle.db.select({ id: strikes.id }).from(strikes).where(eq(strikes.regionId, quietId))).toEqual([]);
		expect(
			await handle.db
				.select({ id: regionProgrammes.id })
				.from(regionProgrammes)
				.where(eq(regionProgrammes.regionId, quietId))
		).toEqual([]);
		const batched = await regionOpinions(handle.db, [quietId], now);
		const needs = await regionsCivilianNeeds(handle.db, [quietId], now);
		expect(batched.get(quietId)).toBe(await regionOpinion(handle.db, quietId, now, needs.get(quietId)));
	});

	it("returns an empty map for an empty id list", async () => {
		expect((await regionOpinions(handle.db, [])).size).toBe(0);
	});

	it("falls back to the neutral baseline for an unknown region", async () => {
		const batched = await regionOpinions(handle.db, [999_999], now);
		expect(batched.get(999_999)).toBe(OPINION_CONFIG.BASE);
		expect(await regionOpinion(handle.db, 999_999, now)).toBe(OPINION_CONFIG.BASE);
	});
});

describe("regionOpinionBreakdown", () => {
	it("keeps the listed components consistent with raw and clamps the score", async () => {
		const needs = await regionsCivilianNeeds(handle.db, ids, now);
		for (const id of ids) {
			const breakdown = await regionOpinionBreakdown(handle.db, id, now, needs.get(id));
			expect(breakdown).not.toBeNull();
			// score is exactly raw clamped to 0..100.
			expect(breakdown!.score).toBe(Math.max(0, Math.min(100, Math.round(breakdown!.raw))));
			// Components carry the baseline plus each contribution (the base is
			// itself the first component). The casualty penalty is the only one
			// listed rounded but subtracted unrounded, so the sum can trail raw
			// by at most half a point.
			const summed = breakdown!.components.reduce((sum, c) => sum + c.points, 0);
			expect(Math.abs(summed - breakdown!.raw)).toBeLessThanOrEqual(0.5);
			const keys = breakdown!.components.map((c) => c.key);
			expect(new Set(keys).size).toBe(keys.length);
			expect(breakdown!.components[0]).toMatchObject({ key: "base", points: OPINION_CONFIG.BASE });
			expect(await regionOpinion(handle.db, id, now, needs.get(id))).toBe(breakdown!.score);
		}
	});

	it("returns null for a region that does not exist", async () => {
		expect(await regionOpinionBreakdown(handle.db, 999_999, now)).toBeNull();
	});
});

describe("scoreRegionOpinion", () => {
	it("returns null without a region and clamps a very high raw score to 100", async () => {
		expect(
			scoreRegionOpinion({
				region: undefined,
				allocations: [],
				casualtyTotal: 0,
				programmes: 0,
				employment: { labour: 0, employed: 0, available: 0, factories: 0 }
			})
		).toBeNull();
		const [region] = await handle.db.select().from(regions).where(eq(regions.id, quietId));
		const high = scoreRegionOpinion({
			region: { ...region!, infrastructure: 1000, economy: 1000, education: 1000, hospitals: 1000, connectivity: 1000 },
			allocations: [],
			casualtyTotal: 0,
			programmes: 0,
			employment: { labour: 0, employed: 0, available: 0, factories: 0 }
		});
		expect(high!.raw).toBeGreaterThan(100);
		expect(high!.score).toBe(100);
	});
});

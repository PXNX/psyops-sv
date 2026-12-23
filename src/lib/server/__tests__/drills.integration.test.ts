// Drill runs from the deal to today's list.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { cipherKey, DRILL, drillXp, pressBlows, reconPhotos } from "#lib/config/index.js";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { drillRuns, liveEvents } from "../schema-play";
import { DrillError, drillStandings, finishDrill, guessCipher, startDrill } from "../services/drills";

const at = (seconds: number) => new Date(Date.UTC(2026, 11, 23, 12, 0, seconds));

describe("drill runs", () => {
	let handle: MockDbHandle;
	beforeAll(async () => {
		handle = await createMockDb();
	});
	afterAll(async () => {
		await handle?.close();
	});
	const forge = async (accountId: string, second: number) => {
		const { runId, seed } = await startDrill(handle.db, accountId, "press", at(second));
		const moves = pressBlows(seed!).map(({ at: spot, crossMs }) => spot * crossMs);
		return finishDrill(handle.db, accountId, runId, moves, at(second + 9));
	};

	it("pays for the first runs of a day only", async () => {
		const results = [];
		for (let i = 0; i <= DRILL.REWARDED_RUNS; i++) results.push(await forge("user-1", i * 20));
		expect(results.map(({ score }) => score)).toEqual([100, 100, 100, 100]);
		expect(results.map(({ xp }) => xp)).toEqual([drillXp(100), drillXp(100), drillXp(100), 0]);
		expect(results.map(({ record }) => record)).toEqual([true, false, false, false]);
	});

	it("can be handed in once, by its owner, not faster than possible", async () => {
		const { runId, seed } = await startDrill(handle.db, "user-2", "recon", at(0));
		const moves = reconPhotos(seed!).map((photo) => photo.join(","));
		await expect(finishDrill(handle.db, "user-3", runId, moves, at(20))).rejects.toThrow(DrillError);
		const both = await Promise.allSettled([1, 2].map(() => finishDrill(handle.db, "user-2", runId, moves, at(20))));
		expect(both.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
		const rushed = await startDrill(handle.db, "user-2", "recon", at(30));
		const again = reconPhotos(rushed.seed!).map((photo) => photo.join(","));
		expect((await finishDrill(handle.db, "user-2", rushed.runId, again, at(31))).score).toBe(0);
	});

	it("keeps a cipher's key to itself until it is over", async () => {
		const { runId, seed } = await startDrill(handle.db, "user-4", "cipher", at(0));
		expect(seed).toBeNull();
		const [run] = await handle.db.select().from(drillRuns).where(eq(drillRuns.id, runId));
		const key = cipherKey(run!.seed);
		const wrong = key === "AAAA" ? "BBBB" : "AAAA";
		const first = await guessCipher(handle.db, "user-4", runId, wrong, at(4));
		expect(first.result).toBeNull();
		await expect(guessCipher(handle.db, "user-4", runId, "XYZ", at(5))).rejects.toThrow(DrillError);
		const last = await guessCipher(handle.db, "user-4", runId, key, at(8));
		expect(last).toMatchObject({ exact: 4, result: { score: 100, answer: key } });
		await expect(guessCipher(handle.db, "user-4", runId, key, at(9))).rejects.toThrow("over");
	});

	it("lists each player's best and tells the world when someone is beaten", async () => {
		const { runId } = await startDrill(handle.db, "user-5", "convoy", at(0));
		await finishDrill(handle.db, "user-5", runId, ["0"], at(9));
		await forge("user-6", 200);
		const standings = (await drillStandings(handle.db, "user-6", at(300)))!;
		expect(standings.press.top.map(({ accountId }) => accountId)).toEqual(["user-1", "user-6"]);
		expect(standings.press).toMatchObject({ best: 100, rewardedLeft: 2 });
		expect(standings.wire).toEqual({ top: [], best: null, rewardedLeft: 3 });
		const world = await handle.db.select().from(liveEvents).where(eq(liveEvents.topic, "world"));
		expect(world.filter(({ kind }) => kind === "drill.record")).toHaveLength(0);
	});
});

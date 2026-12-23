// The front page's "play now": whose move it is and which drills are left.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { DRILLS, DUEL_MAPS, DUEL_PACES, otherSide, duelBattle, utcDay } from "#lib/config/index.js";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { drillRuns, duels } from "../schema-play";
import { joinDuel, openDuel } from "../services/duels";
import { playNow } from "../services/play-now";

describe("play now", () => {
	let handle: MockDbHandle;
	const at = async (accountId: string) => (await playNow(handle.db, accountId))!;
	beforeAll(async () => {
		handle = await createMockDb();
	});
	afterAll(async () => {
		await handle?.close();
	});

	it("follows a match from the challenge to the move", async () => {
		const map = DUEL_MAPS[0]!;
		const side = duelBattle(map.id)!.sides[0]!.id;
		const before = await at("user-2");
		const id = await openDuel(handle.db, "user-1", {
			scenarioId: map.id,
			side,
			turnSeconds: DUEL_PACES[1]!.seconds,
			invitedId: "user-2"
		});
		expect((await at("user-2")).duels).toMatchObject({ challenges: before.duels.challenges + 1, yourMove: [] });
		// A challenge is private: nobody else sees an open table.
		expect((await at("user-3")).duels.open).toBe(before.duels.open);

		await joinDuel(handle.db, "user-2", id);
		const [row] = await handle.db.select().from(duels).where(eq(duels.id, id));
		const [mover, other] = row!.state.side === side ? ["user-1", "user-2"] : ["user-2", "user-1"];
		expect((await at(mover!)).duels.yourMove.map((match) => match.id)).toEqual([id]);
		expect((await at(other!)).duels.yourMove).toEqual([]);
		expect(otherSide(duelBattle(map.id)!, side)).not.toBe(side);
	});

	it("offers the next drill that was not finished today", async () => {
		const [first, second] = DRILLS;
		const run = { accountId: "user-5", day: utcDay(new Date()), seed: 1 };
		await handle.db.insert(drillRuns).values([
			{ ...run, id: "done", drillId: first!.id, score: 50, finishedAt: new Date() },
			{ ...run, id: "left", drillId: second!.id }
		]);
		expect((await at("user-5")).drills).toEqual({ played: [first!.id], next: second!.id });
	});
});

// Matches from the open table to the rating, two players at a time.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { DUEL, scenarioReachable, duelBattle } from "#lib/config/index.js";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { commanderProgress, duels, liveEvents } from "../schema-play";
import {
	cancelDuel,
	commandDuel,
	DuelError,
	duelLobby,
	duelView,
	joinDuel,
	openDuel,
	rematchDuel,
	settleClock
} from "../services/duels";

const [HOST, GUEST, OTHER] = ["user-1", "user-2", "user-3"] as const;
const T0 = Date.UTC(2026, 11, 23, 12);
const at = (seconds: number) => new Date(T0 + seconds * 1_000);
const noLogo = async () => null;
const MAP = "putin_vs_west";
const offer = { scenarioId: MAP, side: "moscow", turnSeconds: 90 };

describe("duels", () => {
	let handle: MockDbHandle;
	beforeAll(async () => {
		handle = await createMockDb();
	});
	afterAll(async () => {
		await handle?.close();
	});
	beforeEach(async () => {
		await handle.db.delete(duels);
		await handle.db.delete(commanderProgress);
		await handle.db.delete(liveEvents);
	});
	const match = async () => {
		const id = await openDuel(handle.db, HOST, offer, { now: at(0) });
		await joinDuel(handle.db, GUEST, id, at(1));
		return id;
	};
	const ratings = async () => {
		const rows = await handle.db.select().from(commanderProgress);
		return Object.fromEntries(rows.map((row) => [row.accountId, row.duelRating]));
	};

	it("seats exactly one of two players who sit down at once", async () => {
		const id = await openDuel(handle.db, HOST, offer, { now: at(0) });
		await expect(joinDuel(handle.db, HOST, id, at(1))).rejects.toThrow(DuelError);
		const both = await Promise.allSettled([GUEST, OTHER].map((who) => joinDuel(handle.db, who, id, at(1))));
		expect(both.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
		expect(await duelView(handle.db, id, noLogo)).toMatchObject({
			status: "active",
			turnEndsAt: at(91).toISOString()
		});
	});

	it("keeps a challenge for the player it was sent to", async () => {
		const id = await openDuel(handle.db, HOST, { ...offer, invitedId: GUEST }, { now: at(0) });
		await expect(joinDuel(handle.db, OTHER, id, at(1))).rejects.toThrow(DuelError);
		expect((await duelLobby(handle.db, OTHER, noLogo, at(1))).open).toEqual([]);
		expect((await duelLobby(handle.db, GUEST, noLogo, at(1))).mine.map((duel) => duel.id)).toEqual([id]);
		await cancelDuel(handle.db, GUEST, id, at(2));
		await expect(joinDuel(handle.db, GUEST, id, at(3))).rejects.toThrow(DuelError);
	});

	it("limits the tables one player can hold", async () => {
		for (let i = 0; i < DUEL.SEATS; i++) await openDuel(handle.db, HOST, offer, { now: at(i) });
		await expect(openDuel(handle.db, HOST, offer, { now: at(9) })).rejects.toThrow(DuelError);
	});

	it("carries orders in turn and sends the board to everyone watching", async () => {
		const id = await match();
		const { state } = (await duelView(handle.db, id, noLogo))!;
		const unit = state.units.find(({ side }) => side === "moscow")!;
		const [hex] = scenarioReachable(duelBattle(MAP)!, state, unit);
		const move = { do: "move" as const, unitId: unit.id, q: hex!.q, r: hex!.r };
		await expect(commandDuel(handle.db, GUEST, id, move, at(5))).rejects.toThrow("not your turn");
		await expect(commandDuel(handle.db, OTHER, id, move, at(5))).rejects.toThrow("watching");
		const board = await commandDuel(handle.db, HOST, id, move, at(5));
		expect(board.state.units.find(({ id: own }) => own === unit.id)).toMatchObject({ ...hex, acted: true });
		// The same unit cannot act twice.
		await expect(commandDuel(handle.db, HOST, id, move, at(6))).rejects.toThrow(DuelError);
		const events = await handle.db
			.select()
			.from(liveEvents)
			.where(eq(liveEvents.topic, `duel:${id}`));
		expect(events.at(-1)?.payload).toMatchObject({ board: { revision: board.revision } });
		const ended = await commandDuel(handle.db, HOST, id, { do: "end" }, at(10));
		expect(ended).toMatchObject({ turnEndsAt: at(100).toISOString(), state: { side: "west" } });
	});

	it("moves rating points on a win, and only so often for one pair", async () => {
		for (let i = 0; i <= DUEL.RATED_PER_PAIR; i++) {
			const id = await match();
			await commandDuel(handle.db, GUEST, id, { do: "resign" }, at(20 + i));
		}
		const after = await ratings();
		expect(after[HOST]! + after[GUEST]!).toBe(2 * DUEL.RATING_START);
		expect(after[HOST]).toBeGreaterThan(DUEL.RATING_START + 40);
		const swings = (await handle.db.select().from(duels)).map((row) => row.state.swing);
		expect(swings.filter((swing) => swing === null)).toHaveLength(1);
	});

	it("lets the clock pass a turn, then lose the match, once", async () => {
		const id = await match();
		await settleClock(handle.db, id, at(60));
		expect((await duelView(handle.db, id, noLogo))!.state.side).toBe("moscow");
		await Promise.all([settleClock(handle.db, id, at(95)), settleClock(handle.db, id, at(95))]);
		expect((await duelView(handle.db, id, noLogo))!.state).toMatchObject({ side: "west", missed: { moscow: 1 } });
		// A late order is refused, but the lost turn stays lost.
		await commandDuel(handle.db, GUEST, id, { do: "end" }, at(100));
		await expect(commandDuel(handle.db, HOST, id, { do: "end" }, at(300))).rejects.toThrow(DuelError);
		expect(await duelView(handle.db, id, noLogo)).toMatchObject({
			status: "finished",
			winnerId: GUEST,
			endReason: "clock"
		});
	});

	it("offers one rematch with the sides swapped", async () => {
		const id = await match();
		await commandDuel(handle.db, HOST, id, { do: "resign" }, at(20));
		const [a, b] = await Promise.all([
			rematchDuel(handle.db, HOST, id, at(30)),
			rematchDuel(handle.db, GUEST, id, at(30))
		]);
		expect(a).toBe(b);
		const next = (await duelView(handle.db, a, noLogo))!;
		expect(next.status).toBe("active");
		expect(next.host.id === HOST ? next.hostSide : "west").toBe("west");
	});
});

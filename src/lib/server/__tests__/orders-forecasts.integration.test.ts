// Sealed battle orders in a real round, and calls that settle when it ends.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { battles } from "../schema";
import { battleOrders, commanderProgress, forecasts } from "../schema-play";
import { callOutcome, ForecastError, forecastViews, settleForecasts } from "../services/forecasts";
import { processCombatRound } from "../services/military/battle-engine";
import { giveOrder, ordersView } from "../services/military/battle-orders";

describe("orders and forecasts", () => {
	let handle: MockDbHandle;
	let battleId: number;
	const load = async () =>
		(await handle.db.query.battles.findFirst({ where: eq(battles.id, battleId), with: { rounds: true } }))!;

	beforeAll(async () => {
		handle = await createMockDb();
		const [battle] = await handle.db.select().from(battles).where(eq(battles.phase, "active")).limit(1);
		battleId = battle!.id;
	});
	afterAll(async () => {
		await handle?.close();
	});

	it("keeps an order sealed from the other side and lets it be changed", async () => {
		await giveOrder(handle.db, battleId, "user-1", "attacker", "hold");
		await giveOrder(handle.db, battleId, "user-4", "attacker", "assault");
		await giveOrder(handle.db, battleId, "user-2", "defender", "flank");
		const again = await giveOrder(handle.db, battleId, "user-1", "attacker", "assault");
		expect(again?.changed).toBe(true);

		const battle = await load();
		const attacker = await ordersView(handle.db, battle, "user-1", "attacker");
		expect(attacker).toMatchObject({ mine: "assault", allies: { assault: 2, flank: 0, hold: 0 } });
		expect(attacker!.sealed).toEqual({ attacker: 2, defender: 1 });
		const onlooker = await ordersView(handle.db, battle, "user-5", null);
		expect(onlooker).toMatchObject({ mine: null, allies: null });
	});

	it("opens them in the round and scales the damage", async () => {
		const result = await processCombatRound(handle.db, battleId);
		expect(result).not.toBeNull();
		const view = await ordersView(handle.db, await load(), "user-1", "attacker");
		expect(view!.opened[result!.roundNumber]).toEqual({
			attacker: "assault",
			defender: "flank",
			attackerVotes: 2,
			defenderVotes: 1,
			attackerPercent: 115,
			defenderPercent: 92
		});
		// The next round starts with empty envelopes.
		expect(view).toMatchObject({ round: result!.roundNumber + 1, mine: null });
	});

	it("still fights when nobody gave an order", async () => {
		const before = await load();
		if (before.phase === "ended") return;
		const result = await processCombatRound(handle.db, battleId);
		const view = await ordersView(handle.db, await load(), "user-1", "attacker");
		expect(result).not.toBeNull();
		expect(view!.opened[result!.roundNumber]).toBeUndefined();
	});

	it("takes one call per player and pays the right ones once", async () => {
		await handle.db.update(battles).set({ phase: "active", status: "ongoing" }).where(eq(battles.id, battleId));
		const subject = `battle:${battleId}`;
		const hidden = (await forecastViews(handle.db, [subject], "user-6"))[subject]!;
		expect(hidden).toMatchObject({ open: true, mine: null, calls: null });
		await callOutcome(handle.db, subject, "user-6", "attacker");
		await expect(callOutcome(handle.db, subject, "user-6", "defender")).rejects.toThrow(ForecastError);
		await expect(callOutcome(handle.db, subject, "user-7", "nobody")).rejects.toThrow(ForecastError);
		const mine = await callOutcome(handle.db, subject, "user-7", "defender");
		expect(mine.calls).toEqual({ attacker: 1, defender: 1 });

		await handle.db.update(battles).set({ phase: "ended", status: "attacker_won" }).where(eq(battles.id, battleId));
		await Promise.all([1, 2, 3].map(() => settleForecasts(handle.db, subject)));
		const rows = await handle.db.select().from(forecasts).where(eq(forecasts.subject, subject));
		expect(Object.fromEntries(rows.map((row) => [row.accountId, row.correct]))).toEqual({
			"user-6": true,
			"user-7": false
		});
		const xp = async (id: string) =>
			(await handle.db.select().from(commanderProgress).where(eq(commanderProgress.accountId, id)))[0]!.xp;
		expect(await xp("user-6")).toBe(36);
		expect(await xp("user-7")).toBe(6);
		await expect(callOutcome(handle.db, subject, "user-5", "attacker")).rejects.toThrow("Too late");
	});

	it("takes no orders for a finished battle", async () => {
		expect(await giveOrder(handle.db, battleId, "user-1", "attacker", "hold")).toBeNull();
		const rows = await handle.db.select().from(battleOrders).where(eq(battleOrders.battleId, battleId));
		expect(rows).toHaveLength(3);
	});
});

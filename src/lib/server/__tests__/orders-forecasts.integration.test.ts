// Sealed battle orders in a real round, and calls that settle when it ends.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { priceForecast } from "#lib/config/index.js";
import { reportTrade } from "../live/news";
import { battles, marketPriceHistory } from "../schema";
import { battleOrders, commanderProgress, forecasts, liveEvents } from "../schema-play";
import { callOutcome, ForecastError, forecastViews, settleForecasts, settlePrices } from "../services/forecasts";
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

	it("calls tomorrow's price today and settles it when the day is over", async () => {
		const today = new Date("2031-05-01T15:00:00Z");
		const sale = (pricePerUnit: number, at: string) =>
			handle.db.insert(marketPriceHistory).values({
				itemType: "resource",
				itemName: "iron",
				pricePerUnit,
				quantity: 5,
				transactionType: "sale",
				recordedAt: new Date(at)
			});
		await sale(100, "2031-05-01T10:00:00Z");
		const subject = priceForecast("iron", today);
		await callOutcome(handle.db, subject, "user-6", "up", today);
		await callOutcome(handle.db, subject, "user-7", "down", today);
		// Neither the running day nor a later one, and only goods that exist.
		for (const other of [priceForecast("iron", today, 0), priceForecast("iron", today, 2)]) {
			await expect(callOutcome(handle.db, other, "user-6", "up", today)).rejects.toThrow("Too late");
		}
		await expect(callOutcome(handle.db, priceForecast("moon_dust", today), "user-6", "up", today)).rejects.toThrow(
			ForecastError
		);

		await sale(90, "2031-05-02T08:00:00Z");
		await sale(120, "2031-05-02T21:00:00Z");
		await sale(50, "2031-05-03T00:00:00Z");
		await settlePrices(handle.db, new Date("2031-05-02T23:59:00Z"));
		const read = async () => {
			const rows = await handle.db.select().from(forecasts).where(eq(forecasts.subject, subject));
			return Object.fromEntries(rows.map((row) => [row.accountId, row.correct]));
		};
		expect(await read()).toEqual({ "user-6": null, "user-7": null });
		await settlePrices(handle.db, new Date("2031-05-03T01:00:00Z"));
		expect(await read()).toEqual({ "user-6": true, "user-7": false });
	});

	it("tells the seller of every sale and the world only of big ones", async () => {
		const sold = (amount: number) =>
			reportTrade(handle.db, { sellerId: "user-3", item: "iron", quantity: 10, amount }, "user-2");
		const heard = async () => {
			const rows = await handle.db.select().from(liveEvents);
			return {
				seller: rows.filter((row) => row.topic === "user:user-3" && row.kind === "notice").length,
				world: rows.filter((row) => row.kind === "trade.large").length
			};
		};
		const before = await heard();
		await sold(200);
		expect(await heard()).toEqual({ seller: before.seller + 1, world: before.world });
		await sold(2_000_000);
		expect(await heard()).toEqual({ seller: before.seller + 2, world: before.world + 1 });
	});
});

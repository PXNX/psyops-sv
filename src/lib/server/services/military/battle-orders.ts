// src/lib/server/services/military/battle-orders.ts
// Sealed orders for the next round of a battle (orders.config.ts has the rules).
import { and, count, eq, inArray } from "drizzle-orm";
import {
	type BattleOrder,
	chosenOrder,
	clashOrders,
	emptyTally,
	isBattleOrder,
	type OrdersView,
	type OrderTally,
	type RoundOrders
} from "#lib/config/index.js";
import type { Database } from "../../db";
import { battleRounds, battles } from "../../schema";
import { battleOrders, battleRoundOrders } from "../../schema-play";

type Side = "attacker" | "defender";

async function nextRound(db: Database, battleId: number): Promise<number> {
	const [row] = await db.select({ value: count() }).from(battleRounds).where(eq(battleRounds.battleId, battleId));
	return Number(row?.value ?? 0) + 1;
}

/** Hand in or change an order. The caller has checked that the player fights on this side. */
export async function giveOrder(
	db: Database,
	battleId: number,
	accountId: string,
	side: Side,
	order: BattleOrder
): Promise<{ round: number; changed: boolean } | null> {
	return db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		// The same lock the round takes, so an order can't slip into a round being fought.
		const [battle] = await tx
			.select({ phase: battles.phase })
			.from(battles)
			.where(eq(battles.id, battleId))
			.for("update");
		if (!battle || battle.phase === "ended") return null;
		const roundNumber = await nextRound(tx, battleId);
		const mine = and(
			eq(battleOrders.battleId, battleId),
			eq(battleOrders.roundNumber, roundNumber),
			eq(battleOrders.accountId, accountId)
		);
		const [before] = await tx.select().from(battleOrders).where(mine).limit(1);
		if (before) await tx.update(battleOrders).set({ side, order }).where(mine);
		else await tx.insert(battleOrders).values({ battleId, roundNumber, accountId, side, order });
		return { round: roundNumber, changed: !!before };
	});
}

async function tallies(db: Database, battleId: number, roundNumber: number): Promise<Record<Side, OrderTally>> {
	const rows = await db
		.select({ side: battleOrders.side, order: battleOrders.order, value: count() })
		.from(battleOrders)
		.where(and(eq(battleOrders.battleId, battleId), eq(battleOrders.roundNumber, roundNumber)))
		.groupBy(battleOrders.side, battleOrders.order);
	const result = { attacker: emptyTally(), defender: emptyTally() };
	for (const row of rows) {
		if (isBattleOrder(row.order)) result[row.side as Side][row.order] = Number(row.value);
	}
	return result;
}

const votes = (tally: OrderTally) => tally.assault + tally.flank + tally.hold;

/** Open the envelopes of a round. Never stops the round itself. */
export async function openOrders(db: Database, battleId: number, roundNumber: number): Promise<RoundOrders | null> {
	try {
		// A savepoint: a failure in here must not poison the round's transaction.
		return await db.transaction(async (tx) => {
			const both = await tallies(tx as unknown as Database, battleId, roundNumber);
			const attacker = chosenOrder(both.attacker, `${battleId}:${roundNumber}:a`);
			const defender = chosenOrder(both.defender, `${battleId}:${roundNumber}:d`);
			if (!attacker && !defender) return null;
			const percent = clashOrders(attacker, defender);
			return {
				attacker,
				defender,
				attackerVotes: votes(both.attacker),
				defenderVotes: votes(both.defender),
				attackerPercent: percent.attacker,
				defenderPercent: percent.defender
			};
		});
	} catch (err) {
		console.warn("[orders] could not open:", err instanceof Error ? err.message : err);
		return null;
	}
}

export async function recordOrders(db: Database, roundId: number, orders: RoundOrders): Promise<void> {
	const { attacker, defender, ...rest } = orders;
	await db.insert(battleRoundOrders).values({ roundId, attackerOrder: attacker, defenderOrder: defender, ...rest });
}

export async function ordersView(
	db: Database,
	battle: { id: number; rounds: { id: number; roundNumber: number }[] },
	accountId: string,
	side: Side | null
): Promise<OrdersView | null> {
	try {
		const round = await nextRound(db, battle.id);
		const roundIds = battle.rounds.map(({ id }) => id);
		const [both, [own], opened] = await Promise.all([
			tallies(db, battle.id, round),
			db
				.select({ order: battleOrders.order })
				.from(battleOrders)
				.where(
					and(
						eq(battleOrders.battleId, battle.id),
						eq(battleOrders.roundNumber, round),
						eq(battleOrders.accountId, accountId)
					)
				)
				.limit(1),
			roundIds.length
				? db.select().from(battleRoundOrders).where(inArray(battleRoundOrders.roundId, roundIds))
				: Promise.resolve([])
		]);
		const numberOf = new Map(battle.rounds.map(({ id, roundNumber }) => [id, roundNumber]));
		return {
			round,
			mine: isBattleOrder(own?.order) ? own.order : null,
			allies: side ? both[side] : null,
			sealed: { attacker: votes(both.attacker), defender: votes(both.defender) },
			opened: Object.fromEntries(
				opened.map(({ roundId, attackerOrder, defenderOrder, ...rest }) => [
					numberOf.get(roundId),
					{
						attacker: isBattleOrder(attackerOrder) ? attackerOrder : null,
						defender: isBattleOrder(defenderOrder) ? defenderOrder : null,
						attackerVotes: rest.attackerVotes,
						defenderVotes: rest.defenderVotes,
						attackerPercent: rest.attackerPercent,
						defenderPercent: rest.defenderPercent
					}
				])
			)
		};
	} catch (err) {
		console.warn("[orders] could not read:", err instanceof Error ? err.message : err);
		return null;
	}
}

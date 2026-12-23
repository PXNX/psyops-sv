// src/lib/config/game/orders.config.ts
// Battle orders: before each round every fighter hands in one sealed order.
// A side fights the order most of its people gave, and the three beat each
// other in a circle. Pure rules; services/military/battle-orders.ts stores them.
import { stableHash } from "./career.config";

export const BATTLE_ORDERS = {
	assault: { label: "Assault", verb: "storms forward", beats: "flank", hint: "Catches a flanking column in the open" },
	flank: { label: "Flank", verb: "swings around", beats: "hold", hint: "Goes around a dug-in line" },
	hold: { label: "Hold", verb: "digs in", beats: "assault", hint: "Breaks a frontal assault" }
} as const;

export type BattleOrder = keyof typeof BATTLE_ORDERS;
export const BATTLE_ORDER_IDS = Object.keys(BATTLE_ORDERS) as BattleOrder[];
export const isBattleOrder = (value: unknown): value is BattleOrder =>
	typeof value === "string" && Object.hasOwn(BATTLE_ORDERS, value);

/** What a side's order does to the damage it deals this round, in percent. */
export const ORDER_EFFECT = {
	/** This order beats the enemy's. */
	WON: 115,
	/** The enemy's order beats this one. */
	LOST: 92,
	/** Orders were given, the enemy gave none. */
	UNOPPOSED: 105,
	/** Both sides did the same, or nobody gave an order. */
	EVEN: 100
} as const;

export type OrderTally = Record<BattleOrder, number>;
export const emptyTally = (): OrderTally => ({ assault: 0, flank: 0, hold: 0 });

/** The order most people gave. A tie is settled the same way on every server. */
export function chosenOrder(tally: OrderTally, seed: string): BattleOrder | null {
	const most = Math.max(...BATTLE_ORDER_IDS.map((id) => tally[id]));
	if (most <= 0) return null;
	const leading = BATTLE_ORDER_IDS.filter((id) => tally[id] === most);
	return leading[stableHash(seed) % leading.length]!;
}

export function clashOrders(
	attacker: BattleOrder | null,
	defender: BattleOrder | null
): { attacker: number; defender: number } {
	const percent = (own: BattleOrder | null, enemy: BattleOrder | null) => {
		if (!own) return ORDER_EFFECT.EVEN;
		if (!enemy) return ORDER_EFFECT.UNOPPOSED;
		if (BATTLE_ORDERS[own].beats === enemy) return ORDER_EFFECT.WON;
		return BATTLE_ORDERS[enemy].beats === own ? ORDER_EFFECT.LOST : ORDER_EFFECT.EVEN;
	};
	return { attacker: percent(attacker, defender), defender: percent(defender, attacker) };
}

export interface RoundOrders {
	attacker: BattleOrder | null;
	defender: BattleOrder | null;
	attackerVotes: number;
	defenderVotes: number;
	attackerPercent: number;
	defenderPercent: number;
}

export interface OrdersView {
	/** The round these orders are for. */
	round: number;
	mine: BattleOrder | null;
	/** What the player's own side has handed in so far; null for onlookers. */
	allies: OrderTally | null;
	/** Sealed envelopes per side. How many is no secret, what's inside is. */
	sealed: { attacker: number; defender: number };
	/** Opened orders by round number. */
	opened: Record<number, RoundOrders>;
}

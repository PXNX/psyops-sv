import { describe, expect, it } from "@rstest/core";
import { parseForecast } from "../forecast.config";
import { BATTLE_ORDER_IDS, BATTLE_ORDERS, chosenOrder, clashOrders, emptyTally } from "../orders.config";

describe("battle orders", () => {
	it("beat each other in a circle", () => {
		for (const id of BATTLE_ORDER_IDS) {
			const victim = BATTLE_ORDERS[id].beats;
			expect(BATTLE_ORDERS[victim].beats).not.toBe(id);
			expect(clashOrders(id, victim)).toEqual({ attacker: 115, defender: 92 });
			expect(clashOrders(victim, id)).toEqual({ attacker: 92, defender: 115 });
			expect(clashOrders(id, id)).toEqual({ attacker: 100, defender: 100 });
			expect(clashOrders(id, null)).toEqual({ attacker: 105, defender: 100 });
		}
		expect(clashOrders(null, null)).toEqual({ attacker: 100, defender: 100 });
	});

	it("follow the most votes, and settle a tie the same way every time", () => {
		expect(chosenOrder(emptyTally(), "x")).toBeNull();
		expect(chosenOrder({ assault: 1, flank: 3, hold: 2 }, "x")).toBe("flank");
		const tied = { assault: 2, flank: 0, hold: 2 };
		const first = chosenOrder(tied, "1:4:a");
		expect(["assault", "hold"]).toContain(first);
		expect(chosenOrder(tied, "1:4:a")).toBe(first);
		// Neither order wins every tie.
		const seen = new Set(Array.from({ length: 20 }, (_, i) => chosenOrder(tied, `1:${i}:a`)));
		expect(seen.size).toBe(2);
	});
});

describe("forecast subjects", () => {
	it("accepts only what can be called", () => {
		expect(parseForecast("battle:12")).toEqual({ kind: "battle", id: 12 });
		for (const bad of ["battle:0", "battle:-1", "battle:1:2", "war:1", "battle", null, 4]) {
			expect(parseForecast(bad)).toBeNull();
		}
	});
});

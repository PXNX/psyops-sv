import { describe, expect, it } from "@rstest/core";
import { musterGoal, musterStreak, parseMusterGroup } from "../muster.config";

describe("muster", () => {
	it("asks for a quarter, within reach of small groups and never a crowd", () => {
		expect([0, 1, 2, 5, 12, 40, 1_000].map(musterGoal)).toEqual([1, 1, 2, 2, 3, 10, 20]);
	});

	it("counts complete days in a row and forgives a day that is still open", () => {
		const days = ["2026-12-28", "2026-12-30", "2026-12-31"];
		expect(musterStreak([...days, "2027-01-01"], "2027-01-01")).toBe(3);
		expect(musterStreak(days, "2027-01-01")).toBe(2);
		expect(musterStreak(days, "2027-01-02")).toBe(0);
	});

	it("knows only groups that have members", () => {
		expect(parseMusterGroup("party:3")).toEqual({ kind: "party", id: 3 });
		for (const bad of ["user:3", "party:0", "party:3:4", "party", null]) expect(parseMusterGroup(bad)).toBeNull();
	});
});

import { describe, expect, it } from "@rstest/core";
import {
	CAREER_RANKS,
	creditFor,
	dayBefore,
	DESKS,
	directiveFor,
	DIRECTIVES,
	effortGoal,
	isoWeek,
	levelFor,
	standingFor,
	xpForLevel
} from "../career.config";

describe("credits", () => {
	it("knows actions by page and name, with ids anywhere", () => {
		expect(creditFor("/production", "startWork")).toBe("shift");
		expect(creditFor("/market/steel", "buyListing")).toBe("trade");
		expect(creditFor("/state/3/election/9", "vote")).toBe("vote");
		expect(creditFor("/posts/abc", "addComment")).toBe("comment");
	});

	it("prefers the exact page over a pattern", () => {
		expect(creditFor("/ops/network", "intrude")).toBe("covert");
		expect(creditFor("/posts/new", "default")).toBe("article");
		expect(creditFor("/company/create", "default")).toBe("found");
	});

	it("gives nothing for undoing or for unknown pages", () => {
		expect(creditFor("/battle/1", "withdraw")).toBeNull();
		expect(creditFor("/settings", "default")).toBeNull();
		expect(creditFor("/training", "disbandUnit")).toBeNull();
	});
});

describe("levels and ranks", () => {
	it("agrees with its own thresholds", () => {
		for (const level of [1, 2, 3, 10, 60]) {
			expect(levelFor(xpForLevel(level))).toBe(level);
			expect(levelFor(xpForLevel(level + 1) - 1)).toBe(level);
		}
	});

	it("starts a new player as a recruit with somewhere to go", () => {
		const standing = standingFor(0);
		expect(standing.rank.label).toBe("Recruit");
		expect(standing.next?.label).toBe("Private");
		expect(standing.into).toBe(0);
		expect(standing.span).toBe(120);
	});

	it("runs out of ranks at the top but not out of levels", () => {
		const standing = standingFor(xpForLevel(75));
		expect(standing.rank).toBe(CAREER_RANKS.at(-1));
		expect(standing.next).toBeNull();
	});
});

describe("directives", () => {
	it("deals the same day to the same player, one per desk", () => {
		DESKS.forEach((desk, slot) => {
			const dealt = directiveFor("user-1", "2026-12-23", slot);
			expect(dealt.desk).toBe(desk);
			expect(directiveFor("user-1", "2026-12-23", slot)).toBe(dealt);
			expect(directiveFor("user-1", "2026-12-23", slot, 1)).not.toBe(dealt);
		});
	});

	it("has unique ids and reachable goals", () => {
		expect(new Set(DIRECTIVES.map(({ id }) => id)).size).toBe(DIRECTIVES.length);
		for (const { goal, href } of DIRECTIVES) {
			expect(goal).toBeGreaterThan(0);
			expect(href).toMatch(/^\//);
		}
	});
});

describe("the calendar", () => {
	it("follows ISO weeks across a new year", () => {
		expect(isoWeek(new Date("2026-12-23T12:00:00Z"))).toBe("2026-W52");
		expect(isoWeek(new Date("2027-01-03T23:59:59Z"))).toBe("2026-W53");
		expect(isoWeek(new Date("2027-01-04T00:00:00Z"))).toBe("2027-W01");
	});

	it("steps back over a month", () => {
		expect(dayBefore("2027-01-01")).toBe("2026-12-31");
	});

	it("scales a state's goal with its people, within bounds", () => {
		expect(effortGoal(0)).toBe(500);
		expect(effortGoal(10)).toBe(2_500);
		expect(effortGoal(1e6)).toBe(100_000);
	});
});

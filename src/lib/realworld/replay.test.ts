import { describe, expect, test } from "bun:test";
import { LEADER_CHANGES, LEADERS_2022 } from "./leaders";
import {
	ACTUAL_LAST_MONTH,
	countrySnapshot,
	isProjected,
	leaderAt,
	monthIndexOf,
	monthLabel
} from "./replay";
import { RW_COUNTRIES } from "./countries";
import { RW_TIMELINE } from "./timeline";

describe("replay calendar", () => {
	test("month labels and indices round-trip the actual window", () => {
		expect(monthLabel(0)).toBe("Jan 2022");
		expect(monthLabel(ACTUAL_LAST_MONTH)).toBe("Dec 2026");
		expect(isProjected(ACTUAL_LAST_MONTH)).toBe(false);
		expect(isProjected(ACTUAL_LAST_MONTH + 1)).toBe(true);
		expect(monthIndexOf("2026-12-10")).toBe(ACTUAL_LAST_MONTH);
		expect(monthIndexOf("2022-01-24")).toBe(0);
	});
});

describe("actual path 2022-2026", () => {
	test("leaders change on their real dates", () => {
		// Elizabeth II -> Charles III, Sep 2022 (UK head of state)
		expect(leaderAt("GBR", "headOfState", monthIndexOf("2022-08"))).toBe("Elizabeth II");
		expect(leaderAt("GBR", "headOfState", monthIndexOf("2022-09"))).toBe("Charles III");
		// Biden -> Trump, Jan 2025 (USA)
		expect(leaderAt("USA", "headOfState", monthIndexOf("2024-12"))).toBe("Joe Biden");
		expect(leaderAt("USA", "headOfState", monthIndexOf("2025-01"))).toBe("Donald Trump");
		// Every baseline country with a curated leader resolves at Jan 2022,
		// except where a change lands inside January itself (e.g. coups).
		const januaryChanges = new Set(
			LEADER_CHANGES.filter((c) => c.date.startsWith("2022-01")).map((c) => `${c.country}:${c.office}`)
		);
		for (const [code, leader] of Object.entries(LEADERS_2022)) {
			if (!leader.headOfState || januaryChanges.has(`${code}:headOfState`)) continue;
			expect(leaderAt(code, "headOfState", 0)).toBe(leader.headOfState);
		}
	});

	test("leader changes are dated, sorted and inside the window", () => {
		const dates = LEADER_CHANGES.map((c) => c.date);
		expect(dates).toEqual([...dates].sort());
		for (const change of LEADER_CHANGES) {
			expect(monthIndexOf(change.date)).toBeGreaterThanOrEqual(0);
			expect(monthIndexOf(change.date)).toBeLessThanOrEqual(ACTUAL_LAST_MONTH);
			expect(change.to.length).toBeGreaterThan(0);
		}
		expect(LEADER_CHANGES.length).toBeGreaterThan(100);
	});

	test("timeline covers 2022-2026 with the invasion as a severity-5 event", () => {
		expect(RW_TIMELINE.length).toBeGreaterThanOrEqual(190);
		const invasion = RW_TIMELINE.find((e) => e.date === "2022-02-24");
		expect(invasion?.severity).toBe(5);
		expect(invasion?.countries).toContain("UKR");
	});
});

describe("projection after 2026", () => {
	test("snapshots are deterministic and grow from the actual path", () => {
		const usa = RW_COUNTRIES.find((c) => c.code === "USA");
		expect(usa).toBeDefined();
		if (!usa) return;
		const a = countrySnapshot(usa, ACTUAL_LAST_MONTH + 24);
		const b = countrySnapshot(usa, ACTUAL_LAST_MONTH + 24);
		expect(a).toEqual(b);
		expect(a.projected).toBe(true);
		expect(a.population).not.toBeNull();
		expect(a.gdpBn).not.toBeNull();
		// Within the actual window the World Bank row is held, not projected.
		const actual = countrySnapshot(usa, 0);
		expect(actual.projected).toBe(false);
		expect(actual.population).toBeGreaterThan(330_000_000);
	});
});

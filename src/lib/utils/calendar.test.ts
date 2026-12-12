import { describe, expect, it } from "@rstest/core";
import {
	addDays,
	addMonths,
	clampISODate,
	formatISODate,
	isValidISODate,
	isWithinRange,
	monthGrid,
	monthLabel,
	parseISODate,
	startOfMonth,
	toISODate,
	todayISO,
	weekdayLabels,
	weekdayOf
} from "./calendar";

describe("toISODate / todayISO", () => {
	it("formats a local Date as YYYY-MM-DD with zero padding", () => {
		expect(toISODate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
		expect(toISODate(new Date(2026, 11, 31, 0, 0))).toBe("2026-12-31");
	});

	it("uses the given clock for today", () => {
		expect(todayISO(new Date(2026, 6, 4, 8, 30))).toBe("2026-07-04");
	});
});

describe("parseISODate", () => {
	it("parses a valid ISO date at local midday", () => {
		const date = parseISODate("2026-12-12")!;
		expect(date.getFullYear()).toBe(2026);
		expect(date.getMonth()).toBe(11);
		expect(date.getDate()).toBe(12);
		expect(date.getHours()).toBe(12);
	});

	it("rejects malformed and impossible dates", () => {
		for (const bad of ["", "2026-1-1", "12-12-2026", "2026-02-30", "2026-13-01", "2026-00-10", "hello"]) {
			expect(parseISODate(bad)).toBeNull();
		}
		expect(parseISODate(null)).toBeNull();
		expect(parseISODate(undefined)).toBeNull();
	});

	it("accepts leap days only in leap years", () => {
		expect(parseISODate("2024-02-29")).not.toBeNull();
		expect(parseISODate("2026-02-29")).toBeNull();
	});

	it("validates through isValidISODate", () => {
		expect(isValidISODate("2026-12-12")).toBe(true);
		expect(isValidISODate("2026-12-32")).toBe(false);
	});
});

describe("addMonths", () => {
	it("moves forward and back across year boundaries", () => {
		expect(addMonths("2026-12-12", 1)).toBe("2027-01-12");
		expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
		expect(addMonths("2026-06-10", 0)).toBe("2026-06-10");
	});

	it("clamps the day to the target month length", () => {
		expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
		expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
		expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
	});

	it("returns invalid input unchanged", () => {
		expect(addMonths("nope", 1)).toBe("nope");
	});
});

describe("addDays", () => {
	it("crosses month and year boundaries", () => {
		expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
		expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
		expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
	});

	it("survives a DST switch (still the same wall-clock day)", () => {
		expect(addDays("2026-03-28", 1)).toBe("2026-03-29");
		expect(addDays("2026-10-24", 1)).toBe("2026-10-25");
	});
});

describe("clampISODate / isWithinRange", () => {
	it("clamps to either bound", () => {
		expect(clampISODate("2020-01-01", "2026-01-01")).toBe("2026-01-01");
		expect(clampISODate("2030-01-01", undefined, "2026-12-31")).toBe("2026-12-31");
		expect(clampISODate("2026-06-01", "2026-01-01", "2026-12-31")).toBe("2026-06-01");
	});

	it("checks inclusive ranges", () => {
		expect(isWithinRange("2026-01-01", "2026-01-01", "2026-12-31")).toBe(true);
		expect(isWithinRange("2025-12-31", "2026-01-01")).toBe(false);
		expect(isWithinRange("2026-12-31", undefined, "2026-12-31")).toBe(true);
		expect(isWithinRange("2027-01-01", undefined, "2026-12-31")).toBe(false);
	});
});

describe("startOfMonth / weekdayOf", () => {
	it("snaps to the first of the month", () => {
		expect(startOfMonth("2026-12-12")).toBe("2026-12-01");
	});

	it("reports the weekday (0 = Sunday)", () => {
		// 2026-12-12 is a Saturday.
		expect(weekdayOf("2026-12-12")).toBe(6);
		expect(weekdayOf("2026-12-14")).toBe(1);
	});
});

describe("monthGrid", () => {
	it("returns six weeks of seven days", () => {
		const grid = monthGrid("2026-12-12");
		expect(grid).toHaveLength(6);
		for (const week of grid) expect(week).toHaveLength(7);
	});

	it("starts on Monday by default", () => {
		const grid = monthGrid("2026-12-12");
		expect(grid[0]![0]!.iso).toBe("2026-11-30"); // Monday before 1 Dec
		expect(grid[0]![0]!.inMonth).toBe(false);
	});

	it("can start on Sunday", () => {
		const grid = monthGrid("2026-12-12", 0);
		expect(grid[0]![0]!.iso).toBe("2026-11-29"); // Sunday before 1 Dec
	});

	it("marks the days of the month and only them", () => {
		const grid = monthGrid("2026-02-10").flat();
		const inMonth = grid.filter((d) => d.inMonth);
		expect(inMonth).toHaveLength(28);
		expect(inMonth[0]!.iso).toBe("2026-02-01");
		expect(inMonth.at(-1)!.iso).toBe("2026-02-28");
		expect(grid.filter((d) => d.day === 1)).toHaveLength(2); // one borrowed on each side
	});

	it("handles a leap February", () => {
		expect(
			monthGrid("2024-02-01")
				.flat()
				.filter((d) => d.inMonth)
		).toHaveLength(29);
	});

	it("marks today exactly once when today is in the month", () => {
		const today = todayISO();
		const days = monthGrid(today)
			.flat()
			.filter((d) => d.today);
		expect(days).toHaveLength(1);
		expect(days[0]!.iso).toBe(today);
	});

	it("returns nothing for invalid input", () => {
		expect(monthGrid("nope")).toEqual([]);
	});
});

describe("labels", () => {
	it("names the month", () => {
		expect(monthLabel("2026-12-12")).toBe("December 2026");
		expect(monthLabel("nope")).toBe("");
	});

	it("formats a readable date", () => {
		expect(formatISODate("2026-12-12")).toBe("12 Dec 2026");
		expect(formatISODate("")).toBe("");
		expect(formatISODate(null)).toBe("");
	});

	it("rotates weekday labels", () => {
		expect(weekdayLabels()).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
		expect(weekdayLabels(0)[0]).toBe("Sun");
	});
});

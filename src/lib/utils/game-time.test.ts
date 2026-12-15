import { describe, expect, it } from "@rstest/core";
import {
	GAME_EPOCH,
	GAME_YEAR_MS,
	REAL_DAY_MS,
	formatWhen,
	gameDate,
	gameYear,
	gameYearProgress,
	gameYearsToMs,
	gameYearsUntil,
	isTimeFormat
} from "./game-time";
import { dtg } from "./dtg";

describe("game-time", () => {
	it("converts game years to ms", () => {
		expect(REAL_DAY_MS).toBe(86_400_000);
		expect(GAME_YEAR_MS).toBe(7 * REAL_DAY_MS);
		expect(gameYearsToMs(2)).toBe(2 * GAME_YEAR_MS);
	});

	it("computes game year and progress from epoch", () => {
		expect(gameYear(GAME_EPOCH)).toBe(1);
		expect(gameYear(GAME_EPOCH + GAME_YEAR_MS)).toBe(2);
		expect(gameYearProgress(GAME_EPOCH)).toBe(0);
		expect(gameYearProgress(GAME_EPOCH + GAME_YEAR_MS / 2)).toBeCloseTo(0.5);
	});

	it("formats game date by season", () => {
		expect(gameDate(GAME_EPOCH)).toBe("Year 1, winter");
		expect(gameDate(GAME_EPOCH + GAME_YEAR_MS * 0.3)).toBe("Year 1, spring");
		expect(gameDate(GAME_EPOCH + GAME_YEAR_MS * 0.55)).toBe("Year 1, summer");
		expect(gameDate(GAME_EPOCH + GAME_YEAR_MS * 0.8)).toBe("Year 1, autumn");
	});

	it("computes game years until target", () => {
		expect(gameYearsUntil(GAME_EPOCH + GAME_YEAR_MS, GAME_EPOCH)).toBe(1);
		expect(gameYearsUntil(GAME_EPOCH, GAME_EPOCH + GAME_YEAR_MS)).toBe(0);
	});

	it("formats a moment as real time or game time", () => {
		const at = GAME_EPOCH + GAME_YEAR_MS * 3.3;
		expect(formatWhen(at, "real")).toBe(dtg(at));
		expect(formatWhen(at, "game")).toBe(gameDate(at));
		// Strings and Dates read the same as timestamps.
		expect(formatWhen(new Date(at), "game")).toBe(gameDate(at));
		expect(formatWhen(new Date(at).toISOString(), "game")).toBe(gameDate(at));
	});

	it("only accepts the two time formats", () => {
		expect(isTimeFormat("real")).toBe(true);
		expect(isTimeFormat("game")).toBe(true);
		expect(isTimeFormat("local")).toBe(false);
		expect(isTimeFormat(null)).toBe(false);
	});
});

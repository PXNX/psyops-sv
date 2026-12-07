import { describe, expect, it } from "@rstest/core";
import {
	WAR_CONFIG,
	accumulateExhaustion,
	ceasefireCooldownLeft,
	exhaustionAt,
	hoursBetween,
	isWarExhausted,
	isWarStale
} from "./war.config";

describe("war.config", () => {
	it("computes hours between dates", () => {
		const a = new Date("2026-01-01T00:00:00Z");
		const b = new Date("2026-01-01T03:30:00Z");
		expect(hoursBetween(a, b)).toBe(3.5);
		expect(hoursBetween(b, a)).toBe(0);
	});

	it("counts down the ceasefire cooldown", () => {
		const now = new Date("2026-01-01T12:00:00Z");
		expect(ceasefireCooldownLeft(null, now)).toBe(0);
		expect(ceasefireCooldownLeft(new Date("2026-01-01T00:00:00Z"), now)).toBe(0);
		expect(ceasefireCooldownLeft(new Date("2026-01-01T06:00:00Z"), now)).toBe(WAR_CONFIG.CEASEFIRE_COOLDOWN_HOURS - 6);
		expect(ceasefireCooldownLeft(new Date("2026-01-01T11:30:00Z"), now)).toBe(12);
	});

	it("accumulates exhaustion with cap", () => {
		expect(accumulateExhaustion(0, 10)).toBe(5);
		expect(accumulateExhaustion(99, 10)).toBe(WAR_CONFIG.EXHAUSTION_LIMIT);
		expect(accumulateExhaustion(100, 10)).toBe(WAR_CONFIG.EXHAUSTION_LIMIT);
		expect(accumulateExhaustion(10, 0)).toBe(10);
	});

	it("derives exhaustion at a point in time", () => {
		const declared = new Date("2026-01-01T00:00:00Z");
		const now = new Date("2026-01-02T00:00:00Z"); // 24h -> 12 exhaustion
		expect(exhaustionAt(declared, now)).toBe(12);
	});

	it("detects exhausted and stale wars", () => {
		expect(isWarExhausted(99)).toBe(false);
		expect(isWarExhausted(100)).toBe(true);
		const now = new Date("2026-01-10T00:00:00Z");
		expect(isWarStale(new Date("2026-01-01T00:00:00Z"), now)).toBe(true);
		expect(isWarStale(new Date("2026-01-05T00:00:00Z"), now)).toBe(false);
	});
});

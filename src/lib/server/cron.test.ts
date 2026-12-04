import { describe, expect, it } from "@rstest/core";
import { cronEveryHours, cronResponse, cronSlot } from "./cron";

describe("cron helpers", () => {
	it("matches a daily UTC slot", () => {
		const now = new Date("2026-01-05T03:15:00Z"); // Mon 03:xx
		expect(cronSlot(3, undefined, now)).toBe(true);
		expect(cronSlot(4, undefined, now)).toBe(false);
	});

	it("matches a weekly weekday slot", () => {
		const monday = new Date("2026-01-05T03:00:00Z");
		expect(cronSlot(3, 1, monday)).toBe(true);
		expect(cronSlot(3, 0, monday)).toBe(false);
	});

	it("matches fixed hour intervals", () => {
		expect(cronEveryHours(6, new Date("2026-01-01T00:00:00Z"))).toBe(true);
		expect(cronEveryHours(6, new Date("2026-01-01T06:00:00Z"))).toBe(true);
		expect(cronEveryHours(6, new Date("2026-01-01T07:00:00Z"))).toBe(false);
		expect(cronEveryHours(0, new Date("2026-01-01T00:00:00Z"))).toBe(false);
	});

	it("returns 200 for clean runs and 500 for failures", async () => {
		const ok = cronResponse("test", { processed: 2 }, 0);
		expect(ok.status).toBe(200);
		await expect(ok.json()).resolves.toMatchObject({ success: true, job: "test", failures: 0, processed: 2 });

		const bad = cronResponse("test", { processed: 1 }, 2);
		expect(bad.status).toBe(500);
		await expect(bad.json()).resolves.toMatchObject({ success: false, job: "test", failures: 2, processed: 1 });
	});
});

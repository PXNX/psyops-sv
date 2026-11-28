// src/lib/utils/__tests__/aide.test.ts
import { describe, expect, it } from "@rstest/core";
import { awayHeading, awayTimeLabel } from "../aide.js";

describe("aide copy", () => {
	it("counts the away digest naturally", () => {
		expect(awayHeading(0)).toContain("Nothing happened");
		expect(awayHeading(1)).toBe("One thing happened while you were away.");
		expect(awayHeading(3)).toBe("3 things happened while you were away.");
	});

	it("shortens activity timestamps", () => {
		const now = Date.UTC(2026, 10, 28, 12);
		expect(awayTimeLabel(new Date(now).toISOString(), now)).toBe("just now");
		expect(awayTimeLabel(new Date(now - 90 * 60_000).toISOString(), now)).toBe("2h ago");
		expect(awayTimeLabel(new Date(now - 3 * 86_400_000).toISOString(), now)).toBe("3d ago");
	});
});

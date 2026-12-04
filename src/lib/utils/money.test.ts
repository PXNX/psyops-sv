import { describe, expect, it } from "@rstest/core";
import { formatMoney } from "./money";

describe("formatMoney", () => {
	it("formats compact USD values", () => {
		expect(formatMoney(0)).toBe("$0");
		expect(formatMoney(1500)).toMatch(/\$1\.5K|\$1K/);
		expect(formatMoney(1_200_000)).toMatch(/\$1\.2M/);
	});

	it("formats negative values", () => {
		expect(formatMoney(-2500)).toMatch(/-\$2\.5K|\(\$2\.5K\)|-\$3K/);
	});
});

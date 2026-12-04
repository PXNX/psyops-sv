import { describe, expect, it } from "@rstest/core";
import { getRegionName } from "./region-name";

describe("getRegionName", () => {
	it("returns a known region name", () => {
		expect(getRegionName(1)).toBeTypeOf("string");
		expect(getRegionName(1).length).toBeGreaterThan(0);
	});

	it("falls back for unknown regions", () => {
		expect(getRegionName(999999)).toBe("Region 999999");
	});
});

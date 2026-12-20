import { describe, expect, test } from "@rstest/core";
import { LAW_DEFS, LAW_ORDER } from "./laws";

describe("standing laws", () => {
	test("every ordered law has a definition that knows its own id", () => {
		for (const id of LAW_ORDER) expect(LAW_DEFS[id]?.id).toBe(id);
	});

	test("poor relief and road tolls are legislated", () => {
		expect(LAW_ORDER).toContain("poor_relief");
		expect(LAW_ORDER).toContain("road_tolls");
	});
});

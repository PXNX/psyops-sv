// src/lib/config/game/__tests__/field-events.test.ts
import { describe, expect, it } from "@rstest/core";
import { FIELD_EVENTS, rollFieldEvent } from "../field-events.config.js";

describe("field events", () => {
	it("picks from the configured catalogue deterministically", () => {
		expect(rollFieldEvent(() => 0).id).toBe(FIELD_EVENTS[0].id);
		expect(rollFieldEvent(() => 0.999999).id).toBe(FIELD_EVENTS[FIELD_EVENTS.length - 1].id);
	});

	it("gives every event two choices with an outcome", () => {
		for (const event of FIELD_EVENTS) {
			expect(event.choices).toHaveLength(2);
			for (const choice of event.choices) expect(choice.outcome.length).toBeGreaterThan(0);
		}
	});

	it("has both flavoured and mechanical events", () => {
		expect(FIELD_EVENTS.some((e) => e.choices.some((c) => c.effect))).toBe(true);
		expect(FIELD_EVENTS.some((e) => e.choices.every((c) => !c.effect))).toBe(true);
	});
});

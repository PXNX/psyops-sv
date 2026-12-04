import { describe, expect, it } from "@rstest/core";
import { ACTION_LABELS, ACTION_TONES, REPORT_ACTION_LABELS, VIOLATION_LABELS, humanize } from "./moderation";

describe("moderation", () => {
	it("exposes known action labels and tones", () => {
		expect(ACTION_LABELS.warning).toBe("Warning issued");
		expect(ACTION_TONES.warning).toBe("amber");
		expect(ACTION_TONES.message_delete).toBe("red");
	});

	it("exposes violation and report labels", () => {
		expect(VIOLATION_LABELS.spam).toBe("Spam");
		expect(REPORT_ACTION_LABELS.ban).toBe("User banned");
	});

	it("humanizes snake and kebab case", () => {
		expect(humanize("message_delete")).toBe("Message Delete");
		expect(humanize("chat-restricted")).toBe("Chat Restricted");
		expect(humanize(null)).toBe("—");
		expect(humanize(undefined)).toBe("—");
	});
});

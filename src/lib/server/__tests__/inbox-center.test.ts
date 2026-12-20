// src/lib/server/__tests__/inbox-center.test.ts
import { describe, expect, it } from "@rstest/core";
import {
	buildInboxCounts,
	groupInboxByDay,
	inboxTarget,
	parseInboxFilter,
	parseUnreadOnly
} from "../services/messaging/inbox-center";

describe("inbox filters", () => {
	it("parses ?filter= and falls back to all", () => {
		expect(parseInboxFilter(null)).toBe("all");
		expect(parseInboxFilter("")).toBe("all");
		expect(parseInboxFilter("bogus")).toBe("all");
		expect(parseInboxFilter("all")).toBe("all");
		expect(parseInboxFilter("medal_award")).toBe("medal_award");
		expect(parseInboxFilter("state_broadcast")).toBe("state_broadcast");
	});

	it("parses the unread toggle", () => {
		expect(parseUnreadOnly("1")).toBe(true);
		expect(parseUnreadOnly("true")).toBe(true);
		expect(parseUnreadOnly("0")).toBe(false);
		expect(parseUnreadOnly(null)).toBe(false);
	});
});

describe("inbox counts", () => {
	it("sums totals and unread per kind", () => {
		const counts = buildInboxCounts([
			{ messageType: "system", isRead: false, total: 2 },
			{ messageType: "system", isRead: true, total: 1 },
			{ messageType: "medal_award", isRead: false, total: 3 },
			{ messageType: "moderation", isRead: true, total: 4 }
		]);

		expect(counts.all).toBe(10);
		expect(counts.unread).toBe(5);
		expect(counts.byKind.system).toBe(3);
		expect(counts.byKind.medal_award).toBe(3);
		expect(counts.byKind.moderation).toBe(4);
		expect(counts.byKind.state_broadcast).toBe(0);
		expect(counts.unreadByKind.system).toBe(2);
		expect(counts.unreadByKind.medal_award).toBe(3);
		expect(counts.unreadByKind.moderation).toBe(0);
	});

	it("is empty without rows", () => {
		const counts = buildInboxCounts([]);
		expect(counts.all).toBe(0);
		expect(counts.unread).toBe(0);
		expect(Object.values(counts.byKind).every((n) => n === 0)).toBe(true);
	});
});

describe("inbox day groups", () => {
	const now = new Date("2026-12-20T12:00:00Z");
	const message = (sentAt: string, isRead = false) => ({ id: sentAt, sentAt, isRead });

	it("labels Today, Yesterday and older days, newest first", () => {
		const groups = groupInboxByDay(
			[
				message("2026-12-20T09:00:00Z"),
				message("2026-12-20T08:00:00Z", true),
				message("2026-12-19T23:00:00Z"),
				message("2026-12-15T10:00:00Z", true)
			],
			now
		);

		expect(groups.map((group) => group.label)).toEqual(["Today", "Yesterday", "15 DEC 2026"]);
		expect(groups.map((group) => group.key)).toEqual(["2026-12-20", "2026-12-19", "2026-12-15"]);
		expect(groups[0].messages).toHaveLength(2);
		expect(groups[0].unread).toBe(1);
		expect(groups[2].unread).toBe(0);
	});

	it("buckets by UTC day, not by elapsed hours", () => {
		const groups = groupInboxByDay([message("2026-12-19T00:30:00Z")], new Date("2026-12-20T00:10:00Z"));
		expect(groups[0].label).toBe("Yesterday");
	});

	it("returns no groups for an empty inbox", () => {
		expect(groupInboxByDay([], now)).toEqual([]);
	});
});

describe("inbox deep links", () => {
	it("points broadcasts at their state or party page", () => {
		expect(inboxTarget({ messageType: "state_broadcast", stateId: 4, partyId: null })).toBe("/state/4");
		expect(inboxTarget({ messageType: "party_broadcast", stateId: null, partyId: 7 })).toBe("/party/7");
	});

	it("has no target without a usable reference", () => {
		expect(inboxTarget({ messageType: "state_broadcast", stateId: null, partyId: null })).toBeNull();
		expect(inboxTarget({ messageType: "system", stateId: 4, partyId: 7 })).toBeNull();
		expect(inboxTarget({ messageType: "medal_award", stateId: 4, partyId: null })).toBeNull();
	});
});

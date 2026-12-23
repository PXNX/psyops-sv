import { describe, expect, it } from "@rstest/core";
import { describeLiveEvent, isPresenceTopic, liveTopic, pageTopic, parseTopic } from "../live.config";
import {
	COMMAND_MARK,
	CANDLE,
	fitsSubject,
	parseReactionSubject,
	parseSignal,
	readCommandMessage,
	runChatCommand,
	stripCommandMark
} from "../social.config";

describe("live topics", () => {
	it("reads every topic the builders make", () => {
		const topics = [
			liveTopic.world,
			liveTopic.online,
			liveTopic.globalChat,
			liveTopic.partyChat(3),
			liveTopic.user("user-1"),
			liveTopic.battle(1),
			liveTopic.war(2),
			liveTopic.market,
			liveTopic.state(1),
			liveTopic.region(4),
			liveTopic.allies(1),
			liveTopic.duels,
			liveTopic.duel(9),
			liveTopic.article(5),
			liveTopic.drill("range"),
			liveTopic.chronicle("some seed/1"),
			liveTopic.at("/battle/1")
		];
		for (const topic of topics) expect(parseTopic(topic), topic).not.toBeNull();
	});

	it("refuses unknown and malformed topics", () => {
		for (const topic of [
			"",
			"nope:1",
			"battle",
			"battle:x",
			"world:1",
			"chat:party:x",
			"chat:secret",
			"at:" + "x".repeat(90)
		]) {
			expect(parseTopic(topic), topic).toBeNull();
		}
	});

	it("never shows who is on a private page", () => {
		expect(pageTopic("/battle/1")).toBe("at:/battle/1");
		expect(pageTopic("/fallen")).toBe(liveTopic.at("/fallen"));
		expect(pageTopic("/map/")).toBe("at:/map");
		for (const path of ["/inbox", "/chat/user/a", "/settings", "/admin", "/warp"]) expect(pageTopic(path)).toBeNull();
	});

	it("records presence only where it means something", () => {
		expect(isPresenceTopic("online")).toBe(true);
		expect(isPresenceTopic("chat:global")).toBe(true);
		expect(isPresenceTopic("battle:1")).toBe(false);
		expect(isPresenceTopic("user:a")).toBe(false);
	});

	it("puts world events into words, and stays silent about signals", () => {
		expect(describeLiveEvent({ kind: "war.declared", data: { a: "North", b: "South" } })?.text).toBe(
			"North declares war on South"
		);
		expect(describeLiveEvent({ kind: "war.declared", data: {} })?.text).toContain("declares war");
		expect(describeLiveEvent({ kind: "typing", data: {} })).toBeNull();
	});
});

describe("signals", () => {
	it("accepts what the game sends and nothing else", () => {
		expect(parseSignal({ kind: "typing", topic: "chat:global" })).not.toBeNull();
		expect(parseSignal({ kind: "typing", topic: "battle:1" })).toBeNull();
		expect(parseSignal({ kind: "cheer", topic: "battle:1", emote: "🔥" })).not.toBeNull();
		expect(parseSignal({ kind: "cheer", topic: "battle:1", emote: "<b>" })).toBeNull();
		expect(parseSignal({ kind: "ping", topic: "allies:1", mark: "attack", lng: 200, lat: 0 })).toBeNull();
		expect(parseSignal({ kind: "ping", topic: "allies:1", mark: "attack", lng: 10.12345, lat: 5 })).toMatchObject({
			lng: 10.123
		});
	});

	it("reads reaction subjects", () => {
		expect(parseReactionSubject("article:12")).toEqual({ kind: "article", id: 12 });
		for (const bad of ["article", "article:x", "account:1", 5]) expect(parseReactionSubject(bad)).toBeNull();
		expect(fitsSubject("state", CANDLE)).toBe(true);
		expect(fitsSubject("state", "fire")).toBe(false);
		expect(fitsSubject("article", "fire")).toBe(true);
		expect(fitsSubject("article", CANDLE)).toBe(false);
	});
});

describe("chat commands", () => {
	it("rolls within the dice and can be read back", () => {
		const result = runChatCommand("/roll 3d6", () => 0.999);
		expect(result).toEqual({ content: `${COMMAND_MARK}rolls 3d6: 6 + 6 + 6 = 18` });
		expect(readCommandMessage((result as { content: string }).content)).toEqual({
			kind: "roll",
			dice: "3d6",
			sides: 6,
			rolls: [6, 6, 6],
			total: 18
		});
		expect(runChatCommand("/roll", () => 0)).toEqual({ content: `${COMMAND_MARK}rolls 1d6: 1` });
	});

	it("explains rolls it can't make", () => {
		for (const text of ["/roll 99d6", "/roll 2d1", "/roll lots"]) {
			expect(runChatCommand(text, () => 0)).toHaveProperty("error");
		}
	});

	it("leaves ordinary messages alone, and nobody can fake a result", () => {
		expect(runChatCommand("hello /roll", () => 0)).toBeNull();
		expect(runChatCommand("/unknown", () => 0)).toBeNull();
		expect(readCommandMessage("rolls 1d6: 6")).toBeNull();
		expect(readCommandMessage(stripCommandMark(`${COMMAND_MARK}rolls 1d6: 6`))).toBeNull();
	});
});

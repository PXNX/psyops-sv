// The live link end to end below HTTP: publish, hub, presence, access, reactions.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { LIVE, liveTopic, type LiveEvent, type LivePresence } from "#lib/config/game/live.config.js";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { allowedTopics } from "../live/access";
import { LiveHub, type LiveListener } from "../live/hub";
import { markPresent, readPresence } from "../live/presence";
import { publish } from "../live/publish";
import { eq } from "drizzle-orm";
import { chatMessages, states } from "../schema";
import { liveEvents } from "../schema-play";
import { reactionsFor, toggleReaction } from "../services/content/reactions";

const noLogo = async () => null;

function listener(accountId: string, topics: string[], visible = true) {
	const events: LiveEvent[] = [];
	const presence: LivePresence[] = [];
	const value: LiveListener = {
		accountId,
		topics: new Set(topics),
		visible,
		onEvent: (event) => events.push(event),
		onPresence: (state) => presence.push(state)
	};
	return { value, events, presence, last: (topic: string) => presence.filter((p) => p.topic === topic).at(-1) };
}

describe("live link", () => {
	let handle: MockDbHandle;

	beforeAll(async () => {
		handle = await createMockDb();
	});
	afterAll(async () => {
		await handle?.close();
	});

	it("hands an event only to those who follow its topic, once", async () => {
		const hub = new LiveHub(handle.db, noLogo);
		const near = listener("user-1", ["battle:1"]);
		const far = listener("user-2", ["battle:2"]);
		const leave = [await hub.join(near.value), await hub.join(far.value)];
		await publish(handle.db, { topic: "battle:1", kind: "battle.round", actorId: null, data: { round: 2 } });
		await hub.poll();
		await hub.poll();
		expect(near.events.map((event) => event.data.round)).toEqual([2]);
		expect(far.events).toEqual([]);
		for (const go of leave) await go();
		expect(hub.size).toBe(0);
	});

	it("hears what another server instance wrote", async () => {
		const hub = new LiveHub(handle.db, noLogo);
		const ear = listener("user-1", ["market"]);
		const leave = await hub.join(ear.value);
		// Straight into the log: no local wake-up, as from another instance.
		await handle.db.insert(liveEvents).values({ topic: "market", kind: "market.trade", payload: {} });
		await hub.poll();
		expect(ear.events).toHaveLength(1);
		await leave();
	});

	it("does not repeat old events to someone who joins later", async () => {
		const hub = new LiveHub(handle.db, noLogo);
		await publish(handle.db, { topic: "war:1", kind: "war.note" });
		const late = listener("user-3", ["war:1"]);
		const leave = await hub.join(late.value);
		await hub.poll();
		expect(late.events).toEqual([]);
		await leave();
	});

	it("replays what a dropped link missed, and says when it was too much", async () => {
		const hub = new LiveHub(handle.db, noLogo);
		const from = await hub.newestId();
		await publish(handle.db, [
			{ topic: "state:1", kind: "a" },
			{ topic: "state:2", kind: "b" },
			{ topic: "state:1", kind: "c" }
		]);
		const missed = await hub.replay(["state:1"], from);
		expect(missed.complete).toBe(true);
		expect(missed.events.map((event) => event.kind)).toEqual(["a", "c"]);
		await publish(
			handle.db,
			Array.from({ length: LIVE.REPLAY_MAX + 5 }, () => ({ topic: "state:1", kind: "flood" }))
		);
		expect((await hub.replay(["state:1"], from)).complete).toBe(false);
	});

	it("shows who is there, forgets who left, and keeps quiet players hidden", async () => {
		const hub = new LiveHub(handle.db, noLogo);
		const at = liveTopic.at("/battle/1");
		const alice = listener("user-1", [at]);
		const bob = listener("user-2", [at]);
		const ghost = listener("user-3", [at], false);
		const leaveAlice = await hub.join(alice.value);
		const leaveBob = await hub.join(bob.value);
		const leaveGhost = await hub.join(ghost.value);
		expect(alice.last(at)?.people.map((person) => person.id)).toEqual(["user-1", "user-2"]);
		expect(ghost.last(at)?.count).toBe(2);
		await leaveBob();
		expect(alice.last(at)?.count).toBe(1);
		await leaveAlice();
		await leaveGhost();
		expect((await readPresence(handle.db, [at], noLogo))[0]?.count).toBe(0);
	});

	it("drops players whose link went silent", async () => {
		const at = liveTopic.at("/map");
		await markPresent(handle.db, "user-4", [at], new Date(Date.now() - LIVE.PRESENCE_TTL_MS - 1_000));
		expect((await readPresence(handle.db, [at], noLogo))[0]?.count).toBe(0);
	});

	it("keeps private lines private", async () => {
		expect(await allowedTopics(handle.db, "user-1", ["user:user-1", "user:user-2", "world", "junk"])).toEqual([
			"user:user-1",
			"world"
		]);
		expect(await allowedTopics(handle.db, "user-1", ["at:/inbox", "at:/map"])).toEqual(["at:/map"]);
		expect(await allowedTopics(handle.db, "user-1", ["chat:party:99999"])).toEqual([]);
		const both = await allowedTopics(handle.db, "user-2", ["allies:1", "allies:2"]);
		expect(both).toEqual(["allies:1"]);
	});

	it("counts a reaction once per player and takes it back on the second press", async () => {
		const [message] = await handle.db
			.insert(chatMessages)
			.values({ senderId: "user-1", messageType: "global", content: "Hold the line" })
			.returning({ id: chatMessages.id });
		const subject = `chat:${message!.id}`;
		await toggleReaction(handle.db, subject, "salute", "user-1");
		expect(await toggleReaction(handle.db, subject, "salute", "user-2")).toEqual({
			counts: { salute: 2 },
			mine: ["salute"]
		});
		expect((await toggleReaction(handle.db, subject, "salute", "user-2"))?.counts).toEqual({ salute: 1 });
		expect((await reactionsFor(handle.db, [subject], "user-3"))[subject]).toEqual({ counts: { salute: 1 }, mine: [] });
	});

	it("refuses reactions on messages the player can't read", async () => {
		const [secret] = await handle.db
			.insert(chatMessages)
			.values({ senderId: "user-1", recipientId: "user-2", messageType: "direct", content: "Between us" })
			.returning({ id: chatMessages.id });
		expect(await toggleReaction(handle.db, `chat:${secret!.id}`, "fire", "user-3")).toBeNull();
		expect(await toggleReaction(handle.db, `chat:${secret!.id}`, "fire", "user-2")).not.toBeNull();
	});

	it("lights candles for the fallen only", async () => {
		const subject = "state:2";
		expect(await toggleReaction(handle.db, subject, "candle", "user-1")).toBeNull();
		await handle.db.update(states).set({ capitulated: true }).where(eq(states.id, 2));
		expect(await toggleReaction(handle.db, subject, "candle", "user-1")).toEqual({
			counts: { candle: 1 },
			mine: ["candle"]
		});
		expect(await toggleReaction(handle.db, subject, "fire", "user-1")).toBeNull();
		expect(await toggleReaction(handle.db, "state:99999", "candle", "user-1")).toBeNull();
	});
});

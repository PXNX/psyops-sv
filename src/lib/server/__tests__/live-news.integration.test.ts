// What the wire says after the game changed, and who is told to look again.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { describeLiveEvent, type LiveEvent } from "#lib/config/game/live.config.js";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { recentHeadlines } from "../live/headlines";
import {
	reportBattleRound,
	reportBattleStarted,
	reportBillDecided,
	reportSanction,
	reportWarDeclared
} from "../live/news";
import { announceAction, pagesChangedBy } from "../live/page-changes";
import { battles, parliamentaryProposals, states, wars } from "../schema";
import { liveEvents } from "../schema-play";

const action = (pathname: string) => ({ pathname, action: "vote" });
const answer = (type: string) =>
	new Response(JSON.stringify({ type, status: 200 }), { headers: { "content-type": "application/json" } });

describe("world news", () => {
	let handle: MockDbHandle;
	const newest = async (): Promise<LiveEvent> => (await recentHeadlines(handle.db, 1))[0]!;
	const onTopic = (topic: string) => handle.db.select().from(liveEvents).where(eq(liveEvents.topic, topic));

	beforeAll(async () => {
		handle = await createMockDb();
	});
	afterAll(async () => {
		await handle?.close();
	});

	it("names the states in a war", async () => {
		const [war] = await handle.db.select().from(wars).limit(1);
		await reportWarDeclared(handle.db, war!.id, "user-1");
		const line = describeLiveEvent(await newest());
		expect(line?.text).toMatch(/^.+ declares war on .+$/);
		expect(line?.text).not.toContain("a rival");
		expect(line?.href).toBe(`/war/${war!.id}`);
	});

	it("names both sides of a sanction and tells the state it hits", async () => {
		const [from, target] = await handle.db.select().from(states).orderBy(states.id).limit(2);
		await reportSanction(handle.db, from!.id, target!.id, "user-1");
		expect(describeLiveEvent(await newest())?.text).toBe(`${from!.name} sanctions ${target!.name}`);
		expect(await onTopic(`at:/state/${target!.id}`)).toHaveLength(1);
	});

	it("follows a battle from the first shot to the last", async () => {
		const [battle] = await handle.db.select().from(battles).limit(1);
		await reportBattleStarted(handle.db, battle!.id, "user-1");
		expect(describeLiveEvent(await newest())?.text).toContain("Battle opens in");
		await reportBattleRound(handle.db, battle!.id, { roundNumber: 3, battleEnded: false, winner: null });
		expect(describeLiveEvent(await newest())?.text).toContain("Round 3");
		await reportBattleRound(handle.db, battle!.id, { roundNumber: 4, battleEnded: true, winner: "attacker" });
		expect(describeLiveEvent(await newest())?.text).toContain("wins the battle of");
		expect(await onTopic(`at:/battle/${battle!.id}`)).toHaveLength(3);
	});

	it("says how a vote went, and survives ids that don't exist", async () => {
		const [bill] = await handle.db.select().from(parliamentaryProposals).limit(1);
		if (bill) {
			await reportBillDecided(handle.db, bill.id, true);
			expect(describeLiveEvent(await newest())?.text).toContain("passes");
		}
		const before = await newest();
		await reportWarDeclared(handle.db, 999_999, null);
		await reportBattleStarted(handle.db, 999_999, null);
		expect((await newest()).id).toBe(before.id);
	});

	it("tells everyone on a page about an action, but only when it worked", async () => {
		await announceAction(handle.db, action("/state/1/parliament"), answer("failure"), "user-2");
		await announceAction(handle.db, action("/settings"), answer("success"), "user-2");
		expect((await onTopic("at:/state/1/parliament")).filter((event) => event.kind === "changed")).toHaveLength(0);
		await announceAction(handle.db, action("/state/1/parliament"), answer("success"), "user-2");
		for (const topic of ["at:/state/1/parliament", "at:/state/1"]) {
			expect((await onTopic(topic)).filter((event) => event.kind === "changed")).toHaveLength(1);
		}
	});

	it("knows the pages above an action, and never private ones", () => {
		expect(pagesChangedBy("/market/steel")).toEqual(["at:/market/steel", "at:/market"]);
		expect(pagesChangedBy("/state/1/parliament")).toEqual(["at:/state/1/parliament", "at:/state/1"]);
		expect(pagesChangedBy("/settings")).toEqual([]);
		expect(pagesChangedBy("/chat/user/user-2")).toEqual([]);
	});
});

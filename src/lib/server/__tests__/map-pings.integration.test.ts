// Pings on the allied map: only a state's own, and only until they fade.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { liveTopic, PING_LIFE_MS } from "#lib/config/index.js";
import { recentPings } from "../live/headlines";
import { publish } from "../live/publish";
import { createMockDb, type MockDbHandle } from "../mock-db";

describe("map pings", () => {
	let handle: MockDbHandle;
	beforeAll(async () => {
		handle = await createMockDb();
	});
	afterAll(async () => {
		await handle?.close();
	});

	it("shows a state its own fresh pings, newest first", async () => {
		const ping = (stateId: number, mark: string) =>
			publish(handle.db, {
				topic: liveTopic.allies(stateId),
				kind: "ping",
				actorId: "user-1",
				data: { mark, lng: 9, lat: 42, name: "Alice" }
			});
		await ping(1, "look");
		await ping(2, "danger");
		await ping(1, "attack");
		await publish(handle.db, { topic: liveTopic.allies(1), kind: "changed" });

		const marks = (await recentPings(handle.db, 1)).map((event) => event.data.mark);
		expect(marks).toEqual(["attack", "look"]);
		const later = new Date(Date.now() + PING_LIFE_MS + 60_000);
		expect(await recentPings(handle.db, 1, later)).toEqual([]);
	});
});

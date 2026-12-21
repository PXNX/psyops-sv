import { afterAll, describe, expect, test } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createWorld, polityMood, serializeWorld, stepDays } from "#lib/sim";
import { createMockDb } from "./mock-db";
import { states } from "./schema";
import { chronicleLinks, chronicleWorlds, stateMoods } from "./schema-chronicle";
import {
	chronicleForState,
	linkChronicleState,
	linkedWorldForState,
	listChronicleLinks,
	moodsForStates,
	refreshChronicleMoods,
	unlinkChronicleState
} from "./chronicle-bridge";

const handle = await createMockDb({ seed: false });

afterAll(async () => {
	await handle.close();
});

async function store(seed: string) {
	const [state] = await handle.db
		.insert(states)
		.values({ name: `Test State ${seed}` })
		.returning();
	const world = createWorld(seed);
	await handle.db.insert(chronicleWorlds).values({ seed, tick: world.tick, state: serializeWorld(world) });
	return { stateId: state!.id, world };
}

describe("chronicle bridge links", () => {
	test("a state links to a Chronicle polity and reads back with its world", async () => {
		const { stateId, world } = await store("bridge-link");
		const polityId = world.polities[0].id;
		const result = await linkChronicleState(handle.db, { stateId, worldSeed: "bridge-link", polityId });
		expect(result.ok).toBe(true);

		const links = await listChronicleLinks(handle.db);
		expect(links).toContainEqual({ stateId, worldSeed: "bridge-link", polityId, tick: world.tick });

		const linked = await linkedWorldForState(handle.db, stateId);
		expect(linked?.seed).toBe("bridge-link");
		expect(linked?.polityId).toBe(polityId);
		expect(linked?.world.polities.some((p) => p.id === polityId)).toBe(true);
	});

	test("re-linking a state moves it to another polity", async () => {
		const { stateId, world } = await store("bridge-relink");
		await linkChronicleState(handle.db, { stateId, worldSeed: "bridge-relink", polityId: world.polities[0].id });
		const again = await linkChronicleState(handle.db, {
			stateId,
			worldSeed: "bridge-relink",
			polityId: world.polities[1].id
		});
		expect(again.ok).toBe(true);
		const linked = await linkedWorldForState(handle.db, stateId);
		expect(linked?.polityId).toBe(world.polities[1].id);
		// Still one link per state.
		expect((await listChronicleLinks(handle.db)).filter((link) => link.stateId === stateId)).toHaveLength(1);
	});

	test("a Chronicle polity serves only one state", async () => {
		const { stateId, world } = await store("bridge-exclusive");
		const [other] = await handle.db.insert(states).values({ name: "Second State" }).returning();
		await linkChronicleState(handle.db, { stateId, worldSeed: "bridge-exclusive", polityId: world.polities[0].id });
		const clash = await linkChronicleState(handle.db, {
			stateId: other!.id,
			worldSeed: "bridge-exclusive",
			polityId: world.polities[0].id
		});
		expect(clash).toEqual({ ok: false, error: "That Chronicle polity already serves another state." });
		expect(await linkedWorldForState(handle.db, other!.id)).toBeNull();
	});

	test("unknown worlds, polities and states are refused", async () => {
		const { stateId, world } = await store("bridge-errors");
		expect(await linkChronicleState(handle.db, { stateId, worldSeed: "no-such-world", polityId: "pol1" })).toEqual({
			ok: false,
			error: "No Chronicle world with that seed."
		});
		expect(await linkChronicleState(handle.db, { stateId, worldSeed: "bridge-errors", polityId: "pol99" })).toEqual({
			ok: false,
			error: "That polity does not exist in the world."
		});
		expect(
			await linkChronicleState(handle.db, {
				stateId: 999_999,
				worldSeed: "bridge-errors",
				polityId: world.polities[0].id
			})
		).toEqual({
			ok: false,
			error: "No such state."
		});
	});

	test("unlinking is idempotent", async () => {
		const { stateId, world } = await store("bridge-unlink");
		await linkChronicleState(handle.db, { stateId, worldSeed: "bridge-unlink", polityId: world.polities[0].id });
		expect(await unlinkChronicleState(handle.db, stateId)).toBe(true);
		expect(await unlinkChronicleState(handle.db, stateId)).toBe(false);
		expect(await linkedWorldForState(handle.db, stateId)).toBeNull();
	});
});

describe("chronicle mood snapshots", () => {
	test("the refresh stores each linked state's mood and updates it in place", async () => {
		const { stateId, world } = await store("bridge-mood");
		const polityId = world.polities[0].id;
		await linkChronicleState(handle.db, { stateId, worldSeed: "bridge-mood", polityId });
		await refreshChronicleMoods(handle.db, new Date("2026-01-01T00:00:00Z"));

		const first = (await moodsForStates(handle.db, [stateId])).get(stateId)!;
		expect(first.mood).toBe(polityMood(world, polityId).score);
		expect(first.tick).toBe(world.tick);
		expect(first.factors.length).toBeGreaterThan(0);

		// The world moves; the next refresh replaces the row instead of adding one.
		stepDays(world, 30);
		await handle.db
			.update(chronicleWorlds)
			.set({ tick: world.tick, state: serializeWorld(world) })
			.where(eq(chronicleWorlds.seed, "bridge-mood"));
		await refreshChronicleMoods(handle.db, new Date("2026-01-02T00:00:00Z"));
		const rows = await handle.db.select().from(stateMoods).where(eq(stateMoods.stateId, stateId));
		expect(rows).toHaveLength(1);
		expect(rows[0]!.tick).toBe(world.tick);
	});

	test("a vanished polity is skipped and unlinking clears the mood", async () => {
		const { stateId, world } = await store("bridge-mood-skip");
		await linkChronicleState(handle.db, { stateId, worldSeed: "bridge-mood-skip", polityId: world.polities[0].id });
		await refreshChronicleMoods(handle.db);
		expect((await moodsForStates(handle.db, [stateId])).size).toBe(1);

		expect(await unlinkChronicleState(handle.db, stateId)).toBe(true);
		expect((await moodsForStates(handle.db, [stateId])).size).toBe(0);

		// A link whose polity no longer exists writes no mood.
		await handle.db.insert(chronicleLinks).values({ stateId, worldSeed: "bridge-mood-skip", polityId: "pol-gone" });
		const result = await refreshChronicleMoods(handle.db);
		expect(result.skipped).toBe(1);
		expect((await moodsForStates(handle.db, [stateId])).size).toBe(0);
	});

	test("the state view lists the linked polity's council with bots marked", async () => {
		const { stateId, world } = await store("bridge-view");
		const polity = world.polities[0];
		await linkChronicleState(handle.db, { stateId, worldSeed: "bridge-view", polityId: polity.id });
		const view = await chronicleForState(handle.db, stateId);
		expect(view?.polityName).toBe(polity.name);
		expect(view?.mood.score).toBe(polityMood(world, polity.id).score);
		const seats = world.players.filter((seat) => seat.alive && seat.polityId === polity.id);
		expect(view?.council).toHaveLength(seats.length);
		expect(view?.council.every((member) => member.kind === "bot")).toBe(true);
		expect(view?.council.every((member) => member.company)).toBe(true);
	});
});

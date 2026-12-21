import { afterAll, describe, expect, test } from "@rstest/core";
import { createWorld, serializeWorld } from "#lib/sim";
import { createMockDb } from "./mock-db";
import { states } from "./schema";
import { chronicleWorlds } from "./schema-chronicle";
import { linkChronicleState, linkedWorldForState, listChronicleLinks, unlinkChronicleState } from "./chronicle-bridge";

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

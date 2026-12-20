// Deleting a stored world removes it; deleting a missing seed is a no-op.
import { afterAll, describe, expect, it } from "@rstest/core";
import { createMockDb } from "../mock-db";
import { deleteWorld, getWorld, listWorlds, putWorld } from "../worlds";

const handle = await createMockDb({ seed: false });

afterAll(async () => {
	await handle.close();
});

describe("deleteWorld", () => {
	it("removes a stored world", async () => {
		await putWorld(handle.db, "delete-me", 3, JSON.stringify({ tick: 3 }));
		expect(await getWorld(handle.db, "delete-me")).not.toBeNull();

		expect(await deleteWorld(handle.db, "delete-me")).toBe(true);

		expect(await getWorld(handle.db, "delete-me")).toBeNull();
		expect((await listWorlds(handle.db)).map((w) => w.seed)).not.toContain("delete-me");
	});

	it("is a no-op for a seed that was never stored", async () => {
		expect(await deleteWorld(handle.db, "never-stored")).toBe(false);
		expect(await getWorld(handle.db, "never-stored")).toBeNull();
	});
});

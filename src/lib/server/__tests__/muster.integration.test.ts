// The daily roll of a party: who may sign, when it is complete, who is paid.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { eq, inArray } from "drizzle-orm";
import { musterGoal } from "#lib/config/index.js";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { partyMembers, politicalParties } from "../schema";
import { commanderProgress } from "../schema-play";
import { answerMuster, MusterError, musterView } from "../services/muster";

const PLAYERS = ["user-1", "user-2", "user-3", "user-4", "user-5"];
const DAY = 86_400_000;
const T0 = new Date("2031-03-01T09:00:00Z");
const noLogo = async () => null;

describe("muster", () => {
	let handle: MockDbHandle;
	let group: { kind: "party"; id: number };
	const view = (accountId: string, now = T0) => musterView(handle.db, group, accountId, noLogo, now);
	const xp = async (id: string) =>
		(await handle.db.select().from(commanderProgress).where(eq(commanderProgress.accountId, id)))[0]?.xp ?? 0;

	beforeAll(async () => {
		handle = await createMockDb();
		const [party] = await handle.db.select().from(politicalParties).limit(1);
		group = { kind: "party", id: party!.id };
		await handle.db.delete(partyMembers).where(inArray(partyMembers.userId, PLAYERS));
		await handle.db.delete(partyMembers).where(eq(partyMembers.partyId, group.id));
		await handle.db.insert(partyMembers).values(PLAYERS.slice(0, 4).map((userId) => ({ userId, partyId: group.id })));
	});
	afterAll(async () => {
		await handle?.close();
	});

	it("pays everyone present once, when enough have come", async () => {
		expect(musterGoal(4)).toBe(2);
		expect(await view("user-1")).toMatchObject({ members: 4, goal: 2, present: 0, member: true, complete: false });
		await answerMuster(handle.db, group, "user-1", T0);
		await answerMuster(handle.db, group, "user-1", T0);
		expect(await view("user-1")).toMatchObject({ present: 1, mine: true, complete: false, streak: 0 });
		expect(await xp("user-1")).toBe(5);

		await Promise.all(["user-2", "user-3"].map((id) => answerMuster(handle.db, group, id, T0)));
		expect(await view("user-4")).toMatchObject({ present: 3, mine: false, complete: true, streak: 1 });
		expect(await Promise.all(["user-1", "user-2", "user-3"].map(xp))).toEqual([20, 20, 20]);
	});

	it("turns strangers away", async () => {
		expect((await view("user-5")).member).toBe(false);
		await expect(answerMuster(handle.db, group, "user-5", T0)).rejects.toThrow(MusterError);
	});

	it("starts afresh the next day and keeps the run going", async () => {
		const next = new Date(T0.getTime() + DAY);
		expect(await view("user-1", next)).toMatchObject({ present: 0, mine: false, complete: false, streak: 1 });
		for (const id of ["user-1", "user-4"]) await answerMuster(handle.db, group, id, next);
		expect(await view("user-1", next)).toMatchObject({ complete: true, streak: 2 });
	});

	it("knows the members of every kind of group", async () => {
		for (const kind of ["bloc", "state", "region", "company"] as const) {
			const seen = await musterView(handle.db, { kind, id: 1 }, "user-1", noLogo, T0);
			expect(seen.members, kind).toBeGreaterThan(0);
			expect(seen.goal, kind).toBeLessThanOrEqual(seen.members);
		}
	});
});

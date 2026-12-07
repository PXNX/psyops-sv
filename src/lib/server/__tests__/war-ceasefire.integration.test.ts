// Ceasefire offers against a real (in-memory) Postgres: who may offer and
// answer, the one-at-a-time rule, the decline cooldown, expiry, withdrawal and
// the white peace that accepting ends the war with.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { presidents, states, warCeasefires, wars } from "../schema";
import {
	DiplomacyError,
	answerCeasefire,
	proposeCeasefire,
	withdrawCeasefire
} from "../services/military/war-diplomacy.service";

let handle: MockDbHandle;
let state1: number;
let state2: number;
let state3: number;
const alice = "user-1"; // president of state1
const bob = "user-3"; // president of state2

beforeAll(async () => {
	handle = await createMockDb();
	const rows = await handle.db.select().from(presidents);
	state1 = rows.find((r) => r.userId === alice)!.stateId;
	state2 = rows.find((r) => r.userId === bob)!.stateId;
	const all = await handle.db.select({ id: states.id }).from(states);
	state3 = all.find((s) => s.id !== state1 && s.id !== state2)?.id ?? state1;
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

beforeEach(async () => {
	await handle.db.delete(warCeasefires);
	await handle.db.delete(wars);
});

async function makeWar(attackerId = state1, defenderId = state2) {
	const [war] = await handle.db
		.insert(wars)
		.values({ attackerId, defenderId, declaredBy: alice, status: "active" })
		.returning();
	return war!;
}

describe("ceasefire offers", () => {
	it("offers to the other side, one at a time", async () => {
		const war = await makeWar();
		const { proposal, counterpartUserId } = await proposeCeasefire(handle.db, alice, war.id, "Let us stop this.");
		expect(proposal.status).toBe("pending");
		expect(proposal.proposedByStateId).toBe(state1);
		expect(proposal.targetStateId).toBe(state2);
		expect(proposal.message).toBe("Let us stop this.");
		expect(counterpartUserId).toBe(bob);
		expect(proposal.expiresAt.getTime()).toBeGreaterThan(Date.now());

		await expect(proposeCeasefire(handle.db, bob, war.id, null)).rejects.toBeInstanceOf(DiplomacyError);
	});

	it("trims the statement and refuses non-presidents or bystanders", async () => {
		const war = await makeWar();
		const { proposal } = await proposeCeasefire(handle.db, alice, war.id, `  ${"x".repeat(600)}  `);
		expect(proposal.message!.length).toBe(400);

		await handle.db.delete(warCeasefires);
		// user-2 is a governor, not a president.
		await expect(proposeCeasefire(handle.db, "user-2", war.id, null)).rejects.toBeInstanceOf(DiplomacyError);
		const other = await makeWar(state3, state2);
		await expect(proposeCeasefire(handle.db, alice, other.id, null)).rejects.toBeInstanceOf(DiplomacyError);
	});

	it("accepting ends the war in a negotiated ceasefire", async () => {
		const war = await makeWar();
		const { proposal } = await proposeCeasefire(handle.db, alice, war.id, null);
		const answer = await answerCeasefire(handle.db, bob, proposal.id, true);
		expect(answer.accepted).toBe(true);
		expect(answer.proposal.status).toBe("accepted");
		expect(answer.counterpartUserId).toBe(alice);

		const [fresh] = await handle.db.select().from(wars).where(eq(wars.id, war.id));
		expect(fresh!.status).toBe("ended");
		expect(fresh!.endedReason).toBe("ceasefire");
		expect(fresh!.endedAt).not.toBeNull();
		await expect(answerCeasefire(handle.db, bob, proposal.id, true)).rejects.toBeInstanceOf(DiplomacyError);
	});

	it("declining keeps the war going and starts a cooldown", async () => {
		const war = await makeWar();
		const { proposal } = await proposeCeasefire(handle.db, alice, war.id, null);
		const answer = await answerCeasefire(handle.db, bob, proposal.id, false);
		expect(answer.accepted).toBe(false);
		expect(answer.proposal.status).toBe("declined");
		const [fresh] = await handle.db.select().from(wars).where(eq(wars.id, war.id));
		expect(fresh!.status).toBe("active");

		await expect(proposeCeasefire(handle.db, alice, war.id, null)).rejects.toBeInstanceOf(DiplomacyError);
		await handle.db
			.update(warCeasefires)
			.set({ respondedAt: new Date(Date.now() - 13 * 3_600_000) })
			.where(eq(warCeasefires.id, proposal.id));
		const retry = await proposeCeasefire(handle.db, alice, war.id, null);
		expect(retry.proposal.status).toBe("pending");
	});

	it("only the target president answers and only the proposer withdraws", async () => {
		const war = await makeWar();
		const { proposal } = await proposeCeasefire(handle.db, alice, war.id, null);
		await expect(answerCeasefire(handle.db, alice, proposal.id, true)).rejects.toBeInstanceOf(DiplomacyError);
		await expect(withdrawCeasefire(handle.db, bob, proposal.id)).rejects.toBeInstanceOf(DiplomacyError);
		const withdrawn = await withdrawCeasefire(handle.db, alice, proposal.id);
		expect(withdrawn.status).toBe("withdrawn");
		await expect(answerCeasefire(handle.db, bob, proposal.id, true)).rejects.toBeInstanceOf(DiplomacyError);
	});

	it("expires a stale offer and lets either side offer again", async () => {
		const war = await makeWar();
		const { proposal } = await proposeCeasefire(handle.db, alice, war.id, null);
		await handle.db
			.update(warCeasefires)
			.set({ expiresAt: new Date(Date.now() - 1000) })
			.where(eq(warCeasefires.id, proposal.id));
		await expect(answerCeasefire(handle.db, bob, proposal.id, true)).rejects.toBeInstanceOf(DiplomacyError);
		const [stale] = await handle.db.select().from(warCeasefires).where(eq(warCeasefires.id, proposal.id));
		expect(stale!.status).toBe("expired");
		const retry = await proposeCeasefire(handle.db, bob, war.id, null);
		expect(retry.proposal.targetStateId).toBe(state1);
	});
});

// Commander decorations against a real (in-memory) Postgres: idempotent
// automatic awards, battle outcome rules, grave wounds, and the authority /
// cooldown / persistence of a personal commendation.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { battles, commanderMedals, commanders, states } from "../schema";
import {
	CommanderError,
	awardBattleOutcomeMedals,
	awardCommanderMedal,
	commendCommander,
	woundCommander
} from "../services/military/commanders";
import { COMMANDER_MEDALS, COMMANDER_MEDAL_RULES } from "#lib/config/index.js";

let handle: MockDbHandle;
let freedonia: number;
let sylvania: number;
let battle: { id: number; warId: number; regionId: number };
let seq = 0;

beforeAll(async () => {
	handle = await createMockDb();
	const rows = await handle.db.select().from(states);
	freedonia = rows.find((s) => s.name === "Republic of Freedonia")!.id;
	sylvania = rows.find((s) => s.name === "Empire of Sylvania")!.id;
	const [first] = await handle.db
		.select({ id: battles.id, warId: battles.warId, regionId: battles.regionId })
		.from(battles)
		.orderBy(battles.id)
		.limit(1);
	battle = first!;
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

beforeEach(async () => {
	await handle.db.delete(commanderMedals);
});

async function makeCommander(overrides: Partial<typeof commanders.$inferInsert> = {}) {
	seq++;
	const [row] = await handle.db
		.insert(commanders)
		.values({
			stateId: freedonia,
			ownerId: "user-1",
			name: `Test Commander ${seq}`,
			...overrides
		})
		.returning();
	return row!;
}

async function medalsOf(commanderId: number) {
	return handle.db.select().from(commanderMedals).where(eq(commanderMedals.commanderId, commanderId));
}

describe("automatic awards", () => {
	it("mints a medal once per event and grants its XP once", async () => {
		const officer = await makeCommander({ experience: 0 });
		const award = {
			commanderId: officer.id,
			medal: "covert" as const,
			citation: "Ran a raid behind the lines.",
			eventKey: "mission:unit-1:1000",
			missionRef: "mission:sabotage:unit:1"
		};
		expect(await awardCommanderMedal(handle.db, award)).toBe(true);
		expect(await awardCommanderMedal(handle.db, award)).toBe(false);
		const rows = await medalsOf(officer.id);
		expect(rows).toHaveLength(1);
		expect(rows[0]!.missionRef).toBe("mission:sabotage:unit:1");
		const [after] = await handle.db.select().from(commanders).where(eq(commanders.id, officer.id));
		expect(after!.experience).toBe(COMMANDER_MEDALS.covert.xp);
	});

	it("gives the Wound Badge for a grave wound, but never twice", async () => {
		const officer = await makeCommander({ health: 40 });
		await woundCommander(handle.db, officer.id, 25);
		const rows = await medalsOf(officer.id);
		expect(rows.map((m) => m.medal)).toEqual(["valor"]);
		await woundCommander(handle.db, officer.id, 10);
		expect(await medalsOf(officer.id)).toHaveLength(1);
	});

	it("decorates battle winners and a long-beaten defender, idempotently", async () => {
		const winner = await makeCommander();
		const loser = await makeCommander();
		const input = {
			battleId: battle.id,
			warId: battle.warId,
			regionId: battle.regionId,
			rounds: COMMANDER_MEDAL_RULES.steadfastRounds + 1,
			winner: "attacker" as const,
			attackerCommanderIds: [winner.id],
			defenderCommanderIds: [loser.id]
		};
		const first = await awardBattleOutcomeMedals(handle.db, input);
		expect(first.awarded).toBe(2);
		expect((await medalsOf(winner.id)).map((m) => m.medal)).toEqual(["victory"]);
		const shield = await medalsOf(loser.id);
		expect(shield.map((m) => m.medal)).toEqual(["steadfast"]);
		expect(shield[0]!.battleId).toBe(battle.id);
		expect(shield[0]!.warId).toBe(battle.warId);
		expect(shield[0]!.citation).toContain("Held the line");
		// The same battle cannot mint the same decorations again.
		expect((await awardBattleOutcomeMedals(handle.db, input)).awarded).toBe(0);
	});

	it("adds the Laurel of Command on the fifth victory", async () => {
		const officer = await makeCommander();
		for (let i = 1; i <= 4; i++) {
			await awardCommanderMedal(handle.db, {
				commanderId: officer.id,
				medal: "victory",
				citation: `Victory ${i}.`,
				eventKey: `seed-battle:${i}:victory`
			});
		}
		await awardBattleOutcomeMedals(handle.db, {
			battleId: battle.id,
			warId: battle.warId,
			regionId: battle.regionId,
			rounds: 1,
			winner: "defender",
			attackerCommanderIds: [],
			defenderCommanderIds: [officer.id]
		});
		const medals = (await medalsOf(officer.id)).map((m) => m.medal);
		expect(medals.filter((m) => m === "victory")).toHaveLength(5);
		expect(medals).toContain("laurel");
	});
});

describe("personal commendation", () => {
	const citation = "Held the eastern line through the winter offensive.";

	it("needs the president or defence minister of the commander's state", async () => {
		const officer = await makeCommander();
		await expect(commendCommander(handle.db, "user-2", { commanderId: officer.id, citation })).rejects.toBeInstanceOf(
			CommanderError
		);
		const foreign = await makeCommander({ stateId: sylvania, ownerId: "user-3" });
		await expect(commendCommander(handle.db, "user-1", { commanderId: foreign.id, citation })).rejects.toBeInstanceOf(
			CommanderError
		);
	});

	it("records the decoration, its citation and the awarding president", async () => {
		const officer = await makeCommander({ experience: 0 });
		const result = await commendCommander(handle.db, "user-1", { commanderId: officer.id, citation });
		expect(result.medal).toBe("commendation");
		const rows = await medalsOf(officer.id);
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({ citation, awardedBy: "user-1", stateId: freedonia });
		const [after] = await handle.db.select().from(commanders).where(eq(commanders.id, officer.id));
		expect(after!.experience).toBe(COMMANDER_MEDALS.commendation.xp);
	});

	it("holds one commendation per commander per week", async () => {
		const officer = await makeCommander();
		const day = 24 * 3_600_000;
		const start = new Date();
		await commendCommander(handle.db, "user-1", { commanderId: officer.id, citation, now: start });
		await expect(
			commendCommander(handle.db, "user-1", {
				commanderId: officer.id,
				citation,
				now: new Date(start.getTime() + 2 * day)
			})
		).rejects.toThrow("again in 5 days");
		await commendCommander(handle.db, "user-1", {
			commanderId: officer.id,
			citation,
			now: new Date(start.getTime() + 8 * day)
		});
		expect(await medalsOf(officer.id)).toHaveLength(2);
	});

	it("rejects a citation that is too short", async () => {
		const officer = await makeCommander();
		await expect(
			commendCommander(handle.db, "user-1", { commanderId: officer.id, citation: "good job" })
		).rejects.toBeInstanceOf(CommanderError);
	});
});

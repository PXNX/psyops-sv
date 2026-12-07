// Formation templates against a real (in-memory) Postgres: authority, kind
// rules, filling from the reserve, replacing a composition and duplication.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@rstest/core";
import { eq } from "drizzle-orm";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { commanders, formationTemplates, militaryUnits, regions, stateTreasury, unitGroups } from "../schema";
import {
	CommanderError,
	applyFormationTemplate,
	createFormationTemplate,
	deleteFormationTemplate,
	duplicateUnitGroup,
	loadFormationTemplates
} from "../services/military/commanders";

let handle: MockDbHandle;
let freedonia: number;
let sylvania: number;
let regionId: number;
let seq = 0;
const alice = "user-1"; // president of Freedonia
const bob = "user-2"; // governor, no command authority
const sylvanPresident = "user-3"; // president of Sylvania

beforeAll(async () => {
	handle = await createMockDb();
	const states = await handle.db.select().from(stateTreasury);
	freedonia = Math.min(...states.map((s) => s.stateId));
	sylvania = states.map((s) => s.stateId).sort((a, b) => a - b)[1]!;
	const [region] = await handle.db
		.insert(regions)
		.values({ latitude: "45.0", longitude: "10.0", stateId: freedonia, terrain: "plains" })
		.returning();
	regionId = region!.id;
}, 900_000);

afterAll(async () => {
	await handle?.close();
});

beforeEach(async () => {
	await handle.db.delete(formationTemplates);
	await handle.db.delete(militaryUnits);
	await handle.db.delete(unitGroups);
});

async function unit(
	unitType: (typeof militaryUnits.$inferInsert)["unitType"],
	extra: Partial<typeof militaryUnits.$inferInsert> = {},
	ownerId = alice,
	stateId = freedonia
) {
	const [row] = await handle.db
		.insert(militaryUnits)
		.values({
			name: `${unitType} ${++seq}`,
			ownerId,
			stateId,
			regionId,
			unitType,
			isTraining: false,
			health: 100,
			organization: 100,
			supplyLevel: 100,
			fuel: 100,
			...extra
		})
		.returning();
	return row!;
}

async function group(
	kind: "division" | "airgroup",
	name: string,
	extra: Partial<typeof unitGroups.$inferInsert> = {},
	ownerId = alice,
	stateId = freedonia
) {
	const [row] = await handle.db
		.insert(unitGroups)
		.values({ stateId, ownerId, kind, name, ...extra })
		.returning();
	return row!;
}

async function template(
	kind: "division" | "airgroup",
	composition: Record<string, number>,
	name = "Test template",
	userId = alice
) {
	return createFormationTemplate(handle.db, userId, { kind, name, composition });
}

describe("createFormationTemplate", () => {
	it("stores a state-owned template with a cleaned composition", async () => {
		const row = await template("division", { infantry: 2, armor: 1, artillery: 0 });
		expect(row.stateId).toBe(freedonia);
		expect(row.ownerId).toBe(alice);
		expect(row.kind).toBe("division");
		expect(row.composition).toEqual({ infantry: 2, armor: 1 });

		const loaded = await loadFormationTemplates(handle.db, freedonia);
		expect(loaded.map((t) => t.id)).toContain(row.id);

		const otherState = await loadFormationTemplates(handle.db, sylvania);
		expect(otherState.map((t) => t.id)).not.toContain(row.id);
	});

	it("only lets the state's leadership create templates", async () => {
		await expect(template("division", { infantry: 1 }, "Bob's", bob)).rejects.toBeInstanceOf(CommanderError);
	});

	it("rejects units of the wrong kind", async () => {
		await expect(template("division", { fighter_squadron: 1 })).rejects.toThrow(/cannot join a division/);
		await expect(template("airgroup", { infantry: 1 })).rejects.toThrow(/cannot join an airgroup/);
	});

	it("rejects empty and oversized compositions", async () => {
		await expect(template("division", {})).rejects.toThrow(/at least one unit/);
		await expect(template("division", { infantry: 51 })).rejects.toThrow(/at most 50/);
	});

	it("rejects a nameless template", async () => {
		await expect(template("division", { infantry: 1 }, "  ")).rejects.toThrow(/name/);
	});
});

describe("applyFormationTemplate", () => {
	it("fills a formation from the reserve up to the template", async () => {
		const target = await group("division", "1st Division");
		const existing = await unit("infantry", { groupId: target.id });
		const reserveInfantry = await unit("infantry");
		const reserveArmor = await unit("armor");
		await unit("fighter_squadron"); // wrong domain: never pulled into a division
		await unit("infantry", { isTraining: true }); // not ready
		const tpl = await template("division", { infantry: 2, armor: 1 });

		const result = await applyFormationTemplate(handle.db, alice, tpl.id, target.id, "fill");
		expect(result.assigned).toBe(2);
		expect(result.missing).toEqual({});

		const members = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.groupId, target.id));
		expect(members.map((u) => u.id).sort()).toEqual([existing.id, reserveInfantry.id, reserveArmor.id].sort());
	});

	it("reports what the reserve cannot supply", async () => {
		const target = await group("division", "1st Division");
		await unit("infantry");
		const tpl = await template("division", { infantry: 2, armor: 1 });
		const result = await applyFormationTemplate(handle.db, alice, tpl.id, target.id, "fill");
		expect(result.assigned).toBe(1);
		expect(result.missing).toEqual({ infantry: 1, armor: 1 });
	});

	it("replace detaches surplus units and stamps the template", async () => {
		const target = await group("division", "1st Division");
		const keep = await unit("infantry", { groupId: target.id });
		const surplusA = await unit("infantry", { groupId: target.id });
		const surplusB = await unit("artillery", { groupId: target.id });
		const reserveArmor = await unit("armor");
		const tpl = await template("division", { infantry: 1, armor: 1 });

		const result = await applyFormationTemplate(handle.db, alice, tpl.id, target.id, "replace");
		expect(result.assigned).toBe(1);

		const members = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.groupId, target.id));
		expect(members.map((u) => u.id).sort()).toEqual([keep.id, reserveArmor.id].sort());

		for (const id of [surplusA.id, surplusB.id]) {
			const [row] = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, id));
			expect(row!.groupId).toBeNull();
		}
	});

	it("will not cross kinds", async () => {
		const division = await group("division", "1st Division");
		const wingTemplate = await template("airgroup", { fighterjet: 1 });
		await expect(applyFormationTemplate(handle.db, alice, wingTemplate.id, division.id)).rejects.toThrow(
			/another kind/
		);
	});

	it("will not apply another state's template", async () => {
		const target = await group("division", "1st Division");
		const foreign = await template("division", { infantry: 1 }, "Sylvan", sylvanPresident);
		await expect(applyFormationTemplate(handle.db, alice, foreign.id, target.id)).rejects.toThrow(/not yours/);
	});

	it("requires command authority", async () => {
		const target = await group("division", "1st Division");
		const tpl = await template("division", { infantry: 1 });
		await expect(applyFormationTemplate(handle.db, bob, tpl.id, target.id)).rejects.toBeInstanceOf(CommanderError);
	});

	it("refuses a formation holding someone else's units", async () => {
		const target = await group("division", "Mixed");
		await unit("infantry", { groupId: target.id }, "user-5");
		const tpl = await template("division", { infantry: 1 });
		await expect(applyFormationTemplate(handle.db, alice, tpl.id, target.id)).rejects.toThrow(/not yours/);
	});
});

describe("deleteFormationTemplate", () => {
	it("deletes a template of the own state", async () => {
		const tpl = await template("division", { infantry: 1 });
		await deleteFormationTemplate(handle.db, alice, tpl.id);
		const rows = await handle.db.select().from(formationTemplates).where(eq(formationTemplates.id, tpl.id));
		expect(rows).toHaveLength(0);
	});

	it("refuses another state's template", async () => {
		const tpl = await template("division", { infantry: 1 }, "Sylvan", sylvanPresident);
		await expect(deleteFormationTemplate(handle.db, alice, tpl.id)).rejects.toThrow(/not yours/);
	});

	it("refuses a non-leader", async () => {
		const tpl = await template("division", { infantry: 1 });
		await expect(deleteFormationTemplate(handle.db, bob, tpl.id)).rejects.toBeInstanceOf(CommanderError);
	});
});

describe("duplicateUnitGroup", () => {
	it("clones the shell and leaves the units in the original", async () => {
		const [officer] = await handle.db
			.insert(commanders)
			.values({ stateId: freedonia, ownerId: alice, name: "Gen. Test" })
			.returning();
		const source = await group("division", "1st Division", { commanderId: officer!.id });
		const member = await unit("infantry", { groupId: source.id });

		const copy = await duplicateUnitGroup(handle.db, alice, source.id);
		expect(copy.id).not.toBe(source.id);
		expect(copy.kind).toBe("division");
		expect(copy.commanderId).toBe(officer!.id);
		expect(copy.name).toContain("(copy)");

		const [original] = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.id, member.id));
		expect(original!.groupId).toBe(source.id);
		const copiedMembers = await handle.db.select().from(militaryUnits).where(eq(militaryUnits.groupId, copy.id));
		expect(copiedMembers).toHaveLength(0);
	});

	it("requires command authority", async () => {
		const source = await group("division", "1st Division");
		await expect(duplicateUnitGroup(handle.db, bob, source.id)).rejects.toBeInstanceOf(CommanderError);
	});
});

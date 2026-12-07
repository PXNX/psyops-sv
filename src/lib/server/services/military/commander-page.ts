// src/lib/server/services/military/commander-page.ts
// Form actions and page data for the officer academy and unit groups.
import { fail } from "@sveltejs/kit";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "#lib/server/db.js";
import { commanders, commanderTrainings, militaryUnits } from "#lib/server/schema.js";
import { navalAuthority } from "./naval.js";
import { loadUnitGroups } from "./commanders.js";
import {
	applyFormationTemplate,
	assignAirSector,
	assignAirSupport,
	assignCommander,
	CommanderError,
	createFormationTemplate,
	deleteFormationTemplate,
	disbandUnitGroup,
	duplicateUnitGroup,
	formUnitGroup,
	loadFormationTemplates,
	resolveCommanderTrainings,
	setUnitGroup,
	startCommanderTraining
} from "./commanders.js";

function message(err: unknown) {
	return err instanceof CommanderError || err instanceof Error ? err.message : "Something went wrong.";
}

export const commanderActions: import("@sveltejs/kit").Actions = {
	startTraining: async ({ locals }) => {
		try {
			await resolveCommanderTrainings(db);
			await startCommanderTraining(db, locals.account!.id);
			return { success: true, message: "Officer academy course started — 24 hours to graduation." };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	formUnitGroup: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			const group = await formUnitGroup(db, locals.account!.id, {
				kind: String(f.get("kind")) === "division" ? "division" : "airgroup",
				name: String(f.get("name") ?? ""),
				unitIds: f.getAll("unitIds").map(Number),
				commanderId: String(f.get("commanderId") ?? "") ? Number(f.get("commanderId")) : null
			});
			return { success: true, message: `${group.name} formed.` };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	setUnitGroup: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			const raw = String(f.get("groupId") ?? "");
			await setUnitGroup(db, locals.account!.id, f.getAll("unitIds").map(Number), raw ? Number(raw) : null);
			return { success: true, message: "Units reassigned." };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	disbandUnitGroup: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			await disbandUnitGroup(db, locals.account!.id, Number(f.get("groupId")));
			return { success: true, message: "Group disbanded." };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	assignAirSupport: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			const raw = String(f.get("divisionId") ?? "");
			await assignAirSupport(db, locals.account!.id, Number(f.get("wingId")), raw ? Number(raw) : null);
			return {
				success: true,
				message: raw ? "Air wing now supports the division." : "Air wing released from its division."
			};
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	assignAirSector: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			const raw = String(f.get("sectorId") ?? "");
			const result = await assignAirSector(db, locals.account!.id, Number(f.get("wingId")), raw || null);
			return {
				success: true,
				message: result.sectorId ? `Air wing assigned to ${result.sectorId}.` : "Air wing released from its sector."
			};
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	assignCommander: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			const raw = String(f.get("commanderId") ?? "");
			await assignCommander(db, locals.account!.id, {
				kind: String(f.get("kind")) as "fleet" | "airgroup" | "division",
				id: Number(f.get("id")),
				commanderId: raw ? Number(raw) : null
			});
			return { success: true, message: "Commander assigned." };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	saveFormationTemplate: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			let composition: Record<string, number> = {};
			try {
				const parsed = JSON.parse(String(f.get("composition") ?? "{}"));
				if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) composition = parsed;
			} catch {
				composition = {};
			}
			const template = await createFormationTemplate(db, locals.account!.id, {
				kind: String(f.get("kind")) === "airgroup" ? "airgroup" : "division",
				name: String(f.get("name") ?? ""),
				composition
			});
			return { success: true, message: `${template.name} saved.` };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	applyFormationTemplate: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			const mode = String(f.get("mode")) === "replace" ? "replace" : "fill";
			const result = await applyFormationTemplate(
				db,
				locals.account!.id,
				Number(f.get("templateId")),
				Number(f.get("groupId")),
				mode
			);
			const missing = Object.values(result.missing).reduce((sum, n) => sum + n, 0);
			return {
				success: true,
				message: `${result.assigned} unit${result.assigned === 1 ? "" : "s"} assigned to ${result.group.name}${
					missing ? `; ${missing} still missing from the reserve` : ""
				}.`
			};
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	deleteFormationTemplate: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			await deleteFormationTemplate(db, locals.account!.id, Number(f.get("templateId")));
			return { success: true, message: "Template deleted." };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	duplicateUnitGroup: async ({ request, locals }) => {
		const f = await request.formData();
		try {
			const copy = await duplicateUnitGroup(db, locals.account!.id, Number(f.get("groupId")));
			return { success: true, message: `${copy.name} formed.` };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	}
};

/** Commanders, pending courses and groups for one account/state. */
export async function commanderPageLoad(userId: string) {
	await resolveCommanderTrainings(db);
	const stateId = (await navalAuthority(db, userId).catch(() => null))?.stateId;
	const [officers, trainings] = await Promise.all([
		stateId
			? db.select().from(commanders).where(eq(commanders.stateId, stateId)).orderBy(commanders.id)
			: Promise.resolve([]),
		db
			.select()
			.from(commanderTrainings)
			.where(and(eq(commanderTrainings.ownerId, userId), isNull(commanderTrainings.completedAt)))
			.orderBy(commanderTrainings.completesAt)
	]);
	const groups = stateId ? await loadUnitGroups(db, stateId) : [];
	const formationTemplates = stateId ? await loadFormationTemplates(db, stateId) : [];
	const units = await db.select().from(militaryUnits).where(eq(militaryUnits.ownerId, userId));
	return { officers, trainings, groups, units: units.map((u) => ({ ...u })), formationTemplates };
}

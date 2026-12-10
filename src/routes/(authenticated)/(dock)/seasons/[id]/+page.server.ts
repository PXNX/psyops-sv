// src/routes/(authenticated)/(dock)/seasons/[id]/+page.server.ts
// One scenario's singleplayer skirmish: pick a side, then move and fight on
// its own hex map. The run lives in scenario_runs as a JSON snapshot so the
// main world's tables are never touched.
import { error, fail } from "@sveltejs/kit";
import { and, eq } from "drizzle-orm";
import { db } from "#lib/server/db.js";
import { scenarioRuns } from "#lib/server/schema.js";
import {
	SCENARIO_SEASONS,
	applyScenarioAttack,
	applyScenarioMove,
	scenarioAiTurn,
	scenarioBattleFor,
	scenarioDifficulty,
	scenarioSide,
	startScenarioRun,
	type ScenarioRunState
} from "#lib/config/index.js";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, locals }) => {
	const battle = scenarioBattleFor(params.id);
	if (!battle) error(404, "Scenario not found");
	const season = SCENARIO_SEASONS.find((s) => s.id === params.id) ?? null;
	const account = locals.account!;
	const [run] = await db
		.select()
		.from(scenarioRuns)
		.where(and(eq(scenarioRuns.userId, account.id), eq(scenarioRuns.seasonId, params.id)))
		.limit(1);
	return { battle, season, run: run ?? null };
};

/** Load the player's run for this scenario, if any. */
async function currentRun(userId: string, seasonId: string) {
	const [row] = await db
		.select()
		.from(scenarioRuns)
		.where(and(eq(scenarioRuns.userId, userId), eq(scenarioRuns.seasonId, seasonId)))
		.limit(1);
	return row ?? null;
}

async function saveRun(id: number, state: ScenarioRunState) {
	await db.update(scenarioRuns).set({ state, updatedAt: new Date() }).where(eq(scenarioRuns.id, id));
}

export const actions: Actions = {
	start: async ({ params, request, locals }) => {
		const battle = scenarioBattleFor(params.id);
		if (!battle) return fail(404, { error: "Scenario not found" });
		const account = locals.account!;
		const form = await request.formData();
		const side = String(form.get("side") ?? "");
		if (!scenarioSide(battle, side)) return fail(400, { error: "Pick a side first." });
		const difficulty = scenarioDifficulty(String(form.get("difficulty") ?? "")).id;
		const state = startScenarioRun(battle, side, difficulty);
		await db
			.insert(scenarioRuns)
			.values({ userId: account.id, seasonId: params.id, sideId: side, state })
			.onConflictDoUpdate({
				target: [scenarioRuns.userId, scenarioRuns.seasonId],
				set: { sideId: side, state, updatedAt: new Date() }
			});
		return { started: true };
	},

	command: async ({ params, request, locals }) => {
		const battle = scenarioBattleFor(params.id);
		if (!battle) return fail(404, { error: "Scenario not found" });
		const account = locals.account!;
		const run = await currentRun(account.id, params.id);
		if (!run) return fail(400, { error: "Start a scenario first." });
		const form = await request.formData();
		const command = String(form.get("command") ?? "");

		if (command === "resign") {
			await db.delete(scenarioRuns).where(eq(scenarioRuns.id, run.id));
			return { resigned: true };
		}

		let state = run.state;
		if (state.outcome !== "playing") return fail(400, { error: "This run is over - start a new one." });

		if (command === "end") {
			state = scenarioAiTurn(battle, state);
		} else if (command === "move" || command === "attack") {
			const unitId = String(form.get("unitId") ?? "");
			const result =
				command === "move"
					? applyScenarioMove(battle, state, unitId, Number(form.get("q")), Number(form.get("r")))
					: applyScenarioAttack(battle, state, unitId, String(form.get("targetId") ?? ""));
			if (result.error) return fail(400, { error: result.error });
			state = result.state;
		} else {
			return fail(400, { error: "Unknown command." });
		}

		await saveRun(run.id, state);
		return { ok: true };
	}
};

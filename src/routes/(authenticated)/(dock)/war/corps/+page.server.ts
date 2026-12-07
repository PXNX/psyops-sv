// src/routes/(authenticated)/(dock)/war/corps/+page.server.ts
// The state's officer corps: every commander with their level, traits, wounds
// and post, the academy queue, and the posting/assignment actions.
import { fail } from "@sveltejs/kit";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import { commanderMedals, commanderTrainings, fleets, states } from "#lib/server/schema.js";
import {
	assignCommander,
	CommanderError,
	commendCommander,
	loadCommanders,
	loadUnitGroups,
	resolveCommanderTrainings,
	startCommanderTraining
} from "#lib/server/services/military/commanders.js";
import { navalAuthority } from "#lib/server/services/military/naval.js";
import { viewerSide } from "#lib/server/services/military/recon.js";
import {
	ACADEMY,
	COMMANDER_MEDALS,
	COMMANDER_MEDAL_RULES,
	COMMANDER_TRAITS,
	commanderProgress,
	commanderPromotion,
	corpsSummary,
	type CommanderTraitId
} from "#lib/config/index.js";

function message(err: unknown) {
	return err instanceof CommanderError || err instanceof Error ? err.message : "Something went wrong.";
}

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;
	// Graduates due academy courses first, so the roster is never stale.
	await resolveCommanderTrainings(db);
	const [side, authority] = await Promise.all([viewerSide(db, account.id), navalAuthority(db, account.id)]);
	const stateId = side?.stateId ?? authority?.stateId ?? null;
	if (!stateId) {
		return {
			hasState: false,
			stateName: null,
			canCommand: false,
			canCommend: false,
			officers: [],
			targets: [],
			courses: [],
			stats: corpsSummary([]),
			academy: ACADEMY
		};
	}

	const [stateRows, officers, groups, fleetRows, courses, medalRows] = await Promise.all([
		db.select({ id: states.id, name: states.name }).from(states).where(eq(states.id, stateId)).limit(1),
		loadCommanders(db, stateId),
		loadUnitGroups(db, stateId),
		db.select().from(fleets).where(eq(fleets.stateId, stateId)).orderBy(fleets.id),
		db
			.select()
			.from(commanderTrainings)
			.where(and(eq(commanderTrainings.stateId, stateId), isNull(commanderTrainings.completedAt)))
			.orderBy(commanderTrainings.completesAt),
		db
			.select()
			.from(commanderMedals)
			.where(eq(commanderMedals.stateId, stateId))
			.orderBy(desc(commanderMedals.awardedAt), desc(commanderMedals.id))
	]);

	// Every post that can hold one commander: fleets, airgroups and divisions.
	const posts = [
		...groups.map((g) => ({ kind: g.kind, id: g.id, name: g.name, commanderId: g.commanderId })),
		...fleetRows.map((f) => ({ kind: "fleet" as const, id: f.id, name: f.name, commanderId: f.commanderId }))
	];
	const postsByCommander = new Map<number, typeof posts>();
	for (const post of posts) {
		if (post.commanderId == null) continue;
		const list = postsByCommander.get(post.commanderId) ?? [];
		list.push(post);
		postsByCommander.set(post.commanderId, list);
	}

	const medalsByCommander = new Map<number, typeof medalRows>();
	for (const medal of medalRows) {
		const list = medalsByCommander.get(medal.commanderId) ?? [];
		list.push(medal);
		medalsByCommander.set(medal.commanderId, list);
	}
	const commendationCooldownMs = COMMANDER_MEDAL_RULES.commendationCooldownDays * 24 * 3_600_000;

	const roster = officers.map((officer) => {
		const promotion = commanderPromotion(officer.experience);
		const medals = (medalsByCommander.get(officer.id) ?? []).map((medal) => ({
			id: medal.id,
			medal: medal.medal,
			citation: medal.citation,
			awardedAt: medal.awardedAt,
			awardedBy: medal.awardedBy,
			warId: medal.warId,
			battleId: medal.battleId,
			missionRef: medal.missionRef
		}));
		const lastCommendation = medals.find((medal) => medal.medal === "commendation");
		return {
			id: officer.id,
			name: officer.name,
			portrait: officer.portrait,
			health: officer.health,
			experience: officer.experience,
			alive: officer.alive,
			graduatedAt: officer.graduatedAt,
			progress: commanderProgress(officer.experience),
			promotion,
			rank: promotion.rank,
			medals,
			nextCommendationAt: lastCommendation
				? new Date(new Date(lastCommendation.awardedAt).getTime() + commendationCooldownMs)
				: null,
			traits: officer.traitIds
				.map((id) => COMMANDER_TRAITS[id as CommanderTraitId])
				.filter((trait): trait is (typeof COMMANDER_TRAITS)[CommanderTraitId] => !!trait),
			posts: postsByCommander.get(officer.id) ?? []
		};
	});

	return {
		hasState: true,
		stateName: stateRows[0]?.name ?? "Your state",
		canCommand: authority !== null,
		canCommend: authority !== null,
		officers: roster,
		targets: posts.map((post) => ({
			id: `${post.kind}:${post.id}`,
			name: post.name,
			hint: post.kind === "fleet" ? "Fleet" : post.kind === "airgroup" ? "Airgroup" : "Division",
			commanderId: post.commanderId
		})),
		courses: courses.map((course) => ({
			id: course.id,
			createdAt: course.createdAt,
			completesAt: course.completesAt
		})),
		stats: corpsSummary(
			roster.map((officer) => ({
				experience: officer.experience,
				health: officer.health,
				alive: officer.alive,
				assigned: officer.posts.length > 0
			}))
		),
		academy: ACADEMY
	};
};

export const actions: Actions = {
	startTraining: async ({ locals }) => {
		try {
			await resolveCommanderTrainings(db);
			await startCommanderTraining(db, locals.account!.id);
			return { success: true, message: "Officer academy course started — 24 hours to graduation." };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	assign: async ({ request, locals }) => {
		const form = await request.formData();
		const [kind, rawId] = String(form.get("target") ?? "").split(":");
		const rawCommander = String(form.get("commanderId") ?? "");
		if (!kind || !["fleet", "airgroup", "division"].includes(kind) || !Number.isInteger(Number(rawId))) {
			return fail(400, { error: "Pick a unit to command." });
		}
		try {
			await assignCommander(db, locals.account!.id, {
				kind: kind as "fleet" | "airgroup" | "division",
				id: Number(rawId),
				commanderId: rawCommander ? Number(rawCommander) : null
			});
			return { success: true, message: rawCommander ? "Commander assigned." : "Commander released." };
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	},
	commend: async ({ request, locals }) => {
		const form = await request.formData();
		const commanderId = Number(form.get("commanderId"));
		if (!Number.isInteger(commanderId)) return fail(400, { error: "Pick a commander." });
		try {
			const result = await commendCommander(db, locals.account!.id, {
				commanderId,
				citation: String(form.get("citation") ?? "")
			});
			return {
				success: true,
				message: `${result.commanderName} was commended with the ${COMMANDER_MEDALS[result.medal].label}.`
			};
		} catch (err) {
			return fail(400, { error: message(err) });
		}
	}
};

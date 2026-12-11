// src/routes/(authenticated)/(dock)/war/corps/+page.server.ts
// The state's officer corps and formations: every commander with their level,
// traits, wounds and post, each formation's strength, organisation and
// readiness, the academy queue, and the posting/assignment actions.
import { fail } from "@sveltejs/kit";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import {
	commanderMedals,
	commanderTrainings,
	fleetSectors,
	fleetShips,
	fleets,
	militaryUnits,
	states
} from "#lib/server/schema.js";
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
			formations: [],
			formationStats: { formations: 0, commanded: 0, units: 0, readiness: 0, regions: 0 },
			stats: corpsSummary([]),
			academy: ACADEMY
		};
	}

	const [stateRows, officers, groups, fleetRows, courses, medalRows, unitRows, shipRows] = await Promise.all([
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
			.orderBy(desc(commanderMedals.awardedAt), desc(commanderMedals.id)),
		// The formations' actual strength: every unit and hull of the state.
		db.select().from(militaryUnits).where(eq(militaryUnits.stateId, stateId)),
		db.select().from(fleetShips).where(eq(fleetShips.stateId, stateId))
	]);
	const fleetIds = fleetRows.map((fleet) => fleet.id);
	const sectorRows = fleetIds.length
		? await db.select().from(fleetSectors).where(inArray(fleetSectors.fleetId, fleetIds))
		: [];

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

	// ── Formations: the corps' units, grouped under their commanders ──────────
	const commanderNameById = new Map(officers.map((officer) => [officer.id, officer.name]));
	const unitsByGroup = new Map<number, typeof unitRows>();
	for (const unit of unitRows) {
		if (unit.groupId == null) continue;
		const list = unitsByGroup.get(unit.groupId) ?? [];
		list.push(unit);
		unitsByGroup.set(unit.groupId, list);
	}
	const shipsByFleet = new Map<number, typeof shipRows>();
	for (const ship of shipRows) {
		if (ship.fleetId == null) continue;
		const list = shipsByFleet.get(ship.fleetId) ?? [];
		list.push(ship);
		shipsByFleet.set(ship.fleetId, list);
	}
	const sectorsByFleet = new Map<number, string[]>();
	for (const sector of sectorRows) {
		const list = sectorsByFleet.get(sector.fleetId) ?? [];
		list.push(sector.sectorId);
		sectorsByFleet.set(sector.fleetId, list);
	}

	const average = (values: number[]) =>
		values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;

	const groupFormations = groups.map((group) => {
		const units = unitsByGroup.get(group.id) ?? [];
		const strength = average(units.map((unit) => unit.health));
		const organisation = average(units.map((unit) => unit.organization));
		const supply = average(units.map((unit) => unit.supplyLevel));
		return {
			id: `${group.kind}:${group.id}`,
			kind: group.kind,
			name: group.name,
			commanderId: group.commanderId,
			commanderName: group.commanderId != null ? (commanderNameById.get(group.commanderId) ?? "Unknown") : null,
			regionIds: [...new Set(units.map((unit) => unit.regionId))],
			sectors: [] as string[],
			unitLabel: "units",
			unitCount: units.length,
			strength,
			organisation,
			supply,
			supplyLabel: "supply",
			training: units.filter((unit) => unit.isTraining).length,
			readiness: units.length ? Math.round((strength + organisation + supply) / 3) : 0
		};
	});
	const fleetFormations = fleetRows.map((fleet) => {
		const ships = shipsByFleet.get(fleet.id) ?? [];
		const strength = average(ships.map((ship) => ship.health));
		const fuel = average(ships.map((ship) => ship.fuel));
		return {
			id: `fleet:${fleet.id}`,
			kind: "fleet",
			name: fleet.name,
			commanderId: fleet.commanderId,
			commanderName: fleet.commanderId != null ? (commanderNameById.get(fleet.commanderId) ?? "Unknown") : null,
			regionIds: [] as number[],
			sectors: sectorsByFleet.get(fleet.id) ?? [],
			unitLabel: "ships",
			unitCount: ships.length,
			strength,
			organisation: null,
			supply: fuel,
			supplyLabel: "fuel",
			training: 0,
			readiness: ships.length ? Math.round((strength + fuel) / 2) : 0
		};
	});
	const formations = [...groupFormations, ...fleetFormations].sort((a, b) => a.name.localeCompare(b.name));
	const formationById = new Map(formations.map((formation) => [formation.id, formation]));
	const formationStats = {
		formations: formations.length,
		commanded: formations.filter((formation) => formation.commanderId != null).length,
		units: unitRows.length + shipRows.length,
		readiness: formations.length
			? Math.round(formations.reduce((sum, formation) => sum + formation.readiness, 0) / formations.length)
			: 0,
		regions: new Set(formations.flatMap((formation) => formation.regionIds)).size
	};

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
			posts: (postsByCommander.get(officer.id) ?? []).map((post) => {
				const formation = formationById.get(`${post.kind}:${post.id}`);
				return {
					...post,
					readiness: formation?.readiness ?? null,
					unitCount: formation?.unitCount ?? 0,
					unitLabel: formation?.unitLabel ?? "units"
				};
			})
		};
	});

	return {
		hasState: true,
		stateName: stateRows[0]?.name ?? "Your state",
		canCommand: authority !== null,
		canCommend: authority !== null,
		officers: roster,
		targets: posts.map((post) => {
			const formation = formationById.get(`${post.kind}:${post.id}`);
			const kind = post.kind === "fleet" ? "Fleet" : post.kind === "airgroup" ? "Airgroup" : "Division";
			return {
				id: `${post.kind}:${post.id}`,
				name: post.name,
				kind,
				hint: `${kind} · ${formation?.unitCount ?? 0} ${formation?.unitLabel ?? "units"} · ${formation?.readiness ?? 0}% ready`,
				readiness: formation?.readiness ?? 0,
				unitCount: formation?.unitCount ?? 0,
				unitLabel: formation?.unitLabel ?? "units",
				commanderId: post.commanderId
			};
		}),
		formations,
		formationStats,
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

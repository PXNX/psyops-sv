// src/lib/server/services/military/special-operations.ts
// Kommando missions against the database: which teams a player may command,
// what they can reach, launching and resolving a mission in one transaction,
// the effects it leaves and the ledger it is written to.
//
// Authority is the unit's owner, or the president/defence minister of the
// unit's state. Everything that spends or changes state happens in one
// transaction with the treasury and stores locked. The maths (odds, costs,
// loot) is pure and lives in config/game/commando.config.ts.
//
// No SvelteKit virtual modules at the top level (tests import this file).
import { and, count, desc, eq, gt, inArray, notInArray, or, sql } from "drizzle-orm";
import type { Database } from "../../db";
import {
	battleParticipants,
	battles,
	commanders,
	fleetEvents,
	governmentBudgetTransactions,
	militaryUnits,
	regionBorders,
	regionEffects,
	regions,
	stateEffects,
	stateProductInventory,
	stateTreasury,
	states,
	wars,
	type MilitaryUnit
} from "../../schema";
import {
	COMMANDO,
	COMMANDO_EVENT_KINDS,
	COMMANDO_MISSIONS,
	commandoEventKind,
	commandoOdds,
	commandoRangeOk,
	isCommandoMission,
	raidLoot,
	rollCommandoMission,
	type CommandoMissionKind,
	type CommandoOdds
} from "#lib/config/index.js";
import { awardCommanderExperience, awardCommanderMedal, commanderIdsFor, woundCommander } from "./commanders";
import { enemiesOf, sideOf, type Side } from "./recon";
import { hasCasusBelli } from "./state-effects";
import { strikeAuthority, warAgainst } from "./strike";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Db = Database | Tx;

const HOUR = 3600_000;
const MAX_COOLDOWN_HOURS = Math.max(...Object.values(COMMANDO_MISSIONS).map((m) => m.cooldownHours));

/** A mission that can't be ordered for a reason the commander should see. */
export class CommandoError extends Error {}

// ── Range ──────────────────────────────────────────────────────────────────

/**
 * Every region within `max` border crossings of the side's line, and how many
 * crossings away it is (the side's own regions are 0). One breadth-first walk
 * of regionBorders instead of a query per target region.
 */
export async function regionsWithinHops(db: Db, side: Side, max: number): Promise<Map<number, number>> {
	const own = await db.select({ id: regions.id }).from(regions).where(inArray(regions.stateId, side.stateIds));
	const distance = new Map<number, number>(own.map((r) => [r.id, 0]));
	let frontier = own.map((r) => r.id);
	for (let d = 1; d <= max; d++) {
		if (!frontier.length) break;
		const borders = await db
			.select({ a: regionBorders.regionId, b: regionBorders.neighborId })
			.from(regionBorders)
			.where(or(inArray(regionBorders.regionId, frontier), inArray(regionBorders.neighborId, frontier)));
		const next: number[] = [];
		for (const { a, b } of borders) {
			for (const id of [a, b]) {
				if (distance.has(id)) continue;
				distance.set(id, d);
				next.push(id);
			}
		}
		frontier = next;
	}
	return distance;
}

// ── Reading ────────────────────────────────────────────────────────────────

export interface CommandoUnitView {
	id: number;
	name: string;
	unitType: string;
	health: number;
	experience: number;
	regionId: number;
	stateId: number;
	stateName: string;
	groupId: number | null;
	/** Ready to launch now. */
	ready: boolean;
	/** Why not, in player language (null when ready). */
	reason: string | null;
	/** Next time the team is free (null when not on cooldown). */
	readyAt: string | null;
}

/** The teams a player may command: their own units plus their state's, as its president or defence minister. */
export async function commandoUnits(db: Db, userId: string, now = new Date()): Promise<CommandoUnitView[]> {
	const authority = await strikeAuthority(db, userId);
	const rows = await db
		.select({ unit: militaryUnits, stateName: states.name })
		.from(militaryUnits)
		.innerJoin(states, eq(states.id, militaryUnits.stateId))
		.where(
			and(
				inArray(militaryUnits.unitType, [...COMMANDO.MISSION_UNITS] as MilitaryUnit["unitType"][]),
				gt(militaryUnits.health, 0)
			)
		)
		.orderBy(militaryUnits.id);
	const visible = rows.filter(
		(r) => r.unit.ownerId === userId || (authority !== null && r.unit.stateId === authority.stateId)
	);
	if (!visible.length) return [];

	const [events, engaged] = await Promise.all([
		db
			.select({ kind: fleetEvents.kind, data: fleetEvents.data, createdAt: fleetEvents.createdAt })
			.from(fleetEvents)
			.where(
				and(
					inArray(fleetEvents.stateId, [...new Set(visible.map((v) => v.unit.stateId))]),
					inArray(fleetEvents.kind, COMMANDO_EVENT_KINDS),
					gt(fleetEvents.createdAt, new Date(now.getTime() - MAX_COOLDOWN_HOURS * HOUR))
				)
			)
			.orderBy(desc(fleetEvents.createdAt)),
		db
			.select({ unitId: battleParticipants.unitId })
			.from(battleParticipants)
			.innerJoin(battles, eq(battleParticipants.battleId, battles.id))
			.where(
				and(
					inArray(
						battleParticipants.unitId,
						visible.map((v) => v.unit.id)
					),
					eq(battles.status, "ongoing"),
					gt(battleParticipants.currentStrength, 0)
				)
			)
	]);
	const engagedIds = new Set(engaged.map((e) => e.unitId));
	const readyAt = new Map<number, Date>();
	for (const event of events) {
		const data = event.data as { unitId?: number; mission?: string } | null;
		if (!data?.unitId || readyAt.has(data.unitId)) continue;
		if (!data.mission || !isCommandoMission(data.mission)) continue;
		const at = new Date(event.createdAt.getTime() + COMMANDO_MISSIONS[data.mission].cooldownHours * HOUR);
		if (at > now) readyAt.set(data.unitId, at);
	}

	return visible.map(({ unit, stateName }) => {
		const cooldown = readyAt.get(unit.id) ?? null;
		let reason: string | null = null;
		if (unit.isTraining) reason = "Still in training.";
		else if (unit.health < COMMANDO.MIN_HEALTH) reason = `Too battered (${unit.health}% strength).`;
		else if (engagedIds.has(unit.id)) reason = "Fighting in a battle.";
		else if (cooldown) reason = `Teams refitting until ${cooldown.toISOString().slice(11, 16)} UTC.`;
		return {
			id: unit.id,
			name: unit.name,
			unitType: unit.unitType,
			health: unit.health,
			experience: unit.experience,
			regionId: unit.regionId,
			stateId: unit.stateId,
			stateName,
			groupId: unit.groupId,
			ready: reason === null,
			reason,
			readyAt: cooldown?.toISOString() ?? null
		};
	});
}

export interface CommandoTargetRegion {
	regionId: number;
	/** Border crossings from the side's line. */
	hops: number;
	radar: number;
	fortifications: number;
}

export interface CommandoTargetState {
	stateId: number;
	name: string;
	logo: number | null;
	atWar: boolean;
	casusBelli: boolean;
	regions: CommandoTargetRegion[];
}

/** States (and their regions in reach) a state's teams could raid. */
export async function commandoTargets(db: Db, stateId: number, now = new Date()): Promise<CommandoTargetState[]> {
	const side = await sideOf(db, stateId);
	const reach = await regionsWithinHops(db, side, Math.max(...Object.values(COMMANDO_MISSIONS).map((m) => m.maxHops)));
	const ids = [...reach.entries()].filter(([, hops]) => hops > 0).map(([id]) => id);
	if (!ids.length) return [];
	const [rows, allStates, casusBelli, enemies] = await Promise.all([
		db
			.select({
				id: regions.id,
				stateId: regions.stateId,
				radar: regions.radar,
				fortifications: regions.fortifications
			})
			.from(regions)
			.where(inArray(regions.id, ids)),
		db.select({ id: states.id, name: states.name, logo: states.logo }).from(states),
		db
			.select({ against: stateEffects.sourceStateId })
			.from(stateEffects)
			.where(
				and(eq(stateEffects.stateId, stateId), eq(stateEffects.kind, "casus_belli"), gt(stateEffects.expiresAt, now))
			),
		enemiesOf(db, side)
	]);
	const cb = new Set(casusBelli.map((r) => r.against));
	const stateById = new Map(allStates.map((s) => [s.id, s]));
	const grouped = new Map<number, CommandoTargetRegion[]>();
	for (const region of rows) {
		if (!region.stateId || side.stateIds.includes(region.stateId)) continue;
		const list = grouped.get(region.stateId) ?? [];
		list.push({
			regionId: region.id,
			hops: reach.get(region.id) ?? 0,
			radar: region.radar ?? 0,
			fortifications: region.fortifications ?? 0
		});
		grouped.set(region.stateId, list);
	}
	return [...grouped.entries()]
		.map(([id, targetRegions]) => {
			const state = stateById.get(id);
			return {
				stateId: id,
				name: state?.name ?? "Unknown state",
				logo: state?.logo ?? null,
				atWar: enemies.has(id),
				casusBelli: cb.has(id),
				regions: targetRegions.sort((a, b) => a.hops - b.hops || a.regionId - b.regionId)
			};
		})
		.sort((a, b) => Number(b.atWar) - Number(a.atWar) || a.name.localeCompare(b.name));
}

export interface MissionLogData {
	unitId?: number;
	unitName?: string;
	mission?: CommandoMissionKind;
	targetStateId?: number;
	regionId?: number;
	success?: boolean;
	detected?: boolean;
	attributed?: boolean;
	lost?: boolean;
	mauled?: boolean;
	damage?: number;
	loot?: number;
	commanderId?: number;
	casusBelli?: boolean;
	exhaustion?: number;
	odds?: { success: number; detection: number; loss: number };
}

export interface MissionLogEntry {
	id: number;
	kind: string;
	message: string | null;
	data: MissionLogData;
	createdAt: string;
}

/** A state's commando missions, newest first. */
export async function missionHistory(db: Db, stateId: number, limit = 25): Promise<MissionLogEntry[]> {
	const rows = await db
		.select()
		.from(fleetEvents)
		.where(and(eq(fleetEvents.stateId, stateId), inArray(fleetEvents.kind, COMMANDO_EVENT_KINDS)))
		.orderBy(desc(fleetEvents.createdAt), desc(fleetEvents.id))
		.limit(limit);
	return rows.map((r) => ({
		id: r.id,
		kind: r.kind,
		message: r.message,
		data: (r.data ?? {}) as MissionLogData,
		createdAt: r.createdAt.toISOString()
	}));
}

/** The last mission of a team, for its cooldown. */
async function lastMissionFor(
	db: Db,
	unit: { id: number; stateId: number },
	now: Date
): Promise<{ at: Date; mission: CommandoMissionKind } | null> {
	const rows = await db
		.select({ kind: fleetEvents.kind, data: fleetEvents.data, createdAt: fleetEvents.createdAt })
		.from(fleetEvents)
		.where(
			and(
				eq(fleetEvents.stateId, unit.stateId),
				inArray(fleetEvents.kind, COMMANDO_EVENT_KINDS),
				gt(fleetEvents.createdAt, new Date(now.getTime() - MAX_COOLDOWN_HOURS * HOUR))
			)
		)
		.orderBy(desc(fleetEvents.createdAt));
	for (const row of rows) {
		const data = row.data as { unitId?: number; mission?: string } | null;
		if (data?.unitId !== unit.id || !data.mission || !isCommandoMission(data.mission)) continue;
		return { at: row.createdAt, mission: data.mission };
	}
	return null;
}

// ── Launching ──────────────────────────────────────────────────────────────

export interface LaunchMissionInput {
	userId: string;
	unitId: number;
	kind: CommandoMissionKind;
	regionId: number;
	now?: Date;
	/** Random source for the rolls (tests); default Math.random. */
	rng?: () => number;
}

export interface MissionResult {
	mission: CommandoMissionKind;
	unitId: number;
	unitName: string;
	targetStateId: number;
	targetStateName: string;
	regionId: number;
	odds: CommandoOdds;
	success: boolean;
	detected: boolean;
	attributed: boolean;
	lost: boolean;
	mauled: boolean;
	/** Strength points the team lost. */
	damage: number;
	effectEndsAt: string | null;
	loot: { ammunition: number } | null;
	commander: { id: number; name: string; wounded: number; killed: boolean } | null;
	casusBelli: boolean;
	/** War exhaustion after a traced wartime raid (0 when unchanged). */
	exhaustion: number;
}

/**
 * Order and resolve a mission in one transaction: checks authority, the
 * team's readiness, range, war status and cooldown, pays from the treasury and
 * stores, rolls the outcome, applies the effect, wounds or loots, and logs it.
 * The unit row and the treasury row are locked first, so two orders can't slip
 * past one cooldown or overdraw the treasury.
 */
export async function launchMission(db: Database, input: LaunchMissionInput): Promise<MissionResult> {
	const now = input.now ?? new Date();
	const rng = input.rng ?? Math.random;
	if (!isCommandoMission(input.kind)) throw new CommandoError("Unknown mission.");
	const spec = COMMANDO_MISSIONS[input.kind];

	return db.transaction(async (tx) => {
		const [unit] = await tx.select().from(militaryUnits).where(eq(militaryUnits.id, input.unitId)).for("update");
		if (!unit) throw new CommandoError("That unit doesn't exist.");
		if (!(COMMANDO.MISSION_UNITS as readonly string[]).includes(unit.unitType)) {
			throw new CommandoError("Only Kommandoeinheiten and paratroopers run special operations.");
		}
		if (unit.ownerId !== input.userId) {
			const authority = await strikeAuthority(tx, input.userId);
			if (!authority || authority.stateId !== unit.stateId) {
				throw new CommandoError(
					"Only the unit's owner, or the state's president or defence minister, can order this mission."
				);
			}
		}
		if (unit.isTraining) throw new CommandoError(`${unit.name} is still in training.`);
		if (unit.health < COMMANDO.MIN_HEALTH) {
			throw new CommandoError(`${unit.name} is too battered for a mission (${unit.health}% strength).`);
		}
		const [engaged] = await tx
			.select({ id: battleParticipants.id })
			.from(battleParticipants)
			.innerJoin(battles, eq(battleParticipants.battleId, battles.id))
			.where(
				and(
					eq(battleParticipants.unitId, unit.id),
					eq(battles.status, "ongoing"),
					gt(battleParticipants.currentStrength, 0)
				)
			)
			.limit(1);
		if (engaged) throw new CommandoError(`${unit.name} is fighting in a battle.`);

		const [region] = await tx.select().from(regions).where(eq(regions.id, input.regionId));
		if (!region) throw new CommandoError("Region not found.");
		if (!region.stateId) throw new CommandoError("Unclaimed land has no government to raid.");
		const side = await sideOf(tx, unit.stateId);
		if (side.stateIds.includes(region.stateId)) throw new CommandoError("That region is held by your own side.");
		const reach = await regionsWithinHops(tx, side, spec.maxHops);
		const hops = reach.get(region.id) ?? null;
		if (!commandoRangeOk(hops, input.kind)) {
			throw new CommandoError(
				`Out of range: ${spec.label.toLowerCase()} teams reach ${spec.maxHops} border${spec.maxHops === 1 ? "" : "s"} from your line.`
			);
		}
		const [targetState] = await tx
			.select({ id: states.id, name: states.name })
			.from(states)
			.where(eq(states.id, region.stateId));
		if (!targetState) throw new CommandoError("That state doesn't exist.");
		const warId = await warAgainst(tx, side, targetState.id);
		const casusBelli = !warId && (await hasCasusBelli(tx, unit.stateId, targetState.id, now));
		if (spec.needsWar && !warId && !casusBelli) {
			throw new CommandoError(`A ${spec.label.toLowerCase()} needs a war (or a casus belli) with ${targetState.name}.`);
		}
		if (input.kind === "decapitation") {
			const [officer] = await tx
				.select({ id: commanders.id })
				.from(commanders)
				.where(and(eq(commanders.stateId, targetState.id), eq(commanders.alive, true)))
				.limit(1);
			if (!officer) throw new CommandoError(`${targetState.name} has no commander to target.`);
		}

		const last = await lastMissionFor(tx, unit, now);
		if (last) {
			const readyAt = new Date(last.at.getTime() + COMMANDO_MISSIONS[last.mission].cooldownHours * HOUR);
			if (readyAt > now) {
				const mins = Math.ceil((readyAt.getTime() - now.getTime()) / 60_000);
				const wait = mins >= 90 ? `${Math.round(mins / 60)} h` : `${mins} min`;
				throw new CommandoError(`${unit.name} is refitting: ready in ${wait}.`);
			}
		}

		// Pay: treasury plus explosives and ammunition from the state's stores.
		const [treasury] = await tx
			.select({ balance: stateTreasury.balance })
			.from(stateTreasury)
			.where(eq(stateTreasury.stateId, unit.stateId))
			.for("update");
		if (!treasury) throw new CommandoError("Your state has no treasury yet.");
		await consumeProduct(tx, unit.stateId, "explosives", spec.explosives, now);
		await consumeProduct(tx, unit.stateId, "ammunition", spec.ammunition, now);
		const [paid] = await tx
			.update(stateTreasury)
			.set({
				balance: sql`${stateTreasury.balance} - ${spec.cost}`,
				totalSpent: sql`${stateTreasury.totalSpent} + ${spec.cost}`,
				updatedAt: now
			})
			.where(and(eq(stateTreasury.stateId, unit.stateId), sql`${stateTreasury.balance} >= ${spec.cost}`))
			.returning({ balance: stateTreasury.balance });
		if (!paid) throw new CommandoError(`The treasury can't cover $${spec.cost.toLocaleString()}.`);
		await tx.insert(governmentBudgetTransactions).values({
			stateId: unit.stateId,
			transactionType: "covert_operation",
			amount: -spec.cost,
			balanceAfter: paid.balance,
			description: `Commando mission: ${spec.label} in ${targetState.name}`,
			authorizedBy: input.userId,
			createdAt: now
		});

		const [garrison] = await tx
			.select({ n: count() })
			.from(militaryUnits)
			.where(
				and(
					eq(militaryUnits.regionId, region.id),
					gt(militaryUnits.health, 0),
					notInArray(militaryUnits.stateId, side.stateIds)
				)
			);
		const odds = commandoOdds(input.kind, {
			garrison: Number(garrison?.n ?? 0),
			radar: region.radar ?? 0,
			fortifications: region.fortifications ?? 0,
			experience: unit.experience,
			health: unit.health,
			unitType: unit.unitType,
			atWar: !!warId || casusBelli
		});
		const roll = rollCommandoMission(odds, rng);

		let effectEndsAt: Date | null = null;
		let loot: { ammunition: number } | null = null;
		let commanderResult: MissionResult["commander"] = null;
		let casusBelliAdded = false;
		let exhaustion = 0;
		let damage = 0;
		const commanderId = unit.groupId ? ((await commanderIdsFor(tx, [unit.groupId])).get(unit.groupId) ?? null) : null;

		if (roll.success) {
			effectEndsAt = spec.durationHours ? new Date(now.getTime() + spec.durationHours * HOUR) : null;
			if (input.kind === "sabotage" && effectEndsAt) {
				await tx.insert(regionEffects).values({
					regionId: region.id,
					stateId: targetState.id,
					kind: "industry",
					magnitude: spec.magnitude,
					startsAt: now,
					expiresAt: effectEndsAt
				});
			} else if (input.kind === "supply_raid" && effectEndsAt) {
				await tx.insert(regionEffects).values({
					regionId: region.id,
					stateId: targetState.id,
					kind: "supply",
					magnitude: spec.magnitude,
					startsAt: now,
					expiresAt: effectEndsAt
				});
				loot = { ammunition: await seizeAmmunition(tx, targetState.id, unit.stateId, now) };
			} else if (input.kind === "radar_raid" && effectEndsAt) {
				await tx
					.update(regions)
					.set({ radar: Math.max(0, (region.radar ?? 0) - COMMANDO.RADAR_LEVELS) })
					.where(eq(regions.id, region.id));
				await tx.insert(stateEffects).values({
					stateId: targetState.id,
					kind: "defence_blinded",
					magnitude: COMMANDO.RADAR_BLIND,
					sourceStateId: unit.stateId,
					startsAt: now,
					expiresAt: effectEndsAt
				});
			} else if (input.kind === "decapitation" && effectEndsAt) {
				const officers = await tx
					.select()
					.from(commanders)
					.where(and(eq(commanders.stateId, targetState.id), eq(commanders.alive, true)));
				if (officers.length) {
					const officer = officers[Math.min(officers.length - 1, Math.floor(rng() * officers.length))]!;
					const damage =
						COMMANDO.DECAPITATION_DAMAGE_MIN +
						Math.floor(rng() * (COMMANDO.DECAPITATION_DAMAGE_MAX - COMMANDO.DECAPITATION_DAMAGE_MIN + 1));
					const health = Math.max(0, officer.health - damage);
					await tx
						.update(commanders)
						.set({ health, alive: health > 0 })
						.where(eq(commanders.id, officer.id));
					commanderResult = {
						id: officer.id,
						name: officer.name,
						wounded: officer.health - health,
						killed: health === 0
					};
				}
				await tx.insert(stateEffects).values({
					stateId: targetState.id,
					kind: "morale_shaken",
					magnitude: COMMANDO.DECAPITATION_MORALE,
					sourceStateId: unit.stateId,
					startsAt: now,
					expiresAt: effectEndsAt
				});
			}
			await tx
				.update(militaryUnits)
				.set({ experience: sql`${militaryUnits.experience} + ${COMMANDO.UNIT_XP_SUCCESS}`, updatedAt: now })
				.where(eq(militaryUnits.id, unit.id));
			await awardCommanderExperience(tx, commanderId, COMMANDO.COMMANDER_XP_SUCCESS);
			if (commanderId) {
				await awardCommanderMedal(tx, {
					commanderId,
					medal: "covert",
					citation: `Led a successful ${spec.label.toLowerCase()} against ${targetState.name}.`,
					eventKey: `mission:${unit.id}:${now.getTime()}`,
					warId,
					missionRef: `mission:${input.kind}:unit:${unit.id}:region:${region.id}`,
					now
				});
			}
		} else {
			if (roll.lost) {
				damage = unit.health;
				await tx.update(militaryUnits).set({ health: 0, updatedAt: now }).where(eq(militaryUnits.id, unit.id));
			} else if (roll.mauled) {
				damage = Math.min(
					unit.health,
					COMMANDO.MAUL_DAMAGE_MIN + Math.floor(rng() * (COMMANDO.MAUL_DAMAGE_MAX - COMMANDO.MAUL_DAMAGE_MIN + 1))
				);
				await tx
					.update(militaryUnits)
					.set({ health: Math.max(0, unit.health - damage), updatedAt: now })
					.where(eq(militaryUnits.id, unit.id));
			}
			await tx
				.update(militaryUnits)
				.set({ experience: sql`${militaryUnits.experience} + ${COMMANDO.UNIT_XP_FAILURE}`, updatedAt: now })
				.where(eq(militaryUnits.id, unit.id));
			await awardCommanderExperience(tx, commanderId, COMMANDO.COMMANDER_XP_FAILURE);
			if (commanderId) {
				await woundCommander(
					tx,
					commanderId,
					roll.lost ? COMMANDO.COMMANDER_WOUND_LOST : COMMANDO.COMMANDER_WOUND_MAULED
				);
			}
			if (roll.attributed) {
				if (!warId && !casusBelli) {
					await tx.insert(stateEffects).values({
						stateId: targetState.id,
						kind: "casus_belli",
						magnitude: 0,
						sourceStateId: unit.stateId,
						startsAt: now,
						expiresAt: new Date(now.getTime() + COMMANDO.CASUS_BELLI_HOURS * HOUR)
					});
					casusBelliAdded = true;
				} else if (warId) {
					const [war] = await tx
						.update(wars)
						.set({ exhaustion: sql`least(100, ${wars.exhaustion} + ${COMMANDO.INCIDENT_EXHAUSTION})` })
						.where(eq(wars.id, warId))
						.returning({ exhaustion: wars.exhaustion });
					exhaustion = war?.exhaustion ?? 0;
				}
			}
		}

		const outcomes = [
			roll.success ? "succeeded" : "failed",
			roll.lost ? "team lost" : roll.mauled ? "team mauled" : null,
			roll.attributed ? "traced back to us" : roll.detected ? "detected" : "unnoticed"
		].filter(Boolean);
		await tx.insert(fleetEvents).values({
			stateId: unit.stateId,
			kind: commandoEventKind(input.kind),
			message: `${spec.label} against ${targetState.name}: ${outcomes.join(", ")}.`,
			data: {
				unitId: unit.id,
				unitName: unit.name,
				mission: input.kind,
				targetStateId: targetState.id,
				regionId: region.id,
				success: roll.success,
				detected: roll.detected,
				attributed: roll.attributed,
				lost: roll.lost,
				mauled: roll.mauled,
				damage,
				loot: loot?.ammunition ?? 0,
				commanderId: commanderResult?.id ?? commanderId ?? undefined,
				casusBelli: casusBelliAdded,
				exhaustion,
				odds: {
					success: Math.round(odds.success * 100),
					detection: Math.round(odds.detection * 100),
					loss: Math.round(odds.loss * 100)
				}
			} satisfies MissionLogData
		});

		return {
			mission: input.kind,
			unitId: unit.id,
			unitName: unit.name,
			targetStateId: targetState.id,
			targetStateName: targetState.name,
			regionId: region.id,
			odds,
			success: roll.success,
			detected: roll.detected,
			attributed: roll.attributed,
			lost: roll.lost,
			mauled: roll.mauled,
			damage,
			effectEndsAt: effectEndsAt?.toISOString() ?? null,
			loot,
			commander: commanderResult,
			casusBelli: casusBelliAdded,
			exhaustion
		};
	});
}

// ── Costs and loot ─────────────────────────────────────────────────────────

async function consumeProduct(
	tx: Tx,
	stateId: number,
	type: "explosives" | "ammunition",
	needed: number,
	now: Date
): Promise<void> {
	if (needed <= 0) return;
	const [row] = await tx
		.select({ id: stateProductInventory.id, quantity: stateProductInventory.quantity })
		.from(stateProductInventory)
		.where(and(eq(stateProductInventory.stateId, stateId), eq(stateProductInventory.productType, type)))
		.for("update");
	if (!row || row.quantity < needed) {
		throw new CommandoError(`The state needs ${needed.toLocaleString()} ${type} for this mission.`);
	}
	await tx
		.update(stateProductInventory)
		.set({ quantity: sql`${stateProductInventory.quantity} - ${needed}`, updatedAt: now })
		.where(eq(stateProductInventory.id, row.id));
}

async function seizeAmmunition(tx: Tx, from: number, to: number, now: Date): Promise<number> {
	const [row] = await tx
		.select({ id: stateProductInventory.id, quantity: stateProductInventory.quantity })
		.from(stateProductInventory)
		.where(and(eq(stateProductInventory.stateId, from), eq(stateProductInventory.productType, "ammunition")))
		.for("update");
	const taken = raidLoot(row?.quantity ?? 0);
	if (!taken || !row) return 0;
	await tx
		.update(stateProductInventory)
		.set({ quantity: sql`${stateProductInventory.quantity} - ${taken}`, updatedAt: now })
		.where(eq(stateProductInventory.id, row.id));
	await tx
		.insert(stateProductInventory)
		.values({ stateId: to, productType: "ammunition", quantity: taken, updatedAt: now })
		.onConflictDoUpdate({
			target: [stateProductInventory.stateId, stateProductInventory.productType],
			set: { quantity: sql`${stateProductInventory.quantity} + ${taken}`, updatedAt: now }
		});
	return taken;
}

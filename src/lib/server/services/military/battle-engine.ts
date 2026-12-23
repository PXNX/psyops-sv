// src/lib/server/services/military/battle-engine.ts
// The one combat engine: the hourly battle job and the battle page both use
// it, so rules can't drift apart again.
import { and, asc, count, eq, gt, inArray, or, sql } from "drizzle-orm";
import type { Database } from "../../db";
import {
	battleParticipants,
	battleRounds,
	battles,
	militaryUnits,
	regionBorders,
	regions,
	residences,
	unitGroups
} from "../../schema";
import {
	BATTLE_DEPLOYMENT,
	MILITARY_UNIT_TEMPLATES,
	calculateCombatExperienceLoss,
	EXERCISE_CONFIG,
	gainCombatExperience,
	getExperienceCombatModifier,
	sideDomainMultiplier,
	roundSupplyCost,
	unitFuelFactor,
	unitSupplyModifier,
	airspaceSectorOf,
	commandoFortIgnore,
	isAirdropUnit,
	regionHex,
	unitTerrainModifier
} from "#lib/config/index.js";
import { regionSupplies } from "./logistics";
import { openOrders, recordOrders } from "./battle-orders";
import { selectEngagedUnits } from "./combat";
import { applyConquestDamage } from "../politics/construction.service";
import { battleIntel, type BattleIntel } from "./recon";
import { unitIntelFactor, type SideModifiers } from "./intel";
import { battlePsyops } from "./state-effects";
import { battleStrikeModifiers, type BattleStrikeModifiers } from "./strike";
import {
	airSupportFactors,
	awardBattleOutcomeMedals,
	commanderFactors,
	commanderIdsFor,
	woundCommander
} from "./commanders";

/** Frontage per terrain: how much combat width each side may put in the line. */
export const TERRAIN_DATA = {
	plains: { combatWidth: 90 },
	forest: { combatWidth: 84 },
	hills: { combatWidth: 80 },
	mountain: { combatWidth: 75 },
	urban: { combatWidth: 96 },
	desert: { combatWidth: 90 },
	jungle: { combatWidth: 84 },
	lake: { combatWidth: 30 },
	shore: { combatWidth: 60 },
	city: { combatWidth: 40 },
	town: { combatWidth: 55 },
	fields: { combatWidth: 95 }
} as const;
export type Terrain = keyof typeof TERRAIN_DATA;

/** Hours between a battle starting and its first combat round. */
export const PREPARATION_HOURS = 24;

/** Fortification level → % less damage the defenders take (2% per level, max 50%). */
export const fortificationReduction = (level: number) => Math.min(50, Math.max(0, level) * 2);

export interface RoundResult {
	roundNumber: number;
	attackerDamage: number;
	defenderDamage: number;
	battleEnded: boolean;
	winner: "attacker" | "defender" | null;
	/** Region levels destroyed when the attacker took the region. */
	buildingsDestroyed: Partial<Record<string, number>> | null;
	/** The intel modifiers each side fought with this round. */
	intel: { attacker: SideModifiers; defender: SideModifiers };
	/** Supply cut by strikes and IHL morale, per side (strike.ts). */
	strikes: BattleStrikeModifiers;
}

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/**
 * Fight one round of an active battle, all in one transaction: engaged units
 * deal damage (attack/defence × experience), the defenders' losses are cut by
 * fortifications, casualties cost organisation and experience, and the
 * battle ends when one side has nothing left standing (the region changes
 * hands if the attackers win). Returns null if the battle isn't active.
 */
export async function processCombatRound(db: Database, battleId: number): Promise<RoundResult | null> {
	return db.transaction(async (tx) => {
		// Lock the battle row so two rounds can never run at the same time.
		const [locked] = await tx
			.select({ phase: battles.phase })
			.from(battles)
			.where(eq(battles.id, battleId))
			.for("update");
		if (!locked || locked.phase !== "active") return null;

		const battle = await tx.query.battles.findFirst({
			where: eq(battles.id, battleId),
			with: { region: true, participants: { with: { unit: true }, orderBy: asc(battleParticipants.joinedAt) } }
		});
		if (!battle) return null;

		const width = TERRAIN_DATA[battle.terrain as Terrain]?.combatWidth ?? TERRAIN_DATA.plains.combatWidth;
		// isEngaged is the deployment stance: units sent to the front line (or
		// auto-engaged) hold it, units deployed as reserve stay behind. The
		// width picks who of the front-line pool actually fights this round;
		// reserves are only committed when the line has nobody left standing.
		const pickEngaged = (side: "attacker" | "defender") => {
			const sideUnits = battle.participants.filter((p) => p.side === side);
			const front = sideUnits.filter((p) => p.isEngaged);
			const chosen = selectEngagedUnits(front.length ? front : sideUnits, width);
			return chosen.length ? chosen : selectEngagedUnits(sideUnits, width);
		};
		const attackers = pickEngaged("attacker");
		const defenders = pickEngaged("defender");

		const engagedIds = [...attackers, ...defenders].map((p) => p.id);
		if (engagedIds.length) {
			await tx.update(battleParticipants).set({ isEngaged: true }).where(inArray(battleParticipants.id, engagedIds));
		}

		// Intel: each side's fresh picture of the enemy sharpens its fire;
		// artillery and air strikes need targeting data, air defence blunts
		// air strikes, thermal fixes on firing positions enable counter-battery.
		const intel: BattleIntel = await battleIntel(tx, battle, { attackers, defenders });
		// Logistics: strikes on bridges and a blockade at sea strangle the flow
		// into this region. Troops burn their own supply level as they fight.
		const supplies = await regionSupplies(tx, [battle.regionId]);
		const regionFactor = supplies.get(battle.regionId)?.factor ?? 1;
		// Covert ops (additive, see state-effects.ts): morale campaigns, counter-
		// propaganda and C2 disruption scale each side's whole output.
		const psy = await battlePsyops(tx, battle);
		// Airstrikes: supply cut in and around the region, and IHL morale penalties.
		const strikeMods = await battleStrikeModifiers(tx, battle);

		// A division commander's traits, experience and wounds scale each of
		// their battalions, just like experience and supply already do.
		const commanderByGroup = await commanderFactors(
			tx,
			[...attackers, ...defenders].map((p) => p.unit.groupId ?? 0)
		);

		// Airgroups attached to a division fly support over its battles, if the
		// battle lies within their aircraft's reach (aircraft.config.ts).
		const airSupportByGroup = await airSupportFactors(
			tx,
			[...attackers, ...defenders].map((p) => p.unit.groupId ?? 0),
			battle.region
		);

		// Each engaged unit's output this round.
		const output = (
			p: (typeof attackers)[number],
			stat: "baseAttack" | "baseDefense",
			own: SideModifiers,
			enemy: SideModifiers
		) =>
			Math.floor(
				(MILITARY_UNIT_TEMPLATES[p.unit.unitType]?.[stat] ?? 0) *
					getExperienceCombatModifier(p.unit.experience ?? 0) *
					(commanderByGroup.get(p.unit.groupId ?? 0)?.[stat === "baseAttack" ? "attack" : "defense"] ?? 1) *
					(airSupportByGroup.get(p.unit.groupId ?? 0) ?? 1) *
					unitFuelFactor(p.unit.fuel ?? 100) *
					unitIntelFactor(p.unit.unitType, own, enemy) *
					unitSupplyModifier(p.unit.supplyLevel ?? 100, regionFactor)
			);
		const fortLevel = battle.region.fortifications ?? 0;
		// Fortifications shield defenders from attackers; a commando team trains
		// to defeat them and ignores part of that protection (military.config.ts).
		const fortFactorFor = (unitType: string) =>
			1 - (fortificationReduction(fortLevel) / 100) * (1 - commandoFortIgnore(unitType));
		// Five-domain doctrine (domains.config.ts): air, land and sea units each
		// have an edge against the other, and a side that fields all three
		// fights better. Space and cyber support the fight elsewhere.
		const attackerTypes = battle.participants.filter((p) => p.side === "attacker").map((p) => p.unit.unitType);
		const defenderTypes = battle.participants.filter((p) => p.side === "defender").map((p) => p.unit.unitType);
		const attackerDomain = sideDomainMultiplier(attackerTypes, defenderTypes);
		const defenderDomain = sideDomainMultiplier(defenderTypes, attackerTypes);
		const attackerOutput = attackers.map((p) =>
			Math.floor(
				output(p, "baseAttack", intel.attacker, intel.defender) *
					fortFactorFor(p.unit.unitType) *
					unitTerrainModifier(p.unit.unitType, battle.terrain) *
					psy.attacker.factor *
					strikeMods.attacker *
					attackerDomain
			)
		);
		const defenderOutput = defenders.map((p) =>
			Math.floor(
				output(p, "baseDefense", intel.defender, intel.attacker) *
					unitTerrainModifier(p.unit.unitType, battle.terrain) *
					psy.defender.factor *
					strikeMods.defender *
					defenderDomain
			)
		);
		const roundIntel = { attacker: intel.attacker, defender: intel.defender };

		const [{ value: previousRounds }] = await tx
			.select({ value: count() })
			.from(battleRounds)
			.where(eq(battleRounds.battleId, battleId));
		const roundNumber = previousRounds + 1;
		// The sealed orders both sides handed in since the last round
		// (orders.config.ts) scale what every unit does in this one.
		const orders = await openOrders(tx as unknown as Database, battleId, roundNumber);
		if (orders) {
			for (const [i, value] of attackerOutput.entries()) {
				attackerOutput[i] = Math.floor((value * orders.attackerPercent) / 100);
			}
			for (const [i, value] of defenderOutput.entries()) {
				defenderOutput[i] = Math.floor((value * orders.defenderPercent) / 100);
			}
		}
		const attackerDamage = attackerOutput.reduce((a, b) => a + b, 0);
		const defenderDamage = defenderOutput.reduce((a, b) => a + b, 0);
		const [round] = await tx
			.insert(battleRounds)
			.values({
				battleId,
				roundNumber,
				battlePhase: battle.phase,
				attackerUnitsEngaged: attackers.length,
				defenderUnitsEngaged: defenders.length,
				attackerTotalDamage: attackerDamage,
				defenderTotalDamage: defenderDamage,
				attackerOrgLoss: 0,
				defenderOrgLoss: 0,
				attackerPlanningBonus: 0,
				defenderPlanningBonus: fortLevel
			})
			.returning({ id: battleRounds.id });
		if (orders) await recordOrders(tx as unknown as Database, round!.id, orders);

		// Credit each unit with the damage it dealt.
		const credit = async (units: typeof attackers, amounts: number[]) => {
			for (const [i, p] of units.entries()) {
				if (amounts[i]) {
					await tx
						.update(battleParticipants)
						.set({ damageDealt: sql`${battleParticipants.damageDealt} + ${amounts[i]}`, lastActionAt: new Date() })
						.where(eq(battleParticipants.id, p.id));
					// Firing makes veterans: experience rises, tanks drain.
					await tx
						.update(militaryUnits)
						.set({
							experience: gainCombatExperience(p.unit.experience ?? 0, amounts[i]!),
							fuel: sql`greatest(0, ${militaryUnits.fuel} - ${EXERCISE_CONFIG.COMBAT_FUEL_COST})`
						})
						.where(eq(militaryUnits.id, p.unitId));
				}
			}
		};
		await credit(attackers, attackerOutput);
		await credit(defenders, defenderOutput);

		// Damage hits the earliest-deployed engaged units first.
		await applyDamage(tx, defenders, attackerDamage);
		await applyDamage(tx, attackers, defenderDamage);

		// Every round eats supply; the worse the roads, the faster it runs out.
		// Units away from their depots get duly weaker in the rounds that follow.
		const burn = roundSupplyCost(regionFactor);
		await tx
			.update(militaryUnits)
			.set({ supplyLevel: sql`greatest(0, ${militaryUnits.supplyLevel} - ${burn})`, updatedAt: new Date() })
			.where(
				inArray(
					militaryUnits.id,
					[...attackers, ...defenders].map((p) => p.unit.id)
				)
			);

		// Victory: one side has nothing left standing.
		const standing = async (side: "attacker" | "defender") =>
			(
				await tx
					.select({ value: count() })
					.from(battleParticipants)
					.where(
						and(
							eq(battleParticipants.battleId, battleId),
							eq(battleParticipants.side, side),
							sql`${battleParticipants.currentStrength} > 0`
						)
					)
			)[0]!.value;
		const [attackersLeft, defendersLeft] = [await standing("attacker"), await standing("defender")];

		let winner: RoundResult["winner"] = null;
		if (attackersLeft === 0) winner = "defender";
		else if (defendersLeft === 0) winner = "attacker";

		if (winner) {
			let buildingsDestroyed: Partial<Record<string, number>> | null = null;
			if (winner === "attacker") {
				// The fighting wrecks part of what was built there.
				const { losses } = await applyConquestDamage(tx, battle.regionId);
				if (Object.keys(losses).length) buildingsDestroyed = losses;
				await tx.update(regions).set({ stateId: battle.attackerStateId }).where(eq(regions.id, battle.regionId));
			}
			await tx
				.update(battles)
				.set({
					status: winner === "attacker" ? "attacker_won" : "defender_won",
					phase: "ended",
					endedAt: new Date(),
					buildingsDestroyed
				})
				.where(eq(battles.id, battleId));
			// Decorations for the officers who fought: the victory count is one
			// grouped query, and each award is an idempotent insert.
			const commandersOf = async (side: "attacker" | "defender") => {
				const groupIds = [
					...new Set(
						battle.participants
							.filter((p) => p.side === side)
							.map((p) => p.unit.groupId)
							.filter((id): id is number => id != null)
					)
				];
				return groupIds.length ? [...(await commanderIdsFor(tx, groupIds)).values()] : [];
			};
			await awardBattleOutcomeMedals(tx, {
				battleId,
				warId: battle.warId,
				regionId: battle.regionId,
				rounds: roundNumber,
				winner,
				attackerCommanderIds: await commandersOf("attacker"),
				defenderCommanderIds: await commandersOf("defender")
			});
			return {
				roundNumber,
				attackerDamage,
				defenderDamage,
				battleEnded: true,
				winner,
				buildingsDestroyed,
				intel: roundIntel,
				strikes: strikeMods
			};
		}

		return {
			roundNumber,
			attackerDamage,
			defenderDamage,
			battleEnded: false,
			winner,
			buildingsDestroyed: null,
			intel: roundIntel,
			strikes: strikeMods
		};
	});
}

async function applyDamage(
	tx: Tx,
	targets: {
		id: number;
		unitId: number;
		currentStrength: number;
		currentOrganization: number;
		unit: { experience: number | null };
	}[],
	damage: number
) {
	let left = damage;
	for (const t of targets) {
		if (left <= 0) break;
		const taken = Math.min(left, t.currentStrength);
		left -= taken;
		const strength = Math.max(0, t.currentStrength - taken);
		const organization = Math.max(0, t.currentOrganization - Math.floor(taken / 2));
		// Casualties dilute experience: veterans lost, green replacements.
		const exp = t.unit.experience ?? 0;
		const experience = Math.max(0, exp - calculateCombatExperienceLoss(exp, taken));
		await tx
			.update(battleParticipants)
			.set({
				currentStrength: strength,
				currentOrganization: organization,
				damageTaken: sql`${battleParticipants.damageTaken} + ${taken}`,
				...(strength === 0 ? { destroyedAt: new Date() } : {})
			})
			.where(eq(battleParticipants.id, t.id));
		await tx
			.update(militaryUnits)
			.set({ health: strength, organization, experience })
			.where(eq(militaryUnits.id, t.unitId));
		if (strength === 0) {
			// A division shares the loss: its commander may be wounded or killed.
			const [unit] = await tx
				.select({ groupId: militaryUnits.groupId })
				.from(militaryUnits)
				.where(eq(militaryUnits.id, t.unitId));
			if (unit?.groupId) {
				const ids = await commanderIdsFor(tx, [unit.groupId]);
				for (const commanderId of ids.values()) await woundCommander(tx, commanderId, 25);
			}
		}
	}
}

export interface SideEligibility {
	side: "attacker" | "defender" | null;
	/** Why the user can't fight here (null when they can). */
	reason: string | null;
	/** The user's state (their residence's state), if any. */
	stateId: number | null;
	/** Regions the user's units may deploy from (empty when they can't). */
	deployFromRegionIds: number[];
	/**
	 * Regions paratroopers may drop from on top of those: every region of the
	 * state when it has air presence over the battle's Luftraum sector.
	 */
	airdropRegionIds: number[];
	/** Why the airdrop is unavailable, in player language (null when it is). */
	airdropReason: string | null;
}

export interface AirdropClearance {
	cleared: boolean;
	/** The battle region's Luftraum sector. */
	sector: string | null;
	reason: string | null;
}

/**
 * Whether a state can drop paratroopers over a battle region. An airdrop
 * bypasses the front line, so it needs the sky: the state must have air
 * presence over the region's Luftraum sector (fleet.config.ts groups the map
 * into sectors) - an airgroup stationed in that sector with at least one
 * ready aircraft, or an airbase in it. With no air presence, paratroopers are
 * limited to the ordinary deploy regions.
 */
export async function airdropClearance(
	db: Database,
	stateId: number,
	battleRegionId: number
): Promise<AirdropClearance> {
	const [region] = await db
		.select({ latitude: regions.latitude, longitude: regions.longitude })
		.from(regions)
		.where(eq(regions.id, battleRegionId));
	if (!region) return { cleared: false, sector: null, reason: "The battle region does not exist." };
	const sector = airspaceSectorOf(regionHex(region));

	const wings = await db
		.select({ id: unitGroups.id })
		.from(unitGroups)
		.where(and(eq(unitGroups.stateId, stateId), eq(unitGroups.kind, "airgroup"), eq(unitGroups.airSectorId, sector)));
	if (wings.length) {
		const [ready] = await db
			.select({ id: militaryUnits.id })
			.from(militaryUnits)
			.where(
				and(
					inArray(
						militaryUnits.groupId,
						wings.map((w) => w.id)
					),
					eq(militaryUnits.isTraining, false),
					gt(militaryUnits.health, 0)
				)
			)
			.limit(1);
		if (ready) return { cleared: true, sector, reason: null };
	}

	const bases = await db
		.select({ latitude: regions.latitude, longitude: regions.longitude })
		.from(regions)
		.where(and(eq(regions.stateId, stateId), gt(regions.airbase, 0)));
	if (bases.some((base) => airspaceSectorOf(regionHex(base)) === sector)) {
		return { cleared: true, sector, reason: null };
	}
	return {
		cleared: false,
		sector,
		reason: `No air presence over ${sector}: station an airgroup there or hold an airbase in it to airdrop.`
	};
}

/**
 * Which side a user may fight on: defenders are citizens of the defending
 * state standing in the battle region; attackers are citizens of the attacking
 * state with units in any region of theirs that borders the battle. A state
 * can border a battle region through several of its regions, not just the one
 * the player lives in.
 *
 * Paratroopers add one exception on the attack side: with air presence over
 * the battle's Luftraum sector (airdropClearance) they may be inserted from
 * any region of the attacking state, not only the bordering ones. See
 * deployToBattle, which enforces it per unit.
 */
export async function battleSide(
	db: Database,
	userId: string,
	battle: { regionId: number; attackerStateId: number; defenderStateId: number }
): Promise<SideEligibility> {
	const residence = await db.query.residences.findFirst({
		where: eq(residences.userId, userId),
		with: { region: true }
	});
	if (!residence)
		return {
			side: null,
			reason: "You have no residence yet.",
			stateId: null,
			deployFromRegionIds: [],
			airdropRegionIds: [],
			airdropReason: null
		};
	const stateId = residence.region.stateId;

	if (residence.regionId === battle.regionId) {
		return stateId === battle.defenderStateId
			? {
					side: "defender",
					reason: null,
					stateId,
					deployFromRegionIds: [battle.regionId],
					airdropRegionIds: [],
					airdropReason: null
				}
			: {
					side: null,
					reason: "You're in the battle region, but not a citizen of the defending state.",
					stateId,
					deployFromRegionIds: [],
					airdropRegionIds: [],
					airdropReason: null
				};
	}

	// Every region of the player's state that borders the battle, not only
	// the one they happen to live in.
	const bordering = stateId
		? await db
				.select({ id: regions.id })
				.from(regions)
				.innerJoin(
					regionBorders,
					or(
						and(eq(regionBorders.regionId, regions.id), eq(regionBorders.neighborId, battle.regionId)),
						and(eq(regionBorders.neighborId, regions.id), eq(regionBorders.regionId, battle.regionId))
					)
				)
				.where(eq(regions.stateId, stateId))
				.orderBy(asc(regions.id))
		: [];
	if (!bordering.length) {
		return {
			side: null,
			reason: "To attack, take a region that borders the battle; to defend, travel into it.",
			stateId,
			deployFromRegionIds: [],
			airdropRegionIds: [],
			airdropReason: null
		};
	}
	if (stateId !== battle.attackerStateId) {
		return {
			side: null,
			reason: "Your state borders the battle, but you aren't a citizen of the attacking state.",
			stateId,
			deployFromRegionIds: [],
			airdropRegionIds: [],
			airdropReason: null
		};
	}

	// Paratroopers can drop past the front line, but only under friendly skies.
	const clearance = await airdropClearance(db, stateId, battle.regionId);
	const airdropRegionIds = clearance.cleared
		? (
				await db.select({ id: regions.id }).from(regions).where(eq(regions.stateId, stateId)).orderBy(asc(regions.id))
			).map((r) => r.id)
		: [];
	return {
		side: "attacker",
		reason: null,
		stateId,
		deployFromRegionIds: bordering.map((r) => r.id),
		airdropRegionIds,
		airdropReason: clearance.reason
	};
}

// ── Deployment and withdrawal ──────────────────────────────────────────────
// Formations join a battle as a whole: every ready member of a division or
// airgroup (or a lone ungrouped unit) gets a participant row. Front-line
// formations take up combat width; reserve formations wait behind them.

export class BattleError extends Error {}

export type DeploymentStance = "engaged" | "reserve";

export interface DeploymentSelection {
	kind: "group" | "unit";
	id: number;
	stance: DeploymentStance;
}

export interface DeploymentResult {
	/** Participant rows created. */
	deployed: number;
	/** Combat width the front-line picks ask for. */
	engagedWidth: number;
	maxWidth: number;
	stances: Record<DeploymentStance, number>;
	/** Units that could not be sent, with the reason. */
	skipped: string[];
}

/** A unit is fit for battle if it is trained, rested and still has men. */
export function isDeployableUnit(unit: {
	isTraining: boolean;
	isExercising: boolean;
	health: number;
	organization: number;
}): boolean {
	return (
		!unit.isTraining &&
		!unit.isExercising &&
		unit.health > 0 &&
		unit.organization > BATTLE_DEPLOYMENT.MIN_DEPLOY_ORGANIZATION
	);
}

/** Why a unit can't be sent, or null if it can. */
function deployBlocker(unit: {
	isTraining: boolean;
	isExercising: boolean;
	health: number;
	organization: number;
}): string | null {
	if (unit.isTraining) return "is still training";
	if (unit.isExercising) return "is on exercise";
	if (unit.health <= 0) return "has no strength left";
	if (unit.organization <= BATTLE_DEPLOYMENT.MIN_DEPLOY_ORGANIZATION) return "is too disorganised";
	return null;
}

/**
 * Send whole formations (or lone units) into a battle, from any region the
 * player's state owns that borders it (defenders: from the battle region).
 * A formation's ready members in those regions are sent together; members
 * that are training, resting or already fighting are reported and skipped.
 * Front-line picks must fit the terrain's combat width, reserves need not.
 */
export async function deployToBattle(
	db: Database,
	userId: string,
	battleId: number,
	selections: DeploymentSelection[]
): Promise<DeploymentResult> {
	const wanted = selections.filter((s) => Number.isInteger(s.id) && s.id > 0);
	if (!wanted.length) throw new BattleError("Select at least one formation or unit.");

	const battle = await db.query.battles.findFirst({ where: eq(battles.id, battleId) });
	if (!battle) throw new BattleError("Battle not found.");
	if (battle.phase === "ended") throw new BattleError("This battle is over.");

	const { side, reason, stateId, deployFromRegionIds, airdropRegionIds } = await battleSide(db, userId, battle);
	if (!side) throw new BattleError(reason ?? "You can't fight in this battle.");
	if (!deployFromRegionIds.length) throw new BattleError("You have no region to deploy from.");

	const maxWidth = TERRAIN_DATA[battle.terrain as Terrain]?.combatWidth ?? TERRAIN_DATA.plains.combatWidth;

	return db.transaction(async (tx) => {
		// Every unit the player owns: formations are resolved whole, but only
		// members standing in a deploy region (or airborne over one) can be sent.
		const units = await tx.select().from(militaryUnits).where(eq(militaryUnits.ownerId, userId));
		const deployableRegions = new Set(deployFromRegionIds);
		const airdropRegions = new Set(airdropRegionIds);
		const canReach = (unit: { regionId: number; unitType: string }) =>
			deployableRegions.has(unit.regionId) || (airdropRegions.has(unit.regionId) && isAirdropUnit(unit.unitType));
		const unitById = new Map(units.map((u) => [u.id, u]));
		const byGroup = new Map<number, typeof units>();
		for (const unit of units) {
			if (unit.groupId == null) continue;
			const list = byGroup.get(unit.groupId) ?? [];
			list.push(unit);
			byGroup.set(unit.groupId, list);
		}

		const groupIds = wanted.filter((s) => s.kind === "group").map((s) => s.id);
		const groups = groupIds.length ? await tx.select().from(unitGroups).where(inArray(unitGroups.id, groupIds)) : [];
		const groupById = new Map(groups.map((g) => [g.id, g]));

		const existing = new Set(
			(
				await tx
					.select({ unitId: battleParticipants.unitId })
					.from(battleParticipants)
					.where(eq(battleParticipants.battleId, battleId))
			).map((r) => r.unitId)
		);

		const skipped: string[] = [];
		// unitId → stance; a unit can only be picked once, first selection wins.
		const picked = new Map<number, DeploymentStance>();
		for (const selection of wanted) {
			let members: typeof units = [];
			let label: string;
			if (selection.kind === "group") {
				const group = groupById.get(selection.id);
				if (!group || group.ownerId !== userId || (stateId != null && group.stateId !== stateId)) {
					skipped.push(`Formation #${selection.id} isn't yours`);
					continue;
				}
				label = group.name;
				members = byGroup.get(selection.id) ?? [];
			} else {
				const unit = unitById.get(selection.id);
				if (!unit) {
					skipped.push(`Unit #${selection.id} isn't yours`);
					continue;
				}
				label = unit.name;
				members = [unit];
			}

			const here = members.filter(canReach);
			const elsewhere = members.length - here.length;
			if (!here.length) {
				skipped.push(`${label} has no units in a region you can deploy from`);
				continue;
			}
			if (elsewhere) {
				skipped.push(
					`${elsewhere} unit${elsewhere === 1 ? "" : "s"} of ${label} stayed behind (outside your deploy regions)`
				);
			}
			for (const unit of here) {
				if (picked.has(unit.id)) continue;
				if (existing.has(unit.id)) {
					skipped.push(`${unit.name} is already fighting here`);
					continue;
				}
				const why = deployBlocker(unit);
				if (why) {
					skipped.push(`${unit.name} ${why}`);
					continue;
				}
				picked.set(unit.id, selection.stance);
			}
		}

		if (!picked.size) throw new BattleError(skipped.join(" · ") || "Nothing could be deployed.");

		let engagedWidth = 0;
		for (const [unitId, stance] of picked) {
			if (stance !== "engaged") continue;
			const unit = unitById.get(unitId)!;
			engagedWidth += MILITARY_UNIT_TEMPLATES[unit.unitType as keyof typeof MILITARY_UNIT_TEMPLATES]?.combatWidth ?? 1;
		}
		if (engagedWidth > maxWidth) {
			throw new BattleError(
				`Those formations need ${engagedWidth} combat width, but this front is only ${maxWidth} wide. Send some to reserve.`
			);
		}

		const rows = [...picked].map(([unitId, stance]) => {
			const unit = unitById.get(unitId)!;
			return {
				battleId,
				unitId,
				side,
				currentStrength: unit.health,
				currentOrganization: unit.organization,
				maxStrength: 100,
				isEngaged: stance === "engaged"
			};
		});
		await tx.insert(battleParticipants).values(rows);

		const stances: Record<DeploymentStance, number> = { engaged: 0, reserve: 0 };
		for (const stance of picked.values()) stances[stance]++;
		return { deployed: rows.length, engagedWidth, maxWidth, stances, skipped };
	});
}

export interface WithdrawalResult {
	withdrawn: number;
	organizationLost: number;
}

/**
 * Pull the player's own participants back out of a battle. Sane limits: the
 * battle must still be running, only standing units can leave, and nobody may
 * pull the last standing unit of their side out - that would decide the
 * battle in the enemy's favour without a final round. Returning units keep
 * their strength but lose organisation for the hasty retreat.
 */
export async function withdrawFromBattle(
	db: Database,
	userId: string,
	battleId: number,
	participantIds: number[]
): Promise<WithdrawalResult> {
	const ids = [...new Set(participantIds)].filter((id) => Number.isInteger(id) && id > 0);
	if (!ids.length) throw new BattleError("Select at least one unit to withdraw.");

	return db.transaction(async (tx) => {
		const [battle] = await tx.select().from(battles).where(eq(battles.id, battleId));
		if (!battle) throw new BattleError("Battle not found.");
		if (battle.phase === "ended") throw new BattleError("This battle is over.");

		const rows = await tx
			.select({
				id: battleParticipants.id,
				side: battleParticipants.side,
				currentStrength: battleParticipants.currentStrength,
				currentOrganization: battleParticipants.currentOrganization,
				unitId: militaryUnits.id,
				ownerId: militaryUnits.ownerId,
				name: militaryUnits.name
			})
			.from(battleParticipants)
			.innerJoin(militaryUnits, eq(militaryUnits.id, battleParticipants.unitId))
			.where(and(eq(battleParticipants.battleId, battleId), inArray(battleParticipants.id, ids)));
		if (!rows.length) throw new BattleError("Those units aren't in this battle.");
		if (rows.some((r) => r.ownerId !== userId)) throw new BattleError("You can only withdraw your own units.");

		const standing = rows.filter((r) => r.currentStrength > 0);
		if (!standing.length) throw new BattleError("Those units are already lost.");

		// Don't let anyone abandon the last of their side: the next round would
		// end the battle without one.
		const all = await tx
			.select({ side: battleParticipants.side, strength: battleParticipants.currentStrength })
			.from(battleParticipants)
			.where(eq(battleParticipants.battleId, battleId));
		for (const side of ["attacker", "defender"] as const) {
			const standingOnSide = all.filter((p) => p.side === side && p.strength > 0).length;
			const leaving = standing.filter((r) => r.side === side).length;
			if (leaving > 0 && standingOnSide - leaving <= 0) {
				throw new BattleError(
					"That's the last standing unit on your side - withdrawing would end the battle. Wait for the next round."
				);
			}
		}

		const penalty = BATTLE_DEPLOYMENT.WITHDRAWAL_ORG_PENALTY;
		for (const row of standing) {
			await tx
				.update(militaryUnits)
				.set({
					health: row.currentStrength,
					organization: Math.max(0, row.currentOrganization - penalty),
					updatedAt: new Date()
				})
				.where(eq(militaryUnits.id, row.unitId));
			await tx.delete(battleParticipants).where(eq(battleParticipants.id, row.id));
		}
		return { withdrawn: standing.length, organizationLost: penalty };
	});
}

// src/routes/(authenticated)/(dock)/battle/[id]/+page.server.ts
// Battle console: both sides' forces as formations, the course of the fight,
// and for players who can fight here, deploying whole divisions/airgroups and
// withdrawing them. Combat itself runs hourly in the battle job
// (services/military/battle-engine.ts).
import { reportBattleRound } from "#lib/server/live/news.js";
import { error, fail } from "@sveltejs/kit";
import { asc, desc, eq, inArray, or } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import {
	battleParticipants,
	battleRounds,
	battles,
	commanders,
	militaryUnits,
	regionBorders,
	regions,
	unitGroups
} from "#lib/server/schema.js";
import { getLogoUrl } from "#lib/server/backblaze.js";
import {
	BATTLE_ORDERS,
	isBattleOrder,
	MILITARY_UNIT_TEMPLATES,
	commanderModifiers,
	formationStats,
	isAirdropUnit,
	regionConditions,
	regionTerrain
} from "#lib/config/index.js";
import {
	battleIntel,
	isFresh,
	resolveReconMissions,
	sideReports,
	viewerSide,
	type IntelPicture
} from "#lib/server/services/military/recon.js";
import { imageryInputs } from "#lib/server/services/military/imagery.js";
import { giveOrder, ordersView } from "#lib/server/services/military/battle-orders.js";
import { forecastViews } from "#lib/server/services/forecasts.js";
import { getRegionName } from "#lib/utils/formatting.js";
import { forecastBattle } from "#lib/utils/battle-forecast.js";
import { battleStrikeModifiers, strikeLog } from "#lib/server/services/military/strike.js";
import { airSupportFactors } from "#lib/server/services/military/commanders.js";
import {
	BattleError,
	PREPARATION_HOURS,
	TERRAIN_DATA,
	battleSide,
	deployToBattle,
	fortificationReduction,
	isDeployableUnit,
	processCombatRound,
	withdrawFromBattle,
	type DeploymentSelection,
	type DeploymentStance,
	type Terrain
} from "#lib/server/services/military/battle-engine.js";

const HOUR = 60 * 60 * 1000;

type Unit = typeof militaryUnits.$inferSelect;
type Group = typeof unitGroups.$inferSelect;

/** Combat width of a unit type. */
const widthOf = (unitType: string) =>
	MILITARY_UNIT_TEMPLATES[unitType as keyof typeof MILITARY_UNIT_TEMPLATES]?.combatWidth ?? 1;

/** The bits formationStats needs from a unit. */
const statUnit = (u: {
	unitType: string;
	health: number;
	organization: number;
	supplyLevel: number;
	fuel: number;
}) => ({
	unitType: u.unitType,
	health: u.health,
	organization: u.organization,
	supplyLevel: u.supplyLevel,
	fuel: u.fuel
});

export const load: PageServerLoad = async ({ params, locals }) => {
	const account = locals.account!;
	const battleId = Number(params.id);
	if (!Number.isInteger(battleId)) error(400, "Invalid battle ID");

	const battle = await db.query.battles.findFirst({
		where: eq(battles.id, battleId),
		with: {
			region: true,
			attackerState: true,
			defenderState: true,
			participants: {
				with: { unit: { with: { owner: { with: { profile: true } } } } },
				orderBy: asc(battleParticipants.joinedAt)
			},
			rounds: { orderBy: desc(battleRounds.roundNumber), limit: 48 }
		}
	});
	if (!battle) error(404, "Battle not found");

	const preparationEndsAt = new Date(battle.startedAt.getTime() + PREPARATION_HOURS * HOUR);
	// Rounds are fought on the hour by the battle job.
	const now = Date.now();
	const nextRoundAt =
		battle.phase === "ended"
			? null
			: new Date(
					Math.max(
						Math.ceil(now / HOUR) * HOUR,
						battle.phase === "active" ? 0 : Math.ceil(preparationEndsAt.getTime() / HOUR) * HOUR
					)
				);

	const [attackerLogo, defenderLogo, eligibility] = await Promise.all([
		getLogoUrl(battle.attackerState.logo),
		getLogoUrl(battle.defenderState.logo),
		battle.phase === "ended"
			? Promise.resolve({
					side: null,
					reason: "This battle is over.",
					stateId: null,
					deployFromRegionIds: [],
					airdropRegionIds: [],
					airdropReason: null
				})
			: battleSide(db, account.id, battle)
	]);

	// Avatars of everyone with a unit in the fight, for the force lists.
	const ownerAvatars = new Map(
		await Promise.all(
			[...new Map(battle.participants.map((p) => [p.unit.ownerId, p.unit.owner?.profile?.logo])).entries()].map(
				async ([id, logo]) => [id, logo ? await getLogoUrl(logo) : null] as const
			)
		)
	);

	const width = TERRAIN_DATA[battle.terrain as Terrain]?.combatWidth ?? TERRAIN_DATA.plains.combatWidth;
	const deployRegionIds = eligibility.deployFromRegionIds;
	const airdropRegionIds = eligibility.airdropRegionIds;

	// Every unit the player owns, so formations can show their full size; only
	// those in a deployable region (or paratroopers over an airdrop region) can
	// actually be sent. Every formation with a unit in the battle is loaded
	// too, for the force lists.
	const myUnits: Unit[] = eligibility.side
		? await db.select().from(militaryUnits).where(eq(militaryUnits.ownerId, account.id))
		: [];
	const canReach = (u: Unit) =>
		deployRegionIds.includes(u.regionId) || (airdropRegionIds.includes(u.regionId) && isAirdropUnit(u.unitType));
	const hereUnits = myUnits.filter(canReach);
	const inBattle = new Set(battle.participants.map((p) => p.unitId));
	const groupIds = [
		...new Set(
			[...hereUnits.map((u) => u.groupId), ...battle.participants.map((p) => p.unit.groupId)].filter(
				(id): id is number => id != null
			)
		)
	];
	const groups: Group[] = groupIds.length
		? await db.select().from(unitGroups).where(inArray(unitGroups.id, groupIds))
		: [];
	const groupById = new Map(groups.map((g) => [g.id, g]));
	const officerIds = [...new Set(groups.map((g) => g.commanderId).filter((id): id is number => id != null))];
	const officers = officerIds.length
		? await db.select().from(commanders).where(inArray(commanders.id, officerIds))
		: [];
	const officerById = new Map(officers.map((o) => [o.id, o]));
	const commanderOf = (group: Group | undefined) => {
		const officer = group?.commanderId != null ? officerById.get(group.commanderId) : undefined;
		return officer ? commanderModifiers(officer.traitIds, officer.experience, officer.health, officer.alive) : null;
	};
	const airSupportByGroup = await airSupportFactors(
		db,
		groups.filter((g) => g.kind === "division").map((g) => g.id),
		battle.region
	);
	const airSupportOf = (groupId: number) => airSupportByGroup.get(groupId) ?? 1;

	const forces = (side: "attacker" | "defender") => {
		const units = battle.participants
			.filter((p) => p.side === side)
			.map((p) => {
				const template = MILITARY_UNIT_TEMPLATES[p.unit.unitType];
				return {
					id: p.id,
					unitId: p.unitId,
					groupId: p.unit.groupId,
					name: p.unit.name,
					unitType: p.unit.unitType,
					ownerId: p.unit.ownerId,
					ownerName: p.unit.owner?.profile?.name ?? "Unknown",
					ownerAvatar: ownerAvatars.get(p.unit.ownerId) ?? null,
					isMine: p.unit.ownerId === account.id,
					strength: p.currentStrength,
					maxStrength: p.maxStrength,
					organization: p.currentOrganization,
					damageDealt: p.damageDealt,
					damageTaken: p.damageTaken,
					isEngaged: p.isEngaged && p.currentStrength > 0,
					destroyed: p.currentStrength <= 0,
					attack: template?.baseAttack ?? 0,
					defense: template?.baseDefense ?? 0,
					combatWidth: template?.combatWidth ?? 1
				};
			});
		const standing = units.filter((u) => !u.destroyed);

		// One card per formation: a division/airgroup holds its members
		// together, a lone unit is a formation of one.
		const formations: {
			key: string;
			name: string;
			kind: "division" | "airgroup" | null;
			commander: string | null;
			commanderMods: { attack: number; defense: number } | null;
			airSupport: number;
			supports: string | null;
			isMine: boolean;
			myParticipantIds: number[];
			isEngaged: boolean;
			destroyed: boolean;
			memberCount: number;
			standingCount: number;
			strength: number;
			maxStrength: number;
			organization: number;
			combatWidth: number;
			damageDealt: number;
			damageTaken: number;
			units: typeof units;
		}[] = [];
		const grouped = new Map<number, typeof units>();
		for (const unit of units) {
			if (unit.groupId == null) {
				formations.push(singleFormation(unit));
				continue;
			}
			const list = grouped.get(unit.groupId) ?? [];
			list.push(unit);
			grouped.set(unit.groupId, list);
		}
		for (const [groupId, members] of grouped) {
			const group = groupById.get(groupId);
			const commander = commanderOf(group);
			const airSupport = airSupportOf(groupId);
			const stats = formationStats({
				units: members.map((m) => ({
					unitType: m.unitType,
					health: m.strength,
					organization: m.organization
				})),
				templates: MILITARY_UNIT_TEMPLATES,
				commander,
				airSupport
			});
			const officer = group?.commanderId != null ? officerById.get(group.commanderId) : undefined;
			const supported = group?.supportsGroupId != null ? groupById.get(group.supportsGroupId) : undefined;
			formations.push({
				key: `g:${groupId}`,
				name: group?.name ?? `Formation #${groupId}`,
				kind: group?.kind ?? null,
				commander: officer ? `${officer.name}${officer.alive ? "" : " †"}` : null,
				commanderMods: commander ? { attack: commander.attack, defense: commander.defense } : null,
				airSupport,
				supports: supported?.name ?? null,
				isMine: members.some((m) => m.isMine),
				myParticipantIds: members.filter((m) => m.isMine && !m.destroyed).map((m) => m.id),
				isEngaged: members.some((m) => m.isEngaged),
				destroyed: members.every((m) => m.destroyed),
				memberCount: members.length,
				standingCount: members.filter((m) => !m.destroyed).length,
				strength: members.reduce((s, m) => s + (m.destroyed ? 0 : m.strength), 0),
				maxStrength: members.reduce((s, m) => s + m.maxStrength, 0),
				organization: members.length ? Math.round(members.reduce((s, m) => s + m.organization, 0) / members.length) : 0,
				combatWidth: stats.combatWidth,
				damageDealt: members.reduce((s, m) => s + m.damageDealt, 0),
				damageTaken: members.reduce((s, m) => s + m.damageTaken, 0),
				units: members
			});
		}

		// A lone ungrouped unit: a formation of one with no commander or air.
		function singleFormation(unit: (typeof units)[number]) {
			return {
				key: `u:${unit.unitId}`,
				name: unit.name,
				kind: null,
				commander: null,
				commanderMods: null,
				airSupport: 1,
				supports: null,
				isMine: unit.isMine,
				myParticipantIds: unit.isMine && !unit.destroyed ? [unit.id] : [],
				isEngaged: unit.isEngaged,
				destroyed: unit.destroyed,
				memberCount: 1,
				standingCount: unit.destroyed ? 0 : 1,
				strength: unit.strength,
				maxStrength: unit.maxStrength,
				organization: unit.organization,
				combatWidth: unit.combatWidth,
				damageDealt: unit.damageDealt,
				damageTaken: unit.damageTaken,
				units: [unit]
			};
		}

		return {
			units,
			formations,
			strength: standing.reduce((s, u) => s + u.strength, 0),
			maxStrength: units.reduce((s, u) => s + u.maxStrength, 0),
			usedWidth: units.filter((u) => u.isEngaged).reduce((s, u) => s + u.combatWidth, 0),
			maxWidth: width,
			damageDealt: units.reduce((s, u) => s + u.damageDealt, 0),
			standing: standing.length,
			destroyed: units.length - standing.length
		};
	};

	const [orders, forecasts] = await Promise.all([
		ordersView(db, battle, account.id, eligibility.side),
		forecastViews(db, [`battle:${battleId}`], account.id)
	]);

	// After-action analysis: project the remaining fight from recent damage.
	const attackerForces = forces("attacker");
	const defenderForces = forces("defender");
	const forecast = forecastBattle(
		battle.rounds.map((r) => ({
			number: r.roundNumber,
			attackerDamage: r.attackerTotalDamage,
			defenderDamage: r.defenderTotalDamage
		})),
		attackerForces.strength,
		defenderForces.strength
	);

	// What the player could still send: whole formations first, then
	// ungrouped units. Stats are aggregates over the ready members only.
	const deployable: {
		key: string;
		kind: "division" | "airgroup" | "unit";
		id: number;
		name: string;
		commander: string | null;
		commanderMods: { attack: number; defense: number } | null;
		airSupport: number;
		unitCount: number;
		elsewhereCount: number;
		readyCount: number;
		inBattleCount: number;
		restingCount: number;
		combatWidth: number;
		stats: ReturnType<typeof formationStats>;
		unitTypes: string[];
		regionIds: number[];
	}[] = [];
	if (eligibility.side) {
		const byGroup = new Map<number, Unit[]>();
		for (const unit of hereUnits) {
			if (unit.groupId == null) continue;
			const list = byGroup.get(unit.groupId) ?? [];
			list.push(unit);
			byGroup.set(unit.groupId, list);
		}
		for (const [groupId, members] of byGroup) {
			const group = groupById.get(groupId);
			if (!group || group.stateId !== eligibility.stateId) continue;
			const commander = commanderOf(group);
			const airSupport = airSupportOf(groupId);
			const ready = members.filter((u) => !inBattle.has(u.id) && isDeployableUnit(u));
			const officer = group.commanderId != null ? officerById.get(group.commanderId) : undefined;
			const total = myUnits.filter((u) => u.groupId === groupId).length;
			deployable.push({
				key: `g:${groupId}`,
				kind: group.kind,
				id: groupId,
				name: group.name,
				commander: officer ? `${officer.name}${officer.alive ? "" : " †"}` : null,
				commanderMods: commander ? { attack: commander.attack, defense: commander.defense } : null,
				airSupport,
				unitCount: total,
				elsewhereCount: total - members.length,
				readyCount: ready.length,
				inBattleCount: members.filter((u) => inBattle.has(u.id)).length,
				restingCount: members.filter((u) => !inBattle.has(u.id) && !isDeployableUnit(u)).length,
				combatWidth: ready.reduce((s, u) => s + widthOf(u.unitType), 0),
				// The card describes the whole formation; the width above is
				// what the ready members would take if sent.
				stats: formationStats({
					units: members.map(statUnit),
					templates: MILITARY_UNIT_TEMPLATES,
					commander,
					airSupport
				}),
				unitTypes: [...new Set(members.map((u) => u.unitType))],
				regionIds: [...new Set(members.map((u) => u.regionId))]
			});
		}
		for (const unit of hereUnits.filter((u) => u.groupId == null)) {
			const ready = !inBattle.has(unit.id) && isDeployableUnit(unit);
			deployable.push({
				key: `u:${unit.id}`,
				kind: "unit",
				id: unit.id,
				name: unit.name,
				commander: null,
				commanderMods: null,
				airSupport: 1,
				unitCount: 1,
				elsewhereCount: 0,
				readyCount: ready ? 1 : 0,
				inBattleCount: inBattle.has(unit.id) ? 1 : 0,
				restingCount: !inBattle.has(unit.id) && !ready ? 1 : 0,
				combatWidth: ready ? widthOf(unit.unitType) : 0,
				stats: formationStats({ units: [statUnit(unit)], templates: MILITARY_UNIT_TEMPLATES }),
				unitTypes: [unit.unitType],
				regionIds: [unit.regionId]
			});
		}
		const rank = { division: 0, airgroup: 1, unit: 2 } as const;
		deployable.sort((a, b) => rank[a.kind] - rank[b.kind] || a.name.localeCompare(b.name));
	}

	// Intel and targeting: what each side's fresh recon over the battle region
	// is worth this round (same rules the battle job fights with).
	await resolveReconMissions(db).catch((err) => console.error("Recon resolve failed:", err));
	const engagedOf = (side: "attacker" | "defender") => {
		const standing = battle.participants.filter((p) => p.side === side && p.currentStrength > 0);
		const engaged = standing.filter((p) => p.isEngaged);
		return engaged.length ? engaged : standing;
	};
	const intel = await battleIntel(db, battle, { attackers: engagedOf("attacker"), defenders: engagedOf("defender") });
	const intelPanel = (mods: typeof intel.attacker, picture: IntelPicture | null) => ({
		modifiers: mods,
		level: picture?.level ?? "none",
		coverage: picture ? Object.fromEntries(Object.entries(picture.categories).map(([c, v]) => [c, v.coverage])) : null,
		firingPositions: picture?.firingPositions ?? null,
		sensors: picture?.sensors ?? []
	});

	// Recon imagery of the battle area: only the viewer's own side's passes.
	const viewer = await viewerSide(db, account.id);
	const imageryReports = viewer
		? await sideReports(db, viewer.stateIds, { regionIds: [battle.regionId], limit: 6 })
		: [];
	const imagery = (await imageryInputs(db, imageryReports)).map((input, i) => ({
		input,
		fresh: isFresh(imageryReports[i]!),
		regionName: getRegionName(battle.regionId)
	}));

	// The air war over this battle: strikes flown on it, and what supply cuts
	// and IHL morale do to each side's output this round.
	// Tactical map geography: the battle region and its neighbouring regions
	// with their centres, real terrain and distances for the road network.
	const borderRows = await db
		.select({
			regionId: regionBorders.regionId,
			neighborId: regionBorders.neighborId,
			distanceKm: regionBorders.distanceKm
		})
		.from(regionBorders)
		.where(or(eq(regionBorders.regionId, battle.regionId), eq(regionBorders.neighborId, battle.regionId)));
	const borderInfo = new Map<number, number>();
	for (const row of borderRows) {
		const other = row.regionId === battle.regionId ? row.neighborId : row.regionId;
		if (other === battle.regionId) continue;
		const km = Number(row.distanceKm);
		const prev = borderInfo.get(other);
		if (prev == null || km < prev) borderInfo.set(other, km);
	}
	const neighborIds = [...borderInfo.keys()];
	const neighborRegions = neighborIds.length
		? await db
				.select({
					id: regions.id,
					latitude: regions.latitude,
					longitude: regions.longitude,
					terrain: regions.terrain,
					infrastructure: regions.infrastructure,
					airbase: regions.airbase,
					radar: regions.radar
				})
				.from(regions)
				.where(inArray(regions.id, neighborIds))
		: [];
	const tactical = {
		battleId: battle.id,
		regionId: battle.regionId,
		regionName: getRegionName(battle.regionId),
		center: { lat: Number(battle.region.latitude), lon: Number(battle.region.longitude) },
		radiusKm: 60,
		terrain: regionTerrain(battle.region),
		infrastructure: battle.region.infrastructure ?? 0,
		fortifications: battle.region.fortifications ?? 0,
		airbase: battle.region.airbase ?? 0,
		radar: battle.region.radar ?? 0,
		neighbors: neighborRegions
			.map((r) => ({
				id: r.id,
				name: getRegionName(r.id),
				lat: Number(r.latitude),
				lon: Number(r.longitude),
				distanceKm: borderInfo.get(r.id) ?? 50,
				terrain: r.terrain ?? null,
				infrastructure: r.infrastructure ?? 0,
				airbase: r.airbase ?? 0,
				radar: r.radar ?? 0
			}))
			.sort((a, b) => a.distanceKm - b.distanceKm || a.id - b.id)
	};

	const [strikes, strikeMods] = await Promise.all([
		strikeLog(db, { battleId: battle.id }, 15),
		battle.status === "ongoing" ? battleStrikeModifiers(db, battle) : Promise.resolve(null)
	]);

	return {
		conditions: regionConditions(battle.region),
		tactical,
		imagery,
		airWar: { log: strikes, modifiers: strikeMods },
		intel: {
			attacker: intelPanel(intel.attacker, intel.attackerPicture),
			defender: intelPanel(intel.defender, intel.defenderPicture)
		},
		battle: {
			id: battle.id,
			warId: battle.warId,
			regionId: battle.regionId,
			terrain: battle.terrain,
			phase: battle.phase,
			status: battle.status,
			startedAt: battle.startedAt,
			endedAt: battle.endedAt,
			fortification: battle.region.fortifications ?? 0,
			buildingsDestroyed: battle.buildingsDestroyed ?? null,
			fortificationReduction: fortificationReduction(battle.region.fortifications ?? 0)
		},
		attacker: {
			id: battle.attackerState.id,
			name: battle.attackerState.name,
			logo: attackerLogo,
			...attackerForces
		},
		defender: {
			id: battle.defenderState.id,
			name: battle.defenderState.name,
			logo: defenderLogo,
			...defenderForces
		},
		forecast,
		orders,
		call: forecasts[`battle:${battleId}`] ?? null,
		rounds: battle.rounds.map((r) => ({
			number: r.roundNumber,
			attackerDamage: r.attackerTotalDamage,
			defenderDamage: r.defenderTotalDamage,
			attackersEngaged: r.attackerUnitsEngaged,
			defendersEngaged: r.defenderUnitsEngaged,
			at: r.roundedAt
		})),
		preparationEndsAt,
		nextRoundAt,
		me: {
			side: eligibility.side,
			reason: eligibility.reason,
			stateId: eligibility.stateId,
			deployFromRegionIds: deployRegionIds,
			deployFromRegionNames: deployRegionIds.map((id) => getRegionName(id)),
			airdropRegionIds,
			airdropRegionNames: airdropRegionIds.map((id) => getRegionName(id)),
			airdropReason: eligibility.airdropReason,
			maxWidth: width,
			engagedWidth: battle.participants
				.filter((p) => p.side === eligibility.side && p.isEngaged && p.currentStrength > 0)
				.reduce((s, p) => s + widthOf(p.unit.unitType), 0),
			deployable,
			isAdmin: locals.account?.role === "admin"
		}
	};
};

/** Form values are `g:<groupId>:<stance>` or `u:<unitId>:<stance>`. */
function parseDeployments(values: FormDataEntryValue[]): DeploymentSelection[] {
	const out: DeploymentSelection[] = [];
	for (const value of values) {
		const [kind, idRaw, stanceRaw] = String(value).split(":");
		const id = Number(idRaw);
		if (!Number.isInteger(id) || id <= 0) continue;
		if (kind !== "g" && kind !== "u") continue;
		const stance: DeploymentStance = stanceRaw === "reserve" ? "reserve" : "engaged";
		out.push({ kind: kind === "g" ? "group" : "unit", id, stance });
	}
	return out;
}

const battleErrorMessage = (err: unknown) =>
	err instanceof BattleError ? err.message : "Something went wrong on the battlefield.";

export const actions: Actions = {
	order: async ({ request, params, locals }) => {
		const accountId = locals.account!.id;
		const battleId = Number(params.id);
		const order = (await request.formData()).get("order");
		if (!isBattleOrder(order)) return fail(400, { error: "Pick one of the three orders." });
		const [battle] = await db.select().from(battles).where(eq(battles.id, battleId)).limit(1);
		if (!battle) return fail(404, { error: "Battle not found." });
		const { side, reason } = await battleSide(db, accountId, battle);
		if (!side) return fail(403, { error: reason ?? "You don't fight in this battle." });
		const given = await giveOrder(db, battleId, accountId, side, order);
		if (!given) return fail(400, { error: "This battle is over." });
		return { success: true, message: `${BATTLE_ORDERS[order].label} it is. Sealed for round ${given.round}.` };
	},
	deploy: async ({ request, params, locals }) => {
		const form = await request.formData();
		const selections = parseDeployments(form.getAll("deploy"));
		if (!selections.length) return fail(400, { error: "Select at least one formation or unit." });
		try {
			const result = await deployToBattle(db, locals.account!.id, Number(params.id), selections);
			const parts = [`${result.deployed} unit${result.deployed === 1 ? "" : "s"} deployed`];
			if (result.stances.reserve) parts.push(`${result.stances.reserve} in reserve`);
			if (result.engagedWidth) parts.push(`${result.engagedWidth}/${result.maxWidth} frontage`);
			if (result.skipped.length) parts.push(result.skipped.join(" · "));
			return { success: true, message: `${parts.join(" · ")}.` };
		} catch (err) {
			return fail(400, { error: battleErrorMessage(err) });
		}
	},

	withdraw: async ({ request, params, locals }) => {
		const participantIds = (await request.formData()).getAll("participantIds").map(Number).filter(Number.isInteger);
		try {
			const result = await withdrawFromBattle(db, locals.account!.id, Number(params.id), participantIds);
			return {
				success: true,
				message: `${result.withdrawn} unit${result.withdrawn === 1 ? "" : "s"} withdrawn · −${result.organizationLost} organisation.`
			};
		} catch (err) {
			return fail(400, { error: battleErrorMessage(err) });
		}
	},

	// Rounds run hourly; admins can trigger one to test the battle system.
	fightRound: async ({ params, locals }) => {
		if (locals.account?.role !== "admin") return fail(403, { error: "Rounds are fought automatically every hour." });
		const result = await processCombatRound(db, Number(params.id));
		if (!result) return fail(400, { error: "This battle isn't in its fighting phase." });
		await reportBattleRound(db, Number(params.id), result);
		return {
			success: true,
			message: result.battleEnded
				? `Round ${result.roundNumber}: the battle is over, the ${result.winner}s won.`
				: `Round ${result.roundNumber} fought.`
		};
	}
};

// A single ministry's desk: who holds the office and the live figures it owns.
// Reading is limited to the president and the minister of the covering
// portfolio — the same authority the game uses for state decisions.
import { error } from "@sveltejs/kit";
import { and, eq } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import {
	civilianStances,
	closedZones,
	fleetShips,
	fleets,
	militaryUnits,
	ministers,
	parliamentaryProposals,
	regions,
	residences,
	stateEnergy,
	stateResearch,
	stateTreasury,
	states,
	tradeLanes,
	userProfiles
} from "#lib/server/schema.js";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { MINISTRIES, MINISTRY_META, roleLabel, type Ministry } from "#lib/config/index.js";
import { canManagePortfolio, stateRoles } from "#lib/server/services/government/authority.js";

/** Colour tone of a live figure: good news, bad news, or just a reading. */
type MetricTone = "positive" | "hostile" | "neutral";
type Metric = { label: string; value: string; tone: MetricTone };

export const load: PageServerLoad = async ({ params, locals }) => {
	const stateId = Number(params.id);
	const ministry = params.ministry as Ministry;
	if (!Number.isInteger(stateId) || !MINISTRIES.includes(ministry)) error(404, "Ministry not found");

	const [state] = await db
		.select({ id: states.id, name: states.name })
		.from(states)
		.where(eq(states.id, stateId))
		.limit(1);
	if (!state) error(404, "State not found");

	const roles = await stateRoles(db, locals.account!.id);
	if (!canManagePortfolio(roles, stateId, MINISTRY_META[ministry].portfolio)) {
		error(403, "Only this state's president or portfolio minister can open the ministry desk.");
	}

	const now = new Date();

	const [holderRow] = await db
		.select({
			userId: ministers.userId,
			name: userProfiles.name,
			logo: userProfiles.logo,
			appointedAt: ministers.appointedAt
		})
		.from(ministers)
		.innerJoin(userProfiles, eq(userProfiles.accountId, ministers.userId))
		.where(and(eq(ministers.stateId, stateId), eq(ministers.ministry, ministry)))
		.limit(1);

	// Shared readings: every ministry links to the same treasury, parliament and
	// region records, and several use them as their own live figures too.
	const [regionRows, treasuryRows, proposalRows] = await Promise.all([
		db
			.select({ id: regions.id, hospitals: regions.hospitals, infrastructure: regions.infrastructure })
			.from(regions)
			.where(eq(regions.stateId, stateId)),
		db
			.select({
				balance: stateTreasury.balance,
				debt: stateTreasury.debt,
				totalCollected: stateTreasury.totalCollected
			})
			.from(stateTreasury)
			.where(eq(stateTreasury.stateId, stateId))
			.limit(1),
		db
			.select({ status: parliamentaryProposals.status, votingEndsAt: parliamentaryProposals.votingEndsAt })
			.from(parliamentaryProposals)
			.where(eq(parliamentaryProposals.stateId, stateId))
	]);

	const treasury = treasuryRows[0];
	const openProposals = proposalRows.filter((p) => p.status === "active" && p.votingEndsAt > now).length;
	const hospitalLevels = regionRows.reduce((n, r) => n + (r.hospitals ?? 0), 0);
	const infrastructureLevels = regionRows.reduce((n, r) => n + (r.infrastructure ?? 0), 0);
	const treasuryBalance = Number(treasury?.balance ?? 0);
	const treasuryDebt = Number(treasury?.debt ?? 0);

	// Figures are deliberately small and cheap: each ministry shows the
	// handful of numbers its holder actually acts on. Tone marks whether a
	// reading is good news, bad news, or simply a count.
	let metrics: Metric[] = [];
	if (ministry === "economy") {
		metrics = [
			{
				label: "Treasury balance",
				value: treasuryBalance.toLocaleString(),
				tone: treasuryBalance < 0 ? "hostile" : treasuryBalance > 0 ? "positive" : "neutral"
			},
			{
				label: "Outstanding debt",
				value: treasuryDebt.toLocaleString(),
				tone: treasuryDebt > 0 ? "hostile" : "positive"
			},
			{
				label: "Total collected",
				value: Number(treasury?.totalCollected ?? 0).toLocaleString(),
				tone: Number(treasury?.totalCollected ?? 0) > 0 ? "positive" : "neutral"
			}
		];
	} else if (ministry === "energy") {
		const [energy] = await db.select().from(stateEnergy).where(eq(stateEnergy.stateId, stateId)).limit(1);
		const produced = Number(energy?.totalProduction ?? 0);
		const used = Number(energy?.usedProduction ?? 0);
		const utilisation = produced > 0 ? Math.round((used / produced) * 100) : null;
		const fuelFactor = energy?.fuelFactor ?? 100;
		metrics = [
			{ label: "Grid output", value: produced.toLocaleString(), tone: "neutral" },
			{ label: "Power used", value: used.toLocaleString(), tone: "neutral" },
			{
				label: "Utilisation",
				value: utilisation === null ? "—" : `${utilisation}%`,
				tone:
					utilisation === null ? "neutral" : utilisation > 100 ? "hostile" : utilisation > 85 ? "neutral" : "positive"
			},
			{
				label: "Fuel factor",
				value: `${fuelFactor}%`,
				tone: fuelFactor < 100 ? "hostile" : "positive"
			}
		];
	} else if (ministry === "trade") {
		const [lanes, zones] = await Promise.all([
			db.select({ id: tradeLanes.id }).from(tradeLanes).where(eq(tradeLanes.stateId, stateId)),
			db.select({ id: closedZones.id }).from(closedZones).where(eq(closedZones.stateId, stateId))
		]);
		metrics = [
			{
				label: "Open lanes",
				value: String(lanes.length),
				tone: lanes.length > 0 ? "positive" : "neutral"
			},
			{
				label: "Declared closures",
				value: String(zones.length),
				tone: zones.length > 0 ? "hostile" : "positive"
			}
		];
	} else if (ministry === "foreign_affairs") {
		const stances = await db
			.select({ id: civilianStances.id })
			.from(civilianStances)
			.where(eq(civilianStances.observerStateId, stateId));
		metrics = [{ label: "Bilateral stances tracked", value: String(stances.length), tone: "neutral" }];
	} else if (ministry === "defense") {
		const [units, ships, nationalFleets] = await Promise.all([
			db.select({ id: militaryUnits.id }).from(militaryUnits).where(eq(militaryUnits.stateId, stateId)),
			db.select({ id: fleetShips.id }).from(fleetShips).where(eq(fleetShips.stateId, stateId)),
			db.select({ id: fleets.id }).from(fleets).where(eq(fleets.stateId, stateId))
		]);
		metrics = [
			{ label: "Units", value: String(units.length), tone: units.length > 0 ? "positive" : "neutral" },
			{ label: "Ships", value: String(ships.length), tone: ships.length > 0 ? "positive" : "neutral" },
			{
				label: "Fleets",
				value: String(nationalFleets.length),
				tone: nationalFleets.length > 0 ? "positive" : "neutral"
			}
		];
	} else if (ministry === "interior") {
		const residents = await db
			.select({ regionId: residences.regionId })
			.from(residences)
			.innerJoin(regions, eq(residences.regionId, regions.id))
			.where(eq(regions.stateId, stateId));
		metrics = [
			{ label: "Regions", value: String(regionRows.length), tone: "neutral" },
			{
				label: "Residents",
				value: String(residents.length),
				tone: residents.length > 0 ? "positive" : "neutral"
			},
			{
				label: "Hospital levels",
				value: String(hospitalLevels),
				tone: hospitalLevels > 0 ? "positive" : "neutral"
			},
			{
				label: "Infrastructure levels",
				value: String(infrastructureLevels),
				tone: infrastructureLevels > 0 ? "positive" : "neutral"
			}
		];
	} else if (ministry === "science") {
		const research = await db
			.select({ level: stateResearch.level })
			.from(stateResearch)
			.where(eq(stateResearch.stateId, stateId));
		const totalLevels = research.reduce((n, r) => n + r.level, 0);
		metrics = [
			{ label: "Research areas", value: String(research.length), tone: "neutral" },
			{ label: "Total levels", value: String(totalLevels), tone: totalLevels > 0 ? "positive" : "neutral" }
		];
	} else {
		metrics = [
			{
				label: "Hospital levels",
				value: String(hospitalLevels),
				tone: hospitalLevels > 0 ? "positive" : "hostile"
			}
		];
	}

	const appointedAt = holderRow?.appointedAt;
	const daysInOffice = appointedAt ? Math.max(0, Math.floor((now.getTime() - appointedAt.getTime()) / 86_400_000)) : 0;

	return {
		state,
		ministry,
		spec: MINISTRY_META[ministry],
		portfolioLabel: roleLabel(MINISTRY_META[ministry].portfolio),
		holder: holderRow?.userId
			? {
					id: holderRow.userId,
					name: holderRow.name,
					avatar: await getLogoUrl(holderRow.logo),
					appointedAt: holderRow.appointedAt.toISOString(),
					daysInOffice
				}
			: null,
		metrics,
		// The three offices every desk can reach, with the figures that make
		// each link worth opening.
		related: {
			proposals: { open: openProposals, total: proposalRows.length },
			treasury: { balance: treasuryBalance, debt: treasuryDebt },
			regions: { count: regionRows.length, hospitalLevels, infrastructureLevels }
		},
		tools: MINISTRY_META[ministry].tools.map((t) => ({ ...t, href: t.href.replace("{id}", String(stateId)) }))
	};
};

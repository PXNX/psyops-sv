// src/lib/server/services/military/imagery.ts
// What the imagery renderer needs beyond a report's findings: the region's
// position and terrain, and strikes on it in the two days before the pass.
// Callers pass only reports the viewer's side may read (sideReports).
import { and, eq, gt, gte, inArray, lte } from "drizzle-orm";
import type { Database } from "../../db";
import { powerPlants, regionEffects, regions, stateEffects, strikes, type IntelReport } from "../../schema";
import { regionTerrain, regionAreaKm2, regionPopulation } from "#lib/config/index.js";
import { toImageryInput, type ImageryContext, type ImageryInput } from "#lib/utils/sensor-image.js";

const HOUR = 3600_000;
/** Strikes older than this before a pass leave no marks worth drawing. */
const STRIKE_WINDOW_H = 48;

type Report = Pick<IntelReport, "id" | "regionId" | "sensor" | "findings" | "observedAt">;

/** Per report: the region context its frame is drawn with. */
export async function imageryContexts(db: Database, reports: Report[]): Promise<Map<number, ImageryContext>> {
	if (!reports.length) return new Map();
	const regionIds = [...new Set(reports.map((r) => r.regionId))];
	const times = reports.map((r) => r.observedAt.getTime());
	const windowStart = new Date(Math.min(...times) - STRIKE_WINDOW_H * HOUR);
	const windowEnd = new Date(Math.max(...times));
	const [regionRows, strikeRows] = await Promise.all([
		db
			.select({
				id: regions.id,
				stateId: regions.stateId,
				lat: regions.latitude,
				lon: regions.longitude,
				terrain: regions.terrain,
				infrastructure: regions.infrastructure,
				// Population and the land area it sits on: what makes a frame read
				// as an empty countryside or a dense city.
				population: regions.population,
				economy: regions.economy,
				education: regions.education,
				hospitals: regions.hospitals
			})
			.from(regions)
			.where(inArray(regions.id, regionIds)),
		db
			.select({
				id: strikes.id,
				regionId: strikes.regionId,
				target: strikes.target,
				weapon: strikes.weapon,
				outcome: strikes.outcome,
				createdAt: strikes.createdAt
			})
			.from(strikes)
			.where(
				and(
					inArray(strikes.regionId, regionIds),
					gte(strikes.createdAt, windowStart),
					lte(strikes.createdAt, windowEnd)
				)
			)
	]);

	const stateIds = [...new Set(regionRows.map((r) => r.stateId).filter((id): id is number => id != null))];
	const [gridEffects, energyEffects, plantRows] = stateIds.length
		? await Promise.all([
				db
					.select({
						stateId: stateEffects.stateId,
						magnitude: stateEffects.magnitude,
						expiresAt: stateEffects.expiresAt
					})
					.from(stateEffects)
					.where(
						and(
							inArray(stateEffects.stateId, stateIds),
							eq(stateEffects.kind, "grid_degraded"),
							gt(stateEffects.expiresAt, windowStart),
							lte(stateEffects.startsAt, windowEnd)
						)
					),
				db
					.select({
						stateId: regionEffects.stateId,
						magnitude: regionEffects.magnitude,
						expiresAt: regionEffects.expiresAt,
						startsAt: regionEffects.startsAt
					})
					.from(regionEffects)
					.where(
						and(
							inArray(regionEffects.stateId, stateIds),
							eq(regionEffects.kind, "energy"),
							gt(regionEffects.expiresAt, windowStart),
							lte(regionEffects.startsAt, windowEnd)
						)
					),
				db
					.select({
						stateId: powerPlants.stateId,
						powerOutput: powerPlants.powerOutput,
						isOperational: powerPlants.isOperational,
						isUnderConstruction: powerPlants.isUnderConstruction
					})
					.from(powerPlants)
					.where(inArray(powerPlants.stateId, stateIds))
			])
		: [[], [], []];

	const plantOutageByState = new Map<number, number>();
	for (const stateId of stateIds) {
		const plants = plantRows.filter((p) => p.stateId === stateId && !p.isUnderConstruction);
		const total = plants.reduce((s, p) => s + Math.max(0, p.powerOutput), 0);
		if (total <= 0) continue;
		const offline = plants.filter((p) => !p.isOperational).reduce((s, p) => s + Math.max(0, p.powerOutput), 0);
		plantOutageByState.set(stateId, Math.max(0, Math.min(1, offline / total)));
	}

	const regionById = new Map(regionRows.map((r) => [r.id, r]));
	const contexts = reports.map((r): [number, ImageryContext] => {
		const region = regionById.get(r.regionId);
		const at = r.observedAt.getTime();
		// Population / area give the frame its density; both are pure derivations.
		const population = region ? regionPopulation(region) : null;
		const density = region && population != null ? Math.round((population / regionAreaKm2(region)) * 10) / 10 : null;
		let blackout = 0;
		if (region?.stateId) {
			const gridMag = gridEffects
				.filter((e) => e.stateId === region.stateId && e.expiresAt.getTime() > at)
				.reduce((m, e) => Math.max(m, e.magnitude), 0);
			const energyMags = energyEffects
				.filter((e) => e.stateId === region.stateId && e.expiresAt.getTime() > at && e.startsAt.getTime() <= at)
				.map((e) => e.magnitude);
			// Stacked energy damage (same diminishing model as strike.ts) gives a blackout share.
			let energyPenalty = 0;
			for (const mag of energyMags.sort((a, b) => b - a)) {
				energyPenalty += mag * (1 - energyPenalty);
			}
			const plantOutage = plantOutageByState.get(region.stateId) ?? 0;
			// Destroyed/non-operational power plants or grid attacks darken night lights.
			blackout = Math.max(0, Math.min(1, Math.max(gridMag, energyPenalty, plantOutage)));
		}
		return [
			r.id,
			{
				lat: region?.lat != null ? Number(region.lat) : null,
				lon: region?.lon != null ? Number(region.lon) : null,
				terrain: region ? regionTerrain(region) : "plains",
				strikes: strikeRows
					.filter((s) => s.regionId === r.regionId && s.createdAt.getTime() <= at)
					.filter((s) => at - s.createdAt.getTime() <= STRIKE_WINDOW_H * HOUR)
					.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
					.map((s) => ({
						id: s.id,
						target: s.target,
						weapon: s.weapon,
						outcome: s.outcome,
						hoursBefore: Math.round(((at - s.createdAt.getTime()) / HOUR) * 10) / 10
					})),
				infrastructure: region?.infrastructure ?? null,
				blackout,
				population,
				populationDensity: density
			}
		];
	});
	return new Map(contexts);
}

/** Reports ready for the renderer. */
export async function imageryInputs(db: Database, reports: Report[]): Promise<ImageryInput[]> {
	const ctx = await imageryContexts(db, reports);
	return reports.map((r) => toImageryInput(r, ctx.get(r.id)!));
}

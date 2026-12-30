// src/lib/tactical/terrain.ts
// Terrain, rivers and settlements for the battle sector. Everything is derived
// deterministically from the region's real terrain type and a battle seed.

import { clamp, dist, pointInPolygon, type Pt } from "./geo";
import { fbmNoise, hash32, mulberry32, valueNoise } from "./hash";
import { EXTENT, neighborPoint, type RoadNetwork } from "./roads";
import type { Settlement, TacticalGeography, TerrainClass } from "./types";

export interface TerrainCell {
	col: number;
	row: number;
	x: number;
	y: number;
	elev: number;
	cls: TerrainClass;
}

export interface TerrainGrid {
	cols: number;
	rows: number;
	cellW: number;
	cellH: number;
	halfW: number;
	halfH: number;
	cells: TerrainCell[];
	vertices: Float32Array;
	cols1: number;
	rows1: number;
}

export interface RiverLine {
	id: number;
	points: Pt[];
	widthKm: number;
}

export interface ContourSegment {
	level: number;
	a: Pt;
	b: Pt;
}

export const TERRAIN_CLASSES: TerrainClass[] = ["clear", "forest", "slow", "restricted", "urban", "water"];

export const TERRAIN_LABEL: Record<TerrainClass, string> = {
	clear: "Clear",
	forest: "Forest",
	slow: "Slow going",
	restricted: "Restricted",
	urban: "Dense urban",
	water: "Water"
};

export const TERRAIN_SWATCH: Record<TerrainClass, string> = {
	clear: "#e6e1c6",
	forest: "#a9c79b",
	slow: "#c2b184",
	restricted: "#b9c4b0",
	urban: "#c9b3c4",
	water: "#8db9dc"
};

export const TERRAIN_FILL: Record<TerrainClass, string> = {
	clear: "#dde7d2",
	forest: "#b7d2a6",
	slow: "#d7c99f",
	restricted: "#cbd6c2",
	urban: "#dcc9d4",
	water: "#a9c9e4"
};

/** Base cover each terrain class gives, used by the terrain inspector. */
export const TERRAIN_COVER: Record<TerrainClass, number> = {
	clear: 20,
	forest: 55,
	slow: 35,
	restricted: 50,
	urban: 70,
	water: 0
};

const BASE_WEIGHTS: Record<string, Partial<Record<TerrainClass, number>>> = {
	urban: { urban: 0.42, clear: 0.22, restricted: 0.14, forest: 0.12, slow: 0.1 },
	city: { urban: 0.46, clear: 0.2, restricted: 0.14, forest: 0.1, slow: 0.1 },
	town: { urban: 0.24, clear: 0.34, forest: 0.2, restricted: 0.12, slow: 0.1 },
	forest: { forest: 0.56, clear: 0.2, slow: 0.12, restricted: 0.12 },
	jungle: { forest: 0.52, restricted: 0.2, clear: 0.16, slow: 0.12 },
	hills: { slow: 0.42, forest: 0.24, clear: 0.22, restricted: 0.12 },
	mountain: { slow: 0.5, forest: 0.2, restricted: 0.16, clear: 0.14 },
	lake: { water: 0.38, clear: 0.26, forest: 0.18, restricted: 0.12, slow: 0.06 },
	shore: { clear: 0.36, water: 0.24, forest: 0.18, restricted: 0.14, slow: 0.08 },
	desert: { clear: 0.66, slow: 0.18, restricted: 0.08, urban: 0.04, forest: 0.04 },
	plains: { clear: 0.52, forest: 0.2, slow: 0.1, restricted: 0.08, urban: 0.1 },
	fields: { clear: 0.56, forest: 0.18, slow: 0.08, restricted: 0.1, urban: 0.08 }
};

const HAMLET_NAMES = ["Old Mill", "Crossroads", "Claypit", "Waterworks", "North Farm", "Brickworks"];

function terrainKey(terrain: string | null | undefined): string {
	const t = (terrain ?? "plains").toLowerCase();
	return BASE_WEIGHTS[t] ? t : "plains";
}

/** Build the rivers of the sector before terrain, so footprints can clip along them. */
export function buildRivers(geo: TacticalGeography): RiverLine[] {
	const seed = hash32(geo.battleId, geo.regionId, 0x21ab);
	const rng = mulberry32(seed);
	const { halfW, halfH } = EXTENT;
	const rivers: RiverLine[] = [];

	// Main river meandering across the middle of the sector.
	{
		const phase = rng() * Math.PI * 2;
		const offset = (rng() - 0.5) * 10;
		const amp = 10 + rng() * 9;
		const points: Pt[] = [];
		const n = 26;
		for (let i = 0; i <= n; i++) {
			const t = i / n;
			const x = -halfW * 1.08 + t * halfW * 2.16;
			const y = offset + Math.sin(t * Math.PI * 2.1 + phase) * amp + Math.sin(t * Math.PI * 5.2 + phase * 0.6) * 3;
			points.push({ x, y: clamp(y, -halfH * 0.85, halfH * 0.85) });
		}
		rivers.push({ id: 1, points, widthKm: 0.55 });
	}

	// A tributary crossing near one flank, so some units sit adjacent to water.
	{
		const side = rng() > 0.5 ? 1 : -1;
		const xBase = side * (18 + rng() * 14);
		const phase = rng() * Math.PI * 2;
		const points: Pt[] = [];
		const n = 20;
		for (let i = 0; i <= n; i++) {
			const t = i / n;
			const y = -halfH * 1.05 + t * halfH * 2.1;
			const x = xBase + Math.sin(t * Math.PI * 2.6 + phase) * 8 + Math.sin(t * Math.PI * 6) * 2.5;
			points.push({ x: clamp(x, -halfW * 0.95, halfW * 0.95), y });
		}
		rivers.push({ id: 2, points, widthKm: 0.4 });
	}
	return rivers;
}

/** Build the terrain grid: one cell per ~1.7 km, with vertex elevations. */
export function buildTerrainGrid(
	geo: TacticalGeography,
	neighbors: { id: number; lat: number; lon: number }[] = []
): TerrainGrid {
	const seed = hash32(geo.regionId, 0x7e44);
	const { halfW, halfH } = EXTENT;
	const cols = 64;
	const rows = 44;
	const cellW = (halfW * 2) / cols;
	const cellH = (halfH * 2) / rows;
	const cols1 = cols + 1;
	const rows1 = rows + 1;
	const key = terrainKey(geo.terrain);
	const base = BASE_WEIGHTS[key]!;
	const rugged = key === "mountain" || key === "hills";
	const wet = key === "lake" || key === "shore";

	const vertices = new Float32Array(cols1 * rows1);
	for (let r = 0; r < rows1; r++) {
		for (let c = 0; c < cols1; c++) {
			const nx = c / cols;
			const ny = r / rows;
			const dx = nx - 0.5;
			const dy = ny - 0.5;
			const d = Math.hypot(dx, dy);
			let elev = 0.16 + fbmNoise(nx * 3.4, ny * 3.4, seed) * 0.62;
			if (rugged) elev += 0.14 * (1 - d * 1.2);
			if (wet) elev -= 0.18 * Math.exp(-(d * d) / 0.05);
			vertices[r * cols1 + c] = clamp(elev, 0.02, 0.98);
		}
	}

	const neighborPts = neighbors.map((n) =>
		neighborPoint(geo.center, { ...n, distanceKm: 0, terrain: null, infrastructure: null, airbase: null, radar: null })
	);
	const urbanCenters = [{ x: 0, y: 0, strength: key === "urban" || key === "city" ? 4.2 : key === "town" ? 2.6 : 0.8 }];
	for (const p of neighborPts) urbanCenters.push({ x: p.x, y: p.y, strength: 1.4 });

	const cells: TerrainCell[] = [];
	for (let row = 0; row < rows; row++) {
		for (let col = 0; col < cols; col++) {
			const x = -halfW + (col + 0.5) * cellW;
			const y = -halfH + (row + 0.5) * cellH;
			const noise = valueNoise(col * 0.2, row * 0.2, seed) * 0.6 + fbmNoise(col * 0.08, row * 0.08, seed + 31) * 0.4;
			const elev = vertices[row * cols1 + col]!;
			const scores: Record<TerrainClass, number> = { clear: 0, forest: 0, slow: 0, restricted: 0, urban: 0, water: 0 };
			for (const cls of TERRAIN_CLASSES) {
				const w = base[cls] ?? 0;
				if (w <= 0) continue;
				let s = w * (0.35 + 1.3 * noise);
				if (cls === "slow" && elev > 0.55) s *= 1 + (elev - 0.55) * 2.4;
				if (cls === "forest" && elev > 0.72) s *= 0.7;
				if (cls === "restricted") s *= 0.7 + noise * 0.8;
				scores[cls] = s;
			}
			for (const uc of urbanCenters) {
				const d = Math.hypot(x - uc.x, y - uc.y);
				const boost = Math.exp(-(d * d) / (2 * 6.5 * 6.5));
				scores.urban += boost * uc.strength * 0.5;
			}
			if (wet) {
				const d = Math.hypot(x, y);
				scores.water += Math.exp(-(d * d) / (2 * 11 * 11)) * (key === "lake" ? 2.6 : 1.7);
			}
			// A small pond or marsh in low ground.
			if (elev < 0.22) scores.water += (0.22 - elev) * 3.5;

			let best: TerrainClass = "clear";
			let bestScore = -1;
			for (const cls of TERRAIN_CLASSES) {
				if (scores[cls] > bestScore) {
					best = cls;
					bestScore = scores[cls];
				}
			}
			cells.push({ col, row, x, y, elev, cls: best });
		}
	}
	return { cols, rows, cellW, cellH, halfW, halfH, cells, vertices, cols1, rows1 };
}

export function cellAt(grid: TerrainGrid, x: number, y: number): TerrainCell | null {
	const col = Math.floor((x + grid.halfW) / grid.cellW);
	const row = Math.floor((y + grid.halfH) / grid.cellH);
	if (col < 0 || col >= grid.cols || row < 0 || row >= grid.rows) return null;
	return grid.cells[row * grid.cols + col] ?? null;
}

export interface TerrainComposition {
	shares: { cls: TerrainClass; share: number }[];
	dominant: TerrainClass;
	dominantShare: number;
	averageElevation: number;
}

/** Terrain mix under a footprint polygon, sampled at cell centres. */
export function footprintComposition(grid: TerrainGrid, polygon: Pt[]): TerrainComposition {
	const counts: Record<TerrainClass, number> = { clear: 0, forest: 0, slow: 0, restricted: 0, urban: 0, water: 0 };
	let total = 0;
	let elevSum = 0;
	// Bounding box filter first, then exact point-in-polygon.
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const p of polygon) {
		minX = Math.min(minX, p.x);
		minY = Math.min(minY, p.y);
		maxX = Math.max(maxX, p.x);
		maxY = Math.max(maxY, p.y);
	}
	for (const cell of grid.cells) {
		if (cell.x < minX - grid.cellW || cell.x > maxX + grid.cellW) continue;
		if (cell.y < minY - grid.cellH || cell.y > maxY + grid.cellH) continue;
		if (!pointInPolygon(cell, polygon)) continue;
		counts[cell.cls]++;
		elevSum += cell.elev;
		total++;
	}
	if (total === 0) {
		// Tiny footprint: fall back to the cell under the polygon centroid.
		let cx = 0;
		let cy = 0;
		for (const p of polygon) {
			cx += p.x;
			cy += p.y;
		}
		const cell = cellAt(grid, cx / Math.max(1, polygon.length), cy / Math.max(1, polygon.length));
		if (cell) {
			counts[cell.cls] = 1;
			total = 1;
			elevSum = cell.elev;
		}
	}
	const shares = TERRAIN_CLASSES.map((cls) => ({ cls, share: total ? counts[cls] / total : 0 })).filter(
		(s) => s.share > 0
	);
	shares.sort((a, b) => b.share - a.share || TERRAIN_CLASSES.indexOf(a.cls) - TERRAIN_CLASSES.indexOf(b.cls));
	const dominant = shares[0]?.cls ?? "clear";
	return {
		shares,
		dominant,
		dominantShare: shares[0]?.share ?? 0,
		averageElevation: total ? elevSum / total : 0.5
	};
}

/** Contour line segments from the elevation grid (marching squares per cell). */
export function buildContours(grid: TerrainGrid, levels = [0.32, 0.46, 0.6, 0.74]): ContourSegment[] {
	const segments: ContourSegment[] = [];
	const { cols, rows, cols1, halfW, halfH, cellW, cellH, vertices } = grid;
	const vx = (c: number) => -halfW + c * cellW;
	const vy = (r: number) => -halfH + r * cellH;
	const v = (c: number, r: number) => vertices[r * cols1 + c]!;
	for (const level of levels) {
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				const tl = v(c, r);
				const tr = v(c + 1, r);
				const br = v(c + 1, r + 1);
				const bl = v(c, r + 1);
				const idx = (tl > level ? 8 : 0) | (tr > level ? 4 : 0) | (br > level ? 2 : 0) | (bl > level ? 1 : 0);
				if (idx === 0 || idx === 15) continue;
				const pt = (c1: number, r1: number, c2: number, r2: number): Pt => {
					const a = v(c1, r1);
					const b = v(c2, r2);
					const t = Math.abs(b - a) < 1e-9 ? 0.5 : clamp((level - a) / (b - a), 0, 1);
					return { x: vx(c1) + (vx(c2) - vx(c1)) * t, y: vy(r1) + (vy(r2) - vy(r1)) * t };
				};
				const top = () => pt(c, r, c + 1, r);
				const right = () => pt(c + 1, r, c + 1, r + 1);
				const bottom = () => pt(c, r + 1, c + 1, r + 1);
				const left = () => pt(c, r, c, r + 1);
				const emit = (a: Pt, b: Pt) => segments.push({ level, a, b });
				switch (idx) {
					case 1:
					case 14:
						emit(left(), bottom());
						break;
					case 2:
					case 13:
						emit(bottom(), right());
						break;
					case 3:
					case 12:
						emit(left(), right());
						break;
					case 4:
					case 11:
						emit(top(), right());
						break;
					case 5:
						emit(left(), top());
						emit(bottom(), right());
						break;
					case 6:
					case 9:
						emit(top(), bottom());
						break;
					case 7:
					case 8:
						emit(left(), top());
						break;
					case 10:
						emit(top(), right());
						emit(left(), bottom());
						break;
				}
			}
		}
	}
	return segments;
}

/** Settlements and installations shown on the topo map. */
export function buildSettlements(geo: TacticalGeography, network?: RoadNetwork): Settlement[] {
	const seed = hash32(geo.regionId, 0x51e1);
	const rng = mulberry32(seed);
	const out: Settlement[] = [{ id: "center", name: geo.regionName, point: { x: 0, y: 0 }, kind: "city" }];

	if (geo.airbase > 0) {
		out.push({ id: "airbase", name: `${geo.regionName} Air Base`, point: { x: 5, y: -4 }, kind: "airfield" });
	}
	if (geo.radar > 0) {
		out.push({ id: "radar", name: "Radar Site", point: { x: -5, y: -4 }, kind: "radar" });
	}
	if ((geo.terrain === "shore" || geo.terrain === "lake") && (geo.infrastructure ?? 0) >= 2) {
		out.push({ id: "port", name: `${geo.regionName} Port`, point: { x: 2, y: 6 }, kind: "port" });
	}

	for (const n of geo.neighbors.slice(0, 10)) {
		const point = neighborPoint(geo.center, n);
		out.push({ id: `n${n.id}`, name: n.name, point, kind: "town" });
		if ((n.airbase ?? 0) > 0) {
			out.push({
				id: `air-${n.id}`,
				name: `${n.name} Airfield`,
				point: { x: point.x - 2, y: point.y - 2 },
				kind: "airfield"
			});
		}
		if ((n.radar ?? 0) > 0) {
			out.push({
				id: `rad-${n.id}`,
				name: `${n.name} Radar`,
				point: { x: point.x + 2, y: point.y - 2 },
				kind: "radar"
			});
		}
	}

	const count = 4;
	for (let i = 0; i < count; i++) {
		for (let attempt = 0; attempt < 8; attempt++) {
			const a = rng() * Math.PI * 2;
			const r = 14 + rng() * 22;
			const p = { x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * 0.68 };
			const tooClose =
				out.some((s) => dist(s.point, p) < 12) || Math.abs(p.x) > EXTENT.halfW - 6 || Math.abs(p.y) > EXTENT.halfH - 6;
			if (tooClose) continue;
			out.push({ id: `v${i}`, name: HAMLET_NAMES[(seed + i) % HAMLET_NAMES.length]!, point: p, kind: "village" });
			break;
		}
	}
	void network;
	return out;
}

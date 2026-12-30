#!/usr/bin/env bun
// scripts/bake-sector.ts — bake a deterministic battle-sector JSON asset.
//
//   bun --smol scripts/bake-sector.ts --region 42 --center 54.5,22.3 --out sector.json --input overpass.json
//   bun --smol scripts/bake-sector.ts --region 42 --center 54.5,22.3 --out sector.json --source overpass
//
// Reads local Overpass API JSON or queries the Overpass API for the sector
// bounding box, optionally bakes a keyless Terrarium elevation heightmap
// (AWS Terrain Tiles / Mapzen joerd), then writes a finalised, checksummed
// BakedSector atomically.

import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { inflateSync } from "node:zlib";
import {
	attributionLines,
	buildSectorFromOverpass,
	finalizeSector,
	SECTOR_LIMITS,
	type BakedSector,
	type SectorAttribution,
	type SectorHeightmap
} from "../src/lib/tactical/geodata.js";
import type { LatLon } from "../src/lib/tactical/geo.js";

const DEFAULT_OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const USER_AGENT = "psyops-sv-bake-sector/1.0 (+https://github.com/PXNX/psyops-sv)";
const KM_PER_DEG_LAT = 110.57;
const KM_PER_DEG_LON = 111.32;
const TERRARIUM_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const HEIGHTMAP_COLS = 128;
const HEIGHTMAP_ROWS = 88;
const TERRARIUM_ATTRIBUTION: SectorAttribution = {
	source: "AWS Terrain Tiles (Terrarium / Mapzen joerd)",
	license: "mixed open data sources; see attribution URL",
	url: "https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
	credit: "Elevation: AWS Terrain Tiles / Mapzen joerd (mixed sources incl. SRTM, GMTED2010, 3DEP and others)"
};

interface CliArgs {
	regionId: number;
	center: LatLon;
	name?: string;
	halfW: number;
	halfH: number;
	out: string;
	input?: string;
	source?: string;
	overpassUrl: string;
	bbox?: [number, number, number, number];
	dem: boolean;
	demZoom: number;
}

class UsageError extends Error {}

function usage(): string {
	return [
		"Usage: bun --smol scripts/bake-sector.ts --region <id> --center <lat,lon> --out <file>",
		"         (--input <overpass.json> | --source overpass [--overpass-url <url>] [--bbox <south,west,north,east>])",
		"         [--name <name>] [--half-w 55] [--half-h 38] [--dem [--dem-zoom 10]]",
		"",
		"  --region <id>         Region id stored in the baked sector",
		"  --center <lat,lon>    Sector centre in decimal degrees",
		"  --out <file>          Output JSON file (written atomically)",
		"  --input <file>        Local Overpass JSON document (offline)",
		"  --source overpass     Fetch data from the Overpass API instead",
		"  --overpass-url <url>  Overpass endpoint (default " + DEFAULT_OVERPASS_URL + ")",
		"  --bbox <s,w,n,e>      Overpass bounding box in degrees (default: derived from centre and extents)",
		"  --name <name>         Optional sector name",
		"  --half-w <km>         Half width east-west (default 55)",
		"  --half-h <km>         Half height north-south (default 38)",
		"  --dem                 Bake a 128x88 Terrarium heightmap from keyless AWS Terrain Tiles",
		"  --dem-zoom <z>        Terrarium zoom level 8..12 (default 10; more zoom = more tiles)"
	].join("\n");
}

function parseFiniteNumber(raw: string, label: string): number {
	const value = Number(raw);
	if (!Number.isFinite(value)) throw new UsageError(`${label} must be a finite number (got "${raw}")`);
	return value;
}

function parseNumberList(raw: string, label: string, expected: number): number[] {
	const parts = raw.split(",").map((part) => Number(part.trim()));
	if (parts.length !== expected || parts.some((n) => !Number.isFinite(n))) {
		throw new UsageError(`${label} must be ${expected} comma-separated numbers (got "${raw}")`);
	}
	return parts;
}

function parseArgs(argv: string[]): CliArgs {
	let regionRaw: string | undefined;
	let centerRaw: string | undefined;
	let halfWRaw: string | undefined;
	let halfHRaw: string | undefined;
	let outRaw: string | undefined;
	let name: string | undefined;
	let input: string | undefined;
	let source: string | undefined;
	let overpassUrl = DEFAULT_OVERPASS_URL;
	let bboxRaw: string | undefined;
	let dem = false;
	let demZoomRaw: string | undefined;

	for (let i = 0; i < argv.length; i++) {
		const rawArg = argv[i]!;
		if (rawArg === "--help" || rawArg === "-h") {
			console.log(usage());
			process.exit(0);
		}
		let key = rawArg;
		let inlineValue: string | undefined;
		if (rawArg.startsWith("--") && rawArg.includes("=")) {
			const eq = rawArg.indexOf("=");
			key = rawArg.slice(0, eq);
			inlineValue = rawArg.slice(eq + 1);
		}
		const takeValue = (): string => {
			if (inlineValue !== undefined) return inlineValue;
			const next = argv[i + 1];
			if (next === undefined) throw new UsageError(`missing value for ${key}`);
			i++;
			return next;
		};
		switch (key) {
			case "--region":
				regionRaw = takeValue();
				break;
			case "--center":
				centerRaw = takeValue();
				break;
			case "--name":
				name = takeValue();
				break;
			case "--half-w":
				halfWRaw = takeValue();
				break;
			case "--half-h":
				halfHRaw = takeValue();
				break;
			case "--out":
				outRaw = takeValue();
				break;
			case "--input":
				input = takeValue();
				break;
			case "--source":
				source = takeValue();
				break;
			case "--overpass-url":
				overpassUrl = takeValue();
				break;
			case "--bbox":
				bboxRaw = takeValue();
				break;
			case "--dem":
				dem = true;
				break;
			case "--dem-zoom":
				demZoomRaw = takeValue();
				break;
			default:
				throw new UsageError(`unknown argument: ${rawArg}`);
		}
	}

	if (regionRaw === undefined) throw new UsageError("missing --region <id>");
	if (centerRaw === undefined) throw new UsageError("missing --center <lat,lon>");
	if (outRaw === undefined) throw new UsageError("missing --out <file>");
	if (!input && !source) throw new UsageError("missing --input <overpass.json> or --source overpass");
	if (input && source) throw new UsageError("use either --input or --source, not both");
	if (source !== undefined && source !== "overpass") throw new UsageError(`unsupported --source "${source}"`);
	if (!input && source !== "overpass") throw new UsageError("missing --input <overpass.json> or --source overpass");

	const regionId = parseFiniteNumber(regionRaw, "--region");
	if (!Number.isInteger(regionId) || regionId < 0)
		throw new UsageError(`--region must be a non-negative integer (got "${regionRaw}")`);

	const [lat, lon] = parseNumberList(centerRaw, "--center", 2) as [number, number];
	if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
		throw new UsageError("--center latitude must be within -90..90 and longitude within -180..180");
	}

	const halfW = halfWRaw === undefined ? 55 : parseFiniteNumber(halfWRaw, "--half-w");
	const halfH = halfHRaw === undefined ? 38 : parseFiniteNumber(halfHRaw, "--half-h");
	if (halfW <= 0 || halfH <= 0 || halfW > SECTOR_LIMITS.maxExtentKm || halfH > SECTOR_LIMITS.maxExtentKm) {
		throw new UsageError(`--half-w/--half-h must be within 0..${SECTOR_LIMITS.maxExtentKm} km`);
	}

	let bbox: [number, number, number, number] | undefined;
	if (bboxRaw !== undefined) {
		const [south, west, north, east] = parseNumberList(bboxRaw, "--bbox", 4) as [number, number, number, number];
		if (south >= north || west >= east)
			throw new UsageError("--bbox must be south,west,north,east with south < north and west < east");
		if (south < -90 || north > 90 || west < -180 || east > 180) throw new UsageError("--bbox coordinates out of range");
		bbox = [south, west, north, east];
	}

	const demZoom = demZoomRaw === undefined ? 10 : parseFiniteNumber(demZoomRaw, "--dem-zoom");
	if (!Number.isInteger(demZoom) || demZoom < 8 || demZoom > 12) {
		throw new UsageError("--dem-zoom must be an integer between 8 and 12");
	}

	if (!overpassUrl.startsWith("http://") && !overpassUrl.startsWith("https://")) {
		throw new UsageError("--overpass-url must be an http(s) URL");
	}

	return {
		regionId,
		center: { lat, lon },
		...(name?.trim() ? { name: name.trim() } : {}),
		halfW,
		halfH,
		out: outRaw,
		...(input ? { input } : {}),
		...(source ? { source } : {}),
		overpassUrl,
		...(bbox ? { bbox } : {}),
		dem,
		demZoom
	};
}

function deriveBbox(center: LatLon, halfW: number, halfH: number): [number, number, number, number] {
	const latDelta = halfH / KM_PER_DEG_LAT;
	const lonScale = Math.max(1e-6, Math.cos((center.lat * Math.PI) / 180) * KM_PER_DEG_LON);
	const lonDelta = halfW / lonScale;
	const south = Math.max(-90, center.lat - latDelta);
	const north = Math.min(90, center.lat + latDelta);
	const west = Math.max(-180, center.lon - lonDelta);
	const east = Math.min(180, center.lon + lonDelta);
	return [south, west, north, east];
}

function overpassQuery(bbox: [number, number, number, number]): string {
	const box = bbox.map((n) => n.toFixed(5)).join(",");
	return [
		"[out:json][timeout:60];",
		"(",
		`  way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$"](${box});`,
		`  way["waterway"~"^(river|canal|stream|riverbank)$"](${box});`,
		`  way["natural"="water"](${box});`,
		`  way["landuse"~"^(reservoir|basin|residential|commercial|industrial|retail)$"](${box});`,
		`  relation["type"="multipolygon"]["natural"="water"](${box});`,
		`  relation["type"="multipolygon"]["landuse"~"^(reservoir|basin|residential|commercial|industrial|retail)$"](${box});`,
		`  node["place"~"^(city|town|village|hamlet)$"](${box});`,
		");",
		"out geom;"
	].join("\n");
}

async function fetchOverpass(url: string, query: string): Promise<unknown> {
	let response: Response;
	try {
		response = await fetch(url, {
			method: "POST",
			headers: {
				"Content-Type": "application/x-www-form-urlencoded",
				"User-Agent": USER_AGENT,
				Accept: "application/json"
			},
			body: new URLSearchParams({ data: query }).toString(),
			signal: AbortSignal.timeout(90_000)
		});
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Overpass request failed (${url}): ${message}`, { cause: error });
	}
	if (!response.ok) {
		let snippet = "";
		try {
			snippet = (await response.text()).slice(0, 200).replace(/\s+/g, " ").trim();
		} catch {
			// Body unavailable; keep the status-only message.
		}
		throw new Error(
			`Overpass request failed: HTTP ${response.status} ${response.statusText}${snippet ? ` — ${snippet}` : ""}`
		);
	}
	try {
		return await response.json();
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Overpass returned invalid JSON: ${message}`, { cause: error });
	}
}

interface DecodedPng {
	width: number;
	height: number;
	channels: number;
	pixels: Uint8Array;
}

/** Minimal decoder for 8-bit RGB/RGBA non-interlaced PNG (Terrarium tiles). */
function decodePng(data: Uint8Array): DecodedPng {
	const signature = [137, 80, 78, 71, 13, 10, 26, 10];
	for (let i = 0; i < signature.length; i++) {
		if (data[i] !== signature[i]) throw new Error("Not a PNG file");
	}
	const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
	let offset = 8;
	let width = 0;
	let height = 0;
	let bitDepth = 0;
	let colorType = 0;
	let interlace = 0;
	const idat: Uint8Array[] = [];
	while (offset + 8 <= data.length) {
		const length = view.getUint32(offset, false);
		const type = String.fromCharCode(data[offset + 4]!, data[offset + 5]!, data[offset + 6]!, data[offset + 7]!);
		const dataStart = offset + 8;
		const chunk = data.subarray(dataStart, dataStart + length);
		if (type === "IHDR") {
			width = view.getUint32(dataStart, false);
			height = view.getUint32(dataStart + 4, false);
			bitDepth = chunk[8]!;
			colorType = chunk[9]!;
			interlace = chunk[12]!;
		} else if (type === "IDAT") {
			idat.push(chunk);
		} else if (type === "IEND") {
			break;
		}
		offset += 12 + length;
	}
	if (!width || !height) throw new Error("PNG missing IHDR");
	if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
		throw new Error(`Unsupported PNG format (bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace})`);
	}
	const channels = colorType === 6 ? 4 : 3;
	const stride = width * channels;
	const compressed = Buffer.concat(idat.map((part) => Buffer.from(part)));
	const raw = new Uint8Array(inflateSync(compressed));
	if (raw.length < height * (stride + 1)) throw new Error("PNG IDAT too short");
	const pixels = new Uint8Array(height * stride);
	const paeth = (a: number, b: number, c: number) => {
		const p = a + b - c;
		const pa = Math.abs(p - a);
		const pb = Math.abs(p - b);
		const pc = Math.abs(p - c);
		return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
	};
	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)]!;
		const srcRow = y * (stride + 1) + 1;
		const dstRow = y * stride;
		for (let x = 0; x < stride; x++) {
			const value = raw[srcRow + x]!;
			const left = x >= channels ? pixels[dstRow + x - channels]! : 0;
			const up = y > 0 ? pixels[dstRow - stride + x]! : 0;
			const upLeft = y > 0 && x >= channels ? pixels[dstRow - stride + x - channels]! : 0;
			let recon = value;
			if (filter === 1) recon = value + left;
			else if (filter === 2) recon = value + up;
			else if (filter === 3) recon = value + ((left + up) >> 1);
			else if (filter === 4) recon = value + paeth(left, up, upLeft);
			else if (filter !== 0) throw new Error(`Unsupported PNG filter ${filter}`);
			pixels[dstRow + x] = recon & 0xff;
		}
	}
	return { width, height, channels, pixels };
}

function lonToWorldPixel(lon: number, zoom: number): number {
	return ((lon + 180) / 360) * 2 ** zoom * 256;
}

function latToWorldPixel(lat: number, zoom: number): number {
	const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
	const rad = (clamped * Math.PI) / 180;
	return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** zoom * 256;
}

async function fetchTerrariumHeightmap(
	center: LatLon,
	halfW: number,
	halfH: number,
	zoom: number,
	cols = HEIGHTMAP_COLS,
	rows = HEIGHTMAP_ROWS
): Promise<SectorHeightmap> {
	const [south, west, north, east] = deriveBbox(center, halfW, halfH);
	const tilesPerAxis = 2 ** zoom;
	const x0 = Math.max(0, Math.min(tilesPerAxis - 1, Math.floor(lonToWorldPixel(west, zoom) / 256)));
	const x1 = Math.max(0, Math.min(tilesPerAxis - 1, Math.floor(lonToWorldPixel(east, zoom) / 256)));
	const y0 = Math.max(0, Math.min(tilesPerAxis - 1, Math.floor(latToWorldPixel(north, zoom) / 256)));
	const y1 = Math.max(0, Math.min(tilesPerAxis - 1, Math.floor(latToWorldPixel(south, zoom) / 256)));
	const tileCount = (x1 - x0 + 1) * (y1 - y0 + 1);
	if (tileCount > 100) throw new Error(`--dem-zoom ${zoom} needs ${tileCount} tiles (>100); use a lower zoom`);

	const tiles = new Map<string, DecodedPng>();
	const jobs: Promise<void>[] = [];
	for (let ty = y0; ty <= y1; ty++) {
		for (let tx = x0; tx <= x1; tx++) {
			jobs.push(
				(async () => {
					const url = `${TERRARIUM_URL}/${zoom}/${tx}/${ty}.png`;
					const response = await fetch(url, {
						headers: { "User-Agent": USER_AGENT, Accept: "image/png" },
						signal: AbortSignal.timeout(60_000)
					});
					if (!response.ok) throw new Error(`Terrain tile failed: HTTP ${response.status} for ${url}`);
					tiles.set(`${tx},${ty}`, decodePng(new Uint8Array(await response.arrayBuffer())));
				})()
			);
		}
	}
	await Promise.all(jobs);

	const sampleElevation = (px: number, py: number): number => {
		const tx = Math.max(x0, Math.min(x1, Math.floor(px / 256)));
		const ty = Math.max(y0, Math.min(y1, Math.floor(py / 256)));
		const tile = tiles.get(`${tx},${ty}`);
		if (!tile) return 0;
		const fx = Math.max(0, Math.min(tile.width - 1, px - tx * 256));
		const fy = Math.max(0, Math.min(tile.height - 1, py - ty * 256));
		const ix = Math.min(tile.width - 2, Math.floor(fx));
		const iy = Math.min(tile.height - 2, Math.floor(fy));
		const dx = fx - ix;
		const dy = fy - iy;
		const at = (x: number, y: number) => {
			const idx = (y * tile.width + x) * tile.channels;
			const r = tile.pixels[idx]!;
			const g = tile.pixels[idx + 1]!;
			const b = tile.pixels[idx + 2]!;
			return r * 256 + g + b / 256 - 32768;
		};
		const top = at(ix, iy) * (1 - dx) + at(ix + 1, iy) * dx;
		const bottom = at(ix, iy + 1) * (1 - dx) + at(ix + 1, iy + 1) * dx;
		return top * (1 - dy) + bottom * dy;
	};

	const rawMeters = new Float64Array(cols * rows);
	let minMeters = Infinity;
	let maxMeters = -Infinity;
	for (let row = 0; row < rows; row++) {
		const lat = north - ((row + 0.5) / rows) * (north - south);
		const py = latToWorldPixel(lat, zoom);
		for (let col = 0; col < cols; col++) {
			const lon = west + ((col + 0.5) / cols) * (east - west);
			const px = lonToWorldPixel(lon, zoom);
			const meters = sampleElevation(px, py);
			rawMeters[row * cols + col] = meters;
			if (meters < minMeters) minMeters = meters;
			if (meters > maxMeters) maxMeters = meters;
		}
	}
	const span = maxMeters - minMeters;
	const values: number[] = [];
	for (let i = 0; i < rawMeters.length; i++) {
		const normalized = span > 1e-6 ? (rawMeters[i]! - minMeters) / span : 0.5;
		values.push(Math.round(Math.max(0, Math.min(1, normalized)) * 10000) / 10000);
	}
	const round2 = (n: number) => (Math.round(n * 100) === 0 ? 0 : Math.round(n * 100) / 100);
	return { cols, rows, values, minMeters: round2(minMeters), maxMeters: round2(maxMeters) };
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

async function main(): Promise<void> {
	const args = parseArgs(process.argv.slice(2));

	let document: unknown;
	if (args.input) {
		let text: string;
		try {
			text = readFileSync(args.input, "utf8");
		} catch (error) {
			throw new Error(`Cannot read --input ${args.input}: ${errorMessage(error)}`, { cause: error });
		}
		try {
			document = JSON.parse(text);
		} catch (error) {
			throw new Error(`Invalid JSON in ${args.input}: ${errorMessage(error)}`, { cause: error });
		}
	} else {
		const bbox = args.bbox ?? deriveBbox(args.center, args.halfW, args.halfH);
		document = await fetchOverpass(args.overpassUrl, overpassQuery(bbox));
	}

	let sector: BakedSector = buildSectorFromOverpass(document, {
		regionId: args.regionId,
		center: args.center,
		halfW: args.halfW,
		halfH: args.halfH,
		...(args.name ? { name: args.name } : {})
	});
	if (args.dem) {
		const heightmap = await fetchTerrariumHeightmap(args.center, args.halfW, args.halfH, args.demZoom);
		const attribution = [...sector.attribution, TERRARIUM_ATTRIBUTION];
		sector = finalizeSector({ ...sector, heightmap, attribution });
	} else {
		sector = finalizeSector(sector);
	}
	const json = `${JSON.stringify(sector)}\n`;
	const outPath = resolve(args.out);
	const dir = dirname(outPath);
	const tmpPath = `${outPath}.tmp-${process.pid}-${Date.now()}`;

	try {
		mkdirSync(dir, { recursive: true });
		writeFileSync(tmpPath, json, "utf8");
		renameSync(tmpPath, outPath);
	} catch (error) {
		try {
			if (existsSync(tmpPath)) unlinkSync(tmpPath);
		} catch {
			// Best effort cleanup only.
		}
		throw new Error(`Cannot write ${outPath}: ${errorMessage(error)}`, { cause: error });
	}

	const water = sector.polygons.filter((p) => p.kind === "water").length;
	const urban = sector.polygons.filter((p) => p.kind === "urban").length;
	const size = Buffer.byteLength(json, "utf8");
	console.log(`Baked sector ${sector.regionId}${sector.name ? ` (${sector.name})` : ""} → ${outPath}`);
	console.log(
		`  center ${sector.center.lat},${sector.center.lon} · extent ${sector.extent.halfW}×${sector.extent.halfH} km`
	);
	console.log(
		`  roads ${sector.roads.length} · rivers ${sector.rivers.length} · polygons ${sector.polygons.length} (water ${water}, urban ${urban}) · places ${sector.places.length}`
	);
	if (sector.heightmap) {
		console.log(
			`  heightmap ${sector.heightmap.cols}×${sector.heightmap.rows} · elevation ${sector.heightmap.minMeters}..${sector.heightmap.maxMeters} m`
		);
	}
	console.log(`  size ${size} bytes · checksum ${sector.checksum}`);
	console.log("  attribution:");
	for (const line of attributionLines(sector)) console.log(`    ${line}`);
}

main().catch((error: unknown) => {
	if (error instanceof UsageError) {
		console.error(`bake-sector: ${error.message}`);
		console.error("");
		console.error(usage());
		process.exit(1);
	}
	console.error(`bake-sector: ${errorMessage(error)}`);
	process.exit(1);
});

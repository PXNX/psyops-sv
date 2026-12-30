#!/usr/bin/env bun
// scripts/bake-sector.ts — bake a deterministic battle-sector JSON asset.
//
//   bun --smol scripts/bake-sector.ts --region 42 --center 54.5,22.3 --out sector.json --input overpass.json
//   bun --smol scripts/bake-sector.ts --region 42 --center 54.5,22.3 --out sector.json --source overpass
//
// Reads local Overpass API JSON or queries the Overpass API for the sector
// bounding box, then writes a finalised, checksummed BakedSector atomically.

import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
	attributionLines,
	buildSectorFromOverpass,
	finalizeSector,
	SECTOR_LIMITS,
	type BakedSector
} from "../src/lib/tactical/geodata.js";
import type { LatLon } from "../src/lib/tactical/geo.js";

const DEFAULT_OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const USER_AGENT = "psyops-sv-bake-sector/1.0 (+https://github.com/PXNX/psyops-sv)";
const KM_PER_DEG_LAT = 110.57;
const KM_PER_DEG_LON = 111.32;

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
}

class UsageError extends Error {}

function usage(): string {
	return [
		"Usage: bun --smol scripts/bake-sector.ts --region <id> --center <lat,lon> --out <file>",
		"         (--input <overpass.json> | --source overpass [--overpass-url <url>] [--bbox <south,west,north,east>])",
		"         [--name <name>] [--half-w 55] [--half-h 38]",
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
		"  --half-h <km>         Half height north-south (default 38)"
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
		...(bbox ? { bbox } : {})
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

	const sector: BakedSector = finalizeSector(
		buildSectorFromOverpass(document, {
			regionId: args.regionId,
			center: args.center,
			halfW: args.halfW,
			halfH: args.halfH,
			...(args.name ? { name: args.name } : {})
		})
	);
	const json = `${JSON.stringify(sector, null, 2)}\n`;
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

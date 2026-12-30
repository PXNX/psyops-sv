#!/usr/bin/env bun
// scripts/battle-check.ts — `bun run check:battle`
//
// Fast, deterministic pre-flight for the battle console before running the
// full svelte-check/build:
//   1. compiles every battle console component with svelte/compiler
//      (catches template/syntax errors in seconds),
//   2. verifies every Fluent icon the console imports exists in the installed
//      icon set (Vite dev tolerates a missing name; the production build does not),
//   3. runs the deterministic battle-map probe matrix (geometry, footprints,
//      river clipping, road routing, globe markers, mockup files).
//
//   bun run check:battle
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { compile } from "svelte/compiler";
import { runBattleMapProbe } from "./battle-map-probe.js";

let failed = 0;
function fail(message: string) {
	failed++;
	console.error(`FAIL ${message}`);
}

const battleDir = "src/lib/component/battle";
const svelteFiles = [
	...readdirSync(battleDir)
		.filter((name) => name.endsWith(".svelte"))
		.sort()
		.map((name) => join(battleDir, name)),
	"src/routes/(authenticated)/(dock)/battle/[id]/+page.svelte"
];
const sourceFiles = [
	...svelteFiles,
	...readdirSync(battleDir)
		.filter((name) => name.endsWith(".ts"))
		.sort()
		.map((name) => join(battleDir, name))
];

// 1. Svelte compile check (errors only; warnings stay visible in svelte-check).
let compiled = 0;
let warningCount = 0;
for (const file of svelteFiles) {
	try {
		const result = compile(readFileSync(file, "utf8"), { filename: file, generate: "client", dev: false });
		compiled++;
		warningCount += result.warnings.length;
	} catch (error) {
		fail(`${file}: ${error instanceof Error ? error.message : String(error)}`);
	}
}
console.log(`svelte compile: ${compiled}/${svelteFiles.length} files OK (${warningCount} warnings)`);

// 2. Fluent icon names must exist in @iconify-json/fluent.
const require = createRequire(import.meta.url);
const iconsPath = require.resolve("@iconify-json/fluent/icons.json");
const icons = (JSON.parse(readFileSync(iconsPath, "utf8")) as { icons: Record<string, unknown> }).icons;
const used = new Set<string>();
const iconPattern = /~icons\/fluent\/([a-z0-9-]+)/g;
for (const file of sourceFiles) {
	const text = readFileSync(file, "utf8");
	for (const match of text.matchAll(iconPattern)) used.add(match[1]!);
}
let missingIcons = 0;
for (const name of [...used].sort()) {
	if (!(name in icons)) {
		missingIcons++;
		fail(`missing Fluent icon: ${name}`);
	}
}
console.log(`fluent icons: ${used.size} imported, ${missingIcons} missing`);

// 3. Deterministic engine probe + mockup check.
try {
	const probe = runBattleMapProbe();
	console.log(
		`engine probe: ${probe.fixtures} fixtures · ${probe.units} units (${probe.marchCount} march, ${probe.clipped} river-clipped) · ` +
			`${probe.checks} checks · digest ${probe.digest} · env ${probe.envMedianMs} ms / model ${probe.modelMedianMs} ms`
	);
} catch (error) {
	fail(error instanceof Error ? error.message : String(error));
}

if (failed) {
	console.error(`battle console check failed: ${failed} problem${failed === 1 ? "" : "s"}`);
	process.exit(1);
}
const mockups = readdirSync("mockup").filter((f) => !f.endsWith(".md")).length;
console.log(
	`battle console check OK · ${mockups} mockup files · ${statSync(battleDir).isDirectory() ? "components present" : ""}`
);

#!/usr/bin/env bun
/**
 * Link a real state to the Chronicle polity that simulates it - or unlink it.
 *
 * Once linked, the Chronicle's civilian mood for that polity feeds the
 * state's regime stability and its council (bots and human seats alike) shows
 * on the state page. This script is the write side; the app only reads links.
 *
 * Usage (reads .env when DATABASE_URL is unset):
 *   bun --smol scripts/link-chronicle-state.ts --list
 *   bun --smol scripts/link-chronicle-state.ts --state 7 --seed first-chronicle --polity pol1
 *   bun --smol scripts/link-chronicle-state.ts --state 7 --unlink
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/lib/server/schema";
import * as chronicle from "../src/lib/server/schema-chronicle";
import {
	linkChronicleState,
	listChronicleLinks,
	refreshChronicleMoods,
	unlinkChronicleState
} from "../src/lib/server/chronicle-bridge";

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
	const index = args.indexOf(`--${name}`);
	return index >= 0 ? args[index + 1] : undefined;
};

const client = postgres(process.env.DATABASE_URL || "postgresql://localhost:5432/rw");
const db = drizzle(client, { schema: { ...schema, ...chronicle } }) as unknown as Parameters<
	typeof listChronicleLinks
>[0];

try {
	if (args.length === 0 || args.includes("--list")) {
		const links = await listChronicleLinks(db);
		if (links.length === 0) console.log("no links yet");
		for (const link of links) {
			console.log(`state #${link.stateId} <- ${link.worldSeed}/${link.polityId} (tick ${link.tick})`);
		}
	} else {
		const stateId = Number(flag("state"));
		if (!Number.isInteger(stateId)) throw new Error("pass --state <id>");
		if (args.includes("--unlink")) {
			const removed = await unlinkChronicleState(db, stateId);
			console.log(removed ? `unlinked state #${stateId}` : `state #${stateId} had no link`);
		} else {
			const worldSeed = flag("seed");
			const polityId = flag("polity");
			if (!worldSeed || !polityId) throw new Error("pass --seed <world> and --polity <id>");
			const result = await linkChronicleState(db, { stateId, worldSeed, polityId });
			if (!result.ok) throw new Error(result.error);
			console.log(`state #${stateId} <- ${worldSeed}/${polityId}`);
			const moods = await refreshChronicleMoods(db);
			console.log(`mood snapshots refreshed: ${moods.refreshed} (skipped ${moods.skipped})`);
		}
	}
} finally {
	await client.end();
}

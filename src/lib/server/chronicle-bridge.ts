// src/lib/server/chronicle-bridge.ts
// The bridge between the Chronicle simulation and the real PsyOps world.
//
// A link maps one Chronicle polity to one real state. From there the bridge
// can read the simulation's civilian mood for that state and list the
// oligarchs seated in its council - bot seats and human seats alike - so the
// state page shows who is actually running the house that simulates it.
//
// Server-only module: never import this from client code.
import { eq } from "drizzle-orm";
import { deserializeWorld, type World } from "#lib/sim";
import type { Database } from "./db";
import { states } from "./schema";
import { chronicleLinks, chronicleWorlds } from "./schema-chronicle";

export interface ChronicleLinkView {
	stateId: number;
	worldSeed: string;
	polityId: string;
	/** The linked world's current simulation tick. */
	tick: number;
}

/** A state's link, with the deserialized world behind it. */
export interface LinkedWorld {
	seed: string;
	polityId: string;
	world: World;
}

export interface LinkInput {
	stateId: number;
	worldSeed: string;
	polityId: string;
}

export type LinkResult = { ok: true; link: ChronicleLinkView } | { ok: false; error: string };

/** Every link in the world, one per state, with its world's tick. */
export async function listChronicleLinks(db: Database): Promise<ChronicleLinkView[]> {
	return db
		.select({
			stateId: chronicleLinks.stateId,
			worldSeed: chronicleLinks.worldSeed,
			polityId: chronicleLinks.polityId,
			tick: chronicleWorlds.tick
		})
		.from(chronicleLinks)
		.innerJoin(chronicleWorlds, eq(chronicleWorlds.seed, chronicleLinks.worldSeed))
		.orderBy(chronicleLinks.stateId);
}

/** The Chronicle world simulating a state, or null when it has no link. */
export async function linkedWorldForState(db: Database, stateId: number): Promise<LinkedWorld | null> {
	const [row] = await db
		.select({ seed: chronicleWorlds.seed, state: chronicleWorlds.state, polityId: chronicleLinks.polityId })
		.from(chronicleLinks)
		.innerJoin(chronicleWorlds, eq(chronicleWorlds.seed, chronicleLinks.worldSeed))
		.where(eq(chronicleLinks.stateId, stateId))
		.limit(1);
	if (!row) return null;
	const world = deserializeWorld(row.state);
	if (!world.polities.some((polity) => polity.id === row.polityId)) return null;
	return { seed: row.seed, polityId: row.polityId, world };
}

/**
 * Point a state at a Chronicle polity. Re-linking a state replaces its old
 * source; a polity can only serve one state at a time.
 */
export async function linkChronicleState(db: Database, input: LinkInput): Promise<LinkResult> {
	const [worldRow] = await db
		.select({ state: chronicleWorlds.state, tick: chronicleWorlds.tick })
		.from(chronicleWorlds)
		.where(eq(chronicleWorlds.seed, input.worldSeed))
		.limit(1);
	if (!worldRow) return { ok: false, error: "No Chronicle world with that seed." };
	const world = deserializeWorld(worldRow.state);
	if (!world.polities.some((polity) => polity.id === input.polityId)) {
		return { ok: false, error: "That polity does not exist in the world." };
	}
	const [stateRow] = await db.select({ id: states.id }).from(states).where(eq(states.id, input.stateId)).limit(1);
	if (!stateRow) return { ok: false, error: "No such state." };
	try {
		await db
			.insert(chronicleLinks)
			.values(input)
			.onConflictDoUpdate({
				target: chronicleLinks.stateId,
				set: { worldSeed: input.worldSeed, polityId: input.polityId }
			});
	} catch {
		return { ok: false, error: "That Chronicle polity already serves another state." };
	}
	return {
		ok: true,
		link: { stateId: input.stateId, worldSeed: input.worldSeed, polityId: input.polityId, tick: worldRow.tick }
	};
}

/** Remove a state's link. Returns false when it had none. */
export async function unlinkChronicleState(db: Database, stateId: number): Promise<boolean> {
	const removed = await db
		.delete(chronicleLinks)
		.where(eq(chronicleLinks.stateId, stateId))
		.returning({ id: chronicleLinks.id });
	return removed.length > 0;
}

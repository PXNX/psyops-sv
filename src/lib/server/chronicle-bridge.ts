// src/lib/server/chronicle-bridge.ts
// The bridge between the Chronicle simulation and the real PsyOps world.
//
// A link maps one Chronicle polity to one real state. From there the bridge
// can read the simulation's civilian mood for that state and list the
// oligarchs seated in its council - bot seats and human seats alike - so the
// state page shows who is actually running the house that simulates it.
//
// Server-only module: never import this from client code.
import { eq, inArray } from "drizzle-orm";
import {
	deserializeWorld,
	factionOf,
	FACTION_LABEL,
	polityMood,
	seatOffice,
	temperamentOf,
	TEMPERAMENT_LABEL,
	type PlayerOfficeKind,
	type PolityMood,
	type World
} from "#lib/sim";
import type { Database } from "./db";
import { states } from "./schema";
import { chronicleLinks, chronicleWorlds, stateMoods, type StoredMoodFactor } from "./schema-chronicle";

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

/** Remove a state's link and the mood snapshot it produced. Returns false when it had none. */
export async function unlinkChronicleState(db: Database, stateId: number): Promise<boolean> {
	const removed = await db
		.delete(chronicleLinks)
		.where(eq(chronicleLinks.stateId, stateId))
		.returning({ id: chronicleLinks.id });
	if (removed.length === 0) return false;
	await db.delete(stateMoods).where(eq(stateMoods.stateId, stateId));
	return true;
}

// ---------------------------------------------------------------------------
// Civilian mood
// ---------------------------------------------------------------------------

/** A state's last stored mood snapshot. */
export interface MoodSnapshot {
	stateId: number;
	worldSeed: string;
	polityId: string;
	/** 0-100 civilian mood (sim/mood.ts). */
	mood: number;
	label: string;
	factors: StoredMoodFactor[];
	/** The Chronicle tick it was read at. */
	tick: number;
	updatedAt: Date;
}

/**
 * Recompute every linked state's civilian mood from its Chronicle world and
 * store the snapshot. Runs after the background tick has advanced worlds, so
 * the real state's mood follows the simulation without the page paying for a
 * world deserialization. A link whose polity has vanished is skipped.
 */
export async function refreshChronicleMoods(
	db: Database,
	now: Date = new Date()
): Promise<{ refreshed: number; skipped: number }> {
	const links = await db
		.select({
			stateId: chronicleLinks.stateId,
			worldSeed: chronicleLinks.worldSeed,
			polityId: chronicleLinks.polityId,
			state: chronicleWorlds.state,
			tick: chronicleWorlds.tick
		})
		.from(chronicleLinks)
		.innerJoin(chronicleWorlds, eq(chronicleWorlds.seed, chronicleLinks.worldSeed));
	let refreshed = 0;
	let skipped = 0;
	for (const link of links) {
		const world = deserializeWorld(link.state);
		if (!world.polities.some((polity) => polity.id === link.polityId)) {
			skipped++;
			continue;
		}
		const mood = polityMood(world, link.polityId);
		await db
			.insert(stateMoods)
			.values({
				stateId: link.stateId,
				worldSeed: link.worldSeed,
				polityId: link.polityId,
				mood: mood.score,
				label: mood.label,
				factors: mood.factors,
				tick: link.tick,
				updatedAt: now
			})
			.onConflictDoUpdate({
				target: stateMoods.stateId,
				set: {
					worldSeed: link.worldSeed,
					polityId: link.polityId,
					mood: mood.score,
					label: mood.label,
					factors: mood.factors,
					tick: link.tick,
					updatedAt: now
				}
			});
		refreshed++;
	}
	return { refreshed, skipped };
}

/** Stored mood snapshots for the requested states, keyed by state id. */
export async function moodsForStates(db: Database, stateIds: number[]): Promise<Map<number, MoodSnapshot>> {
	const ids = [...new Set(stateIds)];
	if (ids.length === 0) return new Map();
	const rows = await db.select().from(stateMoods).where(inArray(stateMoods.stateId, ids));
	return new Map(rows.map((row) => [row.stateId, row]));
}

// ---------------------------------------------------------------------------
// The state page's view
// ---------------------------------------------------------------------------

const OFFICE_LABEL: Record<PlayerOfficeKind, string> = {
	ruler: "Ruler",
	minister: "Minister",
	magnate: "Magnate",
	citizen: "Citizen"
};

/** One oligarch seated in a linked state's Chronicle council. */
export interface CouncilMember {
	/** The seat's id inside the Chronicle world. */
	id: string;
	name: string;
	kind: "player" | "bot";
	office: string;
	company: string | null;
	party: string;
	temperament: string;
	influence: number;
}

/** Everything the state page shows about its Chronicle: mood, factors, council. */
export interface ChronicleStateView {
	seed: string;
	polityId: string;
	polityName: string;
	tick: number;
	mood: PolityMood;
	council: CouncilMember[];
}

/** The seated oligarchs of one linked polity, people first, then bots. */
export function chronicleCouncil(linked: LinkedWorld): CouncilMember[] {
	return linked.world.players
		.filter((seat) => seat.alive && seat.polityId === linked.polityId)
		.map((seat) => {
			const person = linked.world.people.find((p) => p.id === seat.personId);
			const company = linked.world.companies.find((c) => !c.dissolved && c.ownerId === seat.personId);
			return {
				id: seat.id,
				name: seat.name,
				kind: seat.kind === "bot" ? ("bot" as const) : ("player" as const),
				office: OFFICE_LABEL[seatOffice(linked.world, seat)],
				company: company?.name ?? null,
				party: person ? FACTION_LABEL[factionOf(person)] : "Ledger",
				temperament: person ? TEMPERAMENT_LABEL[temperamentOf(person)] : "Neutral",
				influence: person?.influence ?? 0
			};
		})
		.sort((a, b) => Number(b.kind === "player") - Number(a.kind === "player") || b.influence - a.influence);
}

/** The state's Chronicle summary, or null when no world simulates it. */
export async function chronicleForState(db: Database, stateId: number): Promise<ChronicleStateView | null> {
	const linked = await linkedWorldForState(db, stateId);
	if (!linked) return null;
	const polity = linked.world.polities.find((p) => p.id === linked.polityId);
	if (!polity) return null;
	return {
		seed: linked.seed,
		polityId: linked.polityId,
		polityName: polity.name,
		tick: linked.world.tick,
		mood: polityMood(linked.world, linked.polityId),
		council: chronicleCouncil(linked)
	};
}

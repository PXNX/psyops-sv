// src/lib/utils/fleet-replay.ts
//
// Turns the sea log into a tiny replay: every logged hit between two ships
// becomes a shell with a launch point, a ballistic arc and an impact. The
// model is pure and seeded, so the same log always animates the same way and
// the canvas only draws what this returns.
//
// Only actions that involve the viewer's state are kept - the sea log is
// global, and watching strangers' battles would be noise.

import { ballisticAt, ballisticLaunch, hash32, mulberry32, type Vec2 } from "./battle-replay.js";

export interface FleetReplayEvent {
	kind: string;
	createdAt: Date | string | null;
	data: unknown;
}

export interface FleetReplayShip {
	id: number;
	name: string;
	q: number;
	r: number;
	stateId: number;
	shipClass: string;
	status?: string;
}

export type FleetTokenSide = "own" | "contact";

export interface FleetReplayToken {
	id: number;
	name: string;
	x: number;
	y: number;
	side: FleetTokenSide;
	sunk: boolean;
}

export interface FleetReplayShot {
	attackerId: number;
	targetId: number;
	damage: number;
	/** Seconds from the start of the replay. */
	start: number;
	flight: number;
	from: Vec2;
	to: Vec2;
	/** 0..1, heavier hits get thicker tracers. */
	power: number;
}

export interface FleetReplayScene {
	shots: FleetReplayShot[];
	tokens: FleetReplayToken[];
	/** Unique hexes involved, with their normalized screen position. */
	hexes: Array<{ q: number; r: number; x: number; y: number }>;
	duration: number;
}

export const FLEET_REPLAY = {
	/** Gap between logged hits. */
	shotSeconds: 0.9,
	flight: 0.5,
	/** Quiet tail after the last impact. */
	tail: 0.8,
	maxShots: 12,
	gravity: 1.2
} as const;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Parse one logged hit; null for anything that is not a usable fleet_fire. */
function parseHit(
	event: FleetReplayEvent,
	byId: Map<number, FleetReplayShip>,
	viewerStateId: number
): { attackerId: number; targetId: number; damage: number; at: number } | null {
	if (event.kind !== "fleet_fire") return null;
	const data = (event.data ?? {}) as Record<string, unknown>;
	const attackerId = Number(data.attackerId);
	const targetId = Number(data.targetId);
	const damage = Number(data.damage);
	if (!Number.isInteger(attackerId) || !Number.isInteger(targetId) || !(damage > 0)) return null;
	const attacker = byId.get(attackerId);
	const target = byId.get(targetId);
	if (!attacker || !target) return null;
	if (attacker.stateId !== viewerStateId && target.stateId !== viewerStateId) return null;
	const at = event.createdAt instanceof Date ? event.createdAt.getTime() : Date.parse(String(event.createdAt));
	return { attackerId, targetId, damage, at: Number.isFinite(at) ? at : 0 };
}

/** Build the whole replay from the sea log and the current ship roster. */
export function buildFleetReplay(
	events: readonly FleetReplayEvent[],
	ships: readonly FleetReplayShip[],
	viewerStateId: number,
	maxShots: number = FLEET_REPLAY.maxShots
): FleetReplayScene {
	const byId = new Map(ships.map((ship) => [ship.id, ship]));
	const hits = events
		.map((event) => parseHit(event, byId, viewerStateId))
		.filter((hit): hit is NonNullable<typeof hit> => hit !== null)
		.sort((a, b) => a.at - b.at)
		.slice(-Math.max(1, maxShots));

	const involved = [...new Set(hits.flatMap((hit) => [hit.attackerId, hit.targetId]))]
		.map((id) => byId.get(id)!)
		.filter(Boolean);
	if (!involved.length) return { shots: [], tokens: [], hexes: [], duration: 0 };

	const qs = involved.map((ship) => ship.q);
	const rs = involved.map((ship) => ship.r);
	const minQ = Math.min(...qs);
	const maxQ = Math.max(...qs);
	const minR = Math.min(...rs);
	const maxR = Math.max(...rs);
	const mapHex = (q: number, r: number): Vec2 => ({
		x: maxQ > minQ ? 0.16 + (0.68 * (q - minQ)) / (maxQ - minQ) : 0.5,
		y: maxR > minR ? 0.26 + (0.48 * (r - minR)) / (maxR - minR) : 0.5
	});

	// Several hulls can share a hex: fan them out so every ship stays visible.
	const groups = new Map<string, FleetReplayShip[]>();
	for (const ship of involved) {
		const key = `${ship.q},${ship.r}`;
		const group = groups.get(key) ?? [];
		group.push(ship);
		groups.set(key, group);
	}
	const position = new Map<number, Vec2>();
	const hexes: FleetReplayScene["hexes"] = [];
	for (const [key, group] of groups) {
		const [q, r] = key.split(",").map(Number);
		const base = mapHex(q!, r!);
		hexes.push({ q: q!, r: r!, ...base });
		group.forEach((ship, index) => {
			const angle = (index / group.length) * Math.PI * 2 + 0.4;
			const radius = group.length > 1 ? 0.038 : 0;
			position.set(ship.id, {
				x: clamp(base.x + Math.cos(angle) * radius, 0.07, 0.93),
				y: clamp(base.y + Math.sin(angle) * radius, 0.12, 0.88)
			});
		});
	}

	const tokens: FleetReplayToken[] = involved.map((ship) => ({
		id: ship.id,
		name: ship.name,
		...position.get(ship.id)!,
		side: ship.stateId === viewerStateId ? "own" : "contact",
		sunk: ship.status === "sunk"
	}));

	const shots: FleetReplayShot[] = hits.map((hit, index) => {
		const from = position.get(hit.attackerId)!;
		const to = position.get(hit.targetId)!;
		const rng = mulberry32(hash32(hit.attackerId, hit.targetId, index, hit.damage));
		return {
			attackerId: hit.attackerId,
			targetId: hit.targetId,
			damage: hit.damage,
			start: index * FLEET_REPLAY.shotSeconds,
			flight: FLEET_REPLAY.flight * (0.85 + rng() * 0.3),
			from: { x: from.x + (rng() - 0.5) * 0.02, y: from.y + (rng() - 0.5) * 0.02 },
			to: { x: to.x + (rng() - 0.5) * 0.02, y: to.y + (rng() - 0.5) * 0.02 },
			power: Math.min(1, Math.sqrt(hit.damage) / 6)
		};
	});

	const last = shots.at(-1)!;
	return { shots, tokens, hexes, duration: last.start + last.flight + FLEET_REPLAY.tail };
}

/** Position of a shot's shell at time `t` (null before launch and after impact). */
export function fleetShotAt(shot: FleetReplayShot, t: number): { pos: Vec2; tau: number } | null {
	const local = t - shot.start;
	if (local < 0 || local > shot.flight) return null;
	const velocity = ballisticLaunch(shot.from, shot.to, shot.flight, FLEET_REPLAY.gravity);
	return { pos: ballisticAt(shot.from, velocity, local, FLEET_REPLAY.gravity), tau: local };
}

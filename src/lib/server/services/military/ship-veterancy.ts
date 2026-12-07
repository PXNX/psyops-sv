// src/lib/server/services/military/ship-veterancy.ts
// Crew veterancy for the spatial fleet: the one place that turns battles,
// missions and blockade duty into capped experience on fleet_ships.
//
// Every caller passes the same db/transaction handle as the result it belongs
// to, so experience lands with the combat or mission outcome and never after
// a commit. The UPDATE itself is atomic (`least(cap, experience + xp)`), which
// also keeps concurrent fleet ticks from overshooting the cap.
//
// No SvelteKit virtual modules at the top level (tests import this file).
import { eq, sql } from "drizzle-orm";
import type { Database } from "../../db";
import { fleetShips } from "../../schema";
import { SHIP_XP_CAP, shipXpAward, type ShipXpEvent } from "#lib/config/index.js";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Db = Database | Tx;

export interface ShipXpEntry {
	shipId: number;
	event: ShipXpEvent;
	/** Damage dealt/taken for the damage events; ignored by the others. */
	magnitude?: number;
}

/**
 * Award crew experience for one or more events, capped per ship.
 *
 * Events for the same ship in one call are summed into a single UPDATE, so a
 * battle costs one write per ship rather than one per hit. Returns the new
 * experience totals for the ships that were touched.
 */
export async function awardShipExperience(db: Db, entries: ShipXpEntry | ShipXpEntry[]): Promise<Map<number, number>> {
	const list = Array.isArray(entries) ? entries : [entries];
	const byShip = new Map<number, number>();
	for (const entry of list) {
		const xp = shipXpAward(entry.event, entry.magnitude ?? 0);
		if (xp > 0) byShip.set(entry.shipId, (byShip.get(entry.shipId) ?? 0) + xp);
	}
	const updated = new Map<number, number>();
	for (const [shipId, xp] of byShip) {
		const [row] = await db
			.update(fleetShips)
			.set({
				experience: sql`least(${SHIP_XP_CAP}, ${fleetShips.experience} + ${xp})`,
				updatedAt: new Date()
			})
			.where(eq(fleetShips.id, shipId))
			.returning({ experience: fleetShips.experience });
		if (row) updated.set(shipId, row.experience);
	}
	return updated;
}

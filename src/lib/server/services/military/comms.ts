// src/lib/server/services/military/comms.ts
// A state's communications picture: which links it has, how much jamming they
// shrug off, and how trustworthy its GPS fix is right now. The numbers live in
// config/game/comms.config.ts; this file only gathers them.
import { eq } from "drizzle-orm";
import type { Database } from "../../db";
import { stateBuildings } from "../../schema";
import {
	commsJammingEffect,
	commsResilience,
	gpsFixQuality,
	gpsSpoofRisk,
	tropoCoverage,
	type CommsSources
} from "#lib/config/index.js";
import { spaceBonuses } from "./space.js";
import { c2Degradation } from "./state-effects.js";

export interface CommsStatus {
	/** Link sources by kind (backbones, tropo stations, satellites, masts). */
	sources: CommsSources;
	/** Network redundancy, 0-1: how much jamming it absorbs. */
	resilience: number;
	/** Percent the enemy is jamming the command links by right now. */
	jammed: number;
	/** Percent left after redundancy. */
	effective: number;
	/** Share of a jammed fix that may be spoofed (0-1). */
	spoof: number;
	/** Quality of the position fix, as a multiplier on accuracy. */
	gpsQuality: number;
	navigationSatellites: number;
	/** Hexes covered by tropospheric relays. */
	tropoHexes: number;
}

export async function commsStatus(db: Database, stateId: number, now = new Date()): Promise<CommsStatus> {
	const [sites, space, jammed] = await Promise.all([
		db.select({ type: stateBuildings.buildingType }).from(stateBuildings).where(eq(stateBuildings.stateId, stateId)),
		spaceBonuses(db, stateId),
		c2Degradation(db, stateId, now)
	]);
	const count = (type: string) => sites.filter((site) => site.type === type).length;
	const sources: CommsSources = {
		fiber: count("internet_backbone"),
		tropo: count("tropo_station"),
		satcom: space.constellation.comms,
		radio: count("radio_mast")
	};
	const resilience = commsResilience(sources);
	const spoof = gpsSpoofRisk(jammed, space.constellation.navigation, resilience);
	return {
		sources,
		resilience,
		jammed,
		effective: commsJammingEffect(jammed, resilience),
		spoof,
		gpsQuality: gpsFixQuality(space.constellation.navigation, spoof),
		navigationSatellites: space.constellation.navigation,
		tropoHexes: tropoCoverage(sources.tropo)
	};
}

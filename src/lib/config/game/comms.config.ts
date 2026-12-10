// src/lib/config/game/comms.config.ts
// Communications and electronic warfare: how a state's command links are
// built, how much enemy jamming they shrug off, and when a spoofed GPS fix
// sends you somewhere you did not mean to go.
//
// Four kinds of link carry the traffic:
//   - fibre backbone: the fast, hard-to-jam ground trunk;
//   - tropospheric scatter: a long-hop radio relay that needs no satellite;
//   - satellite uplink: comms satellites, global but jam-able from below;
//   - radio masts: cheap, local and easy to jam.
// Redundancy is what makes jamming hurt less, so a state with only masts is
// deaf the moment someone points a jammer at it.
//
// Pure data and pure functions only (client and server).

export type CommsLinkId = "fiber" | "tropo" | "satcom" | "radio";

export interface CommsLinkSpec {
	id: CommsLinkId;
	label: string;
	icon: string;
	blurb: string;
	/** How much of the traffic this link can carry, 0-1. */
	weight: number;
	/** How much jamming this link shrugs off, 0-1. */
	resilience: number;
	/** How easily the enemy can feed it a false fix, 0-1. */
	spoofVulnerability: number;
	/** Building that provides it (null = satellites or nothing). */
	site: string | null;
}

export const COMMS_LINKS: Record<CommsLinkId, CommsLinkSpec> = {
	fiber: {
		id: "fiber",
		label: "Fibre backbone",
		icon: "🖧",
		blurb: "Buried trunk lines: fast, and almost impossible to jam over the air.",
		weight: 0.4,
		resilience: 0.85,
		spoofVulnerability: 0.05,
		site: "internet_backbone"
	},
	tropo: {
		id: "tropo",
		label: "Tropospheric scatter",
		icon: "📡",
		blurb: "Long-hop radio that bounces off the atmosphere - no satellite needed, but a visible target.",
		weight: 0.25,
		resilience: 0.6,
		spoofVulnerability: 0.2,
		site: "tropo_station"
	},
	satcom: {
		id: "satcom",
		label: "Satellite uplink",
		icon: "🛰️",
		blurb: "Comms satellites: global reach, vulnerable to uplink jamming.",
		weight: 0.25,
		resilience: 0.7,
		spoofVulnerability: 0.35,
		site: null
	},
	radio: {
		id: "radio",
		label: "Radio masts",
		icon: "📻",
		blurb: "Cheap local radio: fine in peacetime, the first thing an enemy jams.",
		weight: 0.1,
		resilience: 0.25,
		spoofVulnerability: 0.5,
		site: "radio_mast"
	}
};

export const COMMS_LINK_IDS = Object.keys(COMMS_LINKS) as CommsLinkId[];

/** One source's count per link type (backbones, tropo stations, satellites, masts). */
export type CommsSources = Record<CommsLinkId, number>;

export const EMPTY_COMMS_SOURCES: CommsSources = { fiber: 0, tropo: 0, satcom: 0, radio: 0 };

export const COMMS = {
	/** Sources beyond this stop adding much. */
	SATURATION: 3,
	/** Most of a disruption any amount of redundancy can absorb. */
	MAX_MITIGATION: 0.7,
	/** Share of GNSS jamming that is spoofing rather than noise. */
	BASE_SPOOF_SHARE: 0.15,
	/** Extra spoof share per point of jamming strength. */
	SPOOF_PER_JAM: 0.012,
	/** Most of the jamming that can turn into spoofing. */
	MAX_SPOOF_SHARE: 0.6,
	/** A navigation satellite is worth this much resistance to spoofing. */
	SPOOF_RESIST_PER_SAT: 0.18,
	/** Comms redundancy is worth this much resistance to spoofing. */
	SPOOF_RESIST_PER_RESILIENCE: 0.35,
	/** Most of the fix that can be spoofed away. */
	MAX_SPOOF: 0.85,
	/** Accuracy lost at a fully spoofed fix. */
	SPOOF_ACCURACY: 0.45,
	/** Speed lost at a fully spoofed fix. */
	SPOOF_SPEED: 0.3,
	/** Tropospheric hops reach this far, in hexes. */
	TROPO_RANGE: 6,
	/** A station's daily upkeep, in treasury. */
	TROPO_UPKEEP: 900
} as const;

/** Diminishing value of `count` sites: 0 at none, approaching 1. */
export function linkSaturation(count: number): number {
	const n = Math.max(0, count);
	return n / (n + COMMS.SATURATION);
}

/** Resilience of the whole network, 0 (bare masts) to 1 (fully redundant). */
export function commsResilience(sources: CommsSources): number {
	let open = 1;
	for (const id of COMMS_LINK_IDS) {
		const spec = COMMS_LINKS[id];
		const value = spec.resilience * linkSaturation(sources[id] ?? 0);
		open *= 1 - value;
	}
	return Math.round((1 - open) * 1000) / 1000;
}

/** Share of the network's traffic each link carries, for the UI. */
export function commsMix(sources: CommsSources): Record<CommsLinkId, number> {
	const raw = COMMS_LINK_IDS.map((id) => ({
		id,
		value: COMMS_LINKS[id].weight * linkSaturation(sources[id] ?? 0)
	}));
	const total = raw.reduce((sum, entry) => sum + entry.value, 0);
	return Object.fromEntries(
		raw.map((entry) => [entry.id, total > 0 ? Math.round((entry.value / total) * 100) / 100 : 0])
	) as Record<CommsLinkId, number>;
}

/** Communication jamming left after the network's redundancy absorbs some. */
export function commsJammingEffect(jammedPercent: number, resilience: number): number {
	const left = Math.max(0, jammedPercent) * (1 - Math.min(1, Math.max(0, resilience)) * COMMS.MAX_MITIGATION);
	return Math.round(left);
}

/** Chance (0-1) that a jammed GNSS fix is actually a spoofed one. */
export function gpsSpoofRisk(jammingStrength: number, navigationSatellites: number, resilience: number): number {
	// No jamming, no spoofing: there is nothing to hijack.
	if (jammingStrength <= 0) return 0;
	const share = Math.min(
		COMMS.MAX_SPOOF_SHARE,
		COMMS.BASE_SPOOF_SHARE + Math.max(0, jammingStrength) * COMMS.SPOOF_PER_JAM
	);
	const resistance = Math.min(
		0.9,
		Math.max(0, navigationSatellites) * COMMS.SPOOF_RESIST_PER_SAT +
			Math.max(0, resilience) * COMMS.SPOOF_RESIST_PER_RESILIENCE
	);
	return Math.round(share * (1 - resistance) * 1000) / 1000;
}

/**
 * Position-fix quality as a multiplier on weapon accuracy: navigation
 * satellites sharpen it, spoofing wrecks it (but never below zero).
 */
export function gpsFixQuality(navigationSatellites: number, spoof: number): number {
	const base = Math.min(1.25, 1 + Math.max(0, navigationSatellites) * 0.06);
	return Math.round(Math.max(0.55, base - Math.min(1, Math.max(0, spoof)) * COMMS.SPOOF_ACCURACY) * 1000) / 1000;
}

/** Leg-time multiplier from a spoofed fix: a wrong course costs time. */
export function spoofSpeedFactor(spoof: number): number {
	return Math.round(Math.max(0.5, 1 - Math.min(1, Math.max(0, spoof)) * COMMS.SPOOF_SPEED) * 1000) / 1000;
}

/** Hexes a field of `stations` tropospheric relays can cover. */
export function tropoCoverage(stations: number): number {
	return Math.max(0, Math.floor(stations)) * COMMS.TROPO_RANGE;
}

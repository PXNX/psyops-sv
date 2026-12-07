// Special operations behind the lines: what a Kommandoeinheit (or a
// paratrooper team) can do to a rival state, what it costs, and the pure maths
// behind the odds.
//
// A mission is ordered by the unit's owner, or by the president or defence
// minister of the unit's state. It resolves at once with five draws: success,
// detection, attribution, and on failure whether the team is lost or mauled.
// Success leaves a region or state effect (the same tables a strike or covert
// operation writes), or wounds a commander; a trace in peacetime hands the
// target a casus belli, in wartime it costs war exhaustion. The mission itself
// is logged to fleet_events (services/military/special-operations.ts).
//
// Pure data and pure functions only: the client imports this for the planner,
// the server for resolution.

export type CommandoMissionKind = "sabotage" | "radar_raid" | "supply_raid" | "decapitation";

export const COMMANDO_MISSION_KINDS: CommandoMissionKind[] = ["sabotage", "radar_raid", "supply_raid", "decapitation"];

export interface CommandoMissionSpec {
	label: string;
	/** One line on what it does, for the planner. */
	blurb: string;
	/** Treasury cost on launch. */
	cost: number;
	/** Explosives drawn from the state's product inventory. */
	explosives: number;
	/** Ammunition drawn from the state's product inventory. */
	ammunition: number;
	/** Hours before the same team can run another mission. */
	cooldownHours: number;
	/** How long the effect lasts (0 = instant). */
	durationHours: number;
	/** Chance (0-1) it works against an undefended, unwatched region. */
	baseSuccess: number;
	/** Chance (0-1) the target notices the raid at all. */
	baseDetection: number;
	/** Only against a state you are at war with (or hold a casus belli on). */
	needsWar: boolean;
	/** Border crossings from your own line the team can reach. */
	maxHops: number;
	/** Region effect a success leaves (null = a state-level effect or a raid). */
	effect: "industry" | "supply" | null;
	/** Effect strength (a share for region effects, levels/percent otherwise). */
	magnitude: number;
	/** Base chance the team is lost when the mission fails. */
	lossOnFailure: number;
}

export const COMMANDO_MISSIONS: Record<CommandoMissionKind, CommandoMissionSpec> = {
	sabotage: {
		label: "Sabotage factory",
		blurb: "Charge the machine halls and substations of a factory: its output drops for a day.",
		cost: 45_000,
		explosives: 120,
		ammunition: 300,
		cooldownHours: 12,
		durationHours: 18,
		baseSuccess: 0.6,
		baseDetection: 0.5,
		needsWar: false,
		maxHops: 2,
		effect: "industry",
		magnitude: 0.35,
		lossOnFailure: 0.25
	},
	radar_raid: {
		label: "Knock out radar",
		blurb: "Demolish a radar site and blind the air-defence network for hours. Needs a war.",
		cost: 38_000,
		explosives: 80,
		ammunition: 150,
		cooldownHours: 18,
		durationHours: 8,
		baseSuccess: 0.5,
		baseDetection: 0.55,
		needsWar: true,
		maxHops: 2,
		effect: null,
		magnitude: 2,
		lossOnFailure: 0.35
	},
	supply_raid: {
		label: "Raid supply depot",
		blurb: "Blow the depots and carry off ammunition: supply is cut and the stores go to your army.",
		cost: 30_000,
		explosives: 60,
		ammunition: 400,
		cooldownHours: 10,
		durationHours: 12,
		baseSuccess: 0.65,
		baseDetection: 0.45,
		needsWar: false,
		maxHops: 2,
		effect: "supply",
		magnitude: 0.3,
		lossOnFailure: 0.2
	},
	decapitation: {
		label: "Decapitate command",
		blurb: "Ambush an enemy commander: wound or kill them and shake the army's morale. Needs a war.",
		cost: 90_000,
		explosives: 150,
		ammunition: 250,
		cooldownHours: 48,
		durationHours: 12,
		baseSuccess: 0.35,
		baseDetection: 0.7,
		needsWar: true,
		maxHops: 1,
		effect: null,
		magnitude: 10,
		lossOnFailure: 0.55
	}
};

export const COMMANDO = {
	/** Team types that may run missions: the Kommandoeinheit and paratroopers. */
	MISSION_UNITS: ["commando", "paratrooper"],
	/** A unit below this strength stays in the rear. */
	MIN_HEALTH: 25,
	/** A paratrooper team is not trained for covert work like a Kommandoeinheit. */
	PARATROOPER_SUCCESS_PENALTY: 0.05,
	/** Experience (0-100) sharpens the plan… */
	EXPERIENCE_SUCCESS_BONUS: 0.18,
	/** …and keeps the team out of sight. */
	EXPERIENCE_STEALTH_BONUS: 0.15,
	/** Every hostile unit garrisoning the region makes it harder and louder. */
	GARRISON_SUCCESS_PENALTY: 0.035,
	GARRISON_SUCCESS_CAP: 0.3,
	GARRISON_DETECTION_BONUS: 0.025,
	GARRISON_DETECTION_CAP: 0.2,
	/** Radar coverage watches the approaches. */
	RADAR_SUCCESS_PENALTY: 0.05,
	RADAR_DETECTION_BONUS: 0.04,
	/** Fortifications shelter the target and its guards. */
	FORT_SUCCESS_PENALTY: 0.025,
	FORT_SUCCESS_CAP: 0.2,
	FORT_DETECTION_BONUS: 0.02,
	FORT_DETECTION_CAP: 0.15,
	/** A wartime target is blacked out and on edge in equal measure. */
	WAR_SUCCESS_BONUS: 0.05,
	/** A battered team moves slower and fights worse. */
	HEALTH_SUCCESS_PENALTY: 0.25,
	SUCCESS_MIN: 0.05,
	SUCCESS_MAX: 0.95,
	DETECTION_MIN: 0.05,
	DETECTION_MAX: 0.95,
	/** Share of detection that can be traced back to the launching state. */
	ATTRIBUTION_SHARE: 0.6,
	/** Peacetime raids carry extra diplomatic exposure. */
	PEACETIME_ATTRIBUTION: 0.2,
	/** A failed raid leaves more traces than a clean one. */
	FAILURE_DETECTION: 0.2,
	FAILURE_ATTRIBUTION: 1.3,
	/** Detection raises the chance the team is lost. */
	LOSS_PER_DETECTION: 0.45,
	LOSS_MIN: 0.05,
	LOSS_MAX: 0.9,
	/** A failed but not lost team is mauled this often… */
	MAUL_CHANCE: 0.6,
	/** …for this many strength points. */
	MAUL_DAMAGE_MIN: 15,
	MAUL_DAMAGE_MAX: 40,
	/** Radar levels a radar raid knocks down… */
	RADAR_LEVELS: 2,
	/** …and how many levels the air-defence network stays blind. */
	RADAR_BLIND: 2,
	RADAR_BLIND_HOURS: 8,
	/** Decapitation: commander health taken, and the morale hit. */
	DECAPITATION_DAMAGE_MIN: 60,
	DECAPITATION_DAMAGE_MAX: 100,
	DECAPITATION_MORALE: 10,
	DECAPITATION_MORALE_HOURS: 12,
	/** Ammunition a supply raid can carry off in one go. */
	LOOT_AMMUNITION: 500,
	/** Experience for the team and its commander. */
	UNIT_XP_SUCCESS: 12,
	UNIT_XP_FAILURE: 4,
	COMMANDER_XP_SUCCESS: 30,
	COMMANDER_XP_FAILURE: 8,
	/** Commander wounds when the team is lost or mauled. */
	COMMANDER_WOUND_LOST: 40,
	COMMANDER_WOUND_MAULED: 15,
	/** War exhaustion a traced wartime raid adds. */
	INCIDENT_EXHAUSTION: 3,
	/** How long a peacetime casus belli from a traced raid lasts. */
	CASUS_BELLI_HOURS: 168
} as const;

/** Whether a string is one of the mission kinds. */
export function isCommandoMission(kind: string): kind is CommandoMissionKind {
	return (COMMANDO_MISSION_KINDS as string[]).includes(kind);
}

/** The fleet_events kind a mission is logged under. */
export function commandoEventKind(kind: CommandoMissionKind): string {
	return `commando_${kind}`;
}

export const COMMANDO_EVENT_KINDS: string[] = COMMANDO_MISSION_KINDS.map(commandoEventKind);

/** Whether a region `hops` border crossings away is in reach for this mission. */
export function commandoRangeOk(hops: number | null, kind: CommandoMissionKind): boolean {
	return hops !== null && hops > 0 && hops <= COMMANDO_MISSIONS[kind].maxHops;
}

export interface CommandoOddsInput {
	/** Hostile units stationed in the target region. */
	garrison: number;
	/** The target region's radar level. */
	radar: number;
	/** The target region's fortifications. */
	fortifications: number;
	/** The team's experience (0-100). */
	experience: number;
	/** The team's health (0-100). */
	health: number;
	/** commando or paratrooper. */
	unitType: string;
	/** At war with the target (or holding a casus belli). */
	atWar: boolean;
}

export interface CommandoFactor {
	label: string;
	success: number;
	detection: number;
}

export interface CommandoOdds {
	success: number;
	detection: number;
	attribution: number;
	/** Chance the team is lost if the mission fails. */
	loss: number;
	/** Why: every modifier on top of the base odds, for the planner. */
	factors: CommandoFactor[];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Success, detection, attribution and loss chance of a mission, and the reasons behind them. */
export function commandoOdds(kind: CommandoMissionKind, input: CommandoOddsInput): CommandoOdds {
	const spec = COMMANDO_MISSIONS[kind];
	const factors: CommandoFactor[] = [];

	const experience = clamp(input.experience, 0, 100) / 100;
	if (experience > 0) {
		factors.push({
			label: `Veteran team (${Math.round(experience * 100)} xp)`,
			success: COMMANDO.EXPERIENCE_SUCCESS_BONUS * experience,
			detection: -COMMANDO.EXPERIENCE_STEALTH_BONUS * experience
		});
	}
	const garrison = Math.max(0, input.garrison);
	if (garrison > 0) {
		factors.push({
			label: `Garrison (${garrison} unit${garrison === 1 ? "" : "s"})`,
			success: -Math.min(COMMANDO.GARRISON_SUCCESS_CAP, garrison * COMMANDO.GARRISON_SUCCESS_PENALTY),
			detection: Math.min(COMMANDO.GARRISON_DETECTION_CAP, garrison * COMMANDO.GARRISON_DETECTION_BONUS)
		});
	}
	const radar = Math.max(0, input.radar);
	if (radar > 0) {
		factors.push({
			label: `Radar coverage (${radar})`,
			success: -COMMANDO.RADAR_SUCCESS_PENALTY * radar,
			detection: COMMANDO.RADAR_DETECTION_BONUS * radar
		});
	}
	const forts = Math.max(0, input.fortifications);
	if (forts > 0) {
		factors.push({
			label: `Fortifications (${forts})`,
			success: -Math.min(COMMANDO.FORT_SUCCESS_CAP, forts * COMMANDO.FORT_SUCCESS_PENALTY),
			detection: Math.min(COMMANDO.FORT_DETECTION_CAP, forts * COMMANDO.FORT_DETECTION_BONUS)
		});
	}
	if (input.atWar) {
		factors.push({ label: "War footing", success: COMMANDO.WAR_SUCCESS_BONUS, detection: 0 });
	}
	const health = clamp(input.health, 0, 100);
	if (health < 100) {
		factors.push({
			label: `Under strength (${Math.round(health)}%)`,
			success: -COMMANDO.HEALTH_SUCCESS_PENALTY * (1 - health / 100),
			detection: 0
		});
	}
	if (input.unitType === "paratrooper") {
		factors.push({
			label: "Paratrooper team (not Kommandoeinheit)",
			success: -COMMANDO.PARATROOPER_SUCCESS_PENALTY,
			detection: 0
		});
	}

	const sum = (key: "success" | "detection") => factors.reduce((s, f) => s + f[key], 0);
	const success = clamp(spec.baseSuccess + sum("success"), COMMANDO.SUCCESS_MIN, COMMANDO.SUCCESS_MAX);
	const detection = clamp(spec.baseDetection + sum("detection"), COMMANDO.DETECTION_MIN, COMMANDO.DETECTION_MAX);
	const attribution = clamp(
		detection * COMMANDO.ATTRIBUTION_SHARE + (input.atWar ? 0 : COMMANDO.PEACETIME_ATTRIBUTION),
		0,
		COMMANDO.DETECTION_MAX
	);
	const loss = clamp(
		spec.lossOnFailure + detection * COMMANDO.LOSS_PER_DETECTION,
		COMMANDO.LOSS_MIN,
		COMMANDO.LOSS_MAX
	);
	return {
		success: round2(success),
		detection: round2(detection),
		attribution: round2(attribution),
		loss: round2(loss),
		factors: factors.map((f) => ({ ...f, success: round2(f.success), detection: round2(f.detection) }))
	};
}

export interface CommandoRoll {
	success: boolean;
	detected: boolean;
	attributed: boolean;
	lost: boolean;
	mauled: boolean;
}

/**
 * Roll a mission. Always five draws from `rng`, in the same order (success,
 * detection, attribution, loss, maul), so a seeded rng gives a reproducible
 * outcome and tests can line the draws up.
 */
export function rollCommandoMission(
	odds: Pick<CommandoOdds, "success" | "detection" | "attribution" | "loss">,
	rng: () => number
): CommandoRoll {
	const [r1, r2, r3, r4, r5] = [rng(), rng(), rng(), rng(), rng()];
	const success = r1 < odds.success;
	const detectionChance = success
		? odds.detection
		: Math.min(COMMANDO.DETECTION_MAX, odds.detection + COMMANDO.FAILURE_DETECTION);
	const detected = r2 < detectionChance;
	const attributionChance = success
		? odds.attribution
		: Math.min(COMMANDO.DETECTION_MAX, odds.attribution * COMMANDO.FAILURE_ATTRIBUTION);
	const attributed = detected && r3 < attributionChance;
	const lost = !success && r4 < odds.loss;
	const mauled = !success && !lost && r5 < COMMANDO.MAUL_CHANCE;
	return { success, detected, attributed, lost, mauled };
}

/** Ammunition a supply raid carries off from `available` in the target's stores. */
export function raidLoot(available: number): number {
	return clamp(Math.floor(Number.isFinite(available) ? available : 0), 0, COMMANDO.LOOT_AMMUNITION);
}

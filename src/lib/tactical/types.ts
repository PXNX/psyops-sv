// src/lib/tactical/types.ts
// Shared shapes for the tactical battle map engine.

import type { LatLon, Pt } from "./geo";

export type Side = "attacker" | "defender";
export type MapSide = "blue" | "red";

export interface NeighborRegion {
	id: number;
	name: string;
	lat: number;
	lon: number;
	distanceKm: number;
	terrain: string | null;
	infrastructure: number | null;
	airbase: number | null;
	radar: number | null;
}

export interface TacticalGeography {
	battleId: number;
	regionId: number;
	regionName: string;
	center: LatLon;
	radiusKm: number;
	terrain: string;
	infrastructure: number;
	fortifications: number;
	airbase: number;
	radar: number;
	neighbors: NeighborRegion[];
}

export type TerrainClass = "clear" | "forest" | "slow" | "restricted" | "urban" | "water";

export interface River {
	id: number;
	points: Pt[];
	widthKm: number;
}

export interface Settlement {
	id: string;
	name: string;
	point: Pt;
	kind: "city" | "town" | "village" | "airfield" | "radar" | "port";
}

export type Posture = "defend" | "attack" | "screen" | "march" | "reserve";

export interface UnitLike {
	key: string;
	name: string;
	side: Side;
	kind: "division" | "airgroup" | "unit" | "scenario";
	unitType: string;
	unitTypes: string[];
	strength: number;
	maxStrength: number;
	organization: number;
	supply: number;
	memberCount: number;
	standingCount: number;
	combatWidth: number;
	attack: number;
	defense: number;
	commander: string | null;
	isMine: boolean;
	destroyed: boolean;
	position: Pt;
	posture: Posture;
	facing: Pt;
	marchTarget: Pt | null;
	tags: string[];
	pips: number;
	rangeKm: number;
	echelon: "I" | "II" | "X" | "XX";
	scenario: boolean;
	formations?: string[];
}

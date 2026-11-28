// Shared view helpers for the arms exchange. Pure data and formatting only —
// safe to import from any component on this page.
import type { ArmamentCategory, ArmamentStats, ArmsRoute } from "#lib/config/game/armaments.config.js";

export interface PriceBand {
	min: number;
	max: number;
}

export interface MarketGood {
	good: string;
	value: number;
	guide: number;
	band: PriceBand;
	usedGuide: number;
	usedBand: PriceBand;
	supply: number;
	demand: number;
	trend: number[];
	lastPrice: number | null;
	held: number;
	fresh: number;
	used: number;
	usedCondition: number;
}

export interface MarketOffer {
	id: number;
	good: string;
	quantity: number;
	pricePerUnit: number;
	condition: number;
	sellerId: string | null;
	sellerName: string;
	sellerStateId: number | null;
	sellerStateName: string;
	targetStateId: number | null;
	targetName: string | null;
	licensed: boolean;
	exportLicence: boolean;
	mine: boolean;
	route: ArmsRoute;
	etaHours: number;
	levyPercent: number;
	blocker: string | null;
	createdAt: Date | string;
}

export interface MarketDelivery {
	id: number;
	good: string;
	quantity: number;
	condition: number;
	route: ArmsRoute;
	from: string;
	sellerName: string;
	total: number;
	createdAt: Date | string;
	arrivesAt: Date | string;
	deliveredAt: Date | string | null;
}

export interface MarketTrade {
	id: number;
	good: string;
	quantity: number;
	pricePerUnit: number;
	condition: number;
	route: string;
	from: string;
	to: string;
	createdAt: Date | string;
}

export interface ArmsProfile {
	label: string;
	blurb: string;
	category: ArmamentCategory;
	stats: ArmamentStats;
}

export const ROUTE: Record<ArmsRoute, { label: string; tone: "green" | "blue" | "amber" }> = {
	domestic: { label: "Domestic", tone: "green" },
	bloc: { label: "Bloc", tone: "blue" },
	foreign: { label: "Foreign", tone: "amber" }
};

export const GRADE_LABEL = { new: "New", good: "Good", worn: "Worn", battered: "Battered" } as const;

export const STAT_LABEL: Record<keyof ArmamentStats, string> = {
	firepower: "Firepower",
	range: "Range",
	mobility: "Mobility",
	logistics: "Logistics"
};

export const money = (n: number) =>
	n >= 1_000_000
		? `$${+(n / 1_000_000).toFixed(1)}M`
		: n >= 10_000
			? `$${+(n / 1000).toFixed(1)}k`
			: `$${Math.round(n).toLocaleString("en-US")}`;

export const units = (n: number) => n.toLocaleString("en-US");

export const change = (trend: number[]) =>
	trend.length > 1 && trend[0]! > 0 ? ((trend[trend.length - 1]! - trend[0]!) / trend[0]!) * 100 : 0;

export const conditionTone = (c: number) =>
	c >= 75 ? "var(--color-positive)" : c >= 50 ? "var(--color-warning)" : "var(--color-hostile)";

export const eta = (arrives: Date | string, now: number) => {
	const ms = new Date(arrives).getTime() - now;
	if (ms <= 0) return "arriving";
	const total = Math.ceil(ms / 60_000);
	const h = Math.floor(total / 60);
	const m = total % 60;
	return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
};

export const progress = (from: Date | string, to: Date | string, now: number) => {
	const a = new Date(from).getTime();
	const b = new Date(to).getTime();
	return Math.max(0, Math.min(1, (now - a) / (b - a || 1)));
};

export const ago = (d: Date | string, now: number) => {
	const m = Math.floor((now - new Date(d).getTime()) / 60_000);
	if (m < 60) return `${Math.max(1, m)} min ago`;
	const h = Math.floor(m / 60);
	return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
};

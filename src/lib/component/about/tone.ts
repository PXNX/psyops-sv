// Shared accent tones for the About surfaces (hub cards, page headers,
// section headings). Each tone is the background / border / text trio from
// the UI style guide, so every page tints its icons the same way.
export type AboutTone = "primary" | "friendly" | "positive" | "politics" | "hostile" | "neutral";

export const TONE_TILE: Record<AboutTone, string> = {
	primary: "border-primary/30 bg-primary/12 text-primary-fg",
	friendly: "border-friendly/30 bg-friendly-bg/18 text-friendly-fg",
	positive: "border-positive/30 bg-positive-bg/18 text-positive-fg",
	politics: "border-politics/30 bg-politics-bg/15 text-politics-fg",
	hostile: "border-hostile/30 bg-hostile/10 text-hostile-fg",
	neutral: "border-line/20 bg-surface-3/60 text-fg-muted"
};

import { describe, expect, test } from "@rstest/core";
import { factionOf, factionStanding, FACTION_STANDING_BONUS, FACTION_STANDING_PENALTY } from "./factions";
import type { Person } from "./types";
import { createWorld } from "./world";

const withTraits = (ambition: number, greed: number, compassion: number, caution = 0.5) =>
	({ traits: { ambition, greed, compassion, caution } }) as Person;

describe("court parties", () => {
	test("the dominant drive names the party", () => {
		expect(factionOf(withTraits(0.2, 0.1, 0.9))).toBe("hearth");
		expect(factionOf(withTraits(0.9, 0.2, 0.1))).toBe("banner");
		expect(factionOf(withTraits(0.2, 0.9, 0.1))).toBe("ledger");
	});

	test("standing follows the council's line", () => {
		const hearth = withTraits(0.2, 0.1, 0.9);
		expect(factionStanding(hearth, "release_grain")).toBe(FACTION_STANDING_BONUS);
		expect(factionStanding(hearth, "levy_militia")).toBe(-FACTION_STANDING_PENALTY);
		expect(factionStanding(hearth, "invest")).toBe(0);
	});

	test("a fresh world seats all three parties", () => {
		const factions = new Set(
			createWorld("parties")
				.people.filter((p) => p.isOligarch)
				.map(factionOf)
		);
		expect(factions.has("hearth")).toBe(true);
		expect(factions.has("banner")).toBe(true);
		expect(factions.has("ledger")).toBe(true);
	});
});

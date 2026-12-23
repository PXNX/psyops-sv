import { describe, expect, it } from "@rstest/core";
import {
	GLOSSARY,
	GLOSSARY_AREAS,
	GLOSSARY_OPTIONS,
	blankTerm,
	drawGlossaryQuestion,
	filterGlossary,
	glossaryAreaCounts,
	glossaryEntryMatches,
	groupGlossaryAlphabetically,
	type GlossaryEntry
} from "../glossary";

const sample: GlossaryEntry = {
	id: "sample",
	term: "Supply",
	area: "military",
	definition: "The logistics pool a region provides."
};

describe("glossary", () => {
	it("has unique ids and resolves every seeAlso link", () => {
		const ids = new Set(GLOSSARY.map((entry) => entry.id));
		expect(ids.size).toBe(GLOSSARY.length);
		const dangling = GLOSSARY.flatMap((entry) =>
			(entry.seeAlso ?? []).filter((id) => !ids.has(id)).map((id) => `${entry.id} -> ${id}`)
		);
		expect(dangling).toEqual([]);
	});

	it("covers every area with at least one term", () => {
		for (const area of GLOSSARY_AREAS) {
			expect(GLOSSARY.some((entry) => entry.area === area.id)).toBe(true);
		}
	});

	it("searches term and definition case-insensitively", () => {
		expect(glossaryEntryMatches(sample, "SUPPLY")).toBe(true);
		expect(glossaryEntryMatches(sample, "logistics")).toBe(true);
		expect(glossaryEntryMatches(sample, "election")).toBe(false);
	});

	it("trims the query and returns everything when it is empty", () => {
		expect(glossaryEntryMatches(sample, "   ")).toBe(true);
		expect(filterGlossary(GLOSSARY, "   ")).toHaveLength(GLOSSARY.length);
	});

	it("filters by area and combines that with the search", () => {
		const military = filterGlossary(GLOSSARY, "", ["military"]);
		expect(military.length).toBeGreaterThan(0);
		expect(military.every((entry) => entry.area === "military")).toBe(true);
		expect(filterGlossary(GLOSSARY, "coupon", ["military"])).toHaveLength(0);
		expect(filterGlossary(GLOSSARY, "coupon", ["economy"]).some((entry) => entry.id === "bond")).toBe(true);
	});

	it("counts matches per area", () => {
		const counts = glossaryAreaCounts(GLOSSARY, "bond");
		const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
		expect(total).toBe(filterGlossary(GLOSSARY, "bond").length);
		expect(counts.economy).toBeGreaterThan(0);
	});

	it("groups alphabetically by first letter", () => {
		const groups = groupGlossaryAlphabetically(filterGlossary(GLOSSARY, "", ["military"]));
		const letters = groups.map((group) => group.letter);
		expect(letters).toEqual([...letters].sort());
		for (const group of groups) {
			for (const entry of group.entries) {
				expect(entry.term[0]?.toUpperCase()).toBe(group.letter);
			}
		}
	});
});

describe("word drill", () => {
	it("asks a definition without giving the term away", () => {
		expect(blankTerm("A bond pays; Bonds mature. Vagabond stays.", "Bond")).toBe(
			"A _____ pays; _____ mature. Vagabond stays."
		);
	});

	it("offers four different terms with the right one among them, from the same area first", () => {
		let seed = 7;
		const rng = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
		const areaOf = new Map<string, string>(GLOSSARY.map((entry) => [entry.id, entry.area]));
		for (let i = 0; i < 60; i++) {
			const question = drawGlossaryQuestion(GLOSSARY, rng)!;
			const ids = question.options.map((option) => option.id);
			expect(new Set(ids).size).toBe(GLOSSARY_OPTIONS);
			expect(ids).toContain(question.id);
			expect(new Set(ids.map((id) => areaOf.get(id))).size).toBe(1);
		}
	});

	it("does not repeat what was just asked, and needs enough terms", () => {
		const pool = GLOSSARY.slice(0, 5);
		const skip = pool.slice(0, 4).map((entry) => entry.id);
		expect(drawGlossaryQuestion(pool, () => 0.5, skip)!.id).toBe(pool[4].id);
		expect(drawGlossaryQuestion(GLOSSARY.slice(0, 3), () => 0.5)).toBeNull();
	});
});

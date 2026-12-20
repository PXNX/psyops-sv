import { describe, expect, it } from "@rstest/core";
import {
	GLOSSARY,
	GLOSSARY_AREAS,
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

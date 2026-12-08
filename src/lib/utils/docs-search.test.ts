// src/lib/utils/docs-search.test.ts
// Docs search is a pure ranking over guide metadata: these checks pin the
// all-tokens rule, the score order and the heading hint.
import { describe, expect, it } from "@rstest/core";
import { docQueryTokens, searchDocs, type SearchableDoc } from "./docs-search.js";

const docs: SearchableDoc[] = [
	{
		slug: "navy",
		title: "Navy",
		description: "Fleets, ports and sea control.",
		category: "Conflict",
		headings: ["Blockades", "Mine warfare"]
	},
	{
		slug: "map-modes",
		title: "Map modes",
		description: "Switch the map between land, sea and air.",
		category: "Conflict",
		headings: ["Naval mode", "Air sectors"]
	},
	{
		slug: "economy",
		title: "Economy",
		description: "Factories, markets and convoys.",
		category: "Society",
		headings: ["Trade lanes"]
	}
];

describe("docs search", () => {
	it("splits and normalises tokens", () => {
		expect(docQueryTokens("  Naval  NAVY ")).toEqual(["naval", "navy"]);
		expect(docQueryTokens("")).toEqual([]);
	});

	it("returns every doc, in order, for an empty query", () => {
		expect(searchDocs(docs, "").map((m) => m.doc.slug)).toEqual(["navy", "map-modes", "economy"]);
	});

	it("requires every token and is case-insensitive", () => {
		expect(searchDocs(docs, "NAVAL").map((m) => m.doc.slug)).toEqual(["map-modes"]);
		expect(searchDocs(docs, "naval map")).toHaveLength(1);
		expect(searchDocs(docs, "naval convoy")).toHaveLength(0);
	});

	it("ranks title hits above headings and descriptions", () => {
		const withPort = [...docs, { slug: "ports", title: "Ports", description: "Trade and docks.", headings: [] }];
		// A heading hit (economy: "Trade lanes", 5) beats a description hit (ports, 3).
		expect(searchDocs(withPort, "trade").map((m) => m.doc.slug)).toEqual(["economy", "ports"]);
		expect(searchDocs(docs, "navy")[0]!.doc.slug).toBe("navy");
	});

	it("reports the matched heading as a hint", () => {
		const match = searchDocs(docs, "mine").find((m) => m.doc.slug === "navy")!;
		expect(match.heading).toBe("Mine warfare");
		expect(match.score).toBeGreaterThan(0);
	});

	it("matches categories too", () => {
		expect(searchDocs(docs, "society").map((m) => m.doc.slug)).toEqual(["economy"]);
	});

	it("matches word prefixes, not fragments inside words", () => {
		const withFragment = [
			...docs,
			{ slug: "fragment", title: "Fragment", description: "A determined effort.", headings: [] }
		];
		expect(searchDocs(withFragment, "mine").map((m) => m.doc.slug)).not.toContain("fragment");
		expect(searchDocs(withFragment, "determ").map((m) => m.doc.slug)).toContain("fragment");
	});
});

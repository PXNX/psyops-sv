// src/lib/utils/changelog-search.test.ts
// The changelog search is pure: these checks pin token semantics, the
// structure-preserving filter and the highlight spans the page renders.
import { describe, expect, it } from "@rstest/core";
import { highlight, matchesAll, queryTokens, searchChangelog, type SearchableRelease } from "./changelog-search.js";

const releases: SearchableRelease[] = [
	{
		version: "2026-12-08",
		title: "Route hardening",
		groups: [
			{
				title: "Fixed",
				type: "fix",
				components: [
					{ name: "routing", items: ["invalid ids return 404 instead of a 500"] },
					{ name: "state", items: ["ministry cards are locked for visitors"] }
				]
			}
		]
	},
	{
		version: "2026-12-07",
		title: "Forces depth",
		groups: [
			{
				title: "Added",
				type: "feature",
				components: [
					{ name: "map", items: ["strategic view", "naval and aerial map modes"] },
					{ name: "forces", items: ["naval crew veterancy"] }
				]
			},
			{
				title: "Fixed",
				type: "fix",
				components: [{ name: "map", items: ["lakes no longer count as coast"] }]
			}
		]
	}
];

describe("query tokens", () => {
	it("lowercases, splits and de-duplicates", () => {
		expect(queryTokens("  Naval   NAVAL map ")).toEqual(["naval", "map"]);
		expect(queryTokens("")).toEqual([]);
	});

	it("requires every token at the start of a word", () => {
		expect(matchesAll("naval and aerial map modes", ["naval", "map"])).toBe(true);
		expect(matchesAll("naval and aerial map modes", ["naval", "mine"])).toBe(false);
		// Prefix matching still helps ("nav" finds navy/naval) but mid-word hits don't count.
		expect(matchesAll("naval", ["nav"])).toBe(true);
		expect(matchesAll("determined", ["mine"])).toBe(false);
	});
});

describe("searchChangelog", () => {
	it("returns everything for an empty query", () => {
		const all = searchChangelog(releases, "");
		expect(all).toHaveLength(2);
		expect(all[0]!.matches).toBe(2);
		expect(all[1]!.matches).toBe(4);
	});

	it("keeps only matching items but their release and group", () => {
		const found = searchChangelog(releases, "naval");
		expect(found).toHaveLength(1);
		const release = found[0]!;
		expect(release.version).toBe("2026-12-07");
		expect(release.releaseMatch).toBe(false);
		expect(release.groups).toHaveLength(1);
		expect(release.groups[0]!.title).toBe("Added");
		expect(release.groups[0]!.components).toEqual([
			{ name: "map", items: ["naval and aerial map modes"] },
			{ name: "forces", items: ["naval crew veterancy"] }
		]);
		expect(release.matches).toBe(2);
	});

	it("matches component names and group titles", () => {
		const byComponent = searchChangelog(releases, "routing");
		expect(byComponent[0]!.groups[0]!.components[0]!.items).toHaveLength(1);
		const byGroup = searchChangelog(releases, "fixed");
		expect(byGroup.flatMap((r) => r.groups.flatMap((g) => g.components.flatMap((c) => c.items)))).toHaveLength(3);
	});

	it("shows a whole release when its date or title matches", () => {
		const found = searchChangelog(releases, "forces depth");
		expect(found).toHaveLength(1);
		expect(found[0]!.releaseMatch).toBe(true);
		expect(found[0]!.matches).toBe(4);
		expect(found[0]!.groups).toHaveLength(2);
	});

	it("is case-insensitive, narrows with more tokens and can miss", () => {
		expect(searchChangelog(releases, "NAVAL")).toHaveLength(1);
		expect(searchChangelog(releases, "map naval")).toHaveLength(1);
		expect(searchChangelog(releases, "naval ministry")).toHaveLength(0);
	});
});

describe("highlight", () => {
	it("marks every token occurrence and leaves the rest alone", () => {
		expect(highlight("Naval map and naval crew", "naval map")).toEqual([
			{ text: "Naval", match: true },
			{ text: " ", match: false },
			{ text: "map", match: true },
			{ text: " and ", match: false },
			{ text: "naval", match: true },
			{ text: " crew", match: false }
		]);
	});

	it("never marks a token in the middle of a word", () => {
		expect(highlight("determined mine", "mine")).toEqual([
			{ text: "determined ", match: false },
			{ text: "mine", match: true }
		]);
	});

	it("handles regex characters and empty queries", () => {
		expect(highlight("cost (steel)", "")).toEqual([{ text: "cost (steel)", match: false }]);
		expect(highlight("cost (steel)", "(steel)")).toEqual([
			{ text: "cost ", match: false },
			{ text: "(steel)", match: true }
		]);
	});
});

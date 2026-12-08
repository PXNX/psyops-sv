// src/lib/utils/changelog-search.ts
//
// Search over parsed changelog releases. A query is split into tokens and a
// text matches only when every token appears (so "navy mine" narrows instead of
// widening). Matching is done per item and the release/group/component
// structure is kept, so the page can render exactly the changes that matched
// instead of whole collapsed releases.

export interface SearchableComponent {
	name: string;
	items: string[];
}

export interface SearchableGroup {
	title: string;
	type: string;
	components: SearchableComponent[];
}

export interface SearchableRelease {
	version: string;
	title: string;
	groups: SearchableGroup[];
}

export interface MatchedRelease {
	version: string;
	title: string;
	groups: SearchableGroup[];
	/** Number of changes shown (all of them when the release itself matched). */
	matches: number;
	/** The release date/title matched, so every change is shown. */
	releaseMatch: boolean;
}

export interface HighlightSpan {
	text: string;
	match: boolean;
}

/** Lowercased, de-duplicated query tokens. */
export function queryTokens(query: string): string[] {
	return [...new Set(query.toLowerCase().split(/\s+/).filter(Boolean))];
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A token matches at the start of a word, so "mine" finds "mines" but not
 *  "determined" and "nav" still finds "navy" and "naval". */
function tokenPattern(token: string): RegExp {
	return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(token)}`, "iu");
}

/** True when every token starts a word somewhere in the text. */
export function matchesAll(text: string, tokens: readonly string[]): boolean {
	return tokens.every((token) => tokenPattern(token).test(text));
}

const countItems = (release: SearchableRelease) =>
	release.groups.reduce((sum, group) => sum + group.components.reduce((n, c) => n + c.items.length, 0), 0);

/** Releases with only the changes that match; empty when nothing does. */
export function searchChangelog(releases: readonly SearchableRelease[], query: string): MatchedRelease[] {
	const tokens = queryTokens(query);
	if (!tokens.length)
		return releases.map((release) => ({
			version: release.version,
			title: release.title,
			groups: release.groups,
			matches: countItems(release),
			releaseMatch: false
		}));

	const out: MatchedRelease[] = [];
	for (const release of releases) {
		const releaseMatch = matchesAll(`${release.version} ${release.title}`, tokens);
		const groups: SearchableGroup[] = [];
		let matches = 0;
		for (const group of release.groups) {
			const groupMatch = matchesAll(group.title, tokens);
			const components: SearchableComponent[] = [];
			for (const component of group.components) {
				const componentMatch = matchesAll(component.name, tokens);
				const items =
					releaseMatch || groupMatch || componentMatch
						? component.items
						: component.items.filter((item) => matchesAll(`${component.name} ${item}`, tokens));
				if (items.length) {
					components.push({ name: component.name, items });
					matches += items.length;
				}
			}
			if (components.length) groups.push({ title: group.title, type: group.type, components });
		}
		if (groups.length) out.push({ version: release.version, title: release.title, groups, matches, releaseMatch });
	}
	return out;
}

/**
 * Split text into plain and matched spans for rendering. Only word-prefix
 * matches count, exactly like matchesAll, so "determined" is never marked for
 * a "mine" query.
 */
export function highlight(text: string, query: string): HighlightSpan[] {
	const tokens = queryTokens(query);
	if (!tokens.length) return [{ text, match: false }];
	const pattern = new RegExp(
		`(?:^|[^\\p{L}\\p{N}])(${tokens
			.sort((a, b) => b.length - a.length)
			.map(escapeRegExp)
			.join("|")})`,
		"giu"
	);
	const spans: HighlightSpan[] = [];
	let last = 0;
	for (const match of text.matchAll(pattern)) {
		const token = match[1]!;
		const start = match.index! + match[0].length - token.length;
		if (start > last) spans.push({ text: text.slice(last, start), match: false });
		spans.push({ text: text.slice(start, start + token.length), match: true });
		last = start + token.length;
	}
	if (last < text.length) spans.push({ text: text.slice(last), match: false });
	return spans;
}

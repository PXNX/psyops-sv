// src/lib/utils/docs-search.ts
//
// Ranked search for the documentation sidebar. Every query token must appear
// somewhere on a guide (title, description, category or a heading), and the
// score decides the order: a title hit beats a heading, which beats the
// description, which beats the category. The matched heading is returned too,
// so the sidebar can show why a guide matched.

export interface SearchableDoc {
	slug: string;
	title: string;
	description?: string;
	category?: string;
	headings: string[];
}

export interface DocMatch<T extends SearchableDoc> {
	doc: T;
	score: number;
	/** First heading that matched a token, for a one-line hint. */
	heading?: string;
}

/** Lowercased, de-duplicated query tokens. */
export function docQueryTokens(query: string): string[] {
	return [...new Set(query.toLowerCase().split(/\s+/).filter(Boolean))];
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Word-prefix match: "mine" finds "mines" but not "determined". */
function hasToken(text: string, token: string): boolean {
	return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(token)}`, "iu").test(text);
}

export function searchDocs<T extends SearchableDoc>(docs: readonly T[], query: string): DocMatch<T>[] {
	const tokens = docQueryTokens(query);
	if (!tokens.length) return docs.map((doc) => ({ doc, score: 0 }));

	const out: DocMatch<T>[] = [];
	for (const doc of docs) {
		const title = doc.title.toLowerCase();
		const description = (doc.description ?? "").toLowerCase();
		const category = (doc.category ?? "").toLowerCase();
		let score = 0;
		let ok = true;
		for (const token of tokens) {
			const heading = doc.headings.find((h) => hasToken(h.toLowerCase(), token));
			let hit = 0;
			if (hasToken(title, token)) hit += 10;
			if (heading) hit += 5;
			if (hasToken(description, token)) hit += 3;
			if (hasToken(category, token)) hit += 2;
			if (!hit) {
				ok = false;
				break;
			}
			score += hit;
		}
		if (ok)
			out.push({
				doc,
				score,
				heading: doc.headings.find((h) => tokens.some((token) => hasToken(h.toLowerCase(), token)))
			});
	}
	return out.sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title));
}

import type { Component } from "svelte";

export interface DocMeta {
	/** URL slug, derived from the markdown file name. */
	slug: string;
	title: string;
	description?: string;
	/** Sort order in the docs navigation. Lower comes first. */
	order: number;
	/** Navigation group; docs without one land in "More topics". */
	category?: string;
	/** Second- and third-level heading text, used by docs search. */
	headings: string[];
}

export interface DocStats {
	/** Words in the guide body (frontmatter and script blocks excluded). */
	words: number;
	/** Estimated reading time in minutes. */
	minutes: number;
	/** Number of second-level sections. */
	sections: number;
}

export interface LoadedDoc {
	component: Component;
	metadata: Record<string, unknown>;
	meta: DocMeta;
	stats: DocStats;
}

// Eagerly read the raw markdown of every doc so the navigation, index and
// search can be built without loading the full page components. Reading the
// raw text keeps this independent of mdsvex's query-module API, which has
// changed between versions (and made the docs nav empty at build, leaving its
// prerenderable slug routes with no links to crawl).
const rawModules = import.meta.glob<string>("./*.md", { eager: true, query: "?raw", import: "default" });

function parseFrontmatter(raw: string): Record<string, unknown> {
	const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
	if (!block) return {};
	const meta: Record<string, unknown> = {};
	for (const line of block[1]!.split(/\r?\n/)) {
		const colon = line.indexOf(":");
		if (colon < 0) continue;
		const key = line.slice(0, colon).trim();
		let value = line.slice(colon + 1).trim();
		if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
			value = value.slice(1, -1);
		}
		meta[key] = /^-?\d+$/.test(value) ? Number(value) : value;
	}
	return meta;
}

// Raw markdown by slug, for small build-time stats (reading time, sections).
const rawTexts: Record<string, string> = Object.fromEntries(
	Object.entries(rawModules).map(([path, raw]) => [slugFromPath(path), raw])
);

// Lazily import the actual components; only the requested doc is loaded.
const componentModules = import.meta.glob<{
	default: Component;
	metadata: Record<string, unknown>;
}>("./*.md");

function slugFromPath(path: string): string {
	return path.replace(/^\.\//, "").replace(/\.md$/, "").replace(/\?.*$/, "");
}

/** Strip the inline markdown that headings can carry, for search and lists. */
function plainHeading(line: string): string {
	return line
		.replace(/`([^`]+)`/g, "$1")
		.replace(/\*\*([^*]+)\*\*/g, "$1")
		.replace(/\*([^*]+)\*/g, "$1")
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
		.replace(/<[^>]+>/g, "")
		.replace(/&[a-z]+;/gi, " ")
		.trim();
}

function headingsFromRaw(raw: string): string[] {
	const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---/, "").replace(/<script[\s\S]*?<\/script>/gi, "");
	return [...body.matchAll(/^#{2,3} (.+)$/gm)].map((match) => plainHeading(match[1]!)).filter(Boolean);
}

function toMeta(path: string, raw: Record<string, unknown> | undefined, markdown: string): DocMeta {
	const m = raw ?? {};
	const slug = slugFromPath(path);
	return {
		slug,
		title: typeof m.title === "string" ? m.title : slug,
		description: typeof m.description === "string" ? m.description : undefined,
		order: typeof m.order === "number" ? m.order : 999,
		category: typeof m.category === "string" ? m.category : undefined,
		headings: headingsFromRaw(markdown)
	};
}

/** All docs, sorted by `order` then title. */
export const docs: DocMeta[] = Object.entries(rawModules)
	.map(([path, markdown]) => toMeta(path, parseFrontmatter(markdown), markdown))
	.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

/** Docs grouped by category, in `order`, for the index and sidebar. */
export function groupedDocs(all: DocMeta[] = docs): { category: string; items: DocMeta[] }[] {
	const groups = new Map<string, DocMeta[]>();
	for (const doc of all) {
		const category = doc.category ?? "More topics";
		const list = groups.get(category) ?? [];
		list.push(doc);
		groups.set(category, list);
	}
	return [...groups.entries()].map(([category, items]) => ({ category, items }));
}

export function getDocMeta(slug: string): DocMeta | undefined {
	return docs.find((d) => d.slug === slug);
}

/** Reading stats for a guide, derived from its raw markdown at build time. */
export function docStats(slug: string): DocStats {
	const raw = rawTexts[slug] ?? "";
	const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---/, "").replace(/<script[\s\S]*?<\/script>/gi, "");
	const words = body.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
	const sections = body.match(/^## /gm)?.length ?? 0;
	return { words, minutes: Math.max(1, Math.round(words / 220)), sections };
}

/** Load a single doc component by slug, or return `null` if it does not exist. */
export async function loadDoc(slug: string): Promise<LoadedDoc | null> {
	const loader = componentModules[`./${slug}.md`];
	const meta = getDocMeta(slug);
	if (!loader || !meta) return null;

	const mod = await loader();
	return {
		component: mod.default,
		metadata: mod.metadata ?? {},
		meta,
		stats: docStats(slug)
	};
}

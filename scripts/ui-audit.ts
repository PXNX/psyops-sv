// scripts/ui-audit.ts - `bun run audit:ui`
// Boots the app in mock mode and reads every rendered page like a reviewer
// would: titles, heading structure, dead links, unlabeled controls, raw
// placeholder text and missing alt text. Prints one line per finding so style
// and behaviour drift can be fixed page by page.
//
//   bun run audit:ui
//   AUDIT_URL=http://localhost:5173 bun run audit:ui
import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parseDocument } from "htmlparser2";

const ROUTES_DIR = "src/routes";

/** Sample values for dynamic segments, matching the mock seed. */
const PARAMS: Record<string, string> = { item: "iron", slug: "intro" };
const PARAMS_BY_ROUTE: Record<string, Record<string, string>> = {
	"/user/[id]": { id: "user-1" },
	"/chat/user/[id]": { id: "user-2" }
};

function findPages(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return findPages(path);
		return name === "+page.svelte" ? [path] : [];
	});
}

function toUrl(file: string): string {
	const segments = relative(ROUTES_DIR, file).split(sep).slice(0, -1);
	const routeId = "/" + segments.filter((s) => !/^\(.*\)$/.test(s)).join("/");
	const routeParams = Object.entries(PARAMS_BY_ROUTE).find(([prefix]) => routeId.startsWith(prefix))?.[1] ?? {};
	return routeId.replace(
		/\[(?:\.\.\.)?(\w+)(?:=\w+)?\]/g,
		(_, name: string) => routeParams[name] ?? PARAMS[name] ?? "1"
	);
}

interface DomNode {
	type: string;
	name?: string;
	attribs?: Record<string, string>;
	children?: DomNode[];
	parent?: DomNode;
	data?: string;
}

function textOf(node: DomNode): string {
	if (node.type === "text") return node.data ?? "";
	return (node.children ?? []).map(textOf).join(" ");
}

function walk(node: DomNode, visit: (node: DomNode) => void) {
	visit(node);
	for (const child of node.children ?? []) walk(child, visit);
}

async function waitFor(url: string, timeoutMs: number) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			await fetch(url, { redirect: "manual" });
			return;
		} catch {
			await Bun.sleep(500);
		}
	}
	throw new Error(`Server at ${url} did not come up within ${timeoutMs / 1000}s`);
}

function auditPage(html: string): string[] {
	const issues: string[] = [];
	const doc = parseDocument(html) as unknown as DomNode;
	const elements: DomNode[] = [];
	walk(doc, (node) => {
		if (node.type === "tag" || node.type === "script" || node.type === "style") elements.push(node);
	});

	const title = elements.find((el) => el.name === "title");
	if (!title) issues.push("no <title>");
	const titleText = title ? textOf(title).trim() : "";
	if (title && !titleText) issues.push("empty <title>");
	if (titleText === "PsyOps") issues.push("generic <title>PsyOps");

	const headings: Record<string, string[]> = {};
	for (const el of elements) {
		if (!el.name || !/^h[1-3]$/.test(el.name)) continue;
		(headings[el.name] ??= []).push(textOf(el).replace(/\s+/g, " ").trim());
	}
	if ((headings.h1 ?? []).length === 0) issues.push("no <h1>");
	if ((headings.h1 ?? []).length > 1) issues.push(`${headings.h1.length} <h1> elements`);
	for (const level of ["h2", "h3"]) {
		const repeats = (headings[level] ?? []).filter((text, i, all) => text && all.indexOf(text) !== i);
		if (repeats.length > 0) issues.push(`duplicate <${level}>: ${[...new Set(repeats)].join(" | ").slice(0, 80)}`);
	}

	const bodyText = textOf(doc);
	for (const bad of ["undefined", "NaN", "[object Object]"]) {
		if (bodyText.includes(bad)) issues.push(`renders "${bad}"`);
	}

	for (const el of elements) {
		const attrs = el.attribs ?? {};
		if (el.name === "img" && !("alt" in attrs)) issues.push(`<img> without alt (${attrs.src ?? "no src"})`);
		if ((el.name === "button" || el.name === "a") && el.type === "tag") {
			const name = (textOf(el).trim() || attrs["aria-label"] || attrs.title || "").trim();
			if (!name) issues.push(`<${el.name}> without an accessible name (${attrs.class ?? "no class"})`);
		}
		if (el.name === "a" && (attrs.href === "#" || attrs.href === "")) issues.push(`dead link href="${attrs.href}"`);
	}
	const anchors = elements.filter((el) => el.name === "a");
	// Nested links are invalid and swallow the inner click.
	walk(doc, (node) => {
		if (node.name !== "a") return;
		let parent = node.parent;
		while (parent) {
			if (parent.name === "a") {
				issues.push("nested <a> inside <a>");
				return;
			}
			parent = parent.parent;
		}
	});
	if (anchors.length === 0) issues.push("no links at all");

	const mains = elements.filter((el) => el.name === "main").length;
	if (mains === 0) issues.push("no <main> landmark");
	if (mains > 1) issues.push(`${mains} <main> landmarks`);

	return [...new Set(issues)];
}

const port = 5199;
let base = process.env.AUDIT_URL;
let server: ReturnType<typeof Bun.spawn> | undefined;

if (!base) {
	base = `http://localhost:${port}`;
	server = Bun.spawn(["bun", "x", "vite", "dev", "--port", String(port), "--strictPort"], {
		env: { ...process.env, USE_MOCK: "true" },
		stdout: "ignore",
		stderr: "ignore"
	});
}

try {
	await waitFor(base, 120_000);
	const urls = [...new Set(findPages(ROUTES_DIR).map(toUrl))].sort();
	await fetch(base + "/", { redirect: "manual" });

	let pagesWithIssues = 0;
	const allIssues = new Map<string, number>();
	for (const url of urls) {
		const res = await fetch(base + url, { redirect: "manual" });
		const type = res.headers.get("content-type") ?? "";
		if (!type.includes("text/html")) {
			console.log(`-    ${url} (${res.status}, not html)`);
			continue;
		}
		const issues = auditPage(await res.text());
		for (const issue of issues) allIssues.set(issue, (allIssues.get(issue) ?? 0) + 1);
		if (issues.length > 0) {
			pagesWithIssues++;
			console.log(`\n${url}`);
			for (const issue of issues) console.log(`     - ${issue}`);
		}
	}

	console.log(`\n${urls.length} pages audited, ${pagesWithIssues} with findings.`);
	console.log("Most common findings:");
	for (const [issue, count] of [...allIssues.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)) {
		console.log(`  ${String(count).padStart(3)}x ${issue}`);
	}
} finally {
	server?.kill();
}

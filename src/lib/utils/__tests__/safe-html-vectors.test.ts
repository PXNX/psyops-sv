import { describe, expect, it } from "@rstest/core";
import { parseDocument } from "htmlparser2";
import { sanitizeArticleHtml } from "../safe-html.js";

// Attack vectors, not feature tests: every payload must come out inert.
// Markup that browsers or sanitizers historically mishandled (mXSS, namespace
// confusion, encoded schemes) is included on purpose.
const VECTORS = [
	"<script>alert(1)</script>",
	"<img src=x onerror=alert(1)>",
	'<img src="https://ok.test/a.png" onerror="alert(1)">',
	'<a href="javascript:alert(1)">x</a>',
	'<a href="JaVaScRiPt:alert(1)">x</a>',
	'<a href="java&#115;cript:alert(1)">x</a>',
	'<a href="data:text/html,<script>alert(1)</script>">x</a>',
	'<a href="vbscript:msgbox(1)">x</a>',
	"<svg/onload=alert(1)>",
	"<svg><script>alert(1)</script></svg>",
	'<iframe src="https://evil.test"></iframe>',
	'<style>@import url("https://evil.test/x.css");</style>',
	'<p style="background:url(javascript:alert(1))">x</p>',
	'<math><mtext><table><mglyph><style><!--</style><img title="--><img src=1 onerror=alert(1)>">',
	'<form action="javascript:alert(1)"><button>go</button></form>',
	'<object data="https://evil.test/x.swf"></object>',
	'<embed src="https://evil.test/x.swf">',
	'<a href="//evil.test">x</a>',
	'<a href="/\\\\evil.test">x</a>',
	'<img srcset="https://evil.test/2x.png 2x">',
	'<p onclick="alert(1)" onmouseover="alert(1)">x</p>'
];

const BANNED_TAGS = /^(script|style|iframe|svg|math|object|embed|form)$/i;
const BAD_URL = /^(javascript|vbscript|data):/i;

/** The parts of a parsed node this audit reads. */
interface DomNode {
	type: string;
	name?: string;
	attribs?: Record<string, string>;
	children?: DomNode[];
}

/** Every way the sanitised output could still be active, read from the DOM. */
function audit(html: string): string[] {
	const problems: string[] = [];
	const visit = (node: DomNode) => {
		if (node.type === "tag") {
			if (BANNED_TAGS.test(node.name ?? "")) problems.push(`<${node.name}>`);
			for (const [name, value] of Object.entries(node.attribs ?? {})) {
				if (/^on/i.test(name)) problems.push(`${node.name}[${name}]`);
				if ((name === "href" || name === "src") && BAD_URL.test(value.trim())) {
					problems.push(`${node.name}[${name}=${value.slice(0, 40)}]`);
				}
			}
		}
		for (const child of node.children ?? []) visit(child);
	};
	visit(parseDocument(html) as unknown as DomNode);
	return problems;
}

describe("sanitizeArticleHtml security vectors", () => {
	it("never emits active markup for known vectors", () => {
		for (const vector of VECTORS) {
			const clean = sanitizeArticleHtml(vector);
			expect(audit(clean), `${vector} => ${clean}`).toEqual([]);
		}
	});

	it("is stable under a second parse and sanitise", () => {
		for (const vector of VECTORS) {
			const once = sanitizeArticleHtml(vector);
			const twice = sanitizeArticleHtml(once);
			expect(audit(twice), vector).toEqual([]);
		}
	});

	it("drops protocol-relative and backslash link targets", () => {
		for (const vector of ['<a href="//evil.test">x</a>', '<a href="/\\\\evil.test">x</a>']) {
			const clean = sanitizeArticleHtml(vector);
			expect(clean, vector).not.toContain("//evil.test");
			expect(clean, vector).not.toMatch(/href="[^"]*\\\\/);
		}
	});

	it("keeps the readable text and safe formatting of an attack", () => {
		const clean = sanitizeArticleHtml("<p>Hello <b>world</b><script>alert(1)</script></p>");
		expect(clean).toContain("Hello <b>world</b>");
		expect(clean).not.toContain("alert");
	});
});

import { describe, expect, it } from "@rstest/core";
import { sanitizeArticleHtml } from "./safe-html";

describe("sanitizeArticleHtml", () => {
	it("keeps allowed formatting", () => {
		const html = sanitizeArticleHtml("<p>Hello <strong>world</strong></p>");
		expect(html).toContain("<p>");
		expect(html).toContain("<strong>world</strong>");
	});

	it("removes dangerous tags and attributes", () => {
		const html = sanitizeArticleHtml('<p onclick="evil()">ok</p><script>alert(1)</script>');
		expect(html).toContain("<p>ok</p>");
		expect(html).not.toContain("onclick");
		expect(html).not.toContain("<script");
		expect(html).not.toContain("alert(1)");
	});

	it("allows safe links and images", () => {
		const html = sanitizeArticleHtml(
			'<a href="https://example.com">x</a><img src="https://example.com/a.png" alt="a">'
		);
		expect(html).toContain('href="https://example.com"');
		expect(html).toContain('src="https://example.com/a.png"');
	});

	it("drops unsafe URLs", () => {
		const html = sanitizeArticleHtml('<a href="javascript:alert(1)">x</a><img src="data:text/html,bad">');
		expect(html).not.toContain("javascript:");
		expect(html).not.toContain("data:text/html");
	});

	it("can replace images with placeholder", () => {
		const html = sanitizeArticleHtml('<p>hi</p><img src="https://example.com/a.png" alt="a">', { loadImages: false });
		expect(html).toContain("Image hidden");
		expect(html).not.toContain("<img");
	});
});

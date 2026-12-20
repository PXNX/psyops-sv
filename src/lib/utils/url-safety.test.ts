import { describe, expect, it } from "@rstest/core";
import { isSafeHttpUrl, isSafeLinkUrl } from "./url-safety";

describe("url-safety", () => {
	it("accepts http and https URLs", () => {
		expect(isSafeHttpUrl("https://example.com")).toBe(true);
		expect(isSafeHttpUrl("http://example.com/path?q=1")).toBe(true);
	});

	it("rejects dangerous or invalid protocols", () => {
		for (const bad of [
			"javascript:alert(1)",
			"data:text/html,<script>alert(1)</script>",
			"vbscript:msgbox(1)",
			"file:///etc/passwd",
			"ftp://example.com/file",
			"not a url",
			""
		]) {
			expect(isSafeHttpUrl(bad)).toBe(false);
		}
	});

	it("allows safe in-app and mailto links", () => {
		expect(isSafeLinkUrl("/state/1")).toBe(true);
		expect(isSafeLinkUrl("#section")).toBe(true);
		expect(isSafeLinkUrl("?tab=army")).toBe(true);
		expect(isSafeLinkUrl("mailto:test@example.com")).toBe(true);
		expect(isSafeLinkUrl("https://example.com")).toBe(true);
	});

	it("rejects unsafe link targets", () => {
		expect(isSafeLinkUrl("javascript:alert(1)")).toBe(false);
		expect(isSafeLinkUrl("data:text/html,hi")).toBe(false);
		// Protocol-relative and backslash tricks resolve off-app.
		expect(isSafeLinkUrl("//evil.example")).toBe(false);
		expect(isSafeLinkUrl("/\\\\evil.example")).toBe(false);
		expect(isSafeLinkUrl("\\\\evil.example")).toBe(false);
	});
});

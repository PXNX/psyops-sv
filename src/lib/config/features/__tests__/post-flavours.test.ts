// src/lib/config/features/__tests__/post-flavours.test.ts
import { describe, expect, it } from "@rstest/core";
import {
	POST_FLAVOURS,
	flavourMarker,
	parsePostFlavour,
	withFlavour
} from "../post-flavours.config.js";

describe("post flavours", () => {
	it("parses a leading marker and leaves the body intact", () => {
		const content = `${flavourMarker("leaked_dossier")}<p>Top secret.</p>`;
		expect(parsePostFlavour(content)).toEqual({ flavour: "leaked_dossier", body: "<p>Top secret.</p>" });
	});

	it("replaces an old marker without losing the article", () => {
		const content = withFlavour(`<p>The story.</p>`, "press_release");
		expect(withFlavour(content, "satire")).toBe(`${flavourMarker("satire")}<p>The story.</p>`);
		expect(withFlavour(content, null)).toBe("<p>The story.</p>");
	});

	it("ignores unknown markers and plain articles", () => {
		expect(parsePostFlavour("[[flavour:unknown]]<p>Hi</p>").flavour).toBeNull();
		expect(parsePostFlavour("<p>Hi</p>").body).toBe("<p>Hi</p>");
		expect(Object.keys(POST_FLAVOURS)).toHaveLength(4);
	});
});

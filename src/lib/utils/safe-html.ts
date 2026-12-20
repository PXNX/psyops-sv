// Sanitises the HTML that makes up an article body before it is stored or
// rendered. Article bodies come from a rich-text editor, but the publish
// actions accept raw form data, so we can't trust the markup we get back.
//
// One DOM-free implementation runs on the server and in the browser
// (sanitize-html parses with htmlparser2), so the same rules apply everywhere
// and no jsdom shim is needed server-side.

import sanitizeHtml from "sanitize-html";
import { isSafeHttpUrl, isSafeLinkUrl } from "./url-safety.js";

export { isSafeHttpUrl, isSafeLinkUrl } from "./url-safety.js";

// Tags the editor can produce. Anything else (script, iframe, svg, form, …)
// is dropped by the allowlist rather than by a fragile blocklist.
const ALLOWED_TAGS = [
	"p",
	"br",
	"h1",
	"h2",
	"h3",
	"h4",
	"h5",
	"h6",
	"strong",
	"b",
	"em",
	"i",
	"s",
	"del",
	"u",
	"code",
	"pre",
	"blockquote",
	"ul",
	"ol",
	"li",
	"hr",
	"table",
	"thead",
	"tbody",
	"tfoot",
	"tr",
	"th",
	"td",
	"a",
	"img",
	"span",
	"div"
];

const ALLOWED_ATTR = [
	"href",
	"src",
	"alt",
	"title",
	"width",
	"height",
	"class",
	"colspan",
	"rowspan",
	"colwidth",
	"target",
	"rel",
	"loading",
	"decoding",
	"referrerpolicy",
	"data-external-link"
];

/** An absolute web link points outside the app (in-app links are relative). */
function isExternalLink(value: string): boolean {
	return /^https?:\/\//i.test(value);
}

export interface SanitizeOptions {
	/** When false, images are replaced with a placeholder instead of loaded. */
	loadImages?: boolean;
}

export function sanitizeArticleHtml(html: string | null | undefined, options: SanitizeOptions = {}): string {
	const clean = sanitizeHtml(html ?? "", {
		allowedTags: ALLOWED_TAGS,
		// The editor's allowlist is flat: these attributes are fine on any tag.
		allowedAttributes: { "*": ALLOWED_ATTR },
		allowedSchemes: ["http", "https", "mailto"],
		allowedSchemesByTag: { img: ["http", "https"] },
		allowProtocolRelative: false,
		transformTags: {
			img: (tagName, attribs) => {
				const next = { ...attribs };
				if (!next.src || !isSafeHttpUrl(next.src)) {
					delete next.src;
				} else {
					// Images are only ever loaded from an external http(s) URL.
					next.referrerpolicy = "no-referrer";
					next.loading = "lazy";
					next.decoding = "async";
				}
				return { tagName, attribs: next };
			},
			a: (tagName, attribs) => {
				const next = { ...attribs };
				if (!next.href || !isSafeLinkUrl(next.href)) {
					delete next.href;
				} else if (isExternalLink(next.href)) {
					next.target = "_blank";
					next.rel = "noopener noreferrer";
					next["data-external-link"] = "true";
				}
				return { tagName, attribs: next };
			}
		}
	});

	if (options.loadImages === false) {
		// The string is already sanitised, so matching complete <img> tags here
		// is safe. Keeping a placeholder preserves the flow of the article.
		return clean.replace(
			/<img\b[^>]*>/gi,
			'<span class="article-image-placeholder">🖼 Image hidden — enable images in your settings to view it.</span>'
		);
	}
	return clean;
}

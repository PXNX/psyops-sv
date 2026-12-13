// src/lib/config/features/post-flavours.config.ts
// Optional presentation styles for a dispatch. A flavour is a short marker at
// the very start of the article body, so it survives sanitising and editing.

export type PostFlavourId = "press_release" | "leaked_dossier" | "field_report" | "satire";

export interface PostFlavour {
	id: PostFlavourId;
	label: string;
	emoji: string;
	description: string;
}

export const POST_FLAVOURS: Record<PostFlavourId, PostFlavour> = {
	press_release: {
		id: "press_release",
		label: "Press release",
		emoji: "📢",
		description: "Clean, official and carefully worded."
	},
	leaked_dossier: {
		id: "leaked_dossier",
		label: "Leaked dossier",
		emoji: "🗂️",
		description: "Stamped, redacted and not for circulation."
	},
	field_report: {
		id: "field_report",
		label: "Field report",
		emoji: "🪖",
		description: "Written from somewhere noisy and far away."
	},
	satire: {
		id: "satire",
		label: "Satire",
		emoji: "🎭",
		description: "The truth, told sideways."
	}
} as const satisfies Record<PostFlavourId, PostFlavour>;

export const POST_FLAVOUR_IDS = Object.keys(POST_FLAVOURS) as PostFlavourId[];

export function isPostFlavourId(value: string): value is PostFlavourId {
	return value in POST_FLAVOURS;
}

export function flavourMarker(id: PostFlavourId): string {
	return `[[flavour:${id}]]`;
}

/** Strip a leading marker (plain text or a single wrapped paragraph). */
export function parsePostFlavour(content: string): { flavour: PostFlavourId | null; body: string } {
	const plain = content.match(/^\s*\[\[flavour:([a-z_]+)\]\]\s*/i);
	if (plain) {
		return {
			flavour: isPostFlavourId(plain[1]) ? (plain[1] as PostFlavourId) : null,
			body: content.slice(plain[0].length)
		};
	}
	const wrapped = content.match(/^\s*<p[^>]*>\s*\[\[flavour:([a-z_]+)\]\]\s*<\/p>\s*/i);
	if (wrapped) {
		return {
			flavour: isPostFlavourId(wrapped[1]) ? (wrapped[1] as PostFlavourId) : null,
			body: content.slice(wrapped[0].length)
		};
	}
	return { flavour: null, body: content };
}

/** Put a marker back at the top of a body, replacing any previous one. */
export function withFlavour(content: string, flavour: PostFlavourId | null): string {
	const body = parsePostFlavour(content).body;
	return flavour ? `${flavourMarker(flavour)}${body}` : body;
}

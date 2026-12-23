// Client helpers shared by the chat list and the conversation views.
import type { ReactionTally } from "#lib/config/game/social.config.js";
import { dtg, dtgDate, dtgDayKey, dtgDaysAgo, dtgTime } from "#lib/utils/dtg.js";

export interface ChatMessage {
	id: number;
	content: string;
	sentAt: string;
	senderId: string;
	senderName: string;
	senderLogo?: string | null;
	senderPartyAbbreviation?: string | null;
	senderPartyColor?: string | null;
	/** Set for bot residents: the persona driving the account (bots.ts). */
	senderPersona?: string | null;
	isFromCurrentUser: boolean;
	isLeader?: boolean;
	reactions?: ReactionTally;
}

/** Someone in a room: a speaker, a party member or the other side of a DM. */
export interface ChatParticipant {
	id: string;
	name: string;
	logo?: string | null;
	partyAbbreviation?: string | null;
	partyColor?: string | null;
	/** Party role ("leader", "member", …), shown as a tag. */
	role?: string | null;
	/** Profile last-seen time, the closest thing to presence the app stores. */
	lastSeenAt?: string | null;
	isSelf?: boolean;
}

/** Small summary beside a room: recent traffic, not a full history. */
export interface ChatRoomActivity {
	lastMessageAt?: string | null;
	lastSenderName?: string | null;
	messagesToday?: number;
	messagesLoaded?: number;
}

/** A useful place to go from a room (party page, profile, rules, …). */
export interface ChatRoomLink {
	label: string;
	href: string;
}

export const clockTime = (iso: string) => dtgTime(iso);

export const fullTime = (iso: string) => dtg(iso);

export const dayKey = (iso: string) => dtgDayKey(iso);

/** Day separator in a conversation: Today, Yesterday, weekday, or a NATO date. */
export function dayLabel(iso: string) {
	const ago = dtgDaysAgo(iso);
	if (ago === 0) return "Today";
	if (ago === 1) return "Yesterday";
	if (ago > 1 && ago < 7) return new Date(iso).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
	return dtgDate(iso);
}

/** Time in the conversation list: 14:05, Yesterday, Mon, or 03 NOV 2026. */
export function listTime(iso: string) {
	const ago = dtgDaysAgo(iso);
	if (ago === 0) return dtgTime(iso);
	if (ago === 1) return "Yesterday";
	if (ago > 1 && ago < 7) return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
	return dtgDate(iso);
}

/** "just now", "5m ago", "3h ago", "2d ago", or the NATO date once it is old. */
export function relativeTime(iso: string, now: number = Date.now()) {
	const then = new Date(iso).getTime();
	if (!Number.isFinite(then)) return "";
	const diff = Math.max(0, now - then);
	const minute = 60_000;
	const hour = 3_600_000;
	const day = 86_400_000;
	if (diff < 45_000) return "just now";
	if (diff < hour) return `${Math.max(1, Math.round(diff / minute))}m ago`;
	if (diff < day) return `${Math.round(diff / hour)}h ago`;
	if (diff < 7 * day) return `${Math.round(diff / day)}d ago`;
	return dtgDate(iso);
}

/** Presence from a profile's last-seen time: fresh, recent, stale or unknown. */
export function presenceOf(lastSeenAt: string | null | undefined, now: number) {
	if (!lastSeenAt) return "none" as const;
	const diff = now - new Date(lastSeenAt).getTime();
	if (diff < 5 * 60_000) return "fresh" as const;
	if (diff < 24 * 3_600_000) return "recent" as const;
	return "stale" as const;
}

/** Splits text into plain runs and http(s) links. */
export function linkify(content: string) {
	return content.split(/(https?:\/\/[^\s]+)/g).map((part, i) => ({ link: i % 2 === 1, text: part }));
}

export const isImageUrl = (url: string) => /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(url);

const EMOJI_ONLY =
	/^(?:\p{Extended_Pictographic}(?:\u{FE0F}|[\u{1F3FB}-\u{1F3FF}])*(?:‍\p{Extended_Pictographic}(?:\u{FE0F}|[\u{1F3FB}-\u{1F3FF}])*)*\s*){1,3}$/u;

/** One to three emoji and nothing else: shown large, without a bubble. */
export const isEmojiOnly = (content: string) => EMOJI_ONLY.test(content.trim());

// Last-seen times per conversation, kept in this browser. There is no
// server-side read state, so this drives the unread dots in the list.
const SEEN_KEY = "psyops.chat.seen";

export function readSeen(): Record<string, string> {
	try {
		return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") ?? {};
	} catch {
		return {};
	}
}

export function markSeen(conversation: string, iso: string) {
	try {
		const seen = readSeen();
		if (seen[conversation] && seen[conversation] >= iso) return;
		seen[conversation] = iso;
		localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
	} catch {
		// Storage blocked: unread dots just stay off.
	}
}

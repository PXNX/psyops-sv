// src/lib/config/game/social.config.ts
// Small ways for players to react to each other: stored reactions, passing
// cheers, map pings between allies and a few chat commands. Pure data and
// rules, shared by the pages that show them and the server that checks them.
import { liveTopic, parseTopic } from "./live.config";

// ── Stored reactions ────────────────────────────────────────────────────────

export interface ReactionKind {
	id: string;
	emoji: string;
	label: string;
}

export const REACTIONS: readonly ReactionKind[] = [
	{ id: "salute", emoji: "🫡", label: "Salute" },
	{ id: "fire", emoji: "🔥", label: "Strong" },
	{ id: "laugh", emoji: "😂", label: "Funny" },
	{ id: "heart", emoji: "❤️", label: "Love it" },
	{ id: "shock", emoji: "😱", label: "Shocking" },
	{ id: "doubt", emoji: "🤨", label: "Doubtful" }
];

export const isReaction = (value: unknown): value is string =>
	typeof value === "string" && REACTIONS.some((reaction) => reaction.id === value);

/** What is lit for a fallen state or bloc, in place of the ordinary reactions. */
export const CANDLE = "candle";

/** What can be reacted to. Each kind has its own access check on the server. */
export const REACTION_SUBJECTS = [
	"chat",
	"article",
	"battle",
	"war",
	"proposal",
	"duel",
	"event",
	"state",
	"bloc"
] as const;
export type ReactionSubjectKind = (typeof REACTION_SUBJECTS)[number];

export function parseReactionSubject(subject: unknown): { kind: ReactionSubjectKind; id: number } | null {
	if (typeof subject !== "string") return null;
	const match = /^([a-z]+):(\d{1,9})$/.exec(subject);
	if (!match) return null;
	const kind = REACTION_SUBJECTS.find((known) => known === match[1]);
	return kind ? { kind, id: Number(match[2]) } : null;
}

/** Candles burn for the fallen and for nothing else; everything else takes the usual reactions. */
export const fitsSubject = (kind: ReactionSubjectKind, reaction: unknown): reaction is string =>
	kind === "state" || kind === "bloc" ? reaction === CANDLE : isReaction(reaction);

export interface ReactionTally {
	counts: Record<string, number>;
	mine: string[];
}

// ── Passing signals ─────────────────────────────────────────────────────────

/** Emotes that float over a battle or a debate and are gone again. */
export const CHEERS = ["🫡", "🔥", "👏", "😱", "💀", "😂"] as const;

export interface PingMark {
	id: string;
	label: string;
	tone: "look" | "attack" | "defend" | "danger";
}

export const PING_MARKS: readonly PingMark[] = [
	{ id: "look", label: "Look here", tone: "look" },
	{ id: "attack", label: "Attack here", tone: "attack" },
	{ id: "defend", label: "Hold this", tone: "defend" },
	{ id: "danger", label: "Danger", tone: "danger" }
];

/** A ping stays on the map for this long. */
export const PING_LIFE_MS = 10 * 60_000;
/** Typing notices are sent at most this often and fade a little later. */
export const TYPING_EVERY_MS = 4_000;
export const TYPING_FADE_MS = 6_000;

export type LiveSignal =
	| { kind: "typing"; topic: string }
	| { kind: "cheer"; topic: string; emote: string }
	| { kind: "ping"; topic: string; mark: string; lng: number; lat: number };

/** Topics where a crowd can cheer. */
const CHEER_TOPICS = new Set(["battle", "war", "duel", "state", "at"]);

/** Read a signal sent by a browser, or null when it is not a valid one. */
export function parseSignal(input: unknown): LiveSignal | null {
	if (!input || typeof input !== "object") return null;
	const raw = input as Record<string, unknown>;
	if (typeof raw.topic !== "string") return null;
	const topic = parseTopic(raw.topic);
	if (!topic) return null;
	if (raw.kind === "typing") {
		return topic.kind === "chat" || topic.kind === "user" ? { kind: "typing", topic: raw.topic } : null;
	}
	if (raw.kind === "cheer") {
		if (!CHEER_TOPICS.has(topic.kind)) return null;
		const emote = CHEERS.find((known) => known === raw.emote);
		return emote ? { kind: "cheer", topic: raw.topic, emote } : null;
	}
	if (raw.kind === "ping") {
		if (topic.kind !== "allies" || !PING_MARKS.some((mark) => mark.id === raw.mark)) return null;
		const { lng, lat } = raw;
		if (typeof lng !== "number" || typeof lat !== "number") return null;
		if (!(Math.abs(lng) <= 180) || !(Math.abs(lat) <= 90)) return null;
		return {
			kind: "ping",
			topic: raw.topic,
			mark: raw.mark as string,
			lng: Math.round(lng * 1_000) / 1_000,
			lat: Math.round(lat * 1_000) / 1_000
		};
	}
	return null;
}

// ── Chat commands ───────────────────────────────────────────────────────────

/**
 * Written by the server in front of a command's result. It is invisible, and
 * the server strips it from everything players type, so nobody can fake a roll.
 */
export const COMMAND_MARK = "\u2063";

export const CHAT_COMMANDS = [
	{ usage: "/roll 2d6", what: "Roll dice for everyone to see" },
	{ usage: "/flip", what: "Flip a coin" },
	{ usage: "/me salutes", what: "Describe what you do" }
] as const;

const MAX_DICE = 6;
const MAX_SIDES = 100;

/** Remove the command mark from player input. */
export const stripCommandMark = (text: string) => text.replaceAll(COMMAND_MARK, "");

/**
 * Run a chat command. Returns the message to post, an error to show, or null
 * when the text is an ordinary message.
 */
export function runChatCommand(text: string, rng: () => number): { content: string } | { error: string } | null {
	const match = /^\/([a-z]+)(?:\s+([\s\S]*))?$/i.exec(text);
	if (!match) return null;
	const name = match[1]!.toLowerCase();
	const rest = (match[2] ?? "").trim();
	if (name === "roll") {
		const dice = /^(?:(\d{1,2})?d(\d{1,3}))?$/i.exec(rest === "" ? "1d6" : rest);
		const count = Number(dice?.[1] ?? 1);
		const sides = Number(dice?.[2] ?? 6);
		if (!dice || count < 1 || count > MAX_DICE || sides < 2 || sides > MAX_SIDES) {
			return { error: `Try /roll 2d6 (up to ${MAX_DICE} dice with ${MAX_SIDES} sides)` };
		}
		const rolls = Array.from({ length: count }, () => 1 + Math.floor(rng() * sides));
		const total = rolls.reduce((sum, roll) => sum + roll, 0);
		return {
			content: `${COMMAND_MARK}rolls ${count}d${sides}: ${rolls.join(" + ")}${count > 1 ? ` = ${total}` : ""}`
		};
	}
	if (name === "flip") return { content: `${COMMAND_MARK}flips a coin: ${rng() < 0.5 ? "heads" : "tails"}` };
	if (name === "me") {
		if (!rest) return { error: "Say what you do, like /me salutes" };
		return { content: `${COMMAND_MARK}${rest}` };
	}
	return null;
}

export type CommandMessage =
	| { kind: "roll"; dice: string; sides: number; rolls: number[]; total: number }
	| { kind: "flip"; side: string }
	| { kind: "me"; text: string };

/** Take a stored command result apart again, or null for ordinary messages. */
export function readCommandMessage(content: string): CommandMessage | null {
	if (!content.startsWith(COMMAND_MARK)) return null;
	const text = content.slice(COMMAND_MARK.length);
	const roll = /^rolls (\d+d(\d+)): ([\d+ ]+?)(?: = (\d+))?$/.exec(text);
	if (roll) {
		const rolls = roll[3]!.split("+").map((part) => Number(part.trim()));
		return {
			kind: "roll",
			dice: roll[1]!,
			sides: Number(roll[2]),
			rolls,
			total: rolls.reduce((sum, value) => sum + value, 0)
		};
	}
	const flip = /^flips a coin: (heads|tails)$/.exec(text);
	if (flip) return { kind: "flip", side: flip[1]! };
	return { kind: "me", text };
}

/** Everyone reading a direct line listens on their own personal topic. */
export const directTopic = (accountId: string) => liveTopic.user(accountId);

// src/lib/config/game/drills.config.ts
// Short skill drills. Each one is dealt from a seed and scored 0 to 100 from
// the moves made, by these same rules on the server and in the browser.

export type DrillId = "cipher" | "range" | "press" | "signal" | "convoy" | "recon" | "wire";

export interface DrillSpec {
	id: DrillId;
	name: string;
	/** Who runs this drill, and the page it belongs to. */
	desk: string;
	href: string;
	brief: string;
	/** Nobody finishes faster than this. */
	minMs: number;
}

export const DRILLS: readonly DrillSpec[] = [
	{
		id: "cipher",
		name: "Codebreaker",
		desk: "Signals bureau",
		href: "/ops",
		brief: "Find the four-symbol key in eight tries.",
		minMs: 1_500
	},
	{
		id: "range",
		name: "Live fire range",
		desk: "Training ground",
		href: "/training",
		brief: "Fifteen targets pop up. Hit each one before it drops.",
		minMs: 6_000
	},
	{
		id: "press",
		name: "Drop forge",
		desk: "Works floor",
		href: "/production",
		brief: "Strike when the marker is over the mould. Six blows, each faster.",
		minMs: 2_000
	},
	{
		id: "signal",
		name: "Tune the intercept",
		desk: "Listening post",
		href: "/intel",
		brief: "Turn both dials until your trace lies on theirs.",
		minMs: 3_000
	},
	{
		id: "convoy",
		name: "Convoy route",
		desk: "Logistics",
		href: "/supply",
		brief: "Get the trucks across for the least danger. Every square has its price.",
		minMs: 2_000
	},
	{
		id: "recon",
		name: "Photo recon",
		desk: "Reconnaissance",
		href: "/map",
		brief: "The picture shows for a moment. Mark what you saw.",
		minMs: 6_000
	},
	{
		id: "wire",
		name: "Teletype",
		desk: "Press office",
		href: "/posts",
		brief: "Send the dispatch down the wire, fast and without a slip.",
		minMs: 2_500
	}
];

export const drillById = (id: unknown): DrillSpec | null => DRILLS.find((drill) => drill.id === id) ?? null;

export const DRILL = {
	/** Runs of each drill a day that earn experience. */
	REWARDED_RUNS: 3,
	/** An unfinished run is thrown away after this. */
	EXPIRES_MS: 10 * 60_000,
	BOARD_SIZE: 5
} as const;

export const drillXp = (score: number) => Math.round(5 + score * 0.2);

export const drillVerdict = (score: number) =>
	score >= 95 ? "Flawless" : score >= 80 ? "Outstanding" : score >= 60 ? "Passed" : score >= 35 ? "Shaky" : "Failed";

/** Small seeded generator; the same numbers on every machine. */
function dice(seed: number) {
	let state = seed >>> 0;
	const next = () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
	};
	return { next, int: (max: number) => Math.floor(next() * max) };
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

// ── Codebreaker ─────────────────────────────────────────────────────────────

export const CIPHER = { SYMBOLS: "ABCDEF", LENGTH: 4, TRIES: 8 } as const;
const CIPHER_SCORES = [100, 100, 94, 86, 76, 64, 52, 40];

/** Only the server may call this: the browser is never told the key. */
export function cipherKey(seed: number): string {
	const { int } = dice(seed);
	return Array.from({ length: CIPHER.LENGTH }, () => CIPHER.SYMBOLS[int(CIPHER.SYMBOLS.length)]).join("");
}

export const isCipherGuess = (guess: unknown): guess is string =>
	typeof guess === "string" && new RegExp(`^[${CIPHER.SYMBOLS}]{${CIPHER.LENGTH}}$`).test(guess);

/** Right symbol in the right place, and right symbol elsewhere. */
export function cipherFeedback(key: string, guess: string): { exact: number; near: number } {
	const exact = [...key].filter((symbol, i) => guess[i] === symbol).length;
	const count = (text: string, symbol: string) => [...text].filter((other) => other === symbol).length;
	const shared = [...CIPHER.SYMBOLS].reduce((sum, s) => sum + Math.min(count(key, s), count(guess, s)), 0);
	return { exact, near: shared - exact };
}

function scoreCipher(seed: number, moves: string[]): number {
	const key = cipherKey(seed);
	const solved = moves.findIndex((guess) => guess === key);
	if (solved >= 0) return CIPHER_SCORES[solved] ?? 40;
	return Math.max(0, ...moves.map((guess) => cipherFeedback(key, guess).exact)) * 8;
}

// ── Live fire range ─────────────────────────────────────────────────────────

export interface RangeTarget {
	/** Centre in percent of the field. */
	x: number;
	y: number;
	/** Diameter in pixels, and how long it stands. */
	size: number;
	upMs: number;
	/** Quiet time before it pops up. */
	waitMs: number;
}
export const RANGE_TARGETS = 15;

export function rangeTargets(seed: number): RangeTarget[] {
	const { next } = dice(seed);
	return Array.from({ length: RANGE_TARGETS }, (_, i) => ({
		x: 12 + next() * 76,
		y: 16 + next() * 68,
		size: Math.round(72 - i * 1.6),
		upMs: Math.round(1_350 - i * 40),
		waitMs: Math.round(250 + next() * 450)
	}));
}

/** One move per target: the milliseconds it took to hit, or "-" for a miss. */
function scoreRange(seed: number, moves: string[]): number {
	return average(
		rangeTargets(seed).map((target, i) => {
			const took = Number(moves[i] ?? "-");
			if (!Number.isFinite(took) || took < 110 || took > target.upMs + 60) return 0;
			return 60 + 40 * clamp((target.upMs - took) / (target.upMs - 420), 0, 1);
		})
	);
}

// ── Drop forge ──────────────────────────────────────────────────────────────

export const PRESS_BLOWS = 6;
export interface PressBlow {
	/** Centre of the mould on the 0-1 rail, and the marker's time for one crossing. */
	at: number;
	crossMs: number;
}
/** Off by this much of the rail and the blow is worth nothing. */
export const PRESS_REACH = 0.16;

export function pressBlows(seed: number): PressBlow[] {
	const { next } = dice(seed);
	return Array.from({ length: PRESS_BLOWS }, (_, i) => ({
		at: 0.2 + next() * 0.6,
		crossMs: Math.round(1_350 - i * 140)
	}));
}

/** Where the marker is on the rail after `ms`. */
export function pressMarker(ms: number, crossMs: number): number {
	const phase = (ms / crossMs) % 2;
	return phase <= 1 ? phase : 2 - phase;
}

export const pressBlowScore = (blow: PressBlow, ms: number) =>
	100 * clamp(1 - Math.max(0, Math.abs(pressMarker(ms, blow.crossMs) - blow.at) - 0.012) / PRESS_REACH, 0, 1);

/** One move per blow: milliseconds from the marker's start to the strike. */
function scorePress(seed: number, moves: string[]): number {
	return average(
		pressBlows(seed).map((blow, i) => {
			const ms = Number(moves[i] ?? "-");
			return Number.isFinite(ms) && ms > 0 ? pressBlowScore(blow, ms) : 0;
		})
	);
}

// ── Tune the intercept ──────────────────────────────────────────────────────

export const SIGNAL_ROUNDS = 3;
/** Both dials run from 0 to 100. */
export interface SignalDials {
	pitch: number;
	shift: number;
}

export function signalTargets(seed: number): SignalDials[] {
	const { int } = dice(seed);
	return Array.from({ length: SIGNAL_ROUNDS }, () => ({ pitch: 15 + int(71), shift: 10 + int(81) }));
}

/** Height of a trace at `x` (0-1), between -1 and 1. */
export function signalTrace({ pitch, shift }: SignalDials, x: number): number {
	const waves = 1.5 + (pitch / 100) * 4.5;
	const phase = (shift / 100) * Math.PI * 2;
	return 0.68 * Math.sin(x * waves * Math.PI * 2 + phase) + 0.3 * Math.sin(x * waves * Math.PI * 4 + phase * 0.5);
}

/** How well the traces match, 0 to 100. */
export function signalMatch(target: SignalDials, set: SignalDials): number {
	const off = Math.abs(target.pitch - set.pitch) / 22 + Math.abs(target.shift - set.shift) / 34;
	return Math.round(100 * clamp(1 - off, 0, 1));
}

/** One move per round: "pitch,shift". */
function scoreSignal(seed: number, moves: string[], durationMs: number): number {
	const match = average(
		signalTargets(seed).map((target, i) => {
			const [pitch, shift] = (moves[i] ?? "").split(",").map(Number);
			return Number.isFinite(pitch) && Number.isFinite(shift)
				? signalMatch(target, { pitch: pitch!, shift: shift! })
				: 0;
		})
	);
	// Up to a tenth off for taking more than half a minute.
	return match * (1 - clamp((durationMs - 30_000) / 60_000, 0, 1) * 0.1);
}

// ── Convoy route ────────────────────────────────────────────────────────────

export const CONVOY_GRID = { SIZE: 6 } as const;

export function convoyMap(seed: number): number[] {
	const { next } = dice(seed);
	return Array.from({ length: CONVOY_GRID.SIZE ** 2 }, () => 1 + Math.floor(next() ** 1.3 * 9));
}

const touching = (a: number, b: number) => {
	const rows = Math.abs(Math.floor(a / CONVOY_GRID.SIZE) - Math.floor(b / CONVOY_GRID.SIZE));
	const columns = Math.abs((a % CONVOY_GRID.SIZE) - (b % CONVOY_GRID.SIZE));
	return rows + columns === 1;
};
export const isConvoyStep = (from: number | null, to: number) =>
	from === null ? to % CONVOY_GRID.SIZE === 0 : touching(from, to);

/** The least danger from the left edge to the right one. */
export function convoyBest(map: number[]): number {
	const cost = map.map((danger, i) => (i % CONVOY_GRID.SIZE === 0 ? danger : Infinity));
	// Small enough to relax until nothing changes.
	for (let changed = true; changed;) {
		changed = false;
		for (let to = 0; to < map.length; to++) {
			for (let from = 0; from < map.length; from++) {
				if (!touching(from, to) || cost[from]! + map[to]! >= cost[to]!) continue;
				cost[to] = cost[from]! + map[to]!;
				changed = true;
			}
		}
	}
	return Math.min(...cost.filter((_, i) => i % CONVOY_GRID.SIZE === CONVOY_GRID.SIZE - 1));
}

/** The moves are the squares driven over, in order. */
function scoreConvoy(seed: number, moves: string[]): number {
	const map = convoyMap(seed);
	const path = moves.map(Number);
	const legal =
		path.length > 0 &&
		new Set(path).size === path.length &&
		path.every((cell, i) => map[cell] !== undefined && isConvoyStep(i === 0 ? null : path[i - 1]!, cell)) &&
		path.at(-1)! % CONVOY_GRID.SIZE === CONVOY_GRID.SIZE - 1;
	if (!legal) return 0;
	const danger = path.reduce((sum, cell) => sum + map[cell]!, 0);
	return clamp(100 - ((danger - convoyBest(map)) / convoyBest(map)) * 130, 5, 100);
}

// ── Photo recon ─────────────────────────────────────────────────────────────

export const RECON_PHOTO = { SIZE: 5, SHOW_MS: 1_600 } as const;

export function reconPhotos(seed: number): number[][] {
	const { int } = dice(seed);
	return [4, 5, 6, 7].map((targets) => {
		const cells = new Set<number>();
		while (cells.size < targets) cells.add(int(RECON_PHOTO.SIZE ** 2));
		return [...cells].sort((a, b) => a - b);
	});
}

/** One move per photo: the marked cells, "3,7,12". */
function scoreRecon(seed: number, moves: string[]): number {
	return average(
		reconPhotos(seed).map((photo, i) => {
			const marked = new Set((moves[i] ?? "").split(",").filter(Boolean).map(Number));
			const right = photo.filter((cell) => marked.has(cell)).length;
			return (100 * Math.max(0, right - (marked.size - right))) / photo.length;
		})
	);
}

// ── Teletype ────────────────────────────────────────────────────────────────

const DISPATCHES = [
	"The bridge at the northern crossing holds and the convoy moves at first light.",
	"Parliament sits tonight. Expect a narrow vote and a loud morning.",
	"Our man in the capital reports calm streets and very busy ministries.",
	"Rail traffic doubled overnight. Someone is moving more than grain.",
	"The harbour reopens on Monday, says the port authority, weather permitting.",
	"Two patrols met in the fog and parted without a shot fired.",
	"The minister denies the letter, the date, and knowing how to write.",
	"Steel prices fell again as three new foundries opened in the valley.",
	"All stations: ignore the previous signal, it was not sent by us.",
	"The ceasefire is one day old and both sides already claim to have won it."
];
export const wireText = (seed: number) => DISPATCHES[dice(seed).int(DISPATCHES.length)]!;

/** Characters that match in place, as a share of the longer text. */
export function wireAccuracy(text: string, typed: string): number {
	const right = [...text].filter((letter, i) => typed[i] === letter).length;
	return right / Math.max(text.length, typed.length, 1);
}

export const wireSpeed = (typed: string, durationMs: number) => typed.length / 5 / Math.max(durationMs / 60_000, 0.01);

/** The one move is the text as typed. */
function scoreWire(seed: number, moves: string[], durationMs: number): number {
	const typed = moves[0] ?? "";
	const accuracy = wireAccuracy(wireText(seed), typed);
	return 100 * accuracy ** 3 * (0.45 + 0.55 * clamp((wireSpeed(typed, durationMs) - 12) / 48, 0, 1));
}

// ── All of them ─────────────────────────────────────────────────────────────

export function scoreDrill(id: DrillId, seed: number, moves: string[], durationMs: number): number {
	const score = {
		cipher: scoreCipher,
		range: scoreRange,
		press: scorePress,
		signal: scoreSignal,
		convoy: scoreConvoy,
		recon: scoreRecon,
		wire: scoreWire
	}[id](seed, moves, durationMs);
	return Math.round(clamp(score, 0, 100));
}

export interface DrillResult {
	score: number;
	xp: number;
	/** The player's best today, this run included. */
	best: number;
	/** Place on today's list. */
	rank: number;
	/** This is the best anyone has done today. */
	record: boolean;
	/** The key, once a cipher is over. */
	answer?: string;
}

export interface DrillStanding {
	/** Today's best per player, best first. */
	top: { accountId: string; name: string; score: number }[];
	best: number | null;
	rewardedLeft: number;
}

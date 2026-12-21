// src/lib/config/game/bot-personas.config.ts
// The personalities behind the world's bot residents: who they are, how often
// they speak, and what they say. Pure data and pure functions - the server
// activity service fills the digest from the database and writes the messages.

/** The flavour of a bot's voice, shown as a tag next to its name. */
export type BotPersonaId = "chronicler" | "merchant" | "firebrand" | "socialite" | "hermit";

export interface BotPersona {
	id: BotPersonaId;
	/** Id of the account the bot speaks through (seeded once, then kept). */
	accountId: string;
	/** Display name of the seeded account. */
	name: string;
	/** One-line self-description for the profile bio. */
	blurb: string;
	/** Hours between acts; lower = chattier. */
	cadenceHours: number;
	/** Chance to speak at all when due (0-1); some are listeners. */
	voice: number;
	/** Short tag for the chat badge tooltip. */
	tag: string;
	/** Lines with {place} {other} {player} {ruler} {party} placeholders. */
	lines: string[];
}

export const BOT_PERSONAS: Record<BotPersonaId, BotPersona> = {
	chronicler: {
		id: "chronicler",
		accountId: "bot-quill",
		name: "Quill of the Council",
		blurb: "An old hand of the establishment, fond of order, ledgers and a well-turned paragraph.",
		cadenceHours: 14,
		voice: 0.7,
		tag: "proud · establishment",
		lines: [
			"The council of {place} has done more this month than most of us notice. Read the ledger before you curse it.",
			"Order is not a cage. It is the road the grain takes to the market.",
			"Another season, another minister in {place}. The chairs change; the desks remember.",
			"They say the {party} has no plan. I say a plan is what you write after the votes.",
			"A state that cannot pay its clerks cannot keep its promises. Watch the treasury, not the speeches.",
			"The seal of {place} sits with {ruler} tonight. Whether it sits well is another question."
		]
	},
	merchant: {
		id: "merchant",
		accountId: "bot-hesper",
		name: "Hesper Vane",
		blurb: "A trader who measures every rumour in coin and every politician in rent.",
		cadenceHours: 10,
		voice: 0.8,
		tag: "wry · money",
		lines: [
			"Grain is dear in {place} and cheap in {other}. Someone is sleeping very well tonight.",
			"Whoever holds the warehouses holds the conversation. The council only holds the pen.",
			"The {party} promises a cheaper loaf. I will believe it when the price board does.",
			"War is expensive in {place}, and the bill always finds the same pockets.",
			"{ruler} wants a legacy. Legacies are paid for by people who wanted bread.",
			"Three merchants, two roads, one toll. Do the arithmetic."
		]
	},
	firebrand: {
		id: "firebrand",
		accountId: "bot-rook",
		name: "Rook Calloway",
		blurb: "An organiser with a loud voice, a longer memory and no patience for the comfortable.",
		cadenceHours: 8,
		voice: 0.85,
		tag: "angry · opposition",
		lines: [
			"They call it stability when the rent eats your wage. I call it patience, and it is running out.",
			"The ministers in {place} live in palaces they did not build. Ask them who laid the stones.",
			"The {party} shakes hands with the same men in a different coat.",
			"Every hungry month in {place} is a promise the council already broke.",
			"{ruler} speaks of order. Whose order? Count the granaries and tell me.",
			"You want a quieter town? Feed it."
		]
	},
	socialite: {
		id: "socialite",
		accountId: "bot-mira",
		name: "Mira Sol",
		blurb: "Knows everyone, remembers everything, and has never met a quiet room she liked.",
		cadenceHours: 12,
		voice: 0.75,
		tag: "warm · gossip",
		lines: [
			"Met {player} at the market today - sharper than the price of salt.",
			"A wedding, a funeral and a scandal in one week. {place} never disappoints.",
			"{ruler} looked tired at the reception. Tired rulers make interesting choices.",
			"The {party} threw a dinner and invited everyone clever and no one honest. It was lovely.",
			"Two ministers, one corridor, no witnesses. You did not hear it from me.",
			"If {place} is quiet tonight, someone is lying."
		]
	},
	hermit: {
		id: "hermit",
		accountId: "bot-fen",
		name: "The Fen Watcher",
		blurb: "Lives at the edge of the map, speaks rarely, and notices things the town misses.",
		cadenceHours: 30,
		voice: 0.5,
		tag: "cryptic · outsider",
		lines: [
			"I counted the granaries from the hill. The number was not the one in the ledger.",
			"Three winters I watched. Now I speak once.",
			"The {party} plants a flag in {place} and calls it a harvest.",
			"{ruler} will not last. The wind already knows his name.",
			"Ask not who governs {place}. Ask who is still awake when the lamps go out.",
			"The river rose before. It will rise again. The papers never remember."
		]
	}
};

export const BOT_PERSONA_IDS = Object.keys(BOT_PERSONAS) as BotPersonaId[];

/** Facts from the living world a bot may mention. Empty lists mean "anywhere". */
export interface BotDigest {
	places: string[];
	players: string[];
	rulers: string[];
	parties: string[];
}

const pick = <T>(list: T[], rng: () => number, fallback: T): T =>
	list.length === 0 ? fallback : list[Math.floor(rng() * list.length) % list.length]!;

/**
 * One line of a persona's voice, with the world's names filled in. The rng is
 * passed in (never Math.random) so a bot's speech is reproducible from the
 * world state and the clock seed.
 */
export function composeBotLine(persona: BotPersona, digest: BotDigest, rng: () => number): string {
	const template = pick(persona.lines, rng, persona.lines[0]!);
	const place = pick(digest.places, rng, "the capital");
	const other = pick(digest.places, rng, place);
	return template
		.replaceAll("{place}", place)
		.replaceAll("{other}", other === place ? "the next province" : other)
		.replaceAll("{player}", pick(digest.players, rng, "a neighbour"))
		.replaceAll("{ruler}", pick(digest.rulers, rng, "the council"))
		.replaceAll("{party}", pick(digest.parties, rng, "council"));
}

/** True when a persona is chatty enough this hour, given a 0-1 draw. */
export function botSpeaksNow(persona: BotPersona, due: boolean, draw: number): boolean {
	return due && draw < persona.voice;
}

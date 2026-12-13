// src/lib/config/game/field-events.config.ts
// Small, optional moments that interrupt the spreadsheet. Some choices cost or
// pay a little; most are just a line in the player's story.

export type FieldEffectKind = "currency" | "resource" | "karma";

export interface FieldEffect {
	kind: FieldEffectKind;
	/** Resource id when kind === "resource", otherwise unused. */
	resource?: string;
	/** Signed amount; negative is a cost. */
	amount: number;
}

export interface FieldEventChoice {
	id: string;
	label: string;
	outcome: string;
	effect?: FieldEffect;
}

export interface FieldEvent {
	id: string;
	title: string;
	body: string;
	/** Relative chance among all events. */
	weight: number;
	choices: [FieldEventChoice, FieldEventChoice];
}

export const FIELD_EVENTS: FieldEvent[] = [
	{
		id: "ministry_visit",
		title: "A visitor from the ministry",
		body: "An official arrives with a briefcase and an unexpectedly long lunch hour. They hint that a donation to the canteen fund would be remembered.",
		weight: 10,
		choices: [
			{
				id: "host",
				label: "Pay for lunch",
				outcome: "The canteen fund is healthier. So is your reputation.",
				effect: { kind: "currency", amount: -100 }
			},
			{
				id: "decline",
				label: "Claim a prior engagement",
				outcome: "The official leaves politely. Nothing is said, everything is noted."
			}
		]
	},
	{
		id: "spare_parts",
		title: "A crate by the loading bay",
		body: "Nobody claims the crate of steel stock. The foreman looks at you, then at the paperwork, then away.",
		weight: 12,
		choices: [
			{
				id: "take",
				label: "Put it in the stores",
				outcome: "Forty units of steel appear in the inventory.",
				effect: { kind: "resource", resource: "steel", amount: 40 }
			},
			{
				id: "report",
				label: "File a found-property note",
				outcome: "The paperwork is immaculate. Karma +2.",
				effect: { kind: "karma", amount: 2 }
			}
		]
	},
	{
		id: "leaked_ledger",
		title: "A ledger in the post",
		body: "An anonymous envelope contains figures someone would rather you did not print. There is no return address.",
		weight: 8,
		choices: [
			{
				id: "publish",
				label: "Publish the figures",
				outcome: "The story travels. Printing costs money, but the story travels. Karma +5.",
				effect: { kind: "karma", amount: 5 }
			},
			{ id: "burn", label: "Burn the envelope", outcome: "The ashes go into the sink. Some secrets stay buried." }
		]
	},
	{
		id: "generals_birthday",
		title: "The general's birthday",
		body: "An aide reminds you, with great tact, that a certain anniversary is tomorrow. A modest gift would not go amiss.",
		weight: 10,
		choices: [
			{
				id: "gift",
				label: "Send a bottle and a card",
				outcome: "The card is framed by morning. A small expense, well spent.",
				effect: { kind: "currency", amount: -75 }
			},
			{ id: "ignore", label: "Send nothing", outcome: "Nothing is forgotten, but very little is said." }
		]
	},
	{
		id: "stray_signal",
		title: "A stray signal on the band",
		body: "The listening post picks up a repeating tone on an unused frequency. It could be a transmitter. It could be a faulty kettle.",
		weight: 9,
		choices: [
			{
				id: "investigate",
				label: "Send an engineer",
				outcome: "It was the kettle. Twenty units of fuel gone, but the mystery is solved.",
				effect: { kind: "resource", resource: "fuel", amount: -20 }
			},
			{ id: "ignore", label: "Turn the volume down", outcome: "The tone stops eventually. It always does." }
		]
	},
	{
		id: "press_comment",
		title: "A journalist asks for comment",
		body: "A reporter wants one sentence about the state of the world. They have already written the headline.",
		weight: 11,
		choices: [
			{
				id: "quote",
				label: "Give a good quote",
				outcome: "Tomorrow's paper is kinder than expected. Karma +3.",
				effect: { kind: "karma", amount: 3 }
			},
			{ id: "silent", label: "No comment", outcome: "The headline writes itself anyway." }
		]
	},
	{
		id: "convoy_escort",
		title: "A convoy needs an escort",
		body: "A merchant convoy offers a fee for a few soldiers to ride along the dangerous stretch of road.",
		weight: 10,
		choices: [
			{
				id: "escort",
				label: "Volunteer the escort",
				outcome: "The convoy arrives, and so do 120 in fees.",
				effect: { kind: "currency", amount: 120 }
			},
			{ id: "decline", label: "Let someone else take it", outcome: "The convoy leaves without you." }
		]
	},
	{
		id: "uncles_letter",
		title: "A letter from an old uncle",
		body: "Your predecessor's uncle writes to say the garden is still doing well, and asks whether you are eating properly.",
		weight: 7,
		choices: [
			{
				id: "write_back",
				label: "Write back at length",
				outcome: "A letter arrives a week later with a pressed flower inside."
			},
			{ id: "file", label: "File it under family", outcome: "The drawer closes softly. Some things need no reply." }
		]
	}
];

/** Weighted pick with an injectable RNG so tests stay deterministic. */
export function rollFieldEvent(rng: () => number = Math.random): FieldEvent {
	const total = FIELD_EVENTS.reduce((sum, event) => sum + event.weight, 0);
	let roll = rng() * total;
	for (const event of FIELD_EVENTS) {
		roll -= event.weight;
		if (roll < 0) return event;
	}
	return FIELD_EVENTS[FIELD_EVENTS.length - 1];
}

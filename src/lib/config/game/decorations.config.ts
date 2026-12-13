// src/lib/config/game/decorations.config.ts
// The decorations cabinet: small, purely cosmetic honours earned by playing.
// Criteria live in the server service; this file is safe to import in the UI.

export type DecorationId =
	| "first_shift"
	| "first_batch"
	| "first_formation"
	| "first_dispatch"
	| "first_medal"
	| "first_battle"
	| "traveller"
	| "newsroom"
	| "organiser"
	| "office_holder"
	| "caretaker"
	| "veteran";

export interface Decoration {
	id: DecorationId;
	label: string;
	emoji: string;
	/** What the player had to do, written as a quiet hint on the locked tile. */
	criterion: string;
}

export const DECORATIONS: Record<DecorationId, Decoration> = {
	first_shift: { id: "first_shift", label: "Time Card", emoji: "⏱️", criterion: "Clock in for a factory shift" },
	first_batch: { id: "first_batch", label: "Assembly Line", emoji: "⚙️", criterion: "Queue a production batch" },
	first_formation: {
		id: "first_formation",
		label: "First Battalion",
		emoji: "🪖",
		criterion: "Train your first formation"
	},
	first_dispatch: { id: "first_dispatch", label: "The Press", emoji: "📰", criterion: "Publish your first dispatch" },
	first_medal: { id: "first_medal", label: "Citation", emoji: "🎖️", criterion: "Receive a state medal" },
	first_battle: { id: "first_battle", label: "Under Fire", emoji: "⚔️", criterion: "Take part in a battle" },
	traveller: { id: "traveller", label: "Border Crosser", emoji: "🧭", criterion: "Complete a journey" },
	newsroom: { id: "newsroom", label: "Editor's Desk", emoji: "✒️", criterion: "Run a newspaper" },
	organiser: { id: "organiser", label: "Party Card", emoji: "🚩", criterion: "Join a political party" },
	office_holder: { id: "office_holder", label: "Public Office", emoji: "🏛️", criterion: "Hold a state office" },
	caretaker: { id: "caretaker", label: "While You Were Away", emoji: "🪶", criterion: "Return from away mode" },
	veteran: { id: "veteran", label: "Old Hand", emoji: "🕰️", criterion: "Serve for 90 days" }
} as const satisfies Record<DecorationId, Decoration>;

export const DECORATION_IDS = Object.keys(DECORATIONS) as DecorationId[];

export function isDecorationId(value: string): value is DecorationId {
	return value in DECORATIONS;
}

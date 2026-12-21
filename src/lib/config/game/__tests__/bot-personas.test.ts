import { describe, expect, it } from "@rstest/core";
import { BOT_PERSONAS, BOT_PERSONA_IDS, botSpeaksNow, composeBotLine, composeDispatch } from "../bot-personas.config";

const seq = (...draws: number[]) => {
	let i = 0;
	return () => draws[Math.min(i++, draws.length - 1)]!;
};

describe("bot personas", () => {
	it("every persona is complete and paced", () => {
		expect(BOT_PERSONA_IDS.length).toBeGreaterThanOrEqual(3);
		for (const id of BOT_PERSONA_IDS) {
			const persona = BOT_PERSONAS[id];
			expect(persona.cadenceHours).toBeGreaterThan(0);
			expect(persona.chattiness).toBeGreaterThan(0);
			expect(persona.chattiness).toBeLessThanOrEqual(1);
			expect(persona.lines.length).toBeGreaterThan(0);
			expect(persona.tag.length).toBeGreaterThan(0);
		}
	});

	it("composes a line with every placeholder filled, even with an empty world", () => {
		for (const id of BOT_PERSONA_IDS) {
			const line = composeBotLine(
				BOT_PERSONAS[id],
				{ places: [], players: [], rulers: [], parties: [] },
				seq(0.1, 0.4, 0.7)
			);
			expect(line).not.toMatch(/\{/);
			expect(line.length).toBeGreaterThan(10);
		}
	});

	it("is deterministic for a given draw sequence", () => {
		const persona = BOT_PERSONAS.merchant;
		const digest = { places: ["Texas", "New York"], players: ["Frodo"], rulers: ["Hello"], parties: ["WU"] };
		expect(composeBotLine(persona, digest, seq(0.2, 0.5, 0.8))).toBe(
			composeBotLine(persona, digest, seq(0.2, 0.5, 0.8))
		);
	});

	it("every persona has dispatches with a newspaper-safe title", () => {
		for (const id of BOT_PERSONA_IDS) {
			const persona = BOT_PERSONAS[id];
			expect(persona.dispatches.length).toBeGreaterThan(0);
			for (const dispatch of persona.dispatches) {
				expect(dispatch.title.length).toBeGreaterThan(0);
				expect(dispatch.title.length).toBeLessThanOrEqual(40);
			}
		}
	});

	it("composes a dispatch with its body filled", () => {
		const dispatch = composeDispatch(
			BOT_PERSONAS.merchant,
			{ places: [], players: [], rulers: [], parties: [] },
			seq(0.2, 0.6, 0.1)
		);
		expect(dispatch.title.length).toBeLessThanOrEqual(40);
		expect(dispatch.body).not.toMatch(/\{/);
		expect(dispatch.body.length).toBeGreaterThan(20);
	});

	it("only speaks when due and inside the persona's voice", () => {
		const persona = BOT_PERSONAS.hermit;
		expect(botSpeaksNow(persona, false, 0)).toBe(false);
		expect(botSpeaksNow(persona, true, 0)).toBe(true);
		expect(botSpeaksNow(persona, true, 0.99)).toBe(false);
	});
});

import { describe, expect, it } from "@rstest/core";
import {
	CIPHER,
	cipherFeedback,
	cipherKey,
	CONVOY_GRID,
	convoyBest,
	convoyMap,
	DRILLS,
	isCipherGuess,
	isConvoyStep,
	pressBlows,
	pressMarker,
	rangeTargets,
	reconPhotos,
	scoreDrill,
	signalTargets,
	wireText
} from "../drills.config";

const seeds = Array.from({ length: 40 }, (_, i) => i * 7_919 + 1);

/** The cheapest path itself, to prove the best score can be reached. */
function bestPath(map: number[]): number[] {
	const target = convoyBest(map);
	const search = (path: number[], cost: number): number[] | null => {
		if (cost > target) return null;
		const last = path.at(-1)!;
		if (last % CONVOY_GRID.SIZE === CONVOY_GRID.SIZE - 1) return cost === target ? path : null;
		for (let next = 0; next < map.length; next++) {
			if (path.includes(next) || !isConvoyStep(last, next)) continue;
			const found = search([...path, next], cost + map[next]!);
			if (found) return found;
		}
		return null;
	};
	for (let row = 0; row < CONVOY_GRID.SIZE; row++) {
		const start = row * CONVOY_GRID.SIZE;
		const found = search([start], map[start]!);
		if (found) return found;
	}
	throw new Error("no path");
}

describe("drills", () => {
	it("score nothing for nothing and never leave 0-100", () => {
		for (const { id } of DRILLS) {
			expect(scoreDrill(id, 5, [], 20_000)).toBe(0);
			for (const junk of [["NaN"], ["-1", "1e999"], ["999999"], ["a,b"]]) {
				const score = scoreDrill(id, 5, junk, 20_000);
				expect(score).toBeGreaterThanOrEqual(0);
				expect(score).toBeLessThanOrEqual(100);
			}
		}
	});

	it("break a cipher the usual way", () => {
		expect(cipherFeedback("AABC", "AABC")).toEqual({ exact: 4, near: 0 });
		expect(cipherFeedback("AABC", "CAAD")).toEqual({ exact: 1, near: 2 });
		expect(cipherFeedback("AABC", "AAAA")).toEqual({ exact: 2, near: 0 });
		expect(isCipherGuess("ABCD")).toBe(true);
		expect(isCipherGuess("ABCG")).toBe(false);
		const key = cipherKey(9);
		expect(key).toHaveLength(CIPHER.LENGTH);
		expect(scoreDrill("cipher", 9, [key], 5_000)).toBe(100);
		const wrong = key === "AAAA" ? "BBBB" : "AAAA";
		expect(scoreDrill("cipher", 9, [wrong, wrong, wrong, key], 5_000)).toBe(86);
	});

	it("reward fast hits over slow ones, and no superhuman ones", () => {
		const targets = rangeTargets(3);
		const all = (ms: (upMs: number) => number) =>
			scoreDrill(
				"range",
				3,
				targets.map(({ upMs }) => String(ms(upMs))),
				20_000
			);
		expect(all(() => 380)).toBe(100);
		expect(all((upMs) => upMs)).toBe(60);
		expect(all(() => 20)).toBe(0);
	});

	it("forge perfectly when every blow lands on the mould", () => {
		for (const seed of seeds) {
			const blows = pressBlows(seed);
			const perfect = blows.map(({ at, crossMs }) => String(at * crossMs));
			expect(scoreDrill("press", seed, perfect, 9_000)).toBe(100);
		}
		expect(pressMarker(1_500, 1_000)).toBeCloseTo(0.5);
	});

	it("tune to a full match", () => {
		const moves = signalTargets(8).map(({ pitch, shift }) => `${pitch},${shift}`);
		expect(scoreDrill("signal", 8, moves, 10_000)).toBe(100);
		expect(scoreDrill("signal", 8, moves, 120_000)).toBe(90);
	});

	it("give the safest route full marks and a broken one none", () => {
		for (const seed of seeds.slice(0, 8)) {
			const path = bestPath(convoyMap(seed));
			expect(scoreDrill("convoy", seed, path.map(String), 9_000)).toBe(100);
			expect(scoreDrill("convoy", seed, path.slice(0, -1).map(String), 9_000)).toBe(0);
			expect(scoreDrill("convoy", seed, ["0", "35"], 9_000)).toBe(0);
		}
	});

	it("don't reward marking every cell of a photo", () => {
		const right = reconPhotos(4).map((photo) => photo.join(","));
		expect(scoreDrill("recon", 4, right, 20_000)).toBe(100);
		const everything = Array.from({ length: 25 }, (_, i) => i).join(",");
		expect(scoreDrill("recon", 4, [everything, everything, everything, everything], 20_000)).toBe(0);
	});

	it("weigh slips more than speed on the teletype", () => {
		const text = wireText(2);
		const fast = (text.length / 5 / 60) * 60_000;
		expect(scoreDrill("wire", 2, [text], fast)).toBe(100);
		expect(scoreDrill("wire", 2, [text], fast * 10)).toBe(45);
		expect(scoreDrill("wire", 2, [text.slice(1)], fast)).toBeLessThan(20);
	});
});

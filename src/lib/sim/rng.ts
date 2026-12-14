/**
 * Seeded pseudorandom generator (mulberry32). The simulation never calls
 * Math.random() or Date.now(): every random draw comes from the world's own
 * RNG state, so a seed plus a tick count always reproduces the same history.
 */

/** FNV-1a hash of a string seed, folded into a uint32 starting state. */
export function hashSeed(seed: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < seed.length; i++) {
		h ^= seed.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	// Mix once more so short seeds like "a" and "b" diverge strongly.
	h ^= h >>> 15;
	h = Math.imul(h, 0x85ebca6b);
	h ^= h >>> 13;
	return h >>> 0;
}

export class SeededRng {
	state: number;

	constructor(seed: string | number) {
		this.state = typeof seed === "number" ? seed >>> 0 : hashSeed(seed);
		if (this.state === 0) this.state = 0x9e3779b9;
	}

	static fromState(state: number): SeededRng {
		const rng = new SeededRng(0);
		rng.state = state >>> 0;
		return rng;
	}

	/** Next float in [0, 1). */
	next(): number {
		let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}

	/** Float in [min, max). */
	range(min: number, max: number): number {
		return min + this.next() * (max - min);
	}

	/** Integer in [min, max). */
	int(min: number, maxExclusive: number): number {
		return min + Math.floor(this.next() * (maxExclusive - min));
	}

	chance(p: number): boolean {
		return this.next() < p;
	}

	pick<T>(items: readonly T[]): T {
		return items[Math.floor(this.next() * items.length)];
	}

	/** Roughly normal value in [-1, 1] (mean of three uniforms, centred). */
	gauss(): number {
		return (this.next() + this.next() + this.next() - 1.5) / 1.5;
	}

	/** Deterministic Fisher–Yates on a copy. */
	shuffled<T>(items: readonly T[]): T[] {
		const out = [...items];
		for (let i = out.length - 1; i > 0; i--) {
			const j = Math.floor(this.next() * (i + 1));
			[out[i], out[j]] = [out[j], out[i]];
		}
		return out;
	}
}

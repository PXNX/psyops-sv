// src/lib/tactical/hash.ts
// Deterministic randomness for the tactical battle map. Geography, terrain
// and unit placement all derive from these helpers so the same battle always
// draws the same map.

/** Small deterministic 32-bit hash (FNV-1a) over integers. */
export function hash32(...values: number[]): number {
	let h = 0x811c9dc5;
	for (const value of values) {
		h ^= value | 0;
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/** Seeded PRNG: the same seed always yields the same sequence in [0, 1). */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Value noise on a unit lattice, bilinear smoothstep interpolation. */
export function valueNoise(x: number, y: number, seed: number): number {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const fx = x - xi;
	const fy = y - yi;
	const sx = fx * fx * (3 - 2 * fx);
	const sy = fy * fy * (3 - 2 * fy);
	const corner = (cx: number, cy: number) => hash32(seed, cx, cy) / 4294967296;
	const a = corner(xi, yi);
	const b = corner(xi + 1, yi);
	const c = corner(xi, yi + 1);
	const d = corner(xi + 1, yi + 1);
	return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Two octaves of value noise: broad patches with a little local detail. */
export function fbmNoise(x: number, y: number, seed: number): number {
	return valueNoise(x, y, seed) * 0.68 + valueNoise(x * 2.17, y * 2.17, seed ^ 0x9e3779b9) * 0.32;
}

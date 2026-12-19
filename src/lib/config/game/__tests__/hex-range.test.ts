// hexesInRange walks only the hex disk around a centre instead of scanning the
// whole grid. These tests pin it to the brute-force definition - every in-bounds
// hex whose hex distance is within the radius - including the exact order,
// because callers feed the result straight into ordered UI and mission lists.
import { describe, expect, it } from "@rstest/core";
import { HEX_BOUNDS, hexDistance, hexesInRange, type Hex } from "../fleet.config";

/** The honest, slow definition: scan the whole grid and keep what is close enough. */
function bruteForce(centre: Hex, radius: number): Hex[] {
	const out: Hex[] = [];
	for (let q = HEX_BOUNDS.minQ; q <= HEX_BOUNDS.maxQ; q++) {
		for (let r = HEX_BOUNDS.minR; r <= HEX_BOUNDS.maxR; r++) {
			if (hexDistance({ q, r }, centre) <= radius) out.push({ q, r });
		}
	}
	return out;
}

const CORNERS_EDGES_AND_CENTRE: Hex[] = [
	{ q: HEX_BOUNDS.minQ, r: HEX_BOUNDS.minR }, // north-west corner
	{ q: HEX_BOUNDS.maxQ, r: HEX_BOUNDS.minR }, // north-east corner
	{ q: HEX_BOUNDS.minQ, r: HEX_BOUNDS.maxR }, // south-west corner
	{ q: HEX_BOUNDS.maxQ, r: HEX_BOUNDS.maxR }, // south-east corner
	{ q: HEX_BOUNDS.minQ, r: 12 }, // west edge
	{ q: HEX_BOUNDS.maxQ, r: 12 }, // east edge
	{ q: 24, r: HEX_BOUNDS.minR }, // north edge
	{ q: 24, r: HEX_BOUNDS.maxR }, // south edge
	{ q: 25, r: 12 } // centre
];

describe("hexesInRange", () => {
	it("matches a full-grid scan for corners, edges and centre at radii 0..12", () => {
		for (const centre of CORNERS_EDGES_AND_CENTRE) {
			for (let radius = 0; radius <= 12; radius++) {
				expect(hexesInRange(centre, radius), `centre ${centre.q},${centre.r} radius ${radius}`).toEqual(
					bruteForce(centre, radius)
				);
			}
		}
	});

	it("clips to the map instead of running off it for a radius larger than the grid", () => {
		const centre = { q: 25, r: 12 };
		expect(hexesInRange(centre, 60)).toEqual(bruteForce(centre, 60));
		// The whole grid is reachable from the centre at that radius.
		expect(hexesInRange(centre, 60)).toHaveLength(
			(HEX_BOUNDS.maxQ - HEX_BOUNDS.minQ + 1) * (HEX_BOUNDS.maxR - HEX_BOUNDS.minR + 1)
		);
	});

	it("returns only the centre itself at radius 0, and nothing for a negative radius", () => {
		expect(hexesInRange({ q: 10, r: 10 }, 0)).toEqual([{ q: 10, r: 10 }]);
		expect(hexesInRange({ q: 10, r: 10 }, -1)).toEqual([]);
	});

	it("keeps every returned hex in bounds and within the radius, in q-major order", () => {
		const centre = { q: 3, r: 20 };
		const radius = 9;
		const hexes = hexesInRange(centre, radius);
		expect(hexes.length).toBeGreaterThan(0);
		for (const h of hexes) {
			expect(h.q).toBeGreaterThanOrEqual(HEX_BOUNDS.minQ);
			expect(h.q).toBeLessThanOrEqual(HEX_BOUNDS.maxQ);
			expect(h.r).toBeGreaterThanOrEqual(HEX_BOUNDS.minR);
			expect(h.r).toBeLessThanOrEqual(HEX_BOUNDS.maxR);
			expect(hexDistance(h, centre)).toBeLessThanOrEqual(radius);
		}
		const sorted = [...hexes].sort((a, b) => a.q - b.q || a.r - b.r);
		expect(hexes).toEqual(sorted);
	});
});

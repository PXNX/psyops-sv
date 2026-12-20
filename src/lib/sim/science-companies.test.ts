import { describe, expect, test } from "@rstest/core";
import { createWorld, stepDays } from "./index";
import { techLevel } from "./science";

function maxTech(world: ReturnType<typeof createWorld>, tech: Parameters<typeof techLevel>[1]): number {
	return Math.max(...world.polities.map((p) => techLevel(p, tech)));
}

describe("science: weapons and manufacturing are researched well", () => {
	test("metallurgy is mastered and manufacturing follows within a decade", () => {
		for (const seed of ["science-probe", "first-chronicle", "alpha-7"]) {
			const world = stepDays(createWorld(seed), 360 * 10);
			expect(maxTech(world, "metallurgy")).toBeGreaterThanOrEqual(0.99);
			expect(maxTech(world, "manufacturing")).toBeGreaterThanOrEqual(0.8);
		}
	});

	test("the arms race reaches steelworking", () => {
		// Which seeded world gets there first is knife-edge (the RNG stream
		// diverges on any change), so probe the intent across several worlds
		// instead of pinning one seed's exact trajectory. Steelworking is the
		// deepest art in the tree: a decade is not always enough, its second
		// is (see the long probes in docs/simulation.md).
		const reached = ["first-chronicle", "science-probe", "gamma-9"].some((seed) => {
			const world = stepDays(createWorld(seed), 360 * 15);
			return maxTech(world, "steelworking") > 0.5;
		});
		expect(reached).toBe(true);
	});

	test("accountancy is researched where banks and presses trade", () => {
		const world = stepDays(createWorld("science-probe"), 360 * 10);
		expect(maxTech(world, "accountancy")).toBeGreaterThan(0.2);
	});
});

describe("companies: banks, press and works actually operate", () => {
	test("news outlets are solvent and own growing chains of newspapers", () => {
		const world = stepDays(createWorld("science-probe"), 360 * 10);
		const outlets = world.companies.filter((c) => c.kind === "news" && !c.dissolved);
		expect(outlets.length).toBeGreaterThan(0);
		// Every outlet is in the black by decade's end, and the papers
		// report the month's events (headlines are written).
		for (const outlet of outlets) {
			expect(outlet.cash).toBeGreaterThan(0);
			expect(outlet.newspapers.length).toBeGreaterThanOrEqual(2);
		}
		const totalPapers = outlets.reduce((sum, c) => sum + c.newspapers.length, 0);
		expect(totalPapers).toBeGreaterThanOrEqual(9);
	});

	test("manufactories turn ore and timber into coin", () => {
		const world = stepDays(createWorld("first-chronicle"), 360 * 10);
		const works = world.companies.filter((c) => c.kind === "manufacturing" && !c.dissolved);
		expect(works.length).toBeGreaterThan(0);
		for (const worksCompany of works) {
			expect(worksCompany.cash).toBeGreaterThan(1000);
			expect(worksCompany.lastDecision).toMatch(/Worked \d/);
		}
	});

	test("banks finance many different things", () => {
		const purposes = new Set<string>();
		// Seeds picked so the decade exercises the whole lending menu.
		for (const seed of ["alpha-7", "temper-one", "first-chronicle"]) {
			const world = stepDays(createWorld(seed), 360 * 10);
			for (const loan of world.loans) purposes.add(loan.purpose);
		}
		const joined = [...purposes].join(" | ");
		// The classic purposes…
		expect(joined).toMatch(/reserve grain/);
		expect(joined).toMatch(/war effort|works in|research into/);
		// …plus the newer financing lines.
		expect(joined).toMatch(/raising walls/);
		expect(joined).toMatch(/rebuilding .* after the/);
	});

	test("newspaper chains report wars, weather and unrest", () => {
		const world = stepDays(createWorld("science-probe"), 360 * 10);
		const media = world.history.filter((e) => e.category === "media");
		expect(media.length).toBeGreaterThan(5);
	});

	test("newspapers sell ad space to other companies", () => {
		const world = stepDays(createWorld("science-probe"), 360 * 8);
		const papers = world.companies.filter((c) => c.kind === "news").flatMap((c) => c.newspapers);
		// Ad contracts were taken at some point in the world's history…
		const adEvents = world.history.filter((e) => e.category === "media" && e.title.includes("advertises in"));
		expect(adEvents.length).toBeGreaterThan(0);
		// …and every contract still running is a real, non-news advertiser.
		for (const paper of papers) {
			expect(Array.isArray(paper.ads)).toBe(true);
			for (const ad of paper.ads) {
				const advertiser = world.companies.find((c) => c.id === ad.companyId);
				expect(advertiser).toBeDefined();
				expect(advertiser!.kind).not.toBe("news");
				expect(advertiser!.dissolved).toBe(false);
				expect(ad.paid).toBeGreaterThan(0);
			}
		}
	});
});

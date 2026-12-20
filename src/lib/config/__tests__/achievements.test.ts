import { describe, expect, it } from "@rstest/core";
import {
	ACHIEVEMENTS,
	NEXT_STEPS,
	achievementById,
	achievementRatio,
	closestToUnlock,
	completionSummary,
	evaluateAchievements,
	nextSteps,
	type PlayerStats
} from "../achievements";

function stats(overrides: Partial<PlayerStats> = {}): PlayerStats {
	return {
		profileComplete: false,
		hasResidence: false,
		partyMember: false,
		partyFounded: false,
		newspaperMember: false,
		posts: 0,
		chatMessages: 0,
		karma: 0,
		balance: 0,
		bondsHeld: 0,
		unitsOwned: 0,
		battlesFought: 0,
		factoriesOwned: 0,
		officesHeld: 0,
		electionVotes: 0,
		medals: 0,
		...overrides
	};
}

// A player who has done everything at least once, far past every target.
const MAXED = stats({
	profileComplete: true,
	hasResidence: true,
	partyMember: true,
	partyFounded: true,
	newspaperMember: true,
	posts: 1_000,
	chatMessages: 1_000,
	karma: 1_000,
	balance: 10_000_000,
	bondsHeld: 5,
	unitsOwned: 50,
	battlesFought: 50,
	factoriesOwned: 50,
	officesHeld: 5,
	electionVotes: 5,
	medals: 5
});

describe("achievement catalogue", () => {
	it("has unique ids, a positive target and copy for every achievement", () => {
		const ids = ACHIEVEMENTS.map((achievement) => achievement.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const achievement of ACHIEVEMENTS) {
			expect(achievement.target).toBeGreaterThan(0);
			expect(achievement.name.length).toBeGreaterThan(0);
			expect(achievement.description.length).toBeGreaterThan(0);
			expect(achievement.icon.length).toBeGreaterThan(0);
		}
	});

	it("every achievement is reachable and moves off zero", () => {
		const empty = evaluateAchievements(stats());
		const maxed = evaluateAchievements(MAXED);
		expect(empty.every((entry) => entry.progress === 0 && !entry.unlocked)).toBe(true);
		expect(maxed.every((entry) => entry.unlocked)).toBe(true);
		for (let i = 0; i < ACHIEVEMENTS.length; i++) {
			expect(maxed[i]!.progress).toBeGreaterThan(empty[i]!.progress);
		}
	});

	it("caps progress at the target and clamps it at zero", () => {
		const progress = evaluateAchievements(stats({ posts: 500, karma: -20 }));
		const posts = progress.find((entry) => entry.id === "ten-posts")!;
		expect(posts.progress).toBe(10);
		expect(posts.unlocked).toBe(true);
		const karma = progress.find((entry) => entry.id === "karma-10")!;
		expect(karma.progress).toBe(0);
		expect(karma.unlocked).toBe(false);
	});

	it("unlocks tiers in order", () => {
		const unlockedAt = (posts: number) =>
			evaluateAchievements(stats({ posts }))
				.filter((entry) => entry.unlocked)
				.map((entry) => entry.id);

		expect(unlockedAt(1)).toContain("first-post");
		expect(unlockedAt(1)).not.toContain("ten-posts");
		expect(unlockedAt(10)).toContain("ten-posts");
		expect(unlockedAt(10)).not.toContain("hundred-posts");
		expect(unlockedAt(100)).toContain("hundred-posts");
	});

	it("ranks the nearest locked achievements, fullest meter first", () => {
		const progress = evaluateAchievements(stats({ posts: 9, karma: 5 }));
		const closest = closestToUnlock(progress, 2);
		expect(closest[0]?.id).toBe("ten-posts");
		expect(closest.every((entry) => !entry.unlocked)).toBe(true);
		expect(closest.length).toBe(2);
	});

	it("resolves definitions by id and reports meter ratios", () => {
		expect(achievementById("first-post")?.name).toBe("First Dispatch");
		expect(achievementById("no-such-achievement")).toBeUndefined();
		expect(achievementRatio({ id: "first-post", progress: 1, target: 4, unlocked: false })).toBe(0.25);
		expect(achievementRatio({ id: "first-post", progress: 0, target: 0, unlocked: false })).toBe(0);
	});

	it("summarises overall completion", () => {
		const summary = completionSummary(evaluateAchievements(stats({ posts: 1 })));
		expect(summary.total).toBe(ACHIEVEMENTS.length);
		expect(summary.unlocked).toBe(1);
		expect(summary.percent).toBe(Math.round((1 / ACHIEVEMENTS.length) * 100));
		expect(completionSummary([])).toEqual({ unlocked: 0, total: 0, percent: 0 });
	});
});

describe("next steps", () => {
	it("checks steps off from the same stats", () => {
		expect(nextSteps(stats()).every((step) => !step.done)).toBe(true);
		const settled = nextSteps(stats({ profileComplete: true, partyMember: true, posts: 2 }));
		expect(settled.find((step) => step.id === "profile")?.done).toBe(true);
		expect(settled.find((step) => step.id === "party")?.done).toBe(true);
		expect(settled.find((step) => step.id === "post")?.done).toBe(true);
		expect(settled.find((step) => step.id === "chat")?.done).toBe(false);
	});

	it("links every step to an in-app route", () => {
		for (const step of NEXT_STEPS) {
			expect(step.href.startsWith("/")).toBe(true);
		}
	});
});

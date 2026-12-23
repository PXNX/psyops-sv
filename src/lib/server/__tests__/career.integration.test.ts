// Experience, directives, streaks and the weekly effort against a real database.
import { afterAll, beforeAll, describe, expect, it } from "@rstest/core";
import { and, eq } from "drizzle-orm";
import { CAREER, CAREER_KINDS, directiveById } from "#lib/config/index.js";
import { createMockDb, type MockDbHandle } from "../mock-db";
import { userWallets } from "../schema";
import { commanderDirectives, commanderProgress, liveEvents, stateEfforts } from "../schema-play";
import { careerView, CareerError, claimDirective, claimEffort, creditCareer, swapDirective } from "../services/career";

const day = (n: number, hour = 12) => new Date(Date.UTC(2026, 11, n, hour));

describe("career", () => {
	let handle: MockDbHandle;
	const balance = async (userId: string) =>
		(await handle.db.select().from(userWallets).where(eq(userWallets.userId, userId)))[0]?.balance ?? 0;
	const finishAll = async (accountId: string, now: Date) => {
		for (const { slot, id, goal } of (await careerView(handle.db, accountId, now))!.directives) {
			const kind = directiveById(id)!.kinds[0]!;
			for (let i = 0; i < goal; i++) await creditCareer(handle.db, accountId, kind, { now });
			// Two desks can share a kind; the daily limits are far above both goals.
			expect((await careerView(handle.db, accountId, now))!.directives[slot]!.progress).toBe(goal);
		}
	};

	beforeAll(async () => {
		handle = await createMockDb();
	});
	afterAll(async () => {
		await handle?.close();
	});

	it("books experience up to the daily limit and tells the player", async () => {
		const now = day(1);
		const { xp, daily } = CAREER_KINDS.article;
		for (let i = 0; i < daily; i++) {
			expect(await creditCareer(handle.db, "user-4", "article", { now })).toMatchObject({ xp, total: xp * (i + 1) });
		}
		expect(await creditCareer(handle.db, "user-4", "article", { now })).toBeNull();
		expect(await creditCareer(handle.db, "user-4", "article", { now: day(2) })).toMatchObject({
			total: xp * (daily + 1)
		});
		const told = await handle.db
			.select()
			.from(liveEvents)
			.where(and(eq(liveEvents.topic, "user:user-4"), eq(liveEvents.kind, "career")));
		expect(told).toHaveLength(daily + 1);
	});

	it("doesn't lose a credit when several arrive at once", async () => {
		const now = day(1);
		await Promise.all(Array.from({ length: 6 }, () => creditCareer(handle.db, "user-5", "production", { now })));
		expect((await careerView(handle.db, "user-5", now))!.xp).toBe(6 * CAREER_KINDS.production.xp);
	});

	it("pays a finished directive once", async () => {
		const now = day(3);
		await expect(claimDirective(handle.db, "user-2", 0, now)).rejects.toThrow(CareerError);
		await finishAll("user-2", now);
		const before = await balance("user-2");
		const attempts = await Promise.allSettled([1, 2, 3].map(() => claimDirective(handle.db, "user-2", 0, now)));
		expect(attempts.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
		expect(await balance("user-2")).toBe(before + CAREER.DIRECTIVE_CASH);
	});

	it("builds a streak over full days and drops it after a gap", async () => {
		const full = async (n: number) => {
			await finishAll("user-3", day(n));
			let streak: number | null = null;
			for (const slot of [0, 1, 2]) streak = (await claimDirective(handle.db, "user-3", slot, day(n))).streak;
			return streak;
		};
		expect(await full(5)).toBe(1);
		expect(await full(6)).toBe(2);
		expect(await careerView(handle.db, "user-3", day(7))).toMatchObject({ streak: 2, streakAtRisk: true });
		expect((await careerView(handle.db, "user-3", day(8)))!.streak).toBe(0);
		expect(await full(9)).toBe(1);
		const [row] = await handle.db.select().from(commanderProgress).where(eq(commanderProgress.accountId, "user-3"));
		expect(row!.bestStreak).toBe(2);
	});

	it("exchanges a directive once a day", async () => {
		const now = day(10);
		const before = (await careerView(handle.db, "user-6", now))!.directives[1]!;
		expect(before.canSwap).toBe(true);
		await swapDirective(handle.db, "user-6", 1, now);
		const after = (await careerView(handle.db, "user-6", now))!.directives[1]!;
		expect(after.id).not.toBe(before.id);
		expect(after.canSwap).toBe(false);
		await expect(swapDirective(handle.db, "user-6", 1, now)).rejects.toThrow("already exchanged");
		// Earning something the same day must not hand the exchange back.
		await creditCareer(handle.db, "user-6", "react", { now });
		await expect(swapDirective(handle.db, "user-6", 1, now)).rejects.toThrow("already exchanged");
	});

	it("completes a state's week together and pays each helper once", async () => {
		const now = day(15);
		await expect(claimEffort(handle.db, "user-1", now)).rejects.toThrow("isn't complete");
		const goal = (await careerView(handle.db, "user-1", now))!.effort!.goal;
		await creditCareer(handle.db, "user-1", "drill", { now, amount: goal });
		const effort = (await careerView(handle.db, "user-1", now))!.effort!;
		expect(effort).toMatchObject({ progress: goal, share: goal, complete: true, claimed: false });
		const before = await balance("user-1");
		await claimEffort(handle.db, "user-1", now);
		await expect(claimEffort(handle.db, "user-1", now)).rejects.toThrow(CareerError);
		expect(await balance("user-1")).toBe(before + CAREER.EFFORT_CASH);
		const done = await handle.db.select().from(liveEvents).where(eq(liveEvents.kind, "effort.complete"));
		expect(done.map(({ topic }) => topic).sort()).toEqual([`state:${effort.stateId}`, "world"]);
		expect(await handle.db.select().from(stateEfforts).where(eq(stateEfforts.week, effort.week))).toHaveLength(1);
	});

	it("deals each day once, however often it is looked at", async () => {
		const now = day(20);
		await Promise.all([1, 2, 3].map(() => careerView(handle.db, "user-7", now)));
		const dealt = await handle.db
			.select()
			.from(commanderDirectives)
			.where(and(eq(commanderDirectives.accountId, "user-7"), eq(commanderDirectives.day, "2026-12-20")));
		expect(dealt).toHaveLength(3);
	});
});

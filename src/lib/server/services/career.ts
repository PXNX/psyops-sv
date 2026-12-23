// src/lib/server/services/career.ts
// Experience, daily directives, streaks and the weekly state effort. The rules
// are in career.config.ts. Credits are best effort (an action that worked must
// not fail because its reward could not be booked); claims are strict.
import { and, count, eq, isNull, sql } from "drizzle-orm";
import {
	CAREER,
	CAREER_KINDS,
	type CareerKindId,
	type CareerNews,
	type CareerView,
	dayBefore,
	DESKS,
	directiveById,
	directiveFor,
	effortGoal,
	type EffortView,
	isoWeek,
	liveTopic,
	rankFor,
	levelFor,
	utcDay
} from "#lib/config/index.js";
import type { Database } from "#lib/server/db.js";
import { publish } from "#lib/server/live/publish.js";
import { regions, residences, states, userProfiles, userWallets } from "#lib/server/schema.js";
import {
	commanderDirectives,
	commanderProgress,
	type CommanderDirectiveRow,
	stateEfforts,
	stateEffortShares
} from "#lib/server/schema-play.js";

export class CareerError extends Error {}

/** Lock the player's row, creating it on first contact, with today's tally. */
async function lockProgress(tx: Database, accountId: string, day: string) {
	await tx.insert(commanderProgress).values({ accountId }).onConflictDoNothing();
	const [row] = await tx
		.select()
		.from(commanderProgress)
		.where(eq(commanderProgress.accountId, accountId))
		.for("update");
	return { ...row!, dayCounts: row!.day === day ? row!.dayCounts : {} };
}

/** Today's three directives, dealt on first look. */
async function todaysDirectives(tx: Database, accountId: string, day: string): Promise<CommanderDirectiveRow[]> {
	const read = () =>
		tx
			.select()
			.from(commanderDirectives)
			.where(and(eq(commanderDirectives.accountId, accountId), eq(commanderDirectives.day, day)))
			.orderBy(commanderDirectives.slot);
	const rows = await read();
	if (rows.length === DESKS.length) return rows;
	await tx
		.insert(commanderDirectives)
		.values(
			DESKS.map((_, slot) => {
				const directive = directiveFor(accountId, day, slot);
				return { accountId, day, slot, directiveId: directive.id, goal: directive.goal };
			})
		)
		.onConflictDoNothing();
	return read();
}

async function homeState(tx: Database, accountId: string): Promise<{ id: number; name: string } | null> {
	const [row] = await tx
		.select({ id: states.id, name: states.name })
		.from(residences)
		.innerJoin(regions, eq(residences.regionId, regions.id))
		.innerJoin(states, eq(regions.stateId, states.id))
		.where(eq(residences.userId, accountId))
		.limit(1);
	return row ?? null;
}

async function residentsOf(tx: Database, stateId: number): Promise<number> {
	const [row] = await tx
		.select({ value: count() })
		.from(residences)
		.innerJoin(regions, eq(residences.regionId, regions.id))
		.where(eq(regions.stateId, stateId));
	return Number(row?.value ?? 0);
}

/** Book experience to the state's week. Returns true when this completed it. */
async function addToEffort(tx: Database, stateId: number, accountId: string, points: number, now: Date) {
	const week = isoWeek(now);
	await tx
		.insert(stateEfforts)
		.values({ stateId, week, goal: effortGoal(await residentsOf(tx, stateId)) })
		.onConflictDoNothing();
	await tx
		.insert(stateEffortShares)
		.values({ stateId, week, accountId, points })
		.onConflictDoUpdate({
			target: [stateEffortShares.stateId, stateEffortShares.week, stateEffortShares.accountId],
			set: { points: sql`${stateEffortShares.points} + ${points}` }
		});
	const where = and(eq(stateEfforts.stateId, stateId), eq(stateEfforts.week, week));
	const [effort] = await tx
		.update(stateEfforts)
		.set({ progress: sql`${stateEfforts.progress} + ${points}` })
		.where(where)
		.returning();
	if (!effort || effort.completedAt || effort.progress < effort.goal) return false;
	const done = await tx
		.update(stateEfforts)
		.set({ completedAt: now })
		.where(and(where, isNull(stateEfforts.completedAt)))
		.returning({ week: stateEfforts.week });
	return done.length > 0;
}

async function pay(tx: Database, userId: string, amount: number, now: Date): Promise<void> {
	await tx
		.insert(userWallets)
		.values({ userId, balance: amount, updatedAt: now })
		.onConflictDoUpdate({
			target: userWallets.userId,
			set: { balance: sql`${userWallets.balance} + ${amount}`, updatedAt: now }
		});
}

interface Earning {
	news: CareerNews;
	/** Set when the resident's state just completed its week. */
	effortDone: { id: number; name: string } | null;
}

/** Add experience inside a transaction that holds the player's row. */
async function earn(
	tx: Database,
	accountId: string,
	kind: CareerKindId,
	xp: number,
	now: Date,
	row: Awaited<ReturnType<typeof lockProgress>>
): Promise<Earning> {
	const day = utcDay(now);
	const total = row.xp + xp;
	const dayCounts = { ...row.dayCounts, [kind]: (row.dayCounts[kind] ?? 0) + 1 };
	await tx
		.update(commanderProgress)
		.set({ xp: total, day, dayCounts, updatedAt: now })
		.where(eq(commanderProgress.accountId, accountId));
	row.xp = total;
	row.dayCounts = dayCounts;

	const home = xp > 0 ? await homeState(tx, accountId) : null;
	const effortDone = home && (await addToEffort(tx, home.id, accountId, xp, now)) ? home : null;
	const before = rankFor(levelFor(total - xp));
	const after = rankFor(levelFor(total));
	return {
		news: {
			kind,
			label: CAREER_KINDS[kind].label,
			xp,
			total,
			...(after !== before && { promotedTo: after.label })
		},
		effortDone
	};
}

/** Tell the player at once, and the world about a promotion to officer. */
async function announce(db: Database, accountId: string, { news, effortDone }: Earning): Promise<void> {
	const notices = [
		{
			topic: liveTopic.user(accountId),
			kind: "career",
			actorId: accountId,
			data: { ...news } as Record<string, unknown>
		}
	];
	if (news.promotedTo && levelFor(news.total) >= 5) {
		const [profile] = await db
			.select({ name: userProfiles.name })
			.from(userProfiles)
			.where(eq(userProfiles.accountId, accountId))
			.limit(1);
		notices.push({
			topic: liveTopic.world,
			kind: "career.promoted",
			actorId: accountId,
			data: { who: profile?.name, rank: news.promotedTo, href: `/user/${accountId}` }
		});
	}
	if (effortDone) {
		for (const topic of [liveTopic.world, liveTopic.state(effortDone.id)]) {
			notices.push({
				topic,
				kind: "effort.complete",
				actorId: accountId,
				data: { where: effortDone.name, href: `/state/${effortDone.id}` }
			});
		}
	}
	await publish(db, notices);
}

/**
 * Credit something a player just did. `amount` replaces the usual experience
 * for things that are scored, like drills. Returns null when the daily limit
 * for this kind is used up.
 */
export async function creditCareer(
	db: Database,
	accountId: string,
	kind: CareerKindId,
	{ now = new Date(), amount }: { now?: Date; amount?: number } = {}
): Promise<CareerNews | null> {
	try {
		const earning = await db.transaction(async (raw) => {
			const tx = raw as unknown as Database;
			const day = utcDay(now);
			const row = await lockProgress(tx, accountId, day);
			if ((row.dayCounts[kind] ?? 0) >= CAREER_KINDS[kind].daily) return null;
			const result = await earn(tx, accountId, kind, amount ?? CAREER_KINDS[kind].xp, now, row);
			for (const directive of await todaysDirectives(tx, accountId, day)) {
				const spec = directiveById(directive.directiveId);
				if (!spec?.kinds.includes(kind) || directive.progress >= directive.goal) continue;
				const progress = directive.progress + 1;
				await tx
					.update(commanderDirectives)
					.set({ progress })
					.where(
						and(
							eq(commanderDirectives.accountId, accountId),
							eq(commanderDirectives.day, day),
							eq(commanderDirectives.slot, directive.slot)
						)
					);
				if (progress >= directive.goal) result.news.ready = spec.title;
			}
			return result;
		});
		if (!earning) return null;
		await announce(db, accountId, earning);
		return earning.news;
	} catch (err) {
		console.warn("[career] could not credit:", err instanceof Error ? err.message : err);
		return null;
	}
}

/** Collect a finished directive. The third one also pays the day's bonus. */
export async function claimDirective(
	db: Database,
	accountId: string,
	slot: number,
	now = new Date()
): Promise<{ xp: number; cash: number; streak: number | null }> {
	const day = utcDay(now);
	const earnings: Earning[] = [];
	const result = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const row = await lockProgress(tx, accountId, day);
		const [claimed] = await tx
			.update(commanderDirectives)
			.set({ claimedAt: now })
			.where(
				and(
					eq(commanderDirectives.accountId, accountId),
					eq(commanderDirectives.day, day),
					eq(commanderDirectives.slot, slot),
					isNull(commanderDirectives.claimedAt),
					sql`${commanderDirectives.progress} >= ${commanderDirectives.goal}`
				)
			)
			.returning();
		if (!claimed) throw new CareerError("This directive isn't ready to collect");

		let xp: number = CAREER_KINDS.directive.xp;
		let cash: number = CAREER.DIRECTIVE_CASH;
		earnings.push(await earn(tx, accountId, "directive", xp, now, row));

		let streak: number | null = null;
		const all = await todaysDirectives(tx, accountId, day);
		if (all.every((directive) => directive.claimedAt) && row.lastFullDay !== day) {
			streak = row.lastFullDay === dayBefore(day) ? row.streakDays + 1 : 1;
			const bonus = CAREER_KINDS.streak.xp + Math.min(streak, CAREER.STREAK_MAX) * CAREER.STREAK_XP;
			await tx
				.update(commanderProgress)
				.set({ streakDays: streak, bestStreak: Math.max(row.bestStreak, streak), lastFullDay: day })
				.where(eq(commanderProgress.accountId, accountId));
			earnings.push(await earn(tx, accountId, "streak", bonus, now, row));
			xp += bonus;
			cash += CAREER.ALL_DONE_CASH;
		}
		await pay(tx, accountId, cash, now);
		return { xp, cash, streak };
	});
	for (const earning of earnings) await announce(db, accountId, earning);
	return result;
}

/** Exchange a directive for the next one of the same desk, once a day. */
export async function swapDirective(db: Database, accountId: string, slot: number, now = new Date()): Promise<void> {
	const day = utcDay(now);
	await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const row = await lockProgress(tx, accountId, day);
		const directive = (await todaysDirectives(tx, accountId, day)).find((candidate) => candidate.slot === slot);
		const used = row.dayCounts[`swap:${slot}`] ?? 0;
		if (!directive || used >= CAREER.SWAPS_PER_SLOT)
			throw new CareerError("You already exchanged this directive today");
		if (directive.progress >= directive.goal) throw new CareerError("This directive is already complete");
		const next = directiveFor(accountId, day, slot, used + 1);
		await tx
			.update(commanderDirectives)
			.set({ directiveId: next.id, goal: next.goal, progress: 0 })
			.where(
				and(
					eq(commanderDirectives.accountId, accountId),
					eq(commanderDirectives.day, day),
					eq(commanderDirectives.slot, slot)
				)
			);
		await tx
			.update(commanderProgress)
			.set({ day, dayCounts: { ...row.dayCounts, [`swap:${slot}`]: used + 1 }, updatedAt: now })
			.where(eq(commanderProgress.accountId, accountId));
	});
}

/** Draw the bonus for a completed week of the player's own state. */
export async function claimEffort(
	db: Database,
	accountId: string,
	now = new Date()
): Promise<{ xp: number; cash: number }> {
	const week = isoWeek(now);
	const day = utcDay(now);
	const { earning, cash } = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const row = await lockProgress(tx, accountId, day);
		const home = await homeState(tx, accountId);
		if (!home) throw new CareerError("You need a home in a state first");
		const [effort] = await tx
			.select()
			.from(stateEfforts)
			.where(and(eq(stateEfforts.stateId, home.id), eq(stateEfforts.week, week)))
			.limit(1);
		if (!effort?.completedAt) throw new CareerError("The weekly effort isn't complete yet");
		const [claimed] = await tx
			.update(stateEffortShares)
			.set({ claimedAt: now })
			.where(
				and(
					eq(stateEffortShares.stateId, home.id),
					eq(stateEffortShares.week, week),
					eq(stateEffortShares.accountId, accountId),
					isNull(stateEffortShares.claimedAt),
					sql`${stateEffortShares.points} >= ${CAREER.EFFORT_SHARE}`
				)
			)
			.returning();
		if (!claimed) throw new CareerError("You haven't put enough into this week, or already drew the bonus");
		await pay(tx, accountId, CAREER.EFFORT_CASH, now);
		return {
			earning: await earn(tx, accountId, "effort", CAREER_KINDS.effort.xp, now, row),
			cash: CAREER.EFFORT_CASH
		};
	});
	await announce(db, accountId, earning);
	return { xp: CAREER_KINDS.effort.xp, cash };
}

async function effortView(db: Database, accountId: string, now: Date): Promise<EffortView | null> {
	const home = await homeState(db, accountId);
	if (!home) return null;
	const week = isoWeek(now);
	const [[effort], [share]] = await Promise.all([
		db
			.select()
			.from(stateEfforts)
			.where(and(eq(stateEfforts.stateId, home.id), eq(stateEfforts.week, week)))
			.limit(1),
		db
			.select()
			.from(stateEffortShares)
			.where(
				and(
					eq(stateEffortShares.stateId, home.id),
					eq(stateEffortShares.week, week),
					eq(stateEffortShares.accountId, accountId)
				)
			)
			.limit(1)
	]);
	return {
		stateId: home.id,
		stateName: home.name,
		week,
		goal: effort?.goal ?? effortGoal(await residentsOf(db, home.id)),
		progress: effort?.progress ?? 0,
		share: share?.points ?? 0,
		complete: !!effort?.completedAt,
		claimed: !!share?.claimedAt
	};
}

/** Everything the career panel shows, or null while its tables are missing. */
export async function careerView(db: Database, accountId: string, now = new Date()): Promise<CareerView | null> {
	const day = utcDay(now);
	try {
		const [[row], directives, effort] = await Promise.all([
			db.select().from(commanderProgress).where(eq(commanderProgress.accountId, accountId)).limit(1),
			todaysDirectives(db, accountId, day),
			effortView(db, accountId, now)
		]);
		const counts = row?.day === day ? row.dayCounts : {};
		const alive = row?.lastFullDay === day || row?.lastFullDay === dayBefore(day);
		return {
			xp: row?.xp ?? 0,
			streak: alive ? row!.streakDays : 0,
			streakAtRisk: alive && row!.lastFullDay !== day,
			directives: directives.map((directive) => {
				const spec = directiveById(directive.directiveId) ?? directiveFor(accountId, day, directive.slot);
				return {
					slot: directive.slot,
					id: spec.id,
					title: spec.title,
					href: spec.href,
					goal: directive.goal,
					progress: directive.progress,
					claimed: !!directive.claimedAt,
					canSwap:
						directive.progress < directive.goal && (counts[`swap:${directive.slot}`] ?? 0) < CAREER.SWAPS_PER_SLOT
				};
			}),
			effort,
			duel: { rating: row?.duelRating ?? 1_000, wins: row?.duelWins ?? 0, losses: row?.duelLosses ?? 0 }
		};
	} catch (err) {
		console.warn("[career] could not read:", err instanceof Error ? err.message : err);
		return null;
	}
}

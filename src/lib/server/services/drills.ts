// src/lib/server/services/drills.ts
// Drill runs. The server deals the seed, times the run and scores the moves;
// a run can be finished once.
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import {
	CIPHER,
	cipherFeedback,
	cipherKey,
	DRILL,
	drillById,
	type DrillId,
	type DrillResult,
	DRILLS,
	type DrillStanding,
	drillXp,
	isCipherGuess,
	liveTopic,
	scoreDrill,
	utcDay
} from "#lib/config/index.js";
import type { Database } from "../db";
import { complain, publish } from "../live/publish";
import { userProfiles } from "../schema";
import { drillRuns } from "../schema-play";
import { creditCareer } from "./career";

export class DrillError extends Error {}

/** Deal a run. The cipher's seed stays here, everything else is drawn from it. */
export async function startDrill(
	db: Database,
	accountId: string,
	drillId: unknown,
	now = new Date()
): Promise<{ runId: string; seed: number | null }> {
	const drill = drillById(drillId);
	if (!drill) throw new DrillError("There is no such drill");
	const seed = (crypto.getRandomValues(new Uint32Array(1))[0]! % (2 ** 31 - 2)) + 1;
	const run = { id: crypto.randomUUID(), seed };
	await db.transaction(async (tx) => {
		// One run at a time: starting over drops the one left unfinished.
		await tx.delete(drillRuns).where(and(eq(drillRuns.accountId, accountId), isNull(drillRuns.finishedAt)));
		await tx.insert(drillRuns).values({ ...run, accountId, drillId: drill.id, day: utcDay(now), startedAt: now });
	});
	return { runId: run.id, seed: drill.id === "cipher" ? null : run.seed };
}

async function openRun(db: Database, accountId: string, runId: string, now: Date) {
	const [run] = await db
		.select()
		.from(drillRuns)
		.where(and(eq(drillRuns.id, runId), eq(drillRuns.accountId, accountId), isNull(drillRuns.finishedAt)))
		.for("update");
	if (!run || now.getTime() - run.startedAt.getTime() > DRILL.EXPIRES_MS) {
		throw new DrillError("This run is over. Start a new one.");
	}
	return run;
}

/** Try a key. The run ends by itself on the right one or after the last try. */
export async function guessCipher(
	db: Database,
	accountId: string,
	runId: string,
	guess: unknown,
	now = new Date()
): Promise<{ exact: number; near: number; result: DrillResult | null }> {
	if (!isCipherGuess(guess)) throw new DrillError(`A key has ${CIPHER.LENGTH} symbols`);
	const { feedback, moves } = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const run = await openRun(tx, accountId, runId, now);
		if (run.drillId !== "cipher" || run.moves.length >= CIPHER.TRIES) throw new DrillError("No tries left");
		const all = [...run.moves, guess];
		await tx.update(drillRuns).set({ moves: all }).where(eq(drillRuns.id, runId));
		return { feedback: cipherFeedback(cipherKey(run.seed), guess), moves: all };
	});
	const over = feedback.exact === CIPHER.LENGTH || moves.length >= CIPHER.TRIES;
	return { ...feedback, result: over ? await finishDrill(db, accountId, runId, null, now) : null };
}

async function bestOf(db: Database, drillId: string, day: string) {
	const best = sql<number>`max(${drillRuns.score})`;
	return db
		.select({ accountId: drillRuns.accountId, name: userProfiles.name, score: best.mapWith(Number) })
		.from(drillRuns)
		.leftJoin(userProfiles, eq(userProfiles.accountId, drillRuns.accountId))
		.where(and(eq(drillRuns.drillId, drillId), eq(drillRuns.day, day), gt(drillRuns.score, 0)))
		.groupBy(drillRuns.accountId, userProfiles.name)
		.orderBy(desc(best), asc(sql`min(${drillRuns.finishedAt})`));
}

export async function finishDrill(
	db: Database,
	accountId: string,
	runId: string,
	moves: unknown,
	now = new Date()
): Promise<DrillResult> {
	const run = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const open = await openRun(tx, accountId, runId, now);
		const drill = drillById(open.drillId)!;
		// A cipher's moves are the ones made here, not what the browser says.
		const made =
			drill.id === "cipher"
				? open.moves
				: Array.isArray(moves)
					? moves.slice(0, 40).map((move) => String(move).slice(0, 200))
					: [];
		const durationMs = now.getTime() - open.startedAt.getTime();
		const score = durationMs < drill.minMs ? 0 : scoreDrill(drill.id, open.seed, made, durationMs);
		const paid = await tx
			.select({ id: drillRuns.id })
			.from(drillRuns)
			.where(
				and(
					eq(drillRuns.accountId, accountId),
					eq(drillRuns.drillId, open.drillId),
					eq(drillRuns.day, open.day),
					gt(drillRuns.xp, 0)
				)
			);
		const xp = score > 0 && paid.length < DRILL.REWARDED_RUNS ? drillXp(score) : 0;
		await tx
			.update(drillRuns)
			.set({ moves: made, score, durationMs, xp, finishedAt: now })
			.where(eq(drillRuns.id, runId));
		return { ...open, score, xp, name: drill.name };
	});

	if (run.score > 0) await creditCareer(db, accountId, "drill", { now, amount: run.xp });
	const board = await bestOf(db, run.drillId, run.day);
	const own = board.findIndex((row) => row.accountId === accountId);
	const rival = board.find((row) => row.accountId !== accountId);
	const best = board[own]?.score ?? run.score;
	const record = own === 0 && run.score === best && run.score > 0;
	const [earlier] = await db
		.select({ value: sql<number | null>`max(${drillRuns.score})` })
		.from(drillRuns)
		.where(
			and(
				eq(drillRuns.drillId, run.drillId),
				eq(drillRuns.day, run.day),
				isNotNull(drillRuns.finishedAt),
				sql`${drillRuns.id} <> ${runId}`
			)
		);
	const broke = record && run.score > Number(earlier?.value ?? 0);
	const data = {
		who: board[own]?.name,
		drill: run.name,
		score: run.score,
		href: `/drills?play=${run.drillId}`
	};
	await publish(db, [
		{ topic: liveTopic.drill(run.drillId), kind: broke ? "drill.record" : "changed", actorId: accountId, data },
		// The world only hears when someone was beaten.
		...(broke && rival ? [{ topic: liveTopic.world, kind: "drill.record", actorId: accountId, data }] : [])
	]);
	return {
		score: run.score,
		xp: run.xp,
		best,
		rank: own + 1,
		record: broke,
		...(run.drillId === "cipher" && { answer: cipherKey(run.seed) })
	};
}

export async function drillStandings(
	db: Database,
	accountId: string,
	now = new Date()
): Promise<Record<DrillId, DrillStanding> | null> {
	const day = utcDay(now);
	try {
		const [boards, paid] = await Promise.all([
			Promise.all(DRILLS.map(({ id }) => bestOf(db, id, day))),
			db
				.select({ drillId: drillRuns.drillId })
				.from(drillRuns)
				.where(
					and(
						eq(drillRuns.accountId, accountId),
						eq(drillRuns.day, day),
						gt(drillRuns.xp, 0),
						inArray(
							drillRuns.drillId,
							DRILLS.map(({ id }) => id)
						)
					)
				)
		]);
		return Object.fromEntries(
			DRILLS.map(({ id }, i) => [
				id,
				{
					top: boards[i]!.slice(0, DRILL.BOARD_SIZE).map((row) => ({ ...row, name: row.name ?? "Unknown" })),
					best: boards[i]!.find((row) => row.accountId === accountId)?.score ?? null,
					rewardedLeft: Math.max(0, DRILL.REWARDED_RUNS - paid.filter((row) => row.drillId === id).length)
				}
			])
		) as Record<DrillId, DrillStanding>;
	} catch (err) {
		complain("could not read drill standings", err);
		return null;
	}
}

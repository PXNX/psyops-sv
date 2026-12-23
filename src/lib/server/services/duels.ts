// src/lib/server/services/duels.ts
// Head-to-head matches: seats, turns, the clock and the rating. The board and
// its rules live in duels.config.ts; every write locks the match first.
import { aliasedTable, and, count, desc, eq, gt, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import {
	DUEL,
	DUEL_PACES,
	type DuelBoard,
	type DuelCommand,
	type DuelSeat,
	type DuelVerdict,
	type DuelView,
	duelBattle,
	duelMapName,
	liveTopic,
	missTurn,
	otherSide,
	playDuel,
	ratingSwing,
	startDuel
} from "#lib/config/index.js";
import type { Database } from "../db";
import { tellPlayer } from "../live/news";
import type { LogoResolver } from "../live/presence";
import { complain, publish } from "../live/publish";
import { userProfiles } from "../schema";
import { commanderProgress, duels } from "../schema-play";
import { creditCareer } from "./career";

export class DuelError extends Error {}

type DuelRow = typeof duels.$inferSelect;

const deadline = (row: Pick<DuelRow, "turnSeconds">, now: Date) => new Date(now.getTime() + row.turnSeconds * 1_000);

const boardOf = (row: DuelRow): DuelBoard => ({
	status: row.status,
	state: row.state,
	turnEndsAt: row.turnEndsAt?.toISOString() ?? null,
	winnerId: row.winnerId,
	endReason: row.endReason,
	rematchId: row.rematchId,
	revision: row.revision
});

const battleOf = (row: Pick<DuelRow, "scenarioId">) => {
	const battle = duelBattle(row.scenarioId);
	if (!battle) throw new DuelError("That map is not in play any more");
	return battle;
};

/** The player whose turn it is. */
function mover(row: DuelRow): string | null {
	return row.state.side === row.hostSide ? row.hostId : row.guestId;
}

async function lockDuel(tx: Database, id: number): Promise<DuelRow> {
	const [row] = await tx.select().from(duels).where(eq(duels.id, id)).for("update");
	if (!row) throw new DuelError("There is no such match");
	return row;
}

async function save(tx: Database, row: DuelRow, set: Partial<DuelRow>, now: Date): Promise<DuelRow> {
	const [saved] = await tx
		.update(duels)
		.set({ ...set, revision: row.revision + 1, updatedAt: now })
		.where(eq(duels.id, row.id))
		.returning();
	return saved!;
}

async function nameOf(db: Database, accountId: string | null): Promise<string | undefined> {
	if (!accountId) return undefined;
	const [row] = await db
		.select({ name: userProfiles.name })
		.from(userProfiles)
		.where(eq(userProfiles.accountId, accountId))
		.limit(1);
	return row?.name ?? undefined;
}

/** Everyone at the table gets the new board; the lobby hears seats change. */
async function announce(db: Database, row: DuelRow, actorId: string | null, lobby = false): Promise<void> {
	await publish(db, [
		{ topic: liveTopic.duel(row.id), kind: "duel.board", actorId, data: { board: boardOf(row) } },
		...(lobby ? [{ topic: liveTopic.duels, kind: "changed", actorId }] : [])
	]);
}

// ── Seats ───────────────────────────────────────────────────────────────────

const seated = (accountId: string) => or(eq(duels.hostId, accountId), eq(duels.guestId, accountId));

const freshSince = (now: Date) => new Date(now.getTime() - DUEL.OPEN_HOURS * 3_600_000);

/** An open table or a running match; a stale open table no longer counts. */
const underway = (now: Date) =>
	or(eq(duels.status, "active"), and(eq(duels.status, "open"), gte(duels.createdAt, freshSince(now))));

async function takeSeat(tx: Database, accountId: string, now: Date): Promise<void> {
	// Seats of one player are counted one at a time.
	await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`duel-seats:${accountId}`}))`);
	const [held] = await tx
		.select({ value: count() })
		.from(duels)
		.where(and(seated(accountId), underway(now)));
	if ((held?.value ?? 0) >= DUEL.SEATS) {
		throw new DuelError(`You already sit at ${DUEL.SEATS} tables. Finish one first.`);
	}
}

export interface DuelOffer {
	scenarioId: unknown;
	/** A side id, or anything else to draw lots. */
	side?: unknown;
	turnSeconds: unknown;
	invitedId?: unknown;
}

export async function openDuel(
	db: Database,
	accountId: string,
	offer: DuelOffer,
	{ now = new Date(), rng = Math.random }: { now?: Date; rng?: () => number } = {}
): Promise<number> {
	const scenarioId = String(offer.scenarioId ?? "");
	const battle = battleOf({ scenarioId });
	const turnSeconds = Number(offer.turnSeconds);
	if (!DUEL_PACES.some((pace) => pace.seconds === turnSeconds)) throw new DuelError("Choose a pace");
	const invitedId = typeof offer.invitedId === "string" && offer.invitedId ? offer.invitedId : null;
	if (invitedId === accountId) throw new DuelError("You cannot challenge yourself");
	if (invitedId && (await nameOf(db, invitedId)) === undefined) throw new DuelError("There is no such player");
	const hostSide = battle.sides.find((side) => side.id === offer.side)?.id ?? battle.sides[rng() < 0.5 ? 0 : 1]!.id;

	const [row] = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		await takeSeat(tx, accountId, now);
		return tx
			.insert(duels)
			.values({
				scenarioId,
				hostId: accountId,
				invitedId,
				hostSide,
				turnSeconds,
				state: startDuel(battle),
				createdAt: now,
				updatedAt: now
			})
			.returning();
	});
	const who = (await nameOf(db, accountId)) ?? "A commander";
	const href = `/duels/${row!.id}`;
	await publish(db, { topic: liveTopic.duels, kind: "changed", actorId: accountId });
	if (invitedId) {
		await tellPlayer(db, invitedId, { text: `${who} challenges you to a duel`, href }, accountId);
	} else {
		await publish(db, {
			topic: liveTopic.world,
			kind: "duel.open",
			actorId: accountId,
			data: { who, map: duelMapName(scenarioId), href }
		});
	}
	return row!.id;
}

export async function joinDuel(db: Database, accountId: string, id: number, now = new Date()): Promise<void> {
	const row = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const open = await lockDuel(tx, id);
		if (open.hostId === accountId) throw new DuelError("This is your own table");
		if (open.status !== "open" || open.createdAt < freshSince(now)) throw new DuelError("This seat is taken");
		if (open.invitedId && open.invitedId !== accountId) throw new DuelError("This seat is kept for someone else");
		await takeSeat(tx, accountId, now);
		return save(tx, open, { guestId: accountId, status: "active", turnEndsAt: deadline(open, now) }, now);
	});
	await announce(db, row, accountId, true);
	const who = (await nameOf(db, accountId)) ?? "A commander";
	await tellPlayer(db, row.hostId, { text: `${who} sits down at your table`, href: `/duels/${id}` }, accountId);
}

/** The host takes an open table away, or the invited player declines it. */
export async function cancelDuel(db: Database, accountId: string, id: number, now = new Date()): Promise<void> {
	const row = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const open = await lockDuel(tx, id);
		if (open.hostId !== accountId && open.invitedId !== accountId) throw new DuelError("This is not your table");
		if (open.status !== "open") throw new DuelError("The match has already begun");
		return save(tx, open, { status: "cancelled" }, now);
	});
	await announce(db, row, accountId, true);
	if (accountId !== row.hostId) {
		const who = (await nameOf(db, accountId)) ?? "Your opponent";
		await tellPlayer(db, row.hostId, { text: `${who} declines your duel`, href: "/duels" }, accountId);
	}
}

// ── Play ────────────────────────────────────────────────────────────────────

const progress = async (tx: Database, ids: string[]) => {
	await tx
		.insert(commanderProgress)
		.values(ids.map((accountId) => ({ accountId })))
		.onConflictDoNothing();
	const rows = await tx
		.select()
		.from(commanderProgress)
		.where(inArray(commanderProgress.accountId, ids))
		.orderBy(commanderProgress.accountId)
		.for("update");
	return new Map(rows.map((row) => [row.accountId, row]));
};

/** Write the result into the match and the players' ratings. */
async function conclude(tx: Database, row: DuelRow, verdict: DuelVerdict, now: Date): Promise<Partial<DuelRow>> {
	const winnerId = verdict.winner === null ? null : verdict.winner === row.hostSide ? row.hostId : row.guestId;
	let swing: number | null = null;
	if (winnerId && row.guestId) {
		const loserId = winnerId === row.hostId ? row.guestId : row.hostId;
		const day = new Date(now);
		day.setUTCHours(0, 0, 0, 0);
		// Ratings first: their lock also puts two matches of one pair in order.
		const both = await progress(tx, [winnerId, loserId]);
		const [played] = await tx
			.select({ value: count() })
			.from(duels)
			.where(
				and(
					eq(duels.status, "finished"),
					gte(duels.updatedAt, day),
					or(
						and(eq(duels.hostId, winnerId), eq(duels.guestId, loserId)),
						and(eq(duels.hostId, loserId), eq(duels.guestId, winnerId))
					)
				)
			);
		const [winner, loser] = [both.get(winnerId)!, both.get(loserId)!];
		if ((played?.value ?? 0) < DUEL.RATED_PER_PAIR) swing = ratingSwing(winner.duelRating, loser.duelRating);
		await tx
			.update(commanderProgress)
			.set({ duelRating: winner.duelRating + (swing ?? 0), duelWins: winner.duelWins + 1 })
			.where(eq(commanderProgress.accountId, winnerId));
		await tx
			.update(commanderProgress)
			.set({
				duelRating: Math.max(DUEL.RATING_FLOOR, loser.duelRating - (swing ?? 0)),
				duelLosses: loser.duelLosses + 1
			})
			.where(eq(commanderProgress.accountId, loserId));
	}
	return {
		status: "finished",
		winnerId,
		endReason: verdict.reason,
		turnEndsAt: null,
		state: { ...row.state, swing }
	};
}

async function afterFinish(db: Database, row: DuelRow, now: Date): Promise<void> {
	// Walking away on the first turn is not a match anyone learned from.
	if (row.state.turn > 1) {
		for (const accountId of [row.hostId, row.guestId]) {
			if (accountId) await creditCareer(db, accountId, "duel", { now });
		}
	}
	if (!row.winnerId) return;
	const loserId = row.winnerId === row.hostId ? row.guestId : row.hostId;
	const [winner, loser] = await Promise.all([nameOf(db, row.winnerId), nameOf(db, loserId)]);
	await publish(db, {
		topic: liveTopic.world,
		kind: "duel.finished",
		actorId: row.winnerId,
		data: { winner, loser, map: duelMapName(row.scenarioId), href: `/duels/${row.id}` }
	});
}

/** The clock has the first word: a late turn is lost before anything else happens. */
async function runClock(tx: Database, row: DuelRow, now: Date, graceMs: number): Promise<DuelRow> {
	if (row.status !== "active" || !row.turnEndsAt) return row;
	if (now.getTime() <= row.turnEndsAt.getTime() + graceMs) return row;
	const { state, verdict } = missTurn(battleOf(row), row.state);
	const set = verdict ? await conclude(tx, { ...row, state }, verdict, now) : { state, turnEndsAt: deadline(row, now) };
	return save(tx, row, set, now);
}

/** Let the clock act on a match; anyone looking at it may ask for that. */
export async function settleClock(db: Database, id: number, now = new Date()): Promise<void> {
	const { before, after } = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const row = await lockDuel(tx, id);
		return { before: row.revision, after: await runClock(tx, row, now, DUEL.GRACE_MS) };
	});
	if (after.revision === before) return;
	await announce(db, after, null, after.status === "finished");
	if (after.status === "finished") await afterFinish(db, after, now);
}

export async function commandDuel(
	db: Database,
	accountId: string,
	id: number,
	command: DuelCommand | { do: "resign" },
	now = new Date()
): Promise<DuelBoard> {
	const { row, error } = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const locked = await lockDuel(tx, id);
		if (locked.hostId !== accountId && locked.guestId !== accountId) throw new DuelError("You are only watching");
		const current = await runClock(tx, locked, now, DUEL.GRACE_MS);
		// A turn lost to the clock is kept even though the command is refused.
		const refuse = (message: string) => {
			if (current.revision === locked.revision) throw new DuelError(message);
			return { row: current, error: message };
		};
		if (current.status !== "active") return refuse("This match is over");
		const battle = battleOf(current);

		if (command.do === "resign") {
			const own = accountId === current.hostId ? current.hostSide : otherSide(battle, current.hostSide);
			const verdict: DuelVerdict = { winner: otherSide(battle, own), reason: "resigned" };
			return { row: await save(tx, current, await conclude(tx, current, verdict, now), now), error: null };
		}
		if (mover(current) !== accountId) return refuse("It is not your turn");
		const played = playDuel(battle, current.state, command);
		if (played.error) return refuse(played.error);
		const moved = { ...current, state: played.state };
		const set = played.verdict
			? await conclude(tx, moved, played.verdict, now)
			: {
					state: played.state,
					// A new side to move gets a full clock.
					...(played.state.side !== current.state.side && { turnEndsAt: deadline(current, now) })
				};
		return { row: await save(tx, current, set, now), error: null };
	});
	await announce(db, row, accountId, row.status === "finished");
	if (row.status === "finished") await afterFinish(db, row, now);
	else if (mover(row) !== accountId && row.turnSeconds >= 3_600) {
		// In a slow match the other player is probably elsewhere.
		await tellPlayer(db, mover(row)!, { text: "Your move in a duel", href: `/duels/${id}` }, accountId);
	}
	if (error) throw new DuelError(error);
	return boardOf(row);
}

/** Play again with the sides swapped. The first of the two to ask sets the table. */
export async function rematchDuel(db: Database, accountId: string, id: number, now = new Date()): Promise<number> {
	const { row, created } = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		const old = await lockDuel(tx, id);
		if (old.status !== "finished" || !old.guestId) throw new DuelError("This match is not over");
		if (old.hostId !== accountId && old.guestId !== accountId) throw new DuelError("You were only watching");
		if (old.rematchId) return { row: old, created: false };
		const battle = battleOf(old);
		const ownSide = accountId === old.hostId ? old.hostSide : otherSide(battle, old.hostSide);
		await takeSeat(tx, accountId, now);
		const [table] = await tx
			.insert(duels)
			.values({
				scenarioId: old.scenarioId,
				hostId: accountId,
				invitedId: accountId === old.hostId ? old.guestId : old.hostId,
				hostSide: otherSide(battle, ownSide),
				turnSeconds: old.turnSeconds,
				state: startDuel(battle),
				createdAt: now,
				updatedAt: now
			})
			.returning();
		return { row: await save(tx, old, { rematchId: table!.id }, old.updatedAt), created: true };
	});
	const next = row.rematchId!;
	if (created) {
		await announce(db, row, accountId, true);
		const rival = accountId === row.hostId ? row.guestId! : row.hostId;
		const who = (await nameOf(db, accountId)) ?? "Your opponent";
		await tellPlayer(db, rival, { text: `${who} wants a rematch`, href: `/duels/${next}` }, accountId);
		return next;
	}
	// The other player asked first: sit down with them, or just go and look.
	await joinDuel(db, accountId, next, now).catch((err) => {
		if (!(err instanceof DuelError)) throw err;
	});
	return next;
}

// ── Reading ─────────────────────────────────────────────────────────────────

const hostProfile = aliasedTable(userProfiles, "duel_host");
const guestProfile = aliasedTable(userProfiles, "duel_guest");
const invitedProfile = aliasedTable(userProfiles, "duel_invited");
const hostProgress = aliasedTable(commanderProgress, "duel_host_progress");
const guestProgress = aliasedTable(commanderProgress, "duel_guest_progress");

const viewQuery = (db: Database) =>
	db
		.select({
			duel: duels,
			host: { name: hostProfile.name, logo: hostProfile.logo, rating: hostProgress.duelRating },
			guest: { name: guestProfile.name, logo: guestProfile.logo, rating: guestProgress.duelRating },
			invited: { name: invitedProfile.name, logo: invitedProfile.logo }
		})
		.from(duels)
		.leftJoin(hostProfile, eq(hostProfile.accountId, duels.hostId))
		.leftJoin(guestProfile, eq(guestProfile.accountId, duels.guestId))
		.leftJoin(invitedProfile, eq(invitedProfile.accountId, duels.invitedId))
		.leftJoin(hostProgress, eq(hostProgress.accountId, duels.hostId))
		.leftJoin(guestProgress, eq(guestProgress.accountId, duels.guestId));

type ViewRow = Awaited<ReturnType<typeof viewQuery>>[number];

interface SeatRow {
	name: string | null;
	logo: number | null;
	rating?: number | null;
}

async function toView({ duel, host, guest, invited }: ViewRow, logoUrl: LogoResolver): Promise<DuelView> {
	const seat = async (id: string | null, who: SeatRow | null): Promise<DuelSeat | null> =>
		id
			? {
					id,
					name: who?.name ?? "Unknown",
					logo: await logoUrl(who?.logo ?? null).catch(() => null),
					rating: who?.rating ?? DUEL.RATING_START
				}
			: null;
	const [hostSeat, guestSeat, invitedSeat] = await Promise.all([
		seat(duel.hostId, host),
		seat(duel.guestId, guest),
		seat(duel.invitedId, invited)
	]);
	return {
		...boardOf(duel),
		id: duel.id,
		scenarioId: duel.scenarioId,
		turnSeconds: duel.turnSeconds,
		hostSide: duel.hostSide,
		host: hostSeat!,
		guest: guestSeat,
		invited: invitedSeat,
		createdAt: duel.createdAt.toISOString()
	};
}

export async function duelView(db: Database, id: number, logoUrl: LogoResolver): Promise<DuelView | null> {
	const [row] = await viewQuery(db).where(eq(duels.id, id)).limit(1);
	return row ? toView(row, logoUrl) : null;
}

export interface DuelLobby {
	/** The player's own tables, the ones waiting for them first. */
	mine: DuelView[];
	/** Open seats this player may take. */
	open: DuelView[];
	/** Matches of other players to watch. */
	watch: DuelView[];
	recent: DuelView[];
	ladder: { id: string; name: string; logo: string | null; rating: number; wins: number; losses: number }[];
	/** Players to challenge. */
	rivals: { id: string; name: string }[];
}

const NO_LOBBY: DuelLobby = { mine: [], open: [], watch: [], recent: [], ladder: [], rivals: [] };

/** Matches nobody looks at still end: the lobby moves a few overdue clocks. */
export async function settleOverdue(db: Database, now = new Date(), limit = 5): Promise<void> {
	const overdue = await db
		.select({ id: duels.id })
		.from(duels)
		.where(and(eq(duels.status, "active"), lt(duels.turnEndsAt, new Date(now.getTime() - DUEL.GRACE_MS))))
		.orderBy(duels.turnEndsAt)
		.limit(limit);
	for (const { id } of overdue) await settleClock(db, id, now);
}

export async function duelLobby(
	db: Database,
	accountId: string,
	logoUrl: LogoResolver,
	now = new Date()
): Promise<DuelLobby> {
	try {
		await settleOverdue(db, now);
		const fresh = gte(duels.createdAt, freshSince(now));
		const [mine, open, watch, recent, ladder, rivals] = await Promise.all([
			viewQuery(db)
				.where(
					or(
						and(seated(accountId), underway(now)),
						and(eq(duels.status, "open"), fresh, eq(duels.invitedId, accountId))
					)
				)
				.orderBy(desc(duels.updatedAt))
				.limit(20),
			viewQuery(db)
				.where(and(eq(duels.status, "open"), fresh, isNull(duels.invitedId), sql`${duels.hostId} <> ${accountId}`))
				.orderBy(desc(duels.createdAt))
				.limit(20),
			viewQuery(db)
				.where(
					and(
						eq(duels.status, "active"),
						sql`${duels.hostId} <> ${accountId}`,
						sql`${duels.guestId} is distinct from ${accountId}`
					)
				)
				.orderBy(desc(duels.updatedAt))
				.limit(8),
			viewQuery(db).where(eq(duels.status, "finished")).orderBy(desc(duels.updatedAt)).limit(8),
			db
				.select({
					id: commanderProgress.accountId,
					name: userProfiles.name,
					logo: userProfiles.logo,
					rating: commanderProgress.duelRating,
					wins: commanderProgress.duelWins,
					losses: commanderProgress.duelLosses
				})
				.from(commanderProgress)
				.innerJoin(userProfiles, eq(userProfiles.accountId, commanderProgress.accountId))
				.where(or(gt(commanderProgress.duelWins, 0), gt(commanderProgress.duelLosses, 0)))
				.orderBy(desc(commanderProgress.duelRating), desc(commanderProgress.duelWins))
				.limit(DUEL.LADDER_SIZE),
			db
				.select({ id: userProfiles.accountId, name: userProfiles.name })
				.from(userProfiles)
				.where(sql`${userProfiles.accountId} <> ${accountId}`)
				.orderBy(userProfiles.name)
				.limit(500)
		]);
		const waiting = (view: DuelView) => {
			if (view.status === "open") return view.invited?.id === accountId ? 0 : 2;
			const own = view.host.id === accountId ? view.hostSide : otherSide(battleOf(view), view.hostSide);
			return view.state.side === own ? 0 : 1;
		};
		const views = (rows: ViewRow[]) => Promise.all(rows.map((row) => toView(row, logoUrl)));
		return {
			mine: (await views(mine)).toSorted((a, b) => waiting(a) - waiting(b)),
			open: await views(open),
			watch: await views(watch),
			recent: await views(recent),
			ladder: await Promise.all(
				ladder.map(async (row) => ({
					...row,
					name: row.name ?? "Unknown",
					logo: await logoUrl(row.logo).catch(() => null)
				}))
			),
			rivals: rivals.map((row) => ({ ...row, name: row.name ?? "Unknown" }))
		};
	} catch (err) {
		complain("could not read the duel lobby", err);
		return NO_LOBBY;
	}
}

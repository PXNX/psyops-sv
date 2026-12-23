// src/lib/server/services/muster.ts
// Signing in for a group's daily muster. The roll is kept with the reactions:
// "here" for everyone who came, "paid" for everyone the complete muster paid.
import { and, asc, count, desc, eq, like, sql } from "drizzle-orm";
import {
	liveTopic,
	MUSTER,
	type MusterGroup,
	type MusterView,
	musterGoal,
	musterStreak,
	utcDay
} from "#lib/config/index.js";
import type { Database } from "../db";
import type { LogoResolver } from "../live/presence";
import { publish } from "../live/publish";
import {
	companies,
	factories,
	factoryWorkers,
	partyMembers,
	regions,
	residences,
	states,
	userProfiles
} from "../schema";
import { liveReactions } from "../schema-play";
import { creditCareer } from "./career";

export class MusterError extends Error {}

const nameOf = ({ kind, id }: MusterGroup) => `muster:${kind}:${id}`;

/** Everyone in the group, as a subquery with a single `id` column. */
function roster(db: Database, { kind, id }: MusterGroup) {
	const residents = () =>
		db
			.selectDistinct({ id: residences.userId })
			.from(residences)
			.innerJoin(regions, eq(regions.id, residences.regionId));
	switch (kind) {
		case "party":
			return db.selectDistinct({ id: partyMembers.userId }).from(partyMembers).where(eq(partyMembers.partyId, id));
		case "region":
			return residents().where(eq(residences.regionId, id));
		case "state":
			return residents().where(eq(regions.stateId, id));
		case "bloc":
			return residents().innerJoin(states, eq(states.id, regions.stateId)).where(eq(states.blocId, id));
		case "company":
			return db
				.select({ id: factoryWorkers.userId })
				.from(factoryWorkers)
				.innerJoin(factories, eq(factories.id, factoryWorkers.factoryId))
				.where(eq(factories.companyId, id))
				.union(db.select({ id: companies.ownerId }).from(companies).where(eq(companies.id, id)));
	}
}

async function strength(db: Database, group: MusterGroup, accountId: string) {
	const everyone = roster(db, group).as("roster");
	const [row] = await db
		.select({ members: count(), member: sql<boolean>`coalesce(bool_or(${everyone.id} = ${accountId}), false)` })
		.from(everyone);
	return { members: Number(row?.members ?? 0), member: row?.member === true };
}

export async function musterView(
	db: Database,
	group: MusterGroup,
	accountId: string,
	logoUrl: LogoResolver,
	now = new Date()
): Promise<MusterView> {
	const name = nameOf(group);
	const today = utcDay(now);
	const roll = and(eq(liveReactions.subject, `${name}:${today}`), eq(liveReactions.kind, "here"));
	const [{ members, member }, [present], [mine], complete] = await Promise.all([
		strength(db, group, accountId),
		db.select({ value: count() }).from(liveReactions).where(roll),
		db
			.select({ id: liveReactions.accountId })
			.from(liveReactions)
			.where(and(roll, eq(liveReactions.accountId, accountId))),
		db
			.selectDistinct({ subject: liveReactions.subject })
			.from(liveReactions)
			.where(and(like(liveReactions.subject, `${name}:%`), eq(liveReactions.kind, "paid")))
			.orderBy(desc(liveReactions.subject))
			.limit(MUSTER.STREAK_DAYS)
	]);
	const days = complete.map(({ subject }) => subject.slice(name.length + 1));
	const goal = musterGoal(members);
	const first = await db
		.select({ id: liveReactions.accountId, name: userProfiles.name, logo: userProfiles.logo })
		.from(liveReactions)
		.leftJoin(userProfiles, eq(userProfiles.accountId, liveReactions.accountId))
		.where(roll)
		.orderBy(asc(liveReactions.createdAt))
		.limit(goal);
	return {
		members,
		goal,
		present: Number(present?.value ?? 0),
		faces: await Promise.all(
			first.map(async (row) => ({ id: row.id, name: row.name ?? "Unknown", logo: await logoUrl(row.logo) }))
		),
		mine: !!mine,
		member,
		complete: days.includes(today),
		streak: musterStreak(days, today)
	};
}

/** Sign in for today. The one who completes the muster pays everybody present. */
export async function answerMuster(
	db: Database,
	group: MusterGroup,
	accountId: string,
	now = new Date()
): Promise<void> {
	const subject = `${nameOf(group)}:${utcDay(now)}`;
	const { signed, paid } = await db.transaction(async (raw) => {
		const tx = raw as unknown as Database;
		// One at a time, or the last two could each miss the other and pay nobody.
		await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${subject}))`);
		const { members, member } = await strength(tx, group, accountId);
		if (!member) throw new MusterError("Only members answer this muster");
		const added = await tx
			.insert(liveReactions)
			.values({ subject, accountId, kind: "here", createdAt: now })
			.onConflictDoNothing()
			.returning({ id: liveReactions.accountId });
		if (added.length === 0) return { signed: false, paid: [] };
		const here = await tx
			.select({ id: liveReactions.accountId })
			.from(liveReactions)
			.where(and(eq(liveReactions.subject, subject), eq(liveReactions.kind, "here")));
		if (here.length < musterGoal(members)) return { signed: true, paid: [] };
		// Whoever comes later is paid on arrival; nobody is paid twice.
		const paid = await tx
			.insert(liveReactions)
			.values(here.map(({ id }) => ({ subject, accountId: id, kind: "paid", createdAt: now })))
			.onConflictDoNothing()
			.returning({ id: liveReactions.accountId });
		return { signed: true, paid: paid.map(({ id }) => id) };
	});
	if (!signed) return;
	await creditCareer(db, accountId, "muster", { now });
	for (const id of paid) await creditCareer(db, id, "mustered", { now });
	await publish(db, {
		topic: liveTopic.at(`/${group.kind}/${group.id}`),
		kind: "muster",
		actorId: accountId,
		data: { complete: paid.length > 0 }
	});
}

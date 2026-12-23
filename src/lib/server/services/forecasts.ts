// src/lib/server/services/forecasts.ts
// Players' calls on battles, bills, elections and prices. A call is settled the
// first time anyone looks after the outcome is known, or when the news breaks.
import { and, count, desc, eq, inArray, isNull, like, lt } from "drizzle-orm";
import { type ForecastView, liveTopic, parseForecast, priceDay } from "#lib/config/index.js";
import type { Database } from "../db";
import { complain, publish } from "../live/publish";
import {
	battles,
	electionVotes,
	marketPriceHistory,
	parliamentaryElections,
	parliamentaryProposals,
	politicalParties,
	productTypeEnum,
	resourceTypeEnum
} from "../schema";
import { forecasts } from "../schema-play";
import { creditCareer } from "./career";

export class ForecastError extends Error {}

interface Subject {
	open: boolean;
	/** The pick that turned out right; "" when it ended without any. */
	outcome: string | null;
	picks: string[];
	page: string;
}

const GOODS: ReadonlySet<string> = new Set([...resourceTypeEnum.enumValues, ...productTypeEnum.enumValues]);

/** Whether a good's last trade of a day was dearer than its last one before it. */
async function lookAtPrice(db: Database, item: string, day: string, now: Date): Promise<Subject | null> {
	if (!GOODS.has(item)) return null;
	const { from, to } = priceDay(day);
	const lastBefore = async (moment: Date) => {
		const [row] = await db
			.select({ price: marketPriceHistory.pricePerUnit })
			.from(marketPriceHistory)
			.where(and(eq(marketPriceHistory.itemName, item), lt(marketPriceHistory.recordedAt, moment)))
			.orderBy(desc(marketPriceHistory.recordedAt), desc(marketPriceHistory.id))
			.limit(1);
		return row ? Number(row.price) : null;
	};
	let outcome: string | null = null;
	if (now >= to) {
		const [opened, closed] = await Promise.all([lastBefore(from), lastBefore(to)]);
		// The first trade ever has nothing to be compared with.
		const moved = opened === null || closed === null ? 0 : closed - opened;
		outcome = moved > 0 ? "up" : moved < 0 ? "down" : "flat";
	}
	return {
		// Only the coming day can be called, so nobody calls what they already see.
		open: now < from && to.getTime() - now.getTime() <= 2 * (to.getTime() - from.getTime()),
		outcome,
		picks: ["up", "flat", "down"],
		page: `/market/${item}`
	};
}

async function look(db: Database, subject: string, now: Date): Promise<Subject | null> {
	const parsed = parseForecast(subject);
	if (!parsed) return null;
	if (parsed.kind === "price") return lookAtPrice(db, parsed.item, parsed.day, now);
	const { kind, id } = parsed;
	if (kind === "battle") {
		const [row] = await db
			.select({ status: battles.status, phase: battles.phase })
			.from(battles)
			.where(eq(battles.id, id))
			.limit(1);
		if (!row) return null;
		const over = row.phase === "ended";
		const winner = row.status === "attacker_won" ? "attacker" : row.status === "defender_won" ? "defender" : "";
		return { open: !over, outcome: over ? winner : null, picks: ["attacker", "defender"], page: `/battle/${id}` };
	}
	if (kind === "bill") {
		const [row] = await db
			.select({
				status: parliamentaryProposals.status,
				endsAt: parliamentaryProposals.votingEndsAt,
				stateId: parliamentaryProposals.stateId
			})
			.from(parliamentaryProposals)
			.where(eq(parliamentaryProposals.id, id))
			.limit(1);
		if (!row) return null;
		// "failed" was carried but couldn't be carried out: the house still said yes.
		const carried = row.status === "passed" || row.status === "failed";
		return {
			open: row.status === "active" && row.endsAt > now,
			outcome: row.status === "active" ? null : carried ? "pass" : "fail",
			picks: ["pass", "fail"],
			page: `/state/${row.stateId}/parliament`
		};
	}
	const [row] = await db
		.select({ endsAt: parliamentaryElections.endDate, stateId: parliamentaryElections.stateId })
		.from(parliamentaryElections)
		.where(eq(parliamentaryElections.id, id))
		.limit(1);
	if (!row) return null;
	const over = row.endsAt <= now;
	const [parties, [top]] = await Promise.all([
		db.select({ id: politicalParties.id }).from(politicalParties).where(eq(politicalParties.stateId, row.stateId)),
		over
			? db
					.select({ partyId: electionVotes.partyId, value: count() })
					.from(electionVotes)
					.where(eq(electionVotes.electionId, id))
					.groupBy(electionVotes.partyId)
					.orderBy(desc(count()), electionVotes.partyId)
					.limit(1)
			: Promise.resolve([])
	]);
	return {
		open: !over,
		outcome: over ? (top ? String(top.partyId) : "") : null,
		picks: parties.map((party) => String(party.id)),
		page: `/state/${row.stateId}/election/${id}`
	};
}

async function settle(db: Database, subject: string, outcome: string, now: Date): Promise<void> {
	// Claimed first, so two people looking at once don't pay twice.
	const settled = await db
		.update(forecasts)
		.set({ settledAt: now })
		.where(and(eq(forecasts.subject, subject), isNull(forecasts.settledAt)))
		.returning({ accountId: forecasts.accountId, pick: forecasts.pick });
	if (settled.length === 0) return;
	const right = settled.filter(({ pick }) => pick === outcome).map(({ accountId }) => accountId);
	await db
		.update(forecasts)
		.set({ correct: false })
		.where(and(eq(forecasts.subject, subject), eq(forecasts.settledAt, now)));
	if (right.length === 0) return;
	await db
		.update(forecasts)
		.set({ correct: true })
		.where(and(eq(forecasts.subject, subject), inArray(forecasts.accountId, right)));
	for (const accountId of right) await creditCareer(db, accountId, "called", { now });
}

/** Settle a subject if its outcome is known. Safe to call at any time. */
export async function settleForecasts(db: Database, subject: string, now = new Date()): Promise<void> {
	try {
		const found = await look(db, subject, now);
		if (found?.outcome != null) await settle(db, subject, found.outcome, now);
	} catch (err) {
		complain(`could not settle ${subject}`, err);
	}
}

/** A day ends without any news to settle its prices, so a job asks for them. */
export async function settlePrices(db: Database, now = new Date()): Promise<void> {
	try {
		const waiting = await db
			.selectDistinct({ subject: forecasts.subject })
			.from(forecasts)
			.where(and(like(forecasts.subject, "price:%"), isNull(forecasts.settledAt)));
		for (const { subject } of waiting) await settleForecasts(db, subject, now);
	} catch (err) {
		complain("could not settle price calls", err);
	}
}

export async function callOutcome(
	db: Database,
	subject: string,
	accountId: string,
	pick: string,
	now = new Date()
): Promise<ForecastView> {
	const found = await look(db, subject, now);
	if (!found) throw new ForecastError("There is nothing to call here");
	if (!found.open) throw new ForecastError("Too late to call this one");
	if (!found.picks.includes(pick)) throw new ForecastError("That isn't one of the outcomes");
	const added = await db
		.insert(forecasts)
		.values({ subject, accountId, pick, createdAt: now })
		.onConflictDoNothing()
		.returning({ pick: forecasts.pick });
	if (added.length === 0) throw new ForecastError("You already made your call");
	await creditCareer(db, accountId, "forecast", { now });
	await publish(db, { topic: liveTopic.at(found.page), kind: "changed", actorId: accountId });
	return (await forecastViews(db, [subject], accountId, now))[subject]!;
}

/** What a page shows for each subject. Missing subjects are left out. */
export async function forecastViews(
	db: Database,
	subjects: string[],
	accountId: string,
	now = new Date()
): Promise<Record<string, ForecastView>> {
	const result: Record<string, ForecastView> = {};
	if (subjects.length === 0) return result;
	try {
		const [found, rows] = await Promise.all([
			Promise.all(subjects.map((subject) => look(db, subject, now))),
			db
				.select({ subject: forecasts.subject, pick: forecasts.pick, value: count() })
				.from(forecasts)
				.where(inArray(forecasts.subject, subjects))
				.groupBy(forecasts.subject, forecasts.pick)
		]);
		const mine = await db
			.select({ subject: forecasts.subject, pick: forecasts.pick })
			.from(forecasts)
			.where(and(inArray(forecasts.subject, subjects), eq(forecasts.accountId, accountId)));
		for (const [i, subject] of subjects.entries()) {
			const state = found[i];
			if (!state) continue;
			const own = mine.find((row) => row.subject === subject)?.pick ?? null;
			const calls = rows.filter((row) => row.subject === subject);
			result[subject] = {
				subject,
				open: state.open,
				mine: own,
				calls:
					own !== null || !state.open ? Object.fromEntries(calls.map((row) => [row.pick, Number(row.value)])) : null,
				total: calls.reduce((sum, row) => sum + Number(row.value), 0),
				outcome: state.outcome
			};
			if (state.outcome !== null && calls.length > 0) await settle(db, subject, state.outcome, now);
		}
	} catch (err) {
		complain("could not read forecasts", err);
	}
	return result;
}

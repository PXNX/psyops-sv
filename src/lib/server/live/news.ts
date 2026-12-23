// src/lib/server/live/news.ts
// World news for the wire. Services report what happened by id; the names are
// looked up here, so callers stay short. Like all publishing this is best
// effort: call it after the change is committed, and it never throws.
import { eq, inArray } from "drizzle-orm";
import { goodLabel, LIVE, liveTopic } from "#lib/config/index.js";
import type { Database } from "../db";
import { getRegionName } from "#lib/utils/region-name.js";
import { battles, parliamentaryProposals, states, wars } from "../schema";
import { settleForecasts } from "../services/forecasts";
import { complain, publish, type LiveNotice } from "./publish";

async function quietly(what: string, tell: () => Promise<void>): Promise<void> {
	try {
		await tell();
	} catch (err) {
		complain(`could not report ${what}`, err);
	}
}

async function stateNames(db: Database, ids: (number | null | undefined)[]): Promise<Map<number, string>> {
	const known = [...new Set(ids.filter((id): id is number => typeof id === "number"))];
	if (known.length === 0) return new Map();
	const rows = await db.select({ id: states.id, name: states.name }).from(states).where(inArray(states.id, known));
	return new Map(rows.map((row) => [row.id, row.name]));
}

/** The same news for the world and for everyone looking at the pages it changes. */
const spread = (kind: string, data: Record<string, unknown>, actorId: string | null, topics: string[]): LiveNotice[] =>
	[liveTopic.world, ...topics].map((topic) => ({ topic, kind, actorId, data }));

export const reportWarDeclared = (db: Database, warId: number, actorId: string | null) =>
	quietly("a war", async () => {
		const [war] = await db.select().from(wars).where(eq(wars.id, warId)).limit(1);
		if (!war) return;
		const names = await stateNames(db, [war.attackerId, war.defenderId]);
		const data = { a: names.get(war.attackerId), b: names.get(war.defenderId), href: `/war/${warId}` };
		await publish(
			db,
			spread("war.declared", data, actorId, [
				liveTopic.war(warId),
				liveTopic.state(war.attackerId),
				liveTopic.state(war.defenderId),
				liveTopic.at("/war")
			])
		);
	});

export const reportWarEnded = (db: Database, warId: number) =>
	quietly("a peace", async () => {
		const [war] = await db.select().from(wars).where(eq(wars.id, warId)).limit(1);
		if (!war) return;
		const names = await stateNames(db, [war.attackerId, war.defenderId]);
		const data = { a: names.get(war.attackerId), b: names.get(war.defenderId), href: `/war/${warId}` };
		await publish(
			db,
			spread("war.ended", data, null, [liveTopic.war(warId), liveTopic.at("/war"), liveTopic.at(`/war/${warId}`)])
		);
	});

async function battleFacts(db: Database, battleId: number) {
	const [battle] = await db
		.select({
			id: battles.id,
			warId: battles.warId,
			regionId: battles.regionId,
			attackerStateId: battles.attackerStateId,
			defenderStateId: battles.defenderStateId
		})
		.from(battles)
		.where(eq(battles.id, battleId))
		.limit(1);
	if (!battle) return null;
	const names = await stateNames(db, [battle.attackerStateId, battle.defenderStateId]);
	return {
		battle,
		attacker: names.get(battle.attackerStateId),
		defender: names.get(battle.defenderStateId),
		topics: [
			liveTopic.battle(battleId),
			liveTopic.war(battle.warId),
			liveTopic.region(battle.regionId),
			liveTopic.at(`/battle/${battleId}`),
			liveTopic.at("/war"),
			liveTopic.at(`/war/${battle.warId}`),
			liveTopic.at(`/region/${battle.regionId}`)
		]
	};
}

export const reportBattleStarted = (db: Database, battleId: number, actorId: string | null) =>
	quietly("a battle", async () => {
		const facts = await battleFacts(db, battleId);
		if (!facts) return;
		const data = {
			a: facts.attacker,
			b: facts.defender,
			where: getRegionName(facts.battle.regionId),
			href: `/battle/${battleId}`
		};
		await publish(db, spread("battle.started", data, actorId, facts.topics));
	});

export const reportBattleRound = (
	db: Database,
	battleId: number,
	result: { roundNumber: number; battleEnded: boolean; winner: "attacker" | "defender" | null }
) =>
	quietly("a combat round", async () => {
		const facts = await battleFacts(db, battleId);
		if (!facts) return;
		const base = {
			where: getRegionName(facts.battle.regionId),
			round: result.roundNumber,
			href: `/battle/${battleId}`
		};
		if (!result.battleEnded) return publish(db, spread("battle.round", base, null, facts.topics));
		const won = result.winner === "attacker";
		const data = {
			...base,
			winner: won ? facts.attacker : facts.defender,
			loser: won ? facts.defender : facts.attacker
		};
		await publish(db, spread("battle.ended", data, null, facts.topics));
		await settleForecasts(db, `battle:${battleId}`);
	});

/** A battle left preparation: only its own page cares. */
export const reportBattleJoined = (db: Database, battleId: number) =>
	publish(db, { topic: liveTopic.at(`/battle/${battleId}`), kind: "battle.active" });

export const reportStrike = (
	db: Database,
	strike: { attackerStateId: number; regionId: number; warId: number | null; battleId?: number | null },
	actorId: string
) =>
	quietly("a strike", async () => {
		const names = await stateNames(db, [strike.attackerStateId]);
		const data = {
			a: names.get(strike.attackerStateId),
			where: getRegionName(strike.regionId),
			href: `/region/${strike.regionId}`
		};
		const topics = [liveTopic.region(strike.regionId), liveTopic.at(`/region/${strike.regionId}`)];
		if (strike.warId) topics.push(liveTopic.war(strike.warId), liveTopic.at(`/war/${strike.warId}`));
		if (strike.battleId) topics.push(liveTopic.battle(strike.battleId), liveTopic.at(`/battle/${strike.battleId}`));
		await publish(db, spread("strike.launched", data, actorId, topics));
	});

const BILLS: Record<string, string> = {
	tax: "a tax bill",
	declare_war: "a declaration of war",
	exploitation: "a resource bill",
	border_control: "a border bill",
	salary: "a pay bill",
	construction: "a building bill"
};

/** What a bill is called in the news. */
export const billTitle = (type: string) => BILLS[type] ?? `a ${type.replaceAll("_", " ")} bill`;

async function billFacts(db: Database, proposalId: number) {
	const [bill] = await db
		.select({
			stateId: parliamentaryProposals.stateId,
			type: parliamentaryProposals.proposalType,
			by: parliamentaryProposals.proposedBy,
			where: states.name
		})
		.from(parliamentaryProposals)
		.leftJoin(states, eq(states.id, parliamentaryProposals.stateId))
		.where(eq(parliamentaryProposals.id, proposalId))
		.limit(1);
	if (!bill) return null;
	return {
		bill,
		topics: [
			liveTopic.state(bill.stateId),
			liveTopic.at(`/state/${bill.stateId}`),
			liveTopic.at(`/state/${bill.stateId}/parliament`)
		],
		data: { title: billTitle(bill.type), where: bill.where, href: `/state/${bill.stateId}/parliament` }
	};
}

export const reportBillTabled = (db: Database, proposalId: number, who: string | null) =>
	quietly("a bill", async () => {
		const facts = await billFacts(db, proposalId);
		if (facts) await publish(db, spread("bill.tabled", { ...facts.data, who }, facts.bill.by, facts.topics));
	});

export const reportBillDecided = (db: Database, proposalId: number, passed: boolean) =>
	quietly("a vote", async () => {
		const facts = await billFacts(db, proposalId);
		if (facts) await publish(db, spread("bill.decided", { ...facts.data, passed }, null, facts.topics));
		await settleForecasts(db, `bill:${proposalId}`);
	});

export const reportElection = (db: Database, stateId: number, winner: string) =>
	quietly("an election", async () => {
		const names = await stateNames(db, [stateId]);
		const data = { winner, where: names.get(stateId), href: `/state/${stateId}` };
		await publish(
			db,
			spread("election.result", data, null, [liveTopic.state(stateId), liveTopic.at(`/state/${stateId}`)])
		);
	});

export const reportArticle = (
	db: Database,
	article: { id: number; title: string; paper: string | null; who: string | null },
	actorId: string
) =>
	publish(
		db,
		spread(
			"article.published",
			{ title: article.title.slice(0, 120), paper: article.paper, who: article.who, href: `/posts/${article.id}` },
			actorId,
			[liveTopic.at("/posts")]
		)
	);

export const reportLaunch = (db: Database, stateId: number, actorId: string) =>
	quietly("a launch", async () => {
		const names = await stateNames(db, [stateId]);
		await publish(
			db,
			spread("space.launch", { a: names.get(stateId), href: "/domains" }, actorId, [liveTopic.at("/domains")])
		);
	});

export const reportSanction = (db: Database, stateId: number, targetId: number, actorId: string) =>
	quietly("a sanction", async () => {
		const names = await stateNames(db, [stateId, targetId]);
		const data = { a: names.get(stateId), b: names.get(targetId), href: `/state/${targetId}` };
		await publish(
			db,
			spread("sanction.imposed", data, actorId, [
				liveTopic.state(targetId),
				liveTopic.at(`/state/${stateId}`),
				liveTopic.at(`/state/${targetId}`)
			])
		);
	});

/** A sale: the seller hears of it at once, the world only when it was a big one. */
export const reportTrade = (
	db: Database,
	trade: { sellerId: string | null; item: string; quantity: number; amount: number },
	buyerId: string
) =>
	quietly("a trade", async () => {
		const item = goodLabel(trade.item).toLowerCase();
		const href = `/market/${trade.item}`;
		const notices: LiveNotice[] = [{ topic: liveTopic.at("/market"), kind: "changed", actorId: buyerId }];
		if (trade.amount >= LIVE.LARGE_TRADE) {
			// Who bought stays out of the news, as it does on the market itself.
			const data = { quantity: trade.quantity, item, href };
			notices.push({ topic: liveTopic.world, kind: "trade.large", data });
		}
		await publish(db, notices);
		if (trade.sellerId) {
			const text = `Sold: ${trade.quantity.toLocaleString("en-US")} ${item} for $${trade.amount.toLocaleString("en-US")}`;
			await tellPlayer(db, trade.sellerId, { text, href });
		}
	});

/** A shared Chronicle world changed: everyone looking at it reads it again. */
export const reportWorldChange = (
	db: Database,
	seed: string,
	change: { what: "joined" | "left" | "order" | "influence" | "time"; who?: string },
	actorId: string
) => publish(db, { topic: liveTopic.chronicle(seed), kind: "changed", actorId, data: { ...change } });

/** Mail or something else that concerns one player. */
export const tellPlayer = (
	db: Database,
	accountId: string,
	notice: { text?: string; href?: string },
	actorId: string | null = null
) =>
	publish(db, {
		topic: liveTopic.user(accountId),
		kind: notice.text ? "notice" : "inbox",
		actorId,
		data: { ...notice }
	});

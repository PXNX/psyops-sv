/**
 * Companies: oligarch-owned banks, news outlets and manufactories.
 *
 * Banks hold coin, lend it to polities and oligarchs at monthly interest,
 * collect instalments, and eat losses on defaults. News outlets own
 * newspapers that report the month's events through an editorial bias,
 * shifting unrest and popularity where they are read. Manufactories turn
 * ore, timber and stone into goods (and, in wartime with metallurgy,
 * spears). Every company is owned by an oligarch; ownership feeds their
 * influence, and on the owner's death a company passes to a local heir
 * or dissolves into the polity treasury.
 *
 * All decisions are deterministic scoring over observable state, with any
 * randomness drawn from the world RNG in fixed company order.
 */
import { clamp, isAtWar, personById, polityById, politySettlements, settlementById } from "./derived";
import { addEvent, capitalise, disasterFactor, fmt, refreshDerived } from "./helpers";
import type { SeededRng } from "./rng";
import { techLevel, TECH_DEFS } from "./science";
import type { Company, Loan, Newspaper, Person, Polity, Settlement, World } from "./types";

const PAPER_WORDS = ["Gazette", "Herald", "Courier", "Times", "Watch", "Sheet", "Post", "Record"];

function surname(person: Person): string {
	const parts = person.name.split(" ");
	return parts[parts.length - 1] ?? person.name;
}

function uniqueName(base: string, used: Set<string>): string {
	if (!used.has(base)) {
		used.add(base);
		return base;
	}
	for (let i = 2; ; i++) {
		const candidate = `${base} ${i === 2 ? "II" : i === 3 ? "III" : `(${i})`}`;
		if (!used.has(candidate)) {
			used.add(candidate);
			return candidate;
		}
	}
}

function borrowerName(world: World, loan: Loan): string {
	if (loan.borrowerKind === "polity") return polityById(world, loan.borrowerId)?.name ?? "a polity";
	return personById(world, loan.borrowerId)?.name ?? "an oligarch";
}

/**
 * How many readers a company's advertisements reach: the summed reach of
 * every paper carrying one of its ad contracts. Banks and manufactories read
 * this back as trade in their own monthly run (see runNews for the contracts).
 */
function adReachFor(world: World, companyId: string): number {
	let reach = 0;
	for (const company of world.companies) {
		if (company.dissolved || company.kind !== "news") continue;
		for (const paper of company.newspapers) {
			for (const ad of paper.ads) {
				if (ad.companyId === companyId) reach += paper.reach;
			}
		}
	}
	return reach;
}

function fundsOf(world: World, loan: Pick<Loan, "borrowerKind" | "borrowerId">): number {
	if (loan.borrowerKind === "polity") return Math.max(0, polityById(world, loan.borrowerId)?.treasury ?? 0);
	return Math.max(0, personById(world, loan.borrowerId)?.wealth ?? 0);
}

function payFrom(world: World, loan: Pick<Loan, "borrowerKind" | "borrowerId">, amount: number): void {
	if (loan.borrowerKind === "polity") {
		const polity = polityById(world, loan.borrowerId);
		if (polity) polity.treasury = Math.max(0, polity.treasury - amount);
	} else {
		const person = personById(world, loan.borrowerId);
		if (person) person.wealth = Math.max(0, person.wealth - amount);
	}
}

function grantTo(world: World, loan: Pick<Loan, "borrowerKind" | "borrowerId">, amount: number): void {
	if (loan.borrowerKind === "polity") {
		const polity = polityById(world, loan.borrowerId);
		if (polity) polity.treasury += amount;
	} else {
		const person = personById(world, loan.borrowerId);
		if (person) person.wealth += amount;
	}
}

/**
 * Ensure a company has a living owner. On the owner's death the company
 * passes to the wealthiest oligarch at home (then in the polity); with no
 * heir it dissolves and its cash falls to the polity treasury.
 */
function resolveOwner(world: World, company: Company): Person | null {
	const owner = personById(world, company.ownerId);
	if (owner?.alive) return owner;
	const heirs = world.people
		.filter((p) => p.alive && p.isOligarch && p.id !== company.ownerId)
		.filter((p) => {
			if (p.settlementId === company.homeSettlementId) return true;
			return settlementById(world, p.settlementId)?.polityId === company.polityId;
		})
		.sort((a, b) => {
			const homeA = a.settlementId === company.homeSettlementId ? 1 : 0;
			const homeB = b.settlementId === company.homeSettlementId ? 1 : 0;
			return homeB - homeA || b.wealth - a.wealth;
		});
	const heir = heirs[0];
	const category = company.kind === "news" ? "media" : "economy";
	if (heir) {
		company.ownerId = heir.id;
		addEvent(
			world,
			category,
			`${company.name} passes to ${heir.name}`,
			`With its founder gone, ${company.name} changes hands. ${heir.name} inherits the ledgers, the presses and the debts.`,
			{ personId: heir.id, settlementId: company.homeSettlementId, polityId: company.polityId }
		);
		return heir;
	}
	company.dissolved = true;
	const polity = polityById(world, company.polityId);
	if (polity && company.cash > 0) polity.treasury += company.cash;
	addEvent(
		world,
		category,
		`${company.name} is wound up`,
		`No heir remains to take over ${company.name}. Its remaining coin (${fmt(company.cash)}) falls to the ${polity?.name ?? "polity"} treasury and its doors close.`,
		{ settlementId: company.homeSettlementId, polityId: company.polityId }
	);
	company.cash = 0;
	return null;
}

export interface FoundingResult {
	companies: Company[];
	companyCount: number;
	newspaperCount: number;
}

/** Grow the founding companies: one bank, one news outlet, one manufactory per polity. */
export function foundCompanies(
	rng: SeededRng,
	polities: Polity[],
	settlements: Settlement[],
	people: Person[]
): FoundingResult {
	const companies: Company[] = [];
	const usedNames = new Set<string>();
	let companyId = 0;
	let newspaperId = 0;

	const makePaper = (settlement: Settlement, bias: number): Newspaper => {
		newspaperId++;
		const word = rng.pick(PAPER_WORDS);
		return {
			id: `n${newspaperId}`,
			name: uniqueName(`${settlement.name} ${word}`, usedNames),
			settlementId: settlement.id,
			reach: rng.range(0.22, 0.4),
			credibility: rng.range(0.5, 0.8),
			bias,
			lastSentiment: 0,
			lastHeadline: "",
			lastTick: 0,
			ads: []
		};
	};

	for (const polity of polities) {
		const localSettlements = settlements.filter((s) => s.polityId === polity.id);
		const oligarchs = people.filter((p) => p.isOligarch && localSettlements.some((s) => s.id === p.settlementId));
		if (oligarchs.length === 0 || localSettlements.length === 0) continue;
		const byWealth = [...oligarchs].sort((a, b) => b.wealth - a.wealth);
		const bankOwner = byWealth[0] as Person;
		const newsOwner =
			[...oligarchs]
				.sort((a, b) => b.traits.ambition + b.skills.admin - (a.traits.ambition + a.skills.admin))
				.find((p) => p.id !== bankOwner.id) ?? bankOwner;
		const manufOwner =
			[...oligarchs]
				.sort((a, b) => b.skills.craft + b.skills.trade - (a.skills.craft + a.skills.trade))
				.find((p) => p.id !== bankOwner.id && p.id !== newsOwner.id) ??
			byWealth[1] ??
			bankOwner;
		const biggest = [...localSettlements].sort((a, b) => b.population - a.population)[0] as Settlement;
		const home = (owner: Person) => settlements.find((s) => s.id === owner.settlementId) ?? biggest;

		// Bank: the richest oligarch stakes coin to found a lending house.
		companyId++;
		bankOwner.wealth = Math.max(400, bankOwner.wealth - 2500);
		companies.push({
			id: `c${companyId}`,
			name: uniqueName(`${surname(bankOwner)} Bank`, usedNames),
			kind: "bank",
			ownerId: bankOwner.id,
			homeSettlementId: home(bankOwner).id,
			polityId: polity.id,
			cash: Math.round(rng.range(9000, 16000)),
			foundedTick: 0,
			dissolved: false,
			lastDecision: "The charter is sealed; the lending window opens.",
			newspapers: []
		});

		// News outlet: sheets at first (printing will widen the reach).
		companyId++;
		newsOwner.wealth = Math.max(400, newsOwner.wealth - 1200);
		const papers: Newspaper[] = [makePaper(home(newsOwner), rng.range(-0.65, 0.65))];
		if (localSettlements.length > 1 && rng.chance(0.5)) {
			const other = localSettlements.find((s) => s.id !== papers[0].settlementId) ?? biggest;
			papers.push(makePaper(other, rng.range(-0.65, 0.65)));
		}
		companies.push({
			id: `c${companyId}`,
			name: uniqueName(`${surname(newsOwner)} News`, usedNames),
			kind: "news",
			ownerId: newsOwner.id,
			homeSettlementId: home(newsOwner).id,
			polityId: polity.id,
			cash: Math.round(rng.range(2500, 5000)),
			foundedTick: 0,
			dissolved: false,
			lastDecision: "The first sheets are calling from the market square.",
			newspapers: papers
		});

		// Manufactory: a workshop that turns the home town's materials into coin.
		companyId++;
		manufOwner.wealth = Math.max(400, manufOwner.wealth - 1000);
		companies.push({
			id: `c${companyId}`,
			name: uniqueName(`${surname(manufOwner)} Works`, usedNames),
			kind: "manufacturing",
			ownerId: manufOwner.id,
			homeSettlementId: home(manufOwner).id,
			polityId: polity.id,
			cash: Math.round(rng.range(2000, 4500)),
			foundedTick: 0,
			dissolved: false,
			lastDecision: "The first kiln is lit; the yard smells of ore and timber.",
			newspapers: []
		});
	}

	return { companies, companyCount: companyId, newspaperCount: newspaperId };
}

/** Extra influence an oligarch draws from the companies they own. */
export function companyInfluence(world: World, personId: string): number {
	let bonus = 0;
	for (const company of world.companies) {
		if (company.ownerId !== personId || company.dissolved) continue;
		if (company.kind === "bank") bonus += company.cash / 9000;
		else if (company.kind === "news") bonus += company.newspapers.reduce((sum, paper) => sum + paper.reach, 0) * 1.1;
		else bonus += company.cash / 8000 + 0.4;
	}
	return bonus;
}
function runBanks(world: World, rng: SeededRng): void {
	for (const bank of world.companies) {
		if (bank.kind !== "bank" || bank.dissolved) continue;
		const owner = resolveOwner(world, bank);
		if (!owner) continue;
		const polity = polityById(world, bank.polityId);
		if (!polity) continue;

		// 1) Service existing loans: principal instalment + interest.
		let profit = 0;
		let collected = 0;
		for (const loan of world.loans) {
			if (loan.bankId !== bank.id || loan.status !== "active") continue;
			const outstanding = Math.max(0, loan.principal - loan.repaid);
			const monthlyPrincipal = loan.principal / Math.max(1, loan.termMonths);
			const interest = outstanding * loan.rate;
			const due = Math.min(outstanding + interest, monthlyPrincipal + interest);
			const funds = fundsOf(world, loan);
			const pay = Math.min(due, funds);
			const principalPaid = Math.min(pay, monthlyPrincipal, outstanding);
			const interestPaid = Math.max(0, pay - principalPaid);
			if (pay > 0) {
				payFrom(world, loan, pay);
				bank.cash += pay;
				loan.repaid += principalPaid;
				profit += interestPaid;
				collected += pay;
			}
			if (pay < due * 0.5) loan.missedPayments++;
			else if (pay >= due * 0.99) loan.missedPayments = 0;

			const remaining = Math.max(0, loan.principal - loan.repaid);
			const name = borrowerName(world, loan);
			if (remaining <= 0.01) {
				loan.status = "repaid";
				addEvent(
					world,
					"economy",
					`${capitalise(name)} settles its debt with ${bank.name}`,
					`The loan for ${loan.purpose} is repaid in full, interest included. ${bank.name} books the profit and lends again.`,
					{ polityId: bank.polityId, personId: owner.id }
				);
			} else if (loan.missedPayments >= 5 || (world.tick >= loan.dueTick && remaining > loan.principal * 0.25)) {
				loan.status = "defaulted";
				const recovery = Math.min(fundsOf(world, loan), remaining * 0.3);
				if (recovery > 0) {
					payFrom(world, loan, recovery);
					bank.cash += recovery;
				}
				profit -= remaining - recovery;
				if (loan.borrowerKind === "polity") polity.legitimacy = clamp(polity.legitimacy - 0.03, 0, 1);
				addEvent(
					world,
					"economy",
					`${capitalise(name)} defaults on ${bank.name}`,
					`The loan for ${loan.purpose} (${fmt(remaining)} coin outstanding) is written off. ${bank.name} recovers ${fmt(recovery)} coin and sharpens its ledger.`,
					{ polityId: bank.polityId, personId: owner.id }
				);
			}
		}

		// Newspaper ads bring depositors: coin parked with the bank, which it
		// then lends out. The ad contract itself is charged by the paper.
		const adReach = adReachFor(world, bank.id);
		if (adReach > 0) bank.cash += Math.round(adReach * 140);

		// 2) Issue a new loan where the polity plainly needs coin.
		let issued = "";
		const activeCount = world.loans.filter((l) => l.bankId === bank.id && l.status === "active").length;
		const settlements = politySettlements(world, bank.polityId);
		for (const s of settlements) refreshDerived(s);
		const popTotal = settlements.reduce((sum, s) => sum + s.population, 0);
		const avgMonths =
			popTotal > 0 ? settlements.reduce((sum, s) => sum + s.monthsOfFood * s.population, 0) / popTotal : 0;
		const atWar = isAtWar(world, bank.polityId);
		const biggest = [...settlements].sort((a, b) => b.population - a.population)[0];
		interface Candidate {
			borrowerKind: Loan["borrowerKind"];
			borrowerId: string;
			purpose: string;
			amount: number;
			rate: number;
			termMonths: number;
		}
		const candidates: Candidate[] = [];
		if (atWar && polity.treasury < 7000) {
			candidates.push({
				borrowerKind: "polity",
				borrowerId: polity.id,
				purpose: "the war effort",
				amount: 2500 + (7000 - polity.treasury) * 0.4,
				rate: 0.02,
				termMonths: 36
			});
		}
		const reserveMonths = popTotal > 0 ? polity.grainReserve / (popTotal * 25.5) : 0;
		if (avgMonths < 1.6 && reserveMonths < 0.8) {
			candidates.push({
				borrowerKind: "polity",
				borrowerId: polity.id,
				purpose: "reserve grain",
				amount: 3000,
				rate: 0.014,
				termMonths: 24
			});
		}
		const focusLevel = techLevel(polity, polity.researchFocus);
		if (focusLevel > 0.5 && focusLevel < 0.98 && polity.treasury < 6000) {
			candidates.push({
				borrowerKind: "polity",
				borrowerId: polity.id,
				purpose: `research into ${TECH_DEFS[polity.researchFocus].name}`,
				amount: 1600,
				rate: 0.012,
				termMonths: 24
			});
		}
		if (polity.edict === "invest" && polity.treasury < 4500 && biggest) {
			candidates.push({
				borrowerKind: "polity",
				borrowerId: polity.id,
				purpose: `works in ${biggest.name}`,
				amount: 2200,
				rate: 0.013,
				termMonths: 36
			});
		}
		// Disaster reconstruction: a town smashed by flood, fire or quake
		// needs coin to rebuild before its granaries and roofs are gone.
		const avgFort =
			popTotal > 0 ? settlements.reduce((sum, s) => sum + s.fortification * s.population, 0) / popTotal : 0;
		const threatenedNow = settlements.some((s) =>
			world.wars.some((w) => w.status === "active" && w.targetSettlementId === s.id)
		);
		const damaged = [...settlements]
			.filter((s) => s.disaster && (s.infrastructure < 0.6 || s.fortification < 0.3))
			.sort((a, b) => a.infrastructure - b.infrastructure)[0];
		if (damaged && damaged.disaster && polity.treasury < 6500) {
			candidates.push({
				borrowerKind: "polity",
				borrowerId: polity.id,
				purpose: `rebuilding ${damaged.name} after the ${damaged.disaster.kind}`,
				amount: 1400 + (0.6 - damaged.infrastructure) * 3000,
				rate: 0.012,
				termMonths: 30
			});
		}
		// Fortification works: weak walls under threat are worth borrowing for.
		if ((threatenedNow || atWar) && avgFort < 0.4 && biggest) {
			candidates.push({
				borrowerKind: "polity",
				borrowerId: polity.id,
				purpose: `raising walls at ${biggest.name}`,
				amount: 1900,
				rate: 0.013,
				termMonths: 36
			});
		}
		// Company investment: a cash-poor works or press borrows through its
		// owner (the owner stakes the coin in the firm via the top-up flow).
		const poorFirms = world.companies
			.filter((c) => !c.dissolved && c.polityId === bank.polityId && c.id !== bank.id && c.cash < 700)
			.sort((a, b) => a.cash - b.cash);
		for (const firm of poorFirms) {
			const firmOwner = personById(world, firm.ownerId);
			if (!firmOwner?.alive || firmOwner.id === owner.id) continue;
			candidates.push({
				borrowerKind: "oligarch",
				borrowerId: firmOwner.id,
				purpose:
					firm.kind === "manufacturing"
						? `expanding the works at ${settlementById(world, firm.homeSettlementId)?.name ?? "home"}`
						: `buying presses for ${firm.name}`,
				amount: firm.kind === "manufacturing" ? 1600 : 1300,
				rate: 0.016,
				termMonths: 24
			});
			break;
		}
		const ambitiousBorrower = world.people
			.filter(
				(p) =>
					p.alive &&
					p.isOligarch &&
					p.id !== owner.id &&
					settlementById(world, p.settlementId)?.polityId === bank.polityId &&
					p.wealth < 3000
			)
			.sort((a, b) => b.traits.ambition - a.traits.ambition || b.wealth - a.wealth)[0];
		if (ambitiousBorrower) {
			candidates.push({
				borrowerKind: "oligarch",
				borrowerId: ambitiousBorrower.id,
				purpose: "estates and loyal spears",
				amount: 1200 + ambitiousBorrower.traits.ambition * 1200,
				rate: 0.018,
				termMonths: 24
			});
		}

		// Affordability gate: the borrower must cover roughly nine months of
		// instalments from current funds, or the bank walks away. (Probes
		// showed unguarded lending produced default cascades.) A borrower
		// who defaulted on this bank within the last two years is refused.
		const candidate = candidates.find((c) => {
			const blacklisted = world.loans.some(
				(l) =>
					l.bankId === bank.id &&
					l.status === "defaulted" &&
					l.borrowerKind === c.borrowerKind &&
					l.borrowerId === c.borrowerId &&
					world.tick - l.issuedTick < 720
			);
			return !blacklisted && fundsOf(world, c) > (c.amount / c.termMonths + c.amount * c.rate) * 9;
		});
		// Double-entry books widen credit: an accountancy-kept polity borrows
		// larger sums at kinder rates.
		const accountancy = techLevel(polity, "accountancy");
		if (candidate && activeCount < 6 && bank.cash > 2500 && rng.chance(0.7)) {
			const amount = Math.min(candidate.amount * (1 + accountancy * 0.45), bank.cash * 0.4);
			if (amount >= 400) {
				world.counters.loan++;
				const loan: Loan = {
					id: `l${world.counters.loan}`,
					bankId: bank.id,
					borrowerKind: candidate.borrowerKind,
					borrowerId: candidate.borrowerId,
					purpose: candidate.purpose,
					principal: Math.round(amount),
					repaid: 0,
					rate: candidate.rate * (1 - accountancy * 0.2),
					termMonths: candidate.termMonths,
					issuedTick: world.tick,
					dueTick: world.tick + candidate.termMonths * 30,
					missedPayments: 0,
					status: "active"
				};
				world.loans.push(loan);
				bank.cash -= loan.principal;
				grantTo(world, loan, loan.principal);
				issued = ` Lent ${fmt(loan.principal)} coin for ${loan.purpose} at ${(loan.rate * 100).toFixed(1)}% a month.`;
				addEvent(
					world,
					"economy",
					`${bank.name} lends ${fmt(loan.principal)} coin`,
					`${capitalise(borrowerName(world, loan))} borrows for ${loan.purpose}; repayment over ${loan.termMonths} months at ${(loan.rate * 100).toFixed(1)}% monthly. The owner, ${owner.name}, keeps a third of the interest.`,
					{
						polityId: bank.polityId,
						personId: candidate.borrowerKind === "oligarch" ? candidate.borrowerId : owner.id,
						settlementId: bank.homeSettlementId
					}
				);
			}
		}

		// 3) Dividends and losses land with the owner.
		if (profit > 0) {
			const dividend = profit * 0.3;
			bank.cash = Math.max(0, bank.cash - dividend);
			owner.wealth += dividend;
		} else if (profit < 0) {
			owner.wealth = Math.max(0, owner.wealth + profit * 0.2);
		}
		bank.cash = Math.max(0, bank.cash);
		bank.lastDecision = issued
			? issued.trim()
			: `Collected ${fmt(collected)} coin this month; ${activeCount} loans outstanding.`;
	}
}

function runManufactories(world: World, rng: SeededRng): void {
	for (const company of world.companies) {
		if (company.kind !== "manufacturing" || company.dissolved) continue;
		const owner = resolveOwner(world, company);
		if (!owner) continue;
		// A cash-starved works is topped up by its owner (this is where a
		// bank "expansion" loan to the owner ends up working).
		if (company.cash < 400 && owner.wealth > 2000) {
			const inject = Math.min(900, owner.wealth * 0.12);
			owner.wealth -= inject;
			company.cash += inject;
		}
		const home = settlementById(world, company.homeSettlementId);
		const polity = polityById(world, company.polityId);
		if (!home || !polity) continue;
		const metallurgy = techLevel(polity, "metallurgy");
		const manufacturing = techLevel(polity, "manufacturing");
		const steelworking = techLevel(polity, "steelworking");
		const accountancy = techLevel(polity, "accountancy");
		const inputFactor = 0.7 + manufacturing * 0.9 + metallurgy * 0.3 + steelworking * 0.25;
		const desired = home.population * 0.014 * inputFactor * disasterFactor(home) * rng.range(0.85, 1.15);
		const produced =
			desired * clamp((home.endowment.ore + home.endowment.timber + home.endowment.stone) / 2.2, 0.45, 1.35);
		let arms = 0;
		if (isAtWar(world, home.polityId) && metallurgy > 0.25) {
			arms = Math.round(produced * Math.min(0.5, 0.18 * metallurgy + 0.24 * steelworking));
			home.militia += arms;
		}
		const goodsMade = Math.max(0, produced - arms * 1.5);
		home.goods += goodsMade;
		home.ore = Math.max(0, home.ore - produced * 0.3);
		home.timber = Math.max(0, home.timber - produced * 0.22);
		home.stone = Math.max(0, home.stone - produced * 0.08);
		// Slag, offcuts and spoiled stock join the town's waste streams,
		// where the sorting yards can later mine them back.
		home.waste.ore = Math.min(home.population * 12, home.waste.ore + produced * 0.14);
		home.waste.timber = Math.min(home.population * 12, home.waste.timber + produced * 0.09);
		home.waste.stone = Math.min(home.population * 12, home.waste.stone + produced * 0.04);
		home.flow.wasteGenerated += produced * 0.27;
		const fee =
			produced * 5.2 * (1 + manufacturing * 0.9 + metallurgy * 0.3 + steelworking * 0.35) * (1 + accountancy * 0.15);
		// Advertised wares sell: each reader the works reaches through its
		// newspaper ads lifts the fee it charges.
		const adReach = adReachFor(world, company.id);
		const advertisedFee = fee * (1 + Math.min(0.3, adReach * 0.18));
		const upkeep = 55 + home.population * 0.012;
		const net = advertisedFee - upkeep;
		company.cash = Math.max(0, company.cash + net);
		if (net > 0) {
			const dividend = net * 0.3;
			company.cash = Math.max(0, company.cash - dividend);
			owner.wealth += dividend;
		}
		company.lastDecision =
			`Worked ${fmt(produced)} units through the yard at ${home.name}` +
			(arms > 0 ? ` and armed ${fmt(arms)} spears` : "") +
			` for ${fmt(fee)} coin in fees.`;
	}
}
const NEWSWORTHINESS: Record<string, number> = {
	war: 3,
	politics: 2.6,
	environment: 2.4,
	economy: 2,
	science: 1.8,
	oligarch: 1.6,
	migration: 1.2,
	population: 1,
	media: 0
};

function eventTone(event: { category: string; title: string }): number {
	switch (event.category) {
		case "war":
			return -0.85;
		case "environment":
			return -0.7;
		case "politics":
			return event.title.includes("Unrest breaks") ? -0.95 : -0.15;
		case "economy":
			if (event.title.includes("defaults")) return -0.6;
			if (event.title.includes("Grain moves")) return -0.25;
			return -0.3;
		case "science":
			return 0.3;
		case "migration":
			return -0.35;
		case "oligarch":
			return event.title.includes("outbids") || event.title.includes("takes the council seal") ? -0.4 : -0.3;
		case "population":
			return event.title.includes("deserted") ? -0.8 : -0.45;
		default:
			return -0.3;
	}
}

function runNews(world: World, rng: SeededRng): void {
	for (const outlet of world.companies) {
		if (outlet.kind !== "news" || outlet.dissolved) continue;
		const owner = resolveOwner(world, outlet);
		if (!owner) continue;
		const polity = polityById(world, outlet.polityId);
		if (!polity) continue;
		const ruler = polity.rulerId ? personById(world, polity.rulerId) : undefined;
		const printing = techLevel(polity, "printing");
		const accountancy = techLevel(polity, "accountancy");

		// A cash-starved outlet is topped up by its owner, as with the works.
		if (outlet.cash < 400 && owner.wealth > 2000) {
			const inject = Math.min(900, owner.wealth * 0.12);
			owner.wealth -= inject;
			outlet.cash += inject;
		}

		// A profitable outlet buys a press and launches another paper.
		// Cheap type and ledgers widen the papers an outlet may carry.
		const maxPapers = printing > 0.55 ? 5 : printing > 0.3 ? 4 : 3;
		if (
			outlet.cash > 2000 &&
			outlet.newspapers.length < maxPapers &&
			(printing > 0.3 || outlet.cash > 3800) &&
			rng.chance(0.35)
		) {
			const candidate = politySettlements(world, polity.id)
				.filter((s) => !outlet.newspapers.some((p) => p.settlementId === s.id))
				.sort((a, b) => b.population - a.population)[0];
			if (candidate) {
				world.counters.newspaper++;
				const word = PAPER_WORDS[(outlet.newspapers.length + world.counters.newspaper) % PAPER_WORDS.length];
				const paper: Newspaper = {
					id: `n${world.counters.newspaper}`,
					name: `${candidate.name} ${word}`,
					settlementId: candidate.id,
					reach: 0.3,
					credibility: 0.6,
					bias: clamp(outlet.newspapers[0]?.bias ?? 0, -1, 1),
					lastSentiment: 0,
					lastHeadline: "",
					lastTick: world.tick,
					ads: []
				};
				outlet.newspapers.push(paper);
				outlet.cash -= 1200;
				addEvent(
					world,
					"media",
					`${outlet.name} launches the ${paper.name}`,
					`${owner.name} buys a press and puts a second paper on the roads of ${candidate.name}. Print runs will follow the new technology.`,
					{ settlementId: candidate.id, polityId: polity.id, personId: owner.id }
				);
			}
		}

		for (const paper of outlet.newspapers) {
			const locality = settlementById(world, paper.settlementId);
			if (!locality) continue;
			refreshDerived(locality);
			paper.reach = clamp(
				0.16 + locality.infrastructure * 0.32 + printing * 0.42 + (paper.credibility - 0.5) * 0.22,
				0.05,
				0.95
			);
			// Subscriptions and market ads: a paper earns from every reader its
			// reach touches, more where printing spreads copies and where the
			// sheet is believed; accountancy keeps the coin from leaking.
			const revenue =
				locality.population *
				paper.reach *
				0.065 *
				(1 + printing * 0.9) *
				(0.7 + paper.credibility * 0.5) *
				(1 + accountancy * 0.3);
			const wage = 22 + paper.reach * 80;
			outlet.cash = Math.max(0, outlet.cash + revenue - wage);
			const dividend = revenue * 0.12;
			outlet.cash = Math.max(0, outlet.cash - dividend);
			owner.wealth += dividend;

			// Ad contracts: other companies buy space beside the news. The
			// advertiser pays monthly while the paper keeps it in print; its
			// own monthly run reads the reach back as trade (adReachFor).
			paper.ads = paper.ads.filter((ad) => {
				const advertiser = world.companies.find((c) => c.id === ad.companyId);
				if (!advertiser || advertiser.dissolved || advertiser.cash < ad.paid) return false;
				advertiser.cash -= ad.paid;
				outlet.cash += ad.paid;
				return true;
			});
			const adSlots = 2;
			if (paper.ads.length < adSlots) {
				const fee = Math.round(locality.population * paper.reach * 0.025 * (0.6 + paper.credibility * 0.6));
				const candidates = world.companies.filter(
					(c) => !c.dissolved && c.kind !== "news" && c.cash >= fee && !paper.ads.some((ad) => ad.companyId === c.id)
				);
				// Advertisers sell where the paper is read: prefer its polity,
				// then the deepest purse. Deterministic - no extra RNG draws.
				const local = candidates.filter((c) => c.polityId === locality.polityId);
				const pool = local.length > 0 ? local : candidates;
				const advertiser = [...pool].sort((a, b) => b.cash - a.cash || a.id.localeCompare(b.id))[0];
				const adOwner = advertiser ? personById(world, advertiser.ownerId) : undefined;
				if (advertiser && adOwner && fee > 0) {
					advertiser.cash -= fee;
					outlet.cash += fee;
					paper.ads.push({ companyId: advertiser.id, paid: fee, sinceTick: world.tick });
					adOwner.popularity = clamp(adOwner.popularity + paper.reach * 0.01, 0, 1);
					addEvent(
						world,
						"media",
						`${advertiser.name} advertises in ${paper.name}`,
						`A standing page in ${paper.name} carries ${advertiser.name} to ${Math.round(paper.reach * 100)}% of ${locality.name}: ${fmt(fee)} coin a month changes hands.`,
						{ settlementId: locality.id, polityId: locality.polityId, personId: advertiser.ownerId }
					);
				}
			}

			const recent = world.history.filter(
				(e) =>
					e.tick > paper.lastTick &&
					e.tick >= world.tick - 75 &&
					e.category !== "media" &&
					(e.settlementId === locality.id || e.polityId === locality.polityId)
			);
			let best: (typeof recent)[number] | undefined;
			let bestScore = 0;
			for (const event of recent) {
				const score = NEWSWORTHINESS[event.category] ?? 0;
				if (score > bestScore) {
					bestScore = score;
					best = event;
				}
			}

			if (!best) {
				const sentiment = clamp(paper.bias * 0.18 + (locality.foodSecurity - 0.5) * 0.1, -1, 1);
				paper.lastSentiment = sentiment;
				paper.lastHeadline = `"${paper.name}" leads with market-day prices and quiet roads in ${locality.name}.`;
				paper.lastTick = world.tick;
				locality.unrest = clamp(locality.unrest - sentiment * 0.02 * paper.reach, 0, 1);
				if (ruler) ruler.popularity = clamp(ruler.popularity + sentiment * 0.02 * paper.reach, 0, 1);
				continue;
			}

			const rulerRelation = !ruler ? 0 : owner.id === ruler.id ? 0.7 : (owner.relationships[ruler.id] ?? 0);
			const framing = clamp(paper.bias * 0.65 + rulerRelation * 0.45, -1, 1);
			const tone = eventTone(best);
			// A friendly paper softens bad news; a hostile one amplifies it.
			const sentiment = clamp(tone * (1 - framing * 0.6) + (tone >= 0 ? framing * 0.25 : framing * 0.08), -1, 1);

			if (sentiment > 0.25 && locality.unrest > 0.55) paper.credibility = clamp(paper.credibility - 0.05, 0.05, 1);
			else if (sentiment < -0.25 && !locality.disaster && locality.foodSecurity > 0.72)
				paper.credibility = clamp(paper.credibility - 0.04, 0.05, 1);
			else if (best.category === "war" || best.category === "environment")
				paper.credibility = clamp(paper.credibility + 0.02, 0.05, 1);

			const framingText =
				framing > 0.3
					? "blaming the weather and praising the council's response"
					: framing < -0.3
						? "blaming the council and demanding answers"
						: `reporting plainly from ${locality.name}`;
			paper.lastHeadline = `"${paper.name}": "${best.title}" — ${framingText}.`;
			paper.lastSentiment = sentiment;
			paper.lastTick = world.tick;

			const effect = paper.reach * (0.45 + paper.credibility * 0.55);
			locality.unrest = clamp(locality.unrest - sentiment * 0.055 * effect, 0, 1);
			if (ruler) {
				ruler.popularity = clamp(ruler.popularity + sentiment * 0.06 * effect, 0, 1);
				if (owner.id !== ruler.id) {
					owner.popularity = clamp(owner.popularity - sentiment * 0.018 * effect, 0, 1);
				} else {
					owner.popularity = clamp(owner.popularity + sentiment * 0.03 * effect, 0, 1);
				}
			}

			if (Math.abs(sentiment) > 0.5 || best.category === "war" || best.category === "environment") {
				addEvent(
					world,
					"media",
					`${paper.name} reports: ${best.title}`,
					`${paper.lastHeadline} Sentiment in ${locality.name} shifts ${sentiment > 0 ? "behind" : "against"} the council (${sentiment >= 0 ? "+" : ""}${sentiment.toFixed(2)}).`,
					{
						settlementId: locality.id,
						polityId: locality.polityId,
						personId: owner.id
					}
				);
			}
		}

		const lead = outlet.newspapers[0];
		outlet.lastDecision = lead ? lead.lastHeadline : "No editions this month.";
	}
}

/** Monthly company step, part one: banks lend and collect, manufactories work. */
export function runCompaniesMonthly(world: World, rng: SeededRng): void {
	runBanks(world, rng);
	runManufactories(world, rng);
}

/** Monthly company step, part two: newspapers publish and opinion moves. */
export function runNewsMonthly(world: World, rng: SeededRng): void {
	runNews(world, rng);
}

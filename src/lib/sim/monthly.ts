/**
 * Monthly systems: taxes and wages, grain trade, knowledge diffusion,
 * oligarch actions and council politics, polity edicts, migration, and
 * stability. Monthly is the right grain for social decisions — daily ticks
 * handle weather, harvests and hunger.
 *
 * Every system acts on observable state and recorded beliefs. Trade moves
 * food toward scarcity (and coin toward surplus); migration moves people
 * toward believed safety and cheap grain; oligarchs hoard, release, fund
 * and build according to their traits. The consequences feed the next
 * month's starting conditions.
 */
import { seasonYield } from "./calendar";
import {
	clamp,
	distance,
	findMinister,
	getRelation,
	isAtWar,
	militaryPower,
	personById,
	polityPeople,
	politySettlements,
	roleSkillAvg,
	settlementById,
	wasteBurden,
	wasteTotal
} from "./derived";
import {
	addEvent,
	adjustRelationship,
	capitalise,
	computeInfluence,
	computeNeeds,
	explainPersonDecision,
	fmt,
	goalFor,
	killNotable,
	refreshDerived
} from "./helpers";
import { companyInfluence, runCompaniesMonthly, runNewsMonthly } from "./companies";
import {
	hasLaw,
	LAW_DEFS,
	LAW_ORDER,
	MINISTRY_LABELS,
	sanitationLevel,
	type LawChannel,
	type LawContext,
	type LawMinistry
} from "./laws";
import type { SeededRng } from "./rng";
import { TECH_DEFS, TECH_ORDER, techLevel } from "./science";
import type { DisasterKind, Edict, Person, Polity, Settlement, TechId, World } from "./types";

/** Grain one person eats in a month; shared with interventions.ts. */
export const MONTHLY_NEED = 0.85 * 30; // per person

function finance(world: World): void {
	for (const polity of world.polities) {
		const settlements = politySettlements(world, polity.id);
		const popTotal = settlements.reduce((sum, s) => sum + s.population, 0);
		const manufacturing = techLevel(polity, "manufacturing");
		const metallurgy = techLevel(polity, "metallurgy");
		const steelworking = techLevel(polity, "steelworking");
		let taxIncome = 0;
		for (const s of settlements) {
			// Literate towns pay their taxes properly; illiterate ones
			// under-declare, evade and haggle the collectors to death.
			// A census & cadastre law puts names on the roll and squeezes
			// evasion out of the margins.
			const cadastreFactor = hasLaw(polity, "cadastre") ? 1.25 : 1;
			const tax = s.population * polity.taxRate * 1.6 * (0.82 + s.education * 0.36) * cadastreFactor;
			s.flow.taxPaid += tax;
			taxIncome += tax;
			// Artisan goods trickle into coin through the market; organised
			// workshops (manufacturing) move more of them, and real metal
			// goods (metallurgy) fetch a better price. Guild charters raise
			// the price of licensed work.
			const goodsSold = Math.min(s.goods, s.population * 0.004 * s.infrastructure * (1 + manufacturing * 0.8));
			s.goods -= goodsSold;
			const guildFactor = hasLaw(polity, "guild_licensing") ? 1.3 : 1;
			polity.treasury += goodsSold * 6 * (1 + metallurgy * 0.35 + steelworking * 0.25) * guildFactor;
		}
		polity.treasury += taxIncome;

		// Estate & inheritance tax: great fortunes pay a yearly levy.
		if (hasLaw(polity, "estate_tax")) {
			for (const person of polityPeople(world, polity.id)) {
				if (!person.alive || !person.isOligarch || person.wealth <= 0) continue;
				const levy = person.wealth * 0.008;
				person.wealth -= levy;
				polity.treasury += levy;
			}
		}

		// The polity buys ~1.5% of a month's consumption into its reserve;
		// a strategic-reserve law triples the depth, requisition more than
		// doubles it again (at the farmers' resentment, priced in stability).
		// A central bank charter makes the borrowing cheaper.
		const reserveFactor = (hasLaw(polity, "grain_reserve") ? 3 : 1) * (hasLaw(polity, "grain_requisition") ? 2.2 : 1);
		const reserveQty = popTotal * MONTHLY_NEED * 0.015 * reserveFactor;
		const avgPrice = popTotal > 0 ? settlements.reduce((sum, s) => sum + s.priceFood * s.population, 0) / popTotal : 2;
		const cost = reserveQty * avgPrice * 0.8 * (hasLaw(polity, "central_bank") ? 0.75 : 1);
		if (polity.treasury > cost && cost > 0 && popTotal > 0) {
			polity.treasury -= cost;
			polity.grainReserve += reserveQty;
			// The reserve is bought out of the settlements' own granaries.
			for (const s of settlements) {
				const share = (s.population / popTotal) * reserveQty;
				s.food = Math.max(0, s.food - share);
				refreshDerived(s);
			}
		}

		// Ongoing statute costs: a standing army is paid year-round, and
		// a public-works duty puts paid corvée gangs on the roads.
		if (hasLaw(polity, "standing_army")) {
			polity.treasury = Math.max(0, polity.treasury - popTotal * 0.025);
		}
		if (hasLaw(polity, "public_works")) {
			const worksCost = popTotal * 0.02;
			if (polity.treasury > worksCost) {
				polity.treasury -= worksCost;
				for (const s of settlements) s.infrastructure = clamp(s.infrastructure + 0.004, 0, 1);
			}
		}
		// Poor relief feeds the destitute out of the treasury; toll gates
		// turn the traffic into upkeep coin for the same roads.
		if (hasLaw(polity, "poor_relief")) {
			const reliefCost = popTotal * 0.012;
			if (polity.treasury > reliefCost) {
				polity.treasury -= reliefCost;
			}
		}
		if (hasLaw(polity, "road_tolls")) {
			polity.treasury += popTotal * 0.008;
			for (const s of settlements) s.infrastructure = clamp(s.infrastructure + 0.002, 0, 1);
		}

		for (const person of polityPeople(world, polity.id)) {
			const home = settlementById(world, person.settlementId) as Settlement;
			let wage = 0;
			switch (person.role) {
				case "farmer":
					wage = 55;
					break;
				case "artisan":
					wage = 60 + person.skills.craft * 45;
					break;
				case "merchant":
					wage =
						55 + person.skills.trade * 35 + Math.min(35, (home.flow.foodImported + home.flow.foodExported) * 0.002);
					break;
				case "soldier":
					wage = 58;
					break;
				case "priest":
					wage = 42;
					break;
				case "scribe":
					wage = 62;
					break;
				case "oligarch":
					wage =
						(person.estate?.land ?? 0) * 2400 + (person.estate?.guildShares ?? 0) * 110 + person.skills.admin * 120;
					break;
			}
			// Schooling is worth coin: educated hands earn a premium in
			// every trade except the oligarch's own estates.
			if (person.role !== "oligarch") wage *= 0.9 + person.education * 0.28;
			// Statute wages: the labor code lifts every hand; guilds lift
			// artisans; conscripts are cheap; price controls squeeze the
			// farmer; land reform trims the estate income.
			if (person.role !== "oligarch" && hasLaw(polity, "labor_code")) wage *= 1.15;
			if (person.role === "artisan" && hasLaw(polity, "guild_licensing")) wage *= 1.15;
			if (person.role === "soldier" && hasLaw(polity, "conscription")) wage *= 0.7;
			if (person.role === "farmer" && hasLaw(polity, "price_controls")) wage *= 0.9;
			if (person.role === "oligarch" && hasLaw(polity, "land_reform")) wage *= 0.85;
			const living = 9 + home.priceFood * 6;
			const personalTax = polity.taxRate * 130;
			person.wealth = Math.max(0, person.wealth + wage - living - personalTax);
		}
	}
}

function trade(world: World, rng: SeededRng): void {
	world.lastTrades = [];
	const settlements = world.settlements;
	for (let i = 0; i < settlements.length; i++) {
		for (let j = i + 1; j < settlements.length; j++) {
			const a = settlements[i];
			const b = settlements[j];
			refreshDerived(a);
			refreshDerived(b);
			const [seller, buyer] = a.priceFood < b.priceFood ? [a, b] : [b, a];
			if (buyer.priceFood / Math.max(0.01, seller.priceFood) < 1.25) continue;

			const rel = getRelation(world, seller.polityId, buyer.polityId);
			if (seller.polityId !== buyer.polityId && rel?.state === "war") continue;
			const trustFactor = seller.polityId === buyer.polityId ? 1 : rel ? clamp(0.6 + rel.trade * 0.6, 0.3, 1.2) : 0.7;

			const surplus = seller.food - seller.population * MONTHLY_NEED * 1.8;
			const deficit = buyer.population * MONTHLY_NEED * 2.2 - buyer.food;
			if (surplus <= 0 || deficit <= 0) continue;

			const dist = distance(seller, buyer);
			const techLogistics = techLevel(
				world.polities.find((p) => p.id === seller.polityId),
				"logistics"
			);
			const logistics =
				clamp(1.2 - dist / (140 + 50 * techLogistics), 0.25, 1) * trustFactor * (1 + techLogistics * 0.35);
			// Statute trade factors: tariffs and border permits choke load
			// volumes; a free internal market unchokes the home roads.
			const sellerPolityForLaw = world.polities.find((p) => p.id === seller.polityId);
			const buyerPolityForLaw = world.polities.find((p) => p.id === buyer.polityId);
			const crossPolity = seller.polityId !== buyer.polityId;
			let lawVolume = 1;
			if (crossPolity && (hasLaw(sellerPolityForLaw, "tariffs") || hasLaw(buyerPolityForLaw, "tariffs")))
				lawVolume *= 0.85;
			if (crossPolity && (hasLaw(sellerPolityForLaw, "border_permits") || hasLaw(buyerPolityForLaw, "border_permits")))
				lawVolume *= 0.6;
			if (!crossPolity && hasLaw(sellerPolityForLaw, "free_market")) lawVolume *= 1.15;
			// Toll gates raise the cost of moving grain: a little less
			// volume, and the treasury keeps the difference.
			if (crossPolity && (hasLaw(sellerPolityForLaw, "road_tolls") || hasLaw(buyerPolityForLaw, "road_tolls")))
				lawVolume *= 0.95;
			const qty = Math.min(surplus, deficit) * 0.3 * logistics * lawVolume;
			if (qty < 1) continue;

			// A price-controls statute in either polity caps what grain
			// may fetch on the road: hungry towns riot less, sellers earn less.
			const rawPrice = (seller.priceFood + buyer.priceFood) / 2;
			const price =
				hasLaw(sellerPolityForLaw, "price_controls") || hasLaw(buyerPolityForLaw, "price_controls")
					? Math.min(rawPrice, 4.5)
					: rawPrice;
			seller.food -= qty;
			buyer.food += qty;
			seller.flow.foodExported += qty;
			buyer.flow.foodImported += qty;
			world.lastTrades.push({ fromId: seller.id, toId: buyer.id, food: qty, price, tick: world.tick });

			// Merchants at both ends earn a commission; cross-polity trade
			// moves coin between treasuries.
			const commission = qty * price * 0.012;
			for (const s of [seller, buyer]) {
				const merchant = world.people.find((p) => p.alive && p.settlementId === s.id && p.role === "merchant");
				if (merchant) merchant.wealth += commission;
			}
			if (seller.polityId !== buyer.polityId) {
				const sellerPolity = world.polities.find((p) => p.id === seller.polityId);
				const buyerPolity = world.polities.find((p) => p.id === buyer.polityId);
				if (sellerPolity && buyerPolity) {
					const payment = Math.min(qty * price * 0.5, Math.max(0, buyerPolity.treasury));
					buyerPolity.treasury -= payment;
					sellerPolity.treasury += payment;
					// Customs skim: a tariff law takes its cut at the border.
					if (hasLaw(sellerPolity, "tariffs") || hasLaw(buyerPolity, "tariffs")) {
						const skim = payment * 0.12;
						sellerPolity.treasury += skim;
					}
				}
				if (rel) rel.trade = clamp(rel.trade + 0.02, 0, 1);
			}
			if (qty > buyer.population * 8 && rng.chance(0.5)) {
				addEvent(
					world,
					"economy",
					`Grain moves from ${seller.name} to ${buyer.name}`,
					`${fmt(qty)} units of grain travel the roads at ${price.toFixed(1)} coin a unit. ${buyer.name} eats, ${seller.name} is paid.`,
					{ settlementId: buyer.id, polityId: buyer.polityId }
				);
			}
			refreshDerived(seller);
			refreshDerived(buyer);
		}
	}
}

/**
 * Waste collection, sorting and recovery — the town mining itself.
 *
 * Every month the sorting yards take what they can process. Capacity grows
 * with roads (infrastructure), organised workshops (manufacturing),
 * dedicated reclamation craft, the artisans who actually sort, schooling
 * (people who can tell slag from scrap) and sanitation crews. What is
 * sorted returns as timber, stone, scrap ore and refurbished goods —
 * surplus beyond the yard's needs is sold into the treasury. Organic
 * waste composts into field fertility. What is not processed stays in
 * the piles and sickens the town (see the daily burden in engine.ts).
 *
 * Deep rule: old waste is an urban mine. The longer metal scrap sits in
 * the piles, the richer the ore stream becomes to work, so a town that
 * neglected its refuse for decades can reclaim fortunes from it.
 */
function wasteAndRecycling(world: World, rng: SeededRng): void {
	for (const s of world.settlements) {
		if (s.population <= 0) continue;
		const polity = world.polities.find((p) => p.id === s.polityId);
		if (!polity) continue;
		const manufacturing = techLevel(polity, "manufacturing");
		const metallurgy = techLevel(polity, "metallurgy");
		const reclamation = techLevel(polity, "reclamation");
		const sanitation = sanitationLevel(polity);
		const artisanCraft = roleSkillAvg(world, s.id, "artisan", "craft");

		// Sorting capacity this month, in waste units per head. Tuned so a
		// baseline town (roads, a guild hall, some schooling) clears most
		// of what it sheds, while reclamation and manufacturing let a
		// town mine its backlog — and neglect lets the piles win.
		let capacity =
			s.population *
			(0.55 +
				s.infrastructure * 0.5 +
				manufacturing * 0.45 +
				reclamation * 0.7 +
				sanitation * 0.3 +
				artisanCraft * 0.25 +
				s.education * 0.3);
		// The yards cost coin to run; an empty treasury halves throughput
		// rather than stopping it (the poor still compost and glean).
		const total = wasteTotal(s);
		if (total <= 0) continue;
		const planned = Math.min(capacity, total);
		const cost = planned * 0.09;
		if (polity.treasury > cost) {
			polity.treasury -= cost;
		} else {
			capacity *= 0.5;
		}

		const stockCap = s.population * 2.5;
		let remaining = Math.min(capacity, total);
		let processed = 0;

		// Surplus recovered material beyond the stock cap is sold for coin.
		const prices = { timber: 2, stone: 1.5, ore: 5, goods: 6 } as const;
		const recoverInto = (mat: "timber" | "stone" | "ore" | "goods", units: number): number => {
			const room = Math.max(0, stockCap - s[mat]);
			const kept = Math.min(room, units);
			s[mat] += kept;
			const sold = units - kept;
			if (sold > 0) polity.treasury += sold * prices[mat];
			return kept;
		};

		// Compost gets first claim on the yards, but capped: kitchen waste
		// is endless, and it must not starve the scrap yards entirely.
		const organics = Math.min(s.waste.organic, remaining * 0.45);
		if (organics > 0) {
			s.waste.organic -= organics;
			remaining -= organics;
			processed += organics;
			s.flow.composted += organics;
			// Compost works back into the fields: fertility creeps up,
			// capped where even pampered soil stops answering.
			s.fertility = clamp(s.fertility + organics / (s.population * 4000), 0.2, 1.6);
		}
		const rates: Record<"timber" | "stone" | "ore" | "goods", number> = {
			timber: 0.55 + reclamation * 0.25,
			stone: 0.5 + reclamation * 0.2,
			// Scrap enrichment: a long-neglected ore pile concentrates metal.
			ore: clamp(
				0.32 + metallurgy * 0.3 + reclamation * 0.28 + clamp(s.waste.ore / (s.population * 2), 0, 1) * 0.2,
				0,
				0.92
			),
			goods: 0.22 + reclamation * 0.5 + manufacturing * 0.15
		};
		const flowKeys = { timber: "recTimber", stone: "recStone", ore: "recOre", goods: "recGoods" } as const;
		const take = (mat: "timber" | "stone" | "ore" | "goods", amount: number): void => {
			if (remaining <= 0) return;
			const taken = Math.min(s.waste[mat], amount, remaining);
			if (taken <= 0) return;
			s.waste[mat] -= taken;
			remaining -= taken;
			processed += taken;
			s.flow[flowKeys[mat]] += recoverInto(mat, taken * rates[mat]);
		};
		// Dry streams share the remaining capacity in proportion to their
		// piles; a second pass spends any slack on metal and broken goods,
		// the streams worth coin.
		const dryTotal = s.waste.timber + s.waste.stone + s.waste.ore + s.waste.goods;
		if (dryTotal > 0 && remaining > 0) {
			const shareBudget = remaining;
			take("timber", (shareBudget * s.waste.timber) / dryTotal);
			take("stone", (shareBudget * s.waste.stone) / dryTotal);
			take("ore", (shareBudget * s.waste.ore) / dryTotal);
			take("goods", (shareBudget * s.waste.goods) / dryTotal);
			take("ore", remaining);
			take("goods", remaining);
			take("timber", remaining);
			take("stone", remaining);
		}
		s.flow.wasteProcessed += processed;

		// Unsorted organic matter rots away on its own (slowly, and still
		// burdening the town while it sits there).
		s.waste.organic *= 0.7;

		const burden = wasteBurden(s);
		if (burden > 5 && rng.chance(0.22)) {
			s.unrest = clamp(s.unrest + 0.05, 0, 1);
			addEvent(
				world,
				"environment",
				`Refuse mounts in ${s.name}`,
				`The piles of ${s.name} stand ${fmt(wasteTotal(s))} units high — slag, ash, rot and broken gear. The wells sour and tempers sour with them.`,
				{ settlementId: s.id, polityId: s.polityId }
			);
		} else if (processed > s.population * 0.35 && rng.chance(0.12)) {
			addEvent(
				world,
				"economy",
				`${s.name} mines its own refuse`,
				`Sorting yards at ${s.name} recovered ${fmt(s.flow.recOre)} of scrap metal, ${fmt(s.flow.recTimber)} of timber and ${fmt(s.flow.recGoods)} of refurbished goods this month — ore the hills never gave, from piles the town threw away.`,
				{ settlementId: s.id, polityId: s.polityId }
			);
		}
	}
}

/**
 * Schooling and the civilian crafts: who learns, who teaches, who gets
 * better at their trade by doing it.
 *
 * Settlement education is pulled by real inputs — scribes and priests who
 * teach, roads and presses that carry books, full bellies and public
 * order — and dragged down by war, plague and hunger. It moves slowly:
 * a town becomes literate over years, not weeks.
 *
 * Personal education follows the town (young people fastest, and a role
 * baseline: scribes and priests arrive educated, farmers less so) and
 * bends everything downstream: tax collection and wages in finance,
 * research quality, health recovery in needsAndHealth, belief updating
 * in updateKnowledge, and the pull educated people feel toward schooled
 * towns in migration scoring. Skills themselves grow by practice,
 * accelerated by schooling — farmers till better, artisans craft better,
 * scribes administer better — which is how education reaches harvests
 * and workshops without ever touching those formulas directly.
 */
function educationAndCivilian(world: World): void {
	for (const s of world.settlements) {
		if (s.population <= 0) continue;
		const polity = world.polities.find((p) => p.id === s.polityId);
		if (!polity) continue;
		refreshDerived(s);
		const teachers = world.people.filter(
			(p) => p.alive && p.settlementId === s.id && (p.role === "scribe" || p.role === "priest")
		);
		const teacherSkill =
			teachers.length > 0
				? teachers.reduce((sum, p) => sum + p.skills.admin * (0.6 + p.education * 0.7), 0) / teachers.length
				: 0;
		// A schooling mandate lifts the town target — and the treasury
		// pays per head for the schoolmasters it implies.
		const schoolingBonus = hasLaw(polity, "schooling_mandate") ? 0.15 : 0;
		if (schoolingBonus > 0) polity.treasury = Math.max(0, polity.treasury - s.population * 0.015);
		const target = clamp(
			0.06 +
				s.infrastructure * 0.2 +
				techLevel(polity, "printing") * 0.3 +
				Math.min(0.22, teachers.length * 0.05) +
				teacherSkill * 0.12 +
				schoolingBonus +
				s.foodSecurity * 0.12 -
				s.unrest * 0.08 -
				(s.disaster?.severity ?? 0) * 0.12 -
				(isAtWar(world, s.polityId) ? 0.06 : 0),
			0.02,
			0.95
		);
		s.education = clamp(s.education + (target - s.education) * 0.03, 0, 1);
	}
	for (const person of world.people) {
		if (!person.alive) continue;
		const home = settlementById(world, person.settlementId);
		if (!home) continue;
		const roleOffset =
			person.role === "scribe" || person.role === "priest"
				? 0.25
				: person.role === "oligarch"
					? 0.18
					: person.role === "merchant"
						? 0.08
						: person.role === "artisan"
							? 0.02
							: -0.05;
		const eduTarget = clamp(home.education + roleOffset, 0, 1);
		const learnRate = person.age < 30 ? 0.045 : 0.016;
		if (person.health > 0.15) {
			person.education = clamp(person.education + (eduTarget - person.education) * learnRate, 0, 1);
		}
		// Practice grows craft; schooling makes practice stick faster.
		if (person.age >= 16 && person.health > 0.2) {
			const growth = 0.0012 + person.education * 0.0028;
			const primary: keyof Person["skills"] =
				person.role === "farmer"
					? "farming"
					: person.role === "merchant"
						? "trade"
						: person.role === "artisan"
							? "craft"
							: person.role === "soldier"
								? "warfare"
								: "admin";
			person.skills[primary] = clamp(person.skills[primary] + growth, 0, 0.98);
			if (person.role === "scribe" || person.role === "priest") {
				person.skills.trade = clamp(person.skills.trade + growth * 0.3, 0, 0.98);
			}
		}
	}
}

function updateKnowledge(world: World): void {
	const tradedWith = new Map<string, Set<string>>();
	for (const t of world.lastTrades) {
		if (!tradedWith.has(t.fromId)) tradedWith.set(t.fromId, new Set());
		if (!tradedWith.has(t.toId)) tradedWith.set(t.toId, new Set());
		tradedWith.get(t.fromId)?.add(t.toId);
		tradedWith.get(t.toId)?.add(t.fromId);
	}
	for (const person of world.people) {
		if (!person.alive) continue;
		const homeId = person.settlementId;
		for (const target of world.settlements) {
			const belief = person.beliefs[target.id];
			if (!belief) continue;
			belief.confidence = Math.max(0.08, belief.confidence - 0.03);
			if (target.id === homeId) {
				belief.foodPrice = target.priceFood;
				belief.safety = 1 - target.unrest;
				belief.confidence = 0.95;
				belief.tick = world.tick;
				continue;
			}
			const contact = tradedWith.get(homeId)?.has(target.id) ?? false;
			const samePolity = target.polityId === settlementById(world, homeId)?.polityId;
			const learn = contact ? 0.45 : samePolity ? 0.18 : 0.05;
			if (learn > 0.05 || contact) {
				// Printing puts prices and war news into circulation: beliefs
				// track reality faster, especially along trade roads.
				const printing = techLevel(
					world.polities.find((p) => p.id === settlementById(world, homeId)?.polityId),
					"printing"
				);
				// Licensed presses carry less rumour: the censor dulls the
				// printing bonus before it reaches the square.
				const pressDamp = hasLaw(
					world.polities.find((p) => p.id === settlementById(world, homeId)?.polityId),
					"press_licensing"
				)
					? 0.4
					: 1;
				const effectiveLearn = clamp(
					learn + printing * pressDamp * 0.12 * (contact ? 1 : 0.4) + person.education * 0.12,
					0,
					0.85
				);
				belief.foodPrice += (target.priceFood - belief.foodPrice) * effectiveLearn;
				belief.safety +=
					(1 - target.unrest - (isAtWar(world, target.polityId) ? 0.25 : 0) - belief.safety) * effectiveLearn;
				belief.confidence = clamp(belief.confidence + (contact ? 0.3 : 0.08), 0, 1);
				belief.tick = world.tick;
			}
		}
	}
}

function oligarchActions(world: World, rng: SeededRng): void {
	for (const person of world.people) {
		// Company ownership (a bank's reserves, a paper's reach) is power too.
		person.influence = computeInfluence(person) + companyInfluence(world, person.id);
	}
	for (const person of world.people) {
		if (!person.alive || !person.isOligarch || !person.estate) continue;
		const home = settlementById(world, person.settlementId);
		const polity = world.polities.find((p) => p.id === home?.polityId);
		if (!home || !polity) continue;
		refreshDerived(home);
		const t = person.traits;

		// Harvest share into the personal granary.
		person.estate.granary += person.estate.land * home.population * 0.06 * seasonYield(world.tick) * home.fertility;

		const atWar = isAtWar(world, home.polityId);
		const rivalStronger = world.polities.some(
			(p) => p.id !== polity.id && militaryPower(world, p.id) > militaryPower(world, polity.id) * 1.3
		);
		const scores: { action: string; score: number }[] = [
			{
				action: "hoard",
				// Granary inspectors make hoarding in a lean month a losing game.
				score:
					t.greed * 0.7 +
					(home.monthsOfFood < 1.4 ? 0.35 : 0) +
					t.caution * 0.25 -
					t.compassion * 0.5 -
					(hasLaw(polity, "anti_hoarding") ? 0.3 : 0)
			},
			{
				action: "release",
				score:
					t.compassion * 0.75 +
					t.ambition * 0.45 +
					(home.monthsOfFood < 1.5 ? 0.5 : 0) -
					t.greed * 0.35 +
					(hasLaw(polity, "anti_hoarding") ? 0.2 : 0)
			},
			{
				action: "fund_militia",
				score: t.ambition * 0.55 + t.caution * 0.5 + (atWar ? 0.55 : rivalStronger ? 0.35 : 0) - t.compassion * 0.2
			},
			{
				action: "speculate",
				score:
					t.greed * 0.65 +
					person.skills.trade * 0.55 +
					(home.flow.foodImported + home.flow.foodExported > home.population ? 0.25 : 0) -
					t.caution * 0.3
			},
			{
				action: "build",
				score: person.skills.admin * 0.55 + t.ambition * 0.4 + (polity.treasury > 5000 ? 0.25 : 0)
			}
		];
		scores.sort((a, b) => b.score - a.score);
		const best = scores[0];
		if (!best || best.score < 0.45) {
			person.lastDecision = "Watched the markets and kept counsel.";
			continue;
		}
		const locals = world.people.filter((p) => p.alive && p.settlementId === home.id && p.id !== person.id);
		switch (best.action) {
			case "hoard": {
				const qty = Math.min(home.food * 0.08, 60 + person.wealth * 0.02);
				if (qty > 1) {
					home.food -= qty;
					person.estate.granary += qty;
					refreshDerived(home);
					person.popularity = clamp(person.popularity - 0.05, 0, 1);
					person.lastDecision = `Bought up ${fmt(qty)} units of grain for the estate granary while ${home.name} holds ${home.monthsOfFood.toFixed(1)} months.`;
					for (const local of locals.slice(0, 2)) adjustRelationship(world, person.id, local.id, -0.04);
				} else {
					person.lastDecision = "Would hoard grain, but the granaries are bare.";
				}
				break;
			}
			case "release": {
				const need = Math.max(0, home.population * MONTHLY_NEED * 1.6 - home.food);
				const qty = Math.min(person.estate.granary, need);
				if (qty > 1) {
					person.estate.granary -= qty;
					home.food += qty;
					refreshDerived(home);
					person.popularity = clamp(person.popularity + 0.08, 0, 1);
					person.lastDecision = `Opened the estate granary: ${fmt(qty)} units given to ${home.name}.`;
					for (const local of locals.slice(0, 3)) adjustRelationship(world, person.id, local.id, 0.05);
				} else {
					person.lastDecision = "Offered grain, but the estate granary is empty.";
				}
				break;
			}
			case "fund_militia": {
				const spend = Math.min(person.wealth * 0.25, 500);
				if (spend > 20) {
					person.wealth -= spend;
					person.estate.loyalMilitia += Math.round(spend / 6);
					home.militia += Math.round(spend / 6);
					person.lastDecision = `Spent ${fmt(spend)} coin raising ${Math.round(spend / 6)} loyal spears.`;
				} else {
					person.lastDecision = "Considered levies, but the coffers are thin.";
				}
				break;
			}
			case "speculate": {
				const volume = home.flow.foodImported + home.flow.foodExported;
				const gain = Math.max(-120, volume * 0.004 * (0.6 + rng.next()) - 60);
				person.wealth = Math.max(0, person.wealth + gain);
				person.lastDecision =
					gain >= 0
						? `Cornered the grain routes through ${home.name} and cleared ${fmt(gain)} coin.`
						: `Backed the wrong grain caravan and lost ${fmt(-gain)} coin.`;
				break;
			}
			case "build": {
				const spend = Math.min(person.wealth * 0.2, 420);
				if (spend > 20) {
					person.wealth -= spend;
					if (isAtWar(world, home.polityId) || (rivalStronger && rng.chance(0.5))) {
						home.fortification = clamp(home.fortification + 0.015, 0, 0.95);
						person.lastDecision = `Paid for walls and watches at ${home.name} (${fmt(spend)} coin).`;
					} else {
						home.infrastructure = clamp(home.infrastructure + 0.015, 0.05, 1);
						person.lastDecision = `Paid for roads, wharves and granaries at ${home.name} (${fmt(spend)} coin).`;
					}
					person.popularity = clamp(person.popularity + 0.02, 0, 1);
				} else {
					person.lastDecision = "Surveyed works at home; none were funded.";
				}
				break;
			}
		}
	}

	// Council succession with hysteresis: a challenger must clearly beat the
	// incumbent, so power changes are events, not noise.
	for (const polity of world.polities) {
		const candidates = polityPeople(world, polity.id).filter((p) => p.isOligarch);
		if (candidates.length === 0) continue;
		candidates.sort((a, b) => b.influence - a.influence);
		const top = candidates[0];
		const ruler = polity.rulerId ? personById(world, polity.rulerId) : undefined;
		if (!ruler || !ruler.alive) {
			polity.rulerId = top.id;
			if (ruler && ruler.id !== top.id) {
				addEvent(
					world,
					"oligarch",
					`${top.name} takes the council seal of ${polity.name}`,
					`${ruler.name} ${ruler.alive ? "has been displaced" : "is gone"}. The council now answers to ${top.name} of ${settlementById(world, top.settlementId)?.name ?? "the capital"}.`,
					{ polityId: polity.id, personId: top.id, settlementId: top.settlementId }
				);
			}
		} else if (top.id !== ruler.id && top.influence > ruler.influence * 1.12) {
			polity.rulerId = top.id;
			polity.legitimacy = clamp(polity.legitimacy - 0.06, 0, 1);
			addEvent(
				world,
				"oligarch",
				`${top.name} outbids ${ruler.name} for ${polity.name}`,
				`Land, coin and loyal spears have changed hands at council. ${top.name} now sets the edicts of ${polity.name}.`,
				{ polityId: polity.id, personId: top.id, settlementId: top.settlementId }
			);
		}
	}
}

interface DecisionTraits {
	greed: number;
	compassion: number;
	ambition: number;
	caution: number;
}

/**
 * Whose preferences decide a law, on top of the existing offices:
 * a president decides alone (full personal traits), a minister decides
 * with their ministry head averaging in, and parliament dilutes every
 * preference toward the median member — which is why bills need more.
 */
function decisionTraits(world: World, polity: Polity, channel: LawChannel, ministry?: LawMinistry): DecisionTraits {
	const ruler = polity.rulerId ? personById(world, polity.rulerId) : undefined;
	const base: DecisionTraits = ruler
		? {
				greed: ruler.traits.greed,
				compassion: ruler.traits.compassion,
				ambition: ruler.traits.ambition,
				caution: ruler.traits.caution
			}
		: { greed: 0.5, compassion: 0.5, ambition: 0.5, caution: 0.5 };
	if (channel === "president") return base;
	if (channel === "parliament") {
		const damp = (v: number) => v * 0.45 + 0.275;
		return {
			greed: damp(base.greed),
			compassion: damp(base.compassion),
			ambition: damp(base.ambition),
			caution: damp(base.caution)
		};
	}
	if (!ministry) return base;
	const minister = findMinister(world, polity, ministry);
	if (!minister) return base;
	const avg = (a: number, b: number) => (a + b) / 2;
	return {
		greed: avg(base.greed, minister.traits.greed),
		compassion: avg(base.compassion, minister.traits.compassion),
		ambition: avg(base.ambition, minister.traits.ambition),
		caution: avg(base.caution, minister.traits.caution)
	};
}

/** Legislative tempo per channel: decrees are fast, bills are slow. */
const CHANNEL_TEMPO: Record<LawChannel, { cooldown: number; enact: number; repeal: number }> = {
	president: { cooldown: 30, enact: 0.65, repeal: 0.25 },
	ministry: { cooldown: 60, enact: 0.72, repeal: 0.3 },
	parliament: { cooldown: 90, enact: 0.72, repeal: 0.34 }
};

/**
 * The legislative automation: at most one law changes per polity per
 * month, through the channel that already empowers its sponsor — a
 * presidential decree, a minister within their remit, or a parliament
 * vote. Enactment needs the channel's threshold; repeal happens only
 * when support falls well below it, so law is durable but not eternal.
 */
function councilLaws(world: World): void {
	for (const polity of world.polities) {
		const settlements = politySettlements(world, polity.id);
		const popTotal = settlements.reduce((sum, s) => sum + s.population, 0);
		if (popTotal <= 0) continue;
		const weighted = (pick: (s: Settlement) => number) =>
			settlements.reduce((sum, s) => sum + pick(s) * s.population, 0) / popTotal;
		const ruler = polity.rulerId ? personById(world, polity.rulerId) : undefined;
		const ownPower = militaryPower(world, polity.id);
		const common: Omit<LawContext, "greed" | "compassion" | "ambition" | "caution"> = {
			avgMonths: weighted((s) => s.monthsOfFood),
			avgUnrest: weighted((s) => s.unrest),
			avgEducation: weighted((s) => s.education),
			avgBurden: weighted((s) => wasteBurden(s)),
			avgInfra: weighted((s) => s.infrastructure),
			avgFoodSecurity: weighted((s) => s.foodSecurity),
			treasury: polity.treasury,
			popTotal,
			atWar: isAtWar(world, polity.id),
			threatened: settlements.some((s) =>
				world.wars.some((w) => w.status === "active" && w.targetSettlementId === s.id)
			),
			rivalStronger: world.polities.some((p) => p.id !== polity.id && militaryPower(world, p.id) > ownPower * 1.3),
			epidemicActive: settlements.some((s) => s.disaster?.kind === "epidemic"),
			wildfires: world.history.filter(
				(e) =>
					e.category === "environment" &&
					e.tick > world.tick - 360 &&
					/wildfire/i.test(e.title) &&
					e.settlementId !== undefined &&
					settlements.some((s) => s.id === e.settlementId)
			).length,
			deathShare: settlements.reduce((sum, s) => sum + s.flow.deaths, 0) / popTotal,
			hasNews: world.companies.some((c) => c.kind === "news" && c.polityId === polity.id && !c.dissolved),
			tradedRecently: world.lastTrades.some((t) => settlementById(world, t.fromId)?.polityId === polity.id),
			printing: techLevel(polity, "printing"),
			manufacturing: techLevel(polity, "manufacturing"),
			metallurgy: techLevel(polity, "metallurgy")
		};

		// Score every law through its own decision-maker's preferences.
		const scored = LAW_ORDER.map((id) => {
			const def = LAW_DEFS[id];
			const ctx: LawContext = { ...common, ...decisionTraits(world, polity, def.channel, def.ministry) };
			return { def, ctx, score: def.score(ctx) };
		});

		const enactThreshold = (channel: LawChannel) => {
			let t = CHANNEL_TEMPO[channel].enact;
			// A parliament under a legitimacy slump gridlocks.
			if (channel === "parliament" && polity.legitimacy < 0.4) t += 0.1;
			return t;
		};

		let bestEnact: (typeof scored)[number] | undefined;
		let worstRepeal: (typeof scored)[number] | undefined;
		for (const entry of scored) {
			if (polity.laws.includes(entry.def.id)) {
				if (
					entry.score < CHANNEL_TEMPO[entry.def.channel].repeal &&
					(!worstRepeal || entry.score < worstRepeal.score)
				) {
					worstRepeal = entry;
				}
			} else if (entry.score >= enactThreshold(entry.def.channel) && (!bestEnact || entry.score > bestEnact.score)) {
				bestEnact = entry;
			}
		}

		const applyChange = (entry: (typeof scored)[number], enacting: boolean) => {
			const { def } = entry;
			const label = MINISTRY_LABELS[def.ministry ?? "economy"];
			const minister =
				enacting && def.channel === "ministry" && def.ministry ? findMinister(world, polity, def.ministry) : undefined;
			const decider =
				def.channel === "president"
					? `President ${ruler?.name ?? polity.name}`
					: def.channel === "ministry"
						? `${label} Minister ${minister?.name ?? "of " + polity.name}`
						: `Parliament of ${polity.name}`;
			if (enacting) {
				polity.laws.push(def.id);
				polity.legitimacy = clamp(
					polity.legitimacy + (def.channel === "parliament" ? 0.025 : def.channel === "ministry" ? 0.005 : -0.02),
					0,
					1
				);
				polity.lawReason = `${decider} brought in the ${def.name}: ${def.reason(entry.ctx)}.`;
				addEvent(world, "politics", `${decider} enacts the ${def.name}`, `${def.reason(entry.ctx)}. ${def.blurb}`, {
					polityId: polity.id,
					personId: ruler?.id
				});
			} else {
				polity.laws = polity.laws.filter((id) => id !== def.id);
				polity.legitimacy = clamp(
					polity.legitimacy + (def.channel === "parliament" ? 0.01 : def.channel === "president" ? -0.01 : 0),
					0,
					1
				);
				polity.lawReason = `${decider} repealed the ${def.name}: conditions no longer justify it.`;
				addEvent(
					world,
					"politics",
					`${decider} repeals the ${def.name}`,
					`The ${def.name} has outlived its case in ${polity.name}.`,
					{ polityId: polity.id, personId: ruler?.id }
				);
			}
			polity.lastLawTick = world.tick;
		};

		// One change a month, respecting the channel's legislative tempo.
		// Enactment wins over repeal when both press.
		if (bestEnact && world.tick - polity.lastLawTick >= CHANNEL_TEMPO[bestEnact.def.channel].cooldown) {
			applyChange(bestEnact, true);
		} else if (worstRepeal && world.tick - polity.lastLawTick >= CHANNEL_TEMPO[worstRepeal.def.channel].cooldown) {
			applyChange(worstRepeal, false);
		}
	}
}

function applyEdicts(world: World): void {
	for (const polity of world.polities) {
		const settlements = politySettlements(world, polity.id);
		const popTotal = settlements.reduce((sum, s) => sum + s.population, 0);
		const avgMonths =
			popTotal > 0 ? settlements.reduce((sum, s) => sum + s.monthsOfFood * s.population, 0) / popTotal : 0;
		const avgUnrest = popTotal > 0 ? settlements.reduce((sum, s) => sum + s.unrest * s.population, 0) / popTotal : 0;
		const ruler = polity.rulerId ? personById(world, polity.rulerId) : undefined;
		const ambition = ruler?.traits.ambition ?? 0.5;
		const greed = ruler?.traits.greed ?? 0.5;
		const compassion = ruler?.traits.compassion ?? 0.5;
		const caution = ruler?.traits.caution ?? 0.5;
		const atWar = isAtWar(world, polity.id);
		const threatened = settlements.some((s) =>
			world.wars.some((w) => w.status === "active" && w.targetSettlementId === s.id)
		);

		const scores: Record<Edict, { score: number; reason: string }> = {
			balanced: { score: 0.3, reason: "The granaries and treasury are in balance." },
			release_grain: {
				score: (avgMonths < 1.4 ? 0.8 : 0) + (avgUnrest > 0.5 ? 0.5 : 0) + compassion * 0.3 - greed * 0.15,
				reason: `Granaries hold ${avgMonths.toFixed(1)} months and unrest is ${Math.round(avgUnrest * 100)}%.`
			},
			raise_taxes: {
				score:
					(polity.treasury < 2000 ? 0.5 : 0) + (avgMonths > 2 ? 0.3 : 0) + greed * 0.4 + (avgUnrest < 0.3 ? 0.2 : 0),
				reason: `The treasury stands at ${fmt(polity.treasury)} coin.`
			},
			cut_taxes: {
				score: (avgUnrest > 0.55 ? 0.75 : 0) + (avgMonths < 1 ? 0.3 : 0) + compassion * 0.25,
				reason: `Unrest is ${Math.round(avgUnrest * 100)}% across ${polity.name}.`
			},
			levy_militia: {
				score: (atWar ? 0.85 : 0) + ambition * 0.25 + caution * 0.2,
				reason: atWar ? "The polity is at war." : "The council wants spears ready."
			},
			fortify: {
				score: (threatened ? 0.8 : 0) + caution * 0.3,
				reason: "Enemy armies are on the border."
			},
			invest: {
				score: (polity.treasury > 6000 ? 0.55 : 0) + (avgMonths > 2 ? 0.3 : 0) + ambition * 0.2,
				reason: `Surplus coin: ${fmt(polity.treasury)}.`
			},
			amnesty: {
				score:
					(avgUnrest > 0.5 ? 0.8 : avgUnrest > 0.3 ? 0.3 : 0) +
					(atWar ? 0.15 : 0) +
					(polity.treasury > 1000 ? 0.1 : -0.15) +
					compassion * 0.3 -
					greed * 0.1,
				reason: `Unrest is ${Math.round(avgUnrest * 100)}% across ${polity.name}; a month of amnesty cools the towns.`
			}
		};

		const ranked = (Object.keys(scores) as Edict[]).sort((x, y) => scores[y].score - scores[x].score);
		const best = ranked[0];
		// Hysteresis: keep last month's edict unless another clearly wins.
		const chosen = scores[best].score > scores[polity.edict].score + 0.25 ? best : polity.edict;
		const changed = chosen !== polity.edict;
		polity.edict = chosen;
		polity.edictReason = scores[chosen].reason;

		switch (chosen) {
			case "release_grain": {
				let remaining = polity.grainReserve;
				for (const s of settlements) {
					const deficit = Math.max(0, s.population * MONTHLY_NEED * 1.6 - s.food);
					const give = Math.min(remaining, deficit);
					if (give > 0) {
						s.food += give;
						remaining -= give;
						refreshDerived(s);
					}
				}
				polity.grainReserve = remaining;
				polity.legitimacy = clamp(polity.legitimacy + 0.03, 0, 1);
				if (ruler) ruler.popularity = clamp(ruler.popularity + 0.04, 0, 1);
				break;
			}
			case "raise_taxes":
				polity.taxRate = clamp(polity.taxRate + 0.02, 0.04, 0.3);
				polity.legitimacy = clamp(polity.legitimacy - 0.02, 0, 1);
				break;
			case "cut_taxes":
				polity.taxRate = clamp(polity.taxRate - 0.02, 0.04, 0.3);
				polity.legitimacy = clamp(polity.legitimacy + 0.03, 0, 1);
				break;
			case "levy_militia": {
				const cost = popTotal * 0.5;
				if (polity.treasury > cost) {
					polity.treasury -= cost;
					// Conscription doubles the levy the same coin buys.
					const levyFactor = hasLaw(polity, "conscription") ? 2 : 1;
					for (const s of settlements) s.militia += Math.round(s.population * 0.004 * levyFactor);
				}
				break;
			}
			case "fortify": {
				if (polity.treasury > 600) {
					polity.treasury -= 600;
					const siegeGain = 1 + techLevel(polity, "siege_engineering") * 0.7;
					for (const s of settlements) {
						s.fortification = clamp(s.fortification + 0.012 * siegeGain, 0, 0.95);
						s.infrastructure = clamp(s.infrastructure + 0.004, 0, 1);
					}
				}
				break;
			}
			case "invest": {
				if (polity.treasury > 500) {
					polity.treasury -= 500;
					for (const s of settlements) s.infrastructure = clamp(s.infrastructure + 0.012, 0, 1);
				}
				break;
			}
			case "amnesty": {
				// Forgiveness has a price: the fines and gaol fees the council
				// forgoes, paid out to open doors and quiet the towns.
				if (polity.treasury > 120) {
					polity.treasury -= 120;
					for (const s of settlements) {
						s.unrest = clamp(s.unrest - 0.1, 0, 1);
						s.stability = clamp(s.stability + 0.02, 0, 1);
					}
					if (ruler) ruler.popularity = clamp(ruler.popularity + 0.03, 0, 1);
				}
				break;
			}
			case "balanced":
				polity.legitimacy = clamp(polity.legitimacy + (0.6 - polity.legitimacy) * 0.02, 0, 1);
				break;
		}

		if (changed && chosen !== "balanced") {
			const titles: Record<Edict, string> = {
				balanced: "Balanced council",
				release_grain: `${polity.name} opens the reserve granaries`,
				raise_taxes: `${polity.name} raises taxes`,
				cut_taxes: `${polity.name} cuts taxes`,
				levy_militia: `${polity.name} levies the militia`,
				fortify: `${polity.name} fortifies its towns`,
				invest: `${polity.name} invests in roads and markets`,
				amnesty: `${polity.name} proclaims an amnesty`
			};
			addEvent(
				world,
				"politics",
				titles[chosen],
				`${scores[chosen].reason} Edict: ${capitalise(chosen.replace("_", " "))}.`,
				{
					polityId: polity.id,
					personId: ruler?.id
				}
			);
		}
	}
}

function migration(world: World, rng: SeededRng): void {
	const moves = new Map<string, number>(); // "from|to" -> notable count
	for (const person of world.people) {
		if (!person.alive || person.age < 16) continue;
		const options = explainPersonDecision(world, person);
		const home = settlementById(world, person.settlementId);
		if (!home || options.length === 0) continue;
		const best = options[0];
		const homeScore = options.find((o) => o.settlementId === home.id);
		if (!homeScore || best.settlementId === home.id) continue;
		// Border permits raise the bar for crossing into a polity that
		// demands papers: only a clearly better prospect clears it.
		const destPolity = world.polities.find((p) => p.id === settlementById(world, best.settlementId)?.polityId);
		const permitFactor =
			destPolity && destPolity.id !== home.polityId && hasLaw(destPolity, "border_permits") ? 1.6 : 1;
		const threshold = (0.12 + person.traits.caution * 0.12) * permitFactor;
		if (best.total - homeScore.total < threshold) continue;
		if (!rng.chance(0.4)) continue;
		const dest = settlementById(world, best.settlementId);
		if (!dest) continue;
		const key = `${home.id}|${dest.id}`;
		moves.set(key, (moves.get(key) ?? 0) + 1);
		person.settlementId = dest.id;
		person.lastDecision = `Left ${home.name} for ${dest.name}: believed grain price ${best.beliefPrice.toFixed(1)} vs ${homeScore.beliefPrice.toFixed(1)} at home, safety ${Math.round(best.safety * 100)}% vs ${Math.round(homeScore.safety * 100)}%.`;
		person.lastGoal = `Settle in ${dest.name}`;
		// Origin beliefs are now hearsay.
		const belief = person.beliefs[home.id];
		if (belief) belief.confidence = Math.min(belief.confidence, 0.4);
		if (home.polityId !== dest.polityId) {
			const ruler = world.polities.find((p) => p.id === dest.polityId)?.rulerId;
			if (ruler) adjustRelationship(world, person.id, ruler, -0.03);
		}
	}

	for (const [key, count] of moves) {
		const [fromId, toId] = key.split("|");
		const from = settlementById(world, fromId);
		const to = settlementById(world, toId);
		if (!from || !to || from.population <= 0) continue;
		// Each notable drags a household cohort with them.
		const localsAlive = Math.max(1, world.people.filter((p) => p.alive && p.settlementId === fromId).length);
		const desired = (from.population / localsAlive) * count * 1.6;
		const transfer = Math.min(desired, from.population * 0.04);
		if (transfer < 1) continue;
		from.population -= transfer;
		to.population += transfer;
		from.flow.netMigration -= transfer;
		to.flow.netMigration += transfer;
		refreshDerived(from);
		refreshDerived(to);
		if (transfer > from.population * 0.02) {
			addEvent(
				world,
				"migration",
				`Households leave ${from.name} for ${to.name}`,
				`${fmt(transfer)} people follow the grain price and the rumours of safety. ${from.name} holds ${from.monthsOfFood.toFixed(1)} months; ${to.name} is believed cheaper.`,
				{ settlementId: to.id, polityId: to.polityId }
			);
		}
	}
}

function needsAndHealth(world: World, rng: SeededRng): void {
	for (const person of world.people) {
		if (!person.alive) continue;
		person.needs = computeNeeds(world, person);
		const n = person.needs;
		const avg = (n.food + n.safety + n.income + n.status) / 4;
		// Health literacy: schooled people boil water, dress wounds and
		// follow the priest's leechcraft advice — and recover faster.
		person.health = clamp(person.health + (avg - 0.55) * 0.07 * (0.8 + person.education * 0.45), 0.03, 1);
		const options = explainPersonDecision(world, person);
		person.lastGoal = goalFor(world, person, options[0]);
		if (person.health < 0.18 && rng.chance(0.03)) {
			killNotable(world, person, "worn down by hunger and fear");
		}
	}
}

function stability(world: World): void {
	for (const s of world.settlements) {
		const polity = world.polities.find((p) => p.id === s.polityId) as Polity;
		refreshDerived(s);
		const atWar = isAtWar(world, s.polityId);
		// Land concentration: oligarch estates at home breed quiet resentment
		// even in fat years, so stability is never quite free.
		const landConcentration = world.people
			.filter((p) => p.alive && p.isOligarch && p.estate && p.settlementId === s.id)
			.reduce((sum, p) => sum + (p.estate?.land ?? 0), 0);
		const target = clamp(
			0.4 +
				s.foodSecurity * 0.45 -
				s.unrest * 0.42 -
				(atWar ? 0.1 : 0) -
				polity.taxRate * 0.22 +
				s.infrastructure * 0.12,
			0,
			1
		);
		s.stability += (target - s.stability) * 0.18;
		// Statute pressure on unrest: land reform halves the estate
		// grievance, the labor code and bread-price caps buy quiet,
		// requisition, conscription camps and the censor's office breed
		// their own resentment.
		const lawUnrest =
			(hasLaw(polity, "labor_code") ? -0.04 : 0) +
			(hasLaw(polity, "price_controls") && s.foodSecurity < 0.6 ? -0.05 : 0) +
			(hasLaw(polity, "grain_requisition") ? 0.05 : 0) +
			(hasLaw(polity, "conscription") && atWar ? 0.04 : 0) +
			(hasLaw(polity, "press_licensing") && techLevel(polity, "printing") > 0.3 ? 0.03 : 0) +
			(hasLaw(polity, "public_works") ? 0.02 : 0) +
			(hasLaw(polity, "poor_relief") ? -0.05 : 0) +
			(hasLaw(polity, "road_tolls") ? 0.01 : 0);
		const unrestTarget = clamp(
			(1 - s.foodSecurity) * 0.75 +
				landConcentration * (hasLaw(polity, "land_reform") ? 0.22 : 0.45) +
				Math.max(0, polity.taxRate - 0.15) * 1.1 +
				(atWar ? 0.16 : 0) +
				(s.disaster?.severity ?? 0) * 0.3 -
				s.infrastructure * 0.15 +
				clamp(wasteBurden(s) - 1.5, 0, 4) * 0.07 +
				lawUnrest,
			0,
			1
		);
		s.unrest += (unrestTarget - s.unrest) * 0.25;

		if (s.unrest > 0.78 && world.tick - s.lastRevoltTick > 180 && s.population > 300) {
			s.lastRevoltTick = world.tick;
			s.stability = clamp(s.stability - 0.25, 0, 1);
			polity.taxRate = clamp(polity.taxRate - 0.04, 0.04, 0.3);
			polity.legitimacy = clamp(polity.legitimacy - 0.08, 0, 1);
			const ruler = polity.rulerId ? personById(world, polity.rulerId) : undefined;
			if (ruler) {
				ruler.popularity = clamp(ruler.popularity - 0.15, 0, 1);
				// The crowd seizes whatever the ruler hoarded at home.
				if (ruler.settlementId === s.id && ruler.estate && ruler.estate.granary > 0) {
					const seized = ruler.estate.granary * 0.6;
					ruler.estate.granary -= seized;
					s.food += seized;
					refreshDerived(s);
				}
				for (const local of world.people.filter((p) => p.alive && p.settlementId === s.id && p.id !== ruler.id)) {
					adjustRelationship(world, ruler.id, local.id, -0.08);
				}
			}
			addEvent(
				world,
				"politics",
				`Unrest breaks out in ${s.name}`,
				`Granaries hold ${s.monthsOfFood.toFixed(1)} months and patience has run out. The council of ${polity.name} cuts taxes and blames the weather.`,
				{ settlementId: s.id, polityId: s.polityId, personId: ruler?.id }
			);
		}
	}
}

/**
 * Research: each council picks a focus by scoring what the polity needs
 * most (hunger, war, epidemics, unruly opinion), bent by the ruler's
 * traits, with hysteresis so programmes survive longer than a month.
 * Scribes and priests generate the points; a healthy treasury and the
 * "invest" edict fund more. Completion is an event; progress pays partial
 * dividends immediately through techLevel() everywhere it is read.
 */
function runResearch(world: World, rng: SeededRng): void {
	for (const polity of world.polities) {
		const settlements = politySettlements(world, polity.id);
		if (settlements.length === 0) continue;
		const people = polityPeople(world, polity.id);
		const popTotal = settlements.reduce((sum, s) => sum + s.population, 0);
		if (popTotal <= 0) continue;
		for (const s of settlements) refreshDerived(s);
		const avgMonths = settlements.reduce((sum, s) => sum + s.monthsOfFood * s.population, 0) / popTotal;
		const avgInfra = settlements.reduce((sum, s) => sum + s.infrastructure * s.population, 0) / popTotal;
		const avgUnrest = settlements.reduce((sum, s) => sum + s.unrest * s.population, 0) / popTotal;
		const avgFort = settlements.reduce((sum, s) => sum + s.fortification * s.population, 0) / popTotal;
		const goodsPerCapita = settlements.reduce((sum, s) => sum + s.goods, 0) / popTotal;
		const avgBurden = settlements.reduce((sum, s) => sum + wasteBurden(s) * s.population, 0) / popTotal;
		const avgOreLeft = settlements.reduce((sum, s) => sum + s.endowmentLeft.ore, 0) / settlements.length;
		const deathShare = settlements.reduce((sum, s) => sum + s.lastFlow.deaths, 0) / popTotal;
		const ruler = polity.rulerId ? personById(world, polity.rulerId) : undefined;
		const ambition = ruler?.traits.ambition ?? 0.5;
		const greed = ruler?.traits.greed ?? 0.5;
		const compassion = ruler?.traits.compassion ?? 0.5;
		const caution = ruler?.traits.caution ?? 0.5;
		const atWar = isAtWar(world, polity.id);
		const threatened = settlements.some((s) =>
			world.wars.some((w) => w.status === "active" && w.targetSettlementId === s.id)
		);
		const ownPower = militaryPower(world, polity.id);
		const rivalStronger = world.polities.some((p) => p.id !== polity.id && militaryPower(world, p.id) > ownPower * 1.3);
		const disasterKinds = settlements.map((s) => s.disaster?.kind).filter((k): k is DisasterKind => !!k);
		const farmers = people.filter((p) => p.role === "farmer");
		const farmerSkill =
			farmers.length > 0 ? farmers.reduce((sum, p) => sum + p.skills.farming, 0) / farmers.length : 0.3;
		const oreAvg = settlements.reduce((sum, s) => sum + s.endowment.ore, 0) / settlements.length;
		const hasNews = world.companies.some((c) => c.kind === "news" && c.polityId === polity.id && !c.dissolved);
		const hasBank = world.companies.some((c) => c.kind === "bank" && c.polityId === polity.id && !c.dissolved);
		const hasManufactory = world.companies.some(
			(c) => c.kind === "manufacturing" && c.polityId === polity.id && !c.dissolved
		);
		const tradedRecently = world.lastTrades.some((t) => {
			const from = settlementById(world, t.fromId);
			return from?.polityId === polity.id;
		});

		const scores: Record<TechId, { score: number; reason: string }> = {
			agronomy: {
				score: 0.25 + (avgMonths < 1.6 ? 0.75 : avgMonths < 2.2 ? 0.3 : 0) + compassion * 0.2 + farmerSkill * 0.3,
				reason: `Granaries hold ${avgMonths.toFixed(1)} months; better fields feed everyone`
			},
			irrigation: {
				score:
					0.15 +
					(disasterKinds.some((k) => k === "drought" || k === "flood") ? 0.7 : 0) +
					(settlements.some((s) => s.water < 0.7) ? 0.4 : 0) +
					caution * 0.25,
				reason: "Dry channels and flooded fields argue for waterworks"
			},
			metallurgy: {
				score:
					0.4 +
					(atWar ? 0.8 : threatened ? 0.5 : rivalStronger ? 0.45 : 0) +
					greed * 0.25 +
					(oreAvg > 0.55 ? 0.45 : oreAvg > 0.35 ? 0.2 : 0) +
					(goodsPerCapita < 0.08 ? 0.3 : 0) +
					ambition * 0.2,
				reason: atWar
					? "The war demands real weapons"
					: oreAvg > 0.55
						? "Ore in the hills asks for furnaces before the veins run out"
						: "Bronze and iron for tools and spearheads"
			},
			manufacturing: {
				score:
					0.35 +
					(goodsPerCapita < 0.08 ? 0.5 : goodsPerCapita < 0.15 ? 0.25 : 0) +
					(polity.treasury < 4000 ? 0.3 : 0) +
					ambition * 0.25 +
					greed * 0.2 +
					(oreAvg > 0.6 ? 0.35 : 0) +
					(techLevel(polity, "metallurgy") >= 0.5 ? 0.35 : 0),
				reason:
					techLevel(polity, "metallurgy") >= 0.5
						? "Furnaces are lit; organised workshops will multiply their worth"
						: "Workshops could turn the marches' materials into coin"
			},
			tactics: {
				score:
					0.25 +
					(atWar ? 0.9 : rivalStronger ? 0.55 : threatened ? 0.35 : 0) +
					ambition * 0.35 +
					(techLevel(polity, "metallurgy") >= 0.5 ? 0.2 : 0),
				reason: atWar ? "Drilled companies waste fewer lives" : "The council wants spears that manoeuvre"
			},
			engineering: {
				score:
					0.25 +
					(threatened ? 0.85 : atWar ? 0.45 : rivalStronger ? 0.3 : 0) +
					(avgFort < 0.45 ? 0.4 : 0) +
					caution * 0.3,
				reason: threatened ? "Enemy armies are on the border; walls must hold" : "Surveys and stronger walls"
			},
			medicine: {
				score:
					0.15 + (disasterKinds.includes("epidemic") ? 0.8 : 0) + (deathShare > 0.004 ? 0.4 : 0) + compassion * 0.3,
				reason: disasterKinds.includes("epidemic")
					? "The sickness ward needs healers who know their craft"
					: "Too many funerals for a fed polity"
			},
			logistics: {
				score: 0.2 + (tradedRecently ? 0.3 : 0) + (avgInfra < 0.45 ? 0.3 : 0) + greed * 0.15,
				reason: "Caravans lose too much on bad roads; organise the routes"
			},
			printing: {
				score: 0.1 + (hasNews ? 0.45 : 0.15) + (ambition > 0.6 ? 0.3 : 0) + (avgUnrest > 0.45 ? 0.35 : 0),
				reason: hasNews
					? "The papers want presses; opinion wants shaping"
					: "Sheets and pamphlets could carry the council's voice"
			},
			sanitation: {
				score:
					0.12 +
					(avgBurden > 2 ? 0.55 : avgBurden > 1.2 ? 0.3 : 0) +
					(disasterKinds.includes("epidemic") ? 0.5 : 0) +
					compassion * 0.25 +
					(avgUnrest > 0.4 ? 0.2 : 0),
				reason:
					avgBurden > 2
						? `Refuse stands ${avgBurden.toFixed(1)} units per head; the wells sour`
						: "Drains, carts and clean wells before the sickness comes"
			},
			reclamation: {
				score:
					0.1 +
					(avgBurden > 1.5 ? 0.4 : 0) +
					(techLevel(polity, "manufacturing") > 0.3 ? 0.3 : 0) +
					(avgOreLeft < 0.6 ? 0.4 : 0) +
					greed * 0.22,
				reason:
					avgOreLeft < 0.6
						? "The veins thin; the town's own piles are the new ore field"
						: "Sorting yards could turn slag and scrap back into stock"
			},
			steelworking: {
				score:
					0.3 +
					(atWar ? 0.65 : rivalStronger ? 0.4 : threatened ? 0.3 : 0) +
					(goodsPerCapita < 0.08 ? 0.3 : 0) +
					greed * 0.3 +
					ambition * 0.2,
				reason: atWar
					? "The war needs blades that hold an edge"
					: "Crucible steel would make every workshop's iron worth twice"
			},
			siege_engineering: {
				score:
					0.2 +
					(threatened ? 0.7 : atWar ? 0.45 : rivalStronger ? 0.3 : 0) +
					(avgFort < 0.4 ? 0.35 : 0) +
					caution * 0.25 +
					ambition * 0.15,
				reason: threatened
					? "Enemy siegecraft must be met with counter-mines and towers"
					: "Better walls — and the knowledge to breach a rival's"
			},
			accountancy: {
				score:
					0.3 +
					(hasBank ? 0.5 : 0) +
					(hasNews || hasManufactory ? 0.3 : 0) +
					(tradedRecently ? 0.3 : 0) +
					greed * 0.35 +
					(polity.treasury < 3000 ? 0.25 : 0),
				reason: hasBank
					? "The bank's clerks beg for double-entry books; credit would widen"
					: "Ledgers that balance would steady every tax roll and tithe"
			}
		};

		const available = TECH_ORDER.filter((tech) => {
			if (techLevel(polity, tech) >= 1) return false;
			const requires = TECH_DEFS[tech].requires;
			// A prerequisite at 60% is mastered well enough to build on —
			// furnaces half-learned can still feed a workshop programme.
			return !requires || techLevel(polity, requires) >= 0.6;
		});
		if (available.length === 0) {
			polity.researchReason = "Every known art is mastered; the scribes copy ledgers.";
			continue;
		}
		const best = available.reduce((acc, tech) => (scores[tech].score > scores[acc].score ? tech : acc), available[0]);
		const current = polity.researchFocus;
		// Hysteresis 0.2: programmes mostly persist, but a clearly better
		// claim (a war, an arms race) can redirect the scribes.
		const chosen = available.includes(current) && !(scores[best].score > scores[current].score + 0.2) ? current : best;

		// Educated scribes research; uneducated ones copy slowly and wrong.
		const scribeAdmin = people
			.filter((p) => p.role === "scribe")
			.reduce((sum, p) => sum + p.skills.admin * (0.55 + p.education * 0.9), 0);
		const priestAdmin = people
			.filter((p) => p.role === "priest")
			.reduce((sum, p) => sum + p.skills.admin * (0.55 + p.education * 0.9), 0);
		let base = 1.1 + scribeAdmin * 1.05 + priestAdmin * 0.3 + avgInfra * 1.3 + popTotal / 30000;
		if (polity.edict === "invest") base *= 1.5;
		// Statute knowledge policy: a chartered university quickens the
		// scribes by a third, licensed presses slow the work, an
		// established clergy puts a second bench behind the scribes.
		if (hasLaw(polity, "university_charter")) base *= 1.35;
		if (hasLaw(polity, "press_licensing")) base *= 0.85;
		if (hasLaw(polity, "clergy_establishment")) base += priestAdmin * 0.35;
		let funded = false;
		if (polity.treasury > 4000) {
			polity.treasury -= Math.min(300, polity.treasury * 0.02);
			base *= 1.6;
			funded = true;
		}
		// Tuned by long-run probes: at 1x, every polity mastered nearly
		// every art within ten years; 0.55x leaves a real technological race.
		const points = base * 0.55 * rng.range(0.85, 1.15);
		const cost = TECH_DEFS[chosen].cost;
		const before = polity.research[chosen] ?? 0;
		polity.research[chosen] = before + points;
		polity.researchFocus = chosen;
		const level = clamp(polity.research[chosen] / cost, 0, 1);
		polity.researchReason = `${capitalise(scores[chosen].reason)} (+${points.toFixed(1)} pts${funded ? ", treasury-funded" : ""} → ${Math.round(level * 100)}% of ${TECH_DEFS[chosen].name}).`;
		if (before < cost && polity.research[chosen] >= cost) {
			polity.legitimacy = clamp(polity.legitimacy + 0.02, 0, 1);
			if (ruler) ruler.popularity = clamp(ruler.popularity + 0.03, 0, 1);
			addEvent(
				world,
				"science",
				`${polity.name} masters ${TECH_DEFS[chosen].name}`,
				`${TECH_DEFS[chosen].blurb} The scribes of ${polity.name} enter it in the great book; neighbouring councils take note.`,
				{ polityId: polity.id, personId: ruler?.id }
			);
		}
	}
}

export function runMonthly(world: World, rng: SeededRng): void {
	// Legislate first, so a law passed this month already shapes its
	// taxes, reserves and levies below.
	councilLaws(world);
	finance(world);
	trade(world, rng);
	wasteAndRecycling(world, rng);
	educationAndCivilian(world);
	updateKnowledge(world);
	runResearch(world, rng);
	// Banks lend and manufactories work before councils spend and oligarchs scheme.
	runCompaniesMonthly(world, rng);
	oligarchActions(world, rng);
	applyEdicts(world);
	migration(world, rng);
	needsAndHealth(world, rng);
	stability(world);
	// Newspapers publish last: they report this month and move next month's opinion.
	runNewsMonthly(world, rng);
	// Refresh every cached derived value so charts and audits are current.
	for (const s of world.settlements) refreshDerived(s);
}

// Mock seed data for PGlite in-memory database
// Mirrors the rest-mock seed data so the SvelteKit app works in mock mode

import {
	accounts,
	userProfiles,
	sessions,
	blocs,
	states,
	regions,
	regionBorders,
	residences,
	userWallets,
	resourceInventory,
	stateTreasury,
	companies,
	companyBudgets,
	factories,
	factoryWorkers,
	marketListings,
	politicalParties,
	partyMembers,
	newspapers,
	journalists,
	articles,
	militaryUnits,
	unitGroups,
	commanders,
	wars,
	battles,
	battleParticipants,
	battleRounds,
	userVisas,
	regionDeposits,
	governors,
	regionBudgetLedger,
	regionBudgets,
	regionProgrammes,
	regionResourceInventory,
	presidents,
	botProfiles,
	stateResourceInventory,
	reconMissions,
	intelReports,
	satellites,
	reconDrones,
	strikes,
	seaPorts,
	seaDocks,
	fleetShips,
	navalMines,
	fleetEvents,
	parliamentaryProposals,
	parliamentaryVotes,
	proposalTaxDetails
} from "./schema";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { eq, inArray } from "drizzle-orm";
import {
	BOT_PERSONAS,
	BOT_PERSONA_IDS,
	hash32,
	hexKey,
	portHexForRegion,
	seededRandom,
	SENSORS,
	type SensorId,
	type ViewConditions
} from "#lib/config/index.js";
import { scanRegion } from "./services/military/intel";

export async function seedMockDatabase(db: PgDatabase<any>) {
	// ============ Blocs ============
	const [bloc1] = await db
		.insert(blocs)
		.values({
			name: "Western Alliance",
			color: "#3b82f6",
			description: "A coalition of western democracies"
		})
		.returning();
	const [bloc2] = await db
		.insert(blocs)
		.values({
			name: "Eastern Pact",
			color: "#ef4444",
			description: "The eastern military pact"
		})
		.returning();

	// ============ States ============
	const [state1] = await db
		.insert(states)
		.values({
			name: "Republic of Freedonia",
			description: "A peaceful democratic republic",
			population: 150,
			rating: 5,
			blocId: bloc1!.id
		})
		.returning();
	const [state2] = await db
		.insert(states)
		.values({
			name: "Empire of Sylvania",
			description: "A powerful industrial empire",
			population: 200,
			rating: 8,
			blocId: bloc2!.id
		})
		.returning();
	const [state3] = await db
		.insert(states)
		.values({
			name: "Kingdom of Borduria",
			description: "A neutral kingdom",
			population: 80,
			rating: 3
		})
		.returning();
	// Two independent states, no bloc: the oligarch demo accounts live and
	// govern here (see residences and presidents below).
	const [state4] = await db
		.insert(states)
		.values({
			name: "New York",
			description: "An independent state on the Atlantic seaboard",
			population: 120,
			rating: 6
		})
		.returning();
	const [state5] = await db
		.insert(states)
		.values({
			name: "Texas",
			description: "An independent state on the Gulf plain",
			population: 110,
			rating: 5
		})
		.returning();

	// Two that did not last, so the memorial page has something to remember.
	const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
	const [fallenBloc] = await db
		.insert(blocs)
		.values({
			name: "Danubian League",
			color: "#a16207",
			description: "A customs union that outlived its members' patience",
			createdAt: daysAgo(210),
			capitulated: true,
			capitulated_at: daysAgo(30)
		})
		.returning();
	await db.insert(states).values({
		name: "Kingdom of Ruritania",
		description: "Conquered after a short winter war",
		population: 90,
		blocId: fallenBloc!.id,
		createdAt: daysAgo(200),
		capitulated: true,
		capitulated_at: daysAgo(34)
	});

	// ============ Regions ============
	const [region1] = await db
		.insert(regions)
		.values({
			latitude: "48.8566",
			terrain: "urban",
			longitude: "2.3522",
			stateId: state1!.id,
			rating: 5,
			infrastructure: 3,
			economy: 2,
			education: 2,
			hospitals: 1
		})
		.returning();
	const [region2] = await db
		.insert(regions)
		.values({
			latitude: "52.5200",
			terrain: "plains",
			longitude: "13.4050",
			stateId: state1!.id,
			rating: 3,
			infrastructure: 2,
			economy: 1,
			education: 1,
			fortifications: 1,
			radar: 1,
			airbase: 1
		})
		.returning();
	const [region3] = await db
		.insert(regions)
		.values({
			latitude: "55.7558",
			terrain: "forest",
			longitude: "37.6173",
			stateId: state2!.id,
			rating: 7,
			infrastructure: 4,
			economy: 3,
			education: 3,
			hospitals: 2,
			fortifications: 2,
			radar: 2,
			airbase: 1
		})
		.returning();
	const [region4] = await db
		.insert(regions)
		.values({
			latitude: "50.0755",
			terrain: "hills",
			longitude: "14.4378",
			stateId: state2!.id,
			rating: 4,
			infrastructure: 2,
			economy: 2,
			education: 1,
			hospitals: 1,
			fortifications: 3,
			radar: 2
		})
		.returning();
	const [region5] = await db
		.insert(regions)
		.values({
			latitude: "47.4979",
			terrain: "plains",
			longitude: "19.0402",
			stateId: state3!.id,
			rating: 2,
			infrastructure: 1,
			economy: 1,
			education: 1
		})
		.returning();

	// A spread of the other terrains, so the map, imagery and combat rules
	// have somewhere to show what a lake, a coast or a city actually does.
	const [region6, region7, region8, region9, region10, region11, region12, region13] = await db
		.insert(regions)
		.values([
			{
				latitude: "48.8600",
				terrain: "city",
				longitude: "2.3500",
				stateId: state1!.id,
				rating: 6,
				infrastructure: 5,
				economy: 4,
				education: 3,
				hospitals: 3
			},
			{
				latitude: "49.1000",
				terrain: "fields",
				longitude: "4.0000",
				stateId: state1!.id,
				rating: 2,
				infrastructure: 1,
				economy: 2,
				education: 1
			},
			{
				latitude: "54.0000",
				terrain: "lake",
				longitude: "27.5000",
				stateId: state2!.id,
				rating: 3,
				infrastructure: 2,
				economy: 1,
				education: 2,
				hospitals: 1
			},
			{
				latitude: "54.5000",
				terrain: "shore",
				longitude: "18.5000",
				stateId: state2!.id,
				rating: 4,
				infrastructure: 3,
				economy: 3,
				education: 2,
				fortifications: 1,
				radar: 1
			},
			{
				latitude: "46.0000",
				terrain: "town",
				longitude: "19.3000",
				stateId: state3!.id,
				rating: 3,
				infrastructure: 2,
				economy: 2,
				education: 1,
				hospitals: 1
			},
			{
				latitude: "45.3000",
				terrain: "desert",
				longitude: "35.0000",
				stateId: state3!.id,
				rating: 1,
				infrastructure: 1,
				economy: 1,
				education: 1
			},
			{
				latitude: "46.9000",
				terrain: "mountain",
				longitude: "25.0000",
				stateId: state3!.id,
				rating: 2,
				infrastructure: 1,
				education: 1,
				fortifications: 2
			},
			{
				latitude: "5.5000",
				terrain: "jungle",
				longitude: "-4.0000",
				stateId: state3!.id,
				rating: 1,
				infrastructure: 1,
				education: 1
			}
		])
		.returning();

	// An Atlantic coast for Freedonia, so the admin has a maritime region to
	// build a port on (terrain drives `isCoastal`).
	const [freedoniaCoast] = await db
		.insert(regions)
		.values({
			latitude: "48.6000",
			terrain: "shore",
			longitude: "-1.5000",
			stateId: state1!.id,
			rating: 4,
			infrastructure: 3,
			economy: 3,
			education: 2,
			hospitals: 1
		})
		.returning();

	// The independent states' heartlands: one strong region each, where the
	// oligarchs reside and govern.
	const [newYorkRegion] = await db
		.insert(regions)
		.values({
			latitude: "40.7128",
			terrain: "urban",
			longitude: "-74.0060",
			stateId: state4!.id,
			rating: 6,
			infrastructure: 4,
			economy: 4,
			education: 3,
			hospitals: 2
		})
		.returning();
	const [texasRegion] = await db
		.insert(regions)
		.values({
			latitude: "29.7604",
			terrain: "plains",
			longitude: "-95.3698",
			stateId: state5!.id,
			rating: 5,
			infrastructure: 3,
			economy: 4,
			education: 2,
			hospitals: 1
		})
		.returning();

	// ============ Region Borders ============
	const borders = [
		[region1!.id, region2!.id, "450.00"],
		[region2!.id, region4!.id, "280.00"],
		[region4!.id, region5!.id, "350.00"],
		[region3!.id, region4!.id, "1200.00"],
		[region1!.id, region6!.id, "80.00"],
		[region6!.id, region7!.id, "160.00"],
		[region7!.id, region2!.id, "220.00"],
		[region3!.id, region8!.id, "680.00"],
		[region8!.id, region9!.id, "540.00"],
		[region9!.id, region4!.id, "410.00"],
		[region5!.id, region10!.id, "190.00"],
		[region10!.id, region11!.id, "720.00"],
		[region10!.id, region12!.id, "380.00"],
		[region11!.id, region13!.id, "3400.00"]
	] as [number, number, string][];
	for (const [a, b, km] of borders) {
		await db.insert(regionBorders).values({
			regionId: Math.min(a, b),
			neighborId: Math.max(a, b),
			distanceKm: km
		});
	}

	// ============ Accounts ============
	await db.insert(accounts).values([
		{ id: "user-1", email: "alice@example.com", role: "admin" },
		{ id: "user-2", email: "bob@example.com", role: "moderator" },
		{ id: "user-3", email: "charlie@example.com", role: "user" },
		{ id: "user-4", email: "diana@example.com", role: "user", notifyNewspaperPosts: false },
		{ id: "user-5", email: "eve@example.com", role: "user" },
		// Oligarchs of the independent states of New York and Texas.
		{ id: "user-6", email: "cornelius@example.com", role: "user" },
		{ id: "user-7", email: "augusta@example.com", role: "user" },
		// Fresh accounts for the onboarding sweep (?as=user-fresh): one with no
		// profile at all, one named but with no residence yet.
		{ id: "user-fresh", email: "fresh@example.com", role: "user" },
		{ id: "user-fresh-named", email: "fresh-named@example.com", role: "user" },
		// Bot residents: ordinary accounts the activity cron speaks through
		// (see bot_profiles below and services/bots.ts).
		...BOT_PERSONA_IDS.map((id) => ({
			id: BOT_PERSONAS[id].accountId,
			email: `${BOT_PERSONAS[id].accountId}@bots.example.com`,
			role: "user" as const
		}))
	]);

	// ============ User Profiles ============
	await db.insert(userProfiles).values([
		{ accountId: "user-1", name: "Alice Admin", bio: "Server administrator and Freedonia patriot", theme: "dark" },
		{ accountId: "user-2", name: "Bob Moderator", bio: "Keeping things civil since day one", theme: "light" },
		{ accountId: "user-3", name: "Charlie Citizen", bio: "Just a regular citizen trying to make it", theme: "dark" },
		{ accountId: "user-4", name: "Diana Diplomat", bio: "Foreign affairs specialist", theme: "dark" },
		{
			accountId: "user-5",
			name: "Eve Entrepreneur",
			bio: "Building the economy one factory at a time",
			theme: "light"
		},
		{ accountId: "user-fresh-named", name: "New Arrival", theme: "dark" },
		{
			accountId: "user-6",
			name: "Cornelius Vane",
			bio: "Old money on the Hudson; the harbour answers to him",
			theme: "dark"
		},
		{
			accountId: "user-7",
			name: "Augusta Sterling",
			bio: "Cattle, oil and a long memory; Texas is her ranch",
			theme: "dark"
		},
		...BOT_PERSONA_IDS.map((id) => ({
			accountId: BOT_PERSONAS[id].accountId,
			name: BOT_PERSONAS[id].name,
			bio: BOT_PERSONAS[id].blurb,
			theme: "dark"
		}))
	]);

	// Bot residents and their personalities. Last acted two days ago, so the
	// first activity run in a fresh mock world has something to say.
	const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
	await db
		.insert(botProfiles)
		.values(
			BOT_PERSONA_IDS.map((id) => ({ accountId: BOT_PERSONAS[id].accountId, persona: id, lastActedAt: twoDaysAgo }))
		);

	// ============ Sessions ============
	await db.insert(sessions).values([
		{
			id: "mock-session-alice",
			accountId: "user-1",
			expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30)
		},
		{
			id: "mock-session-bob",
			accountId: "user-2",
			expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30)
		}
	]);

	// ============ Residences ============
	await db.insert(residences).values([
		{ userId: "user-1", regionId: region1!.id, homeRegionId: region1!.id },
		{ userId: "user-2", regionId: region1!.id, homeRegionId: region1!.id },
		{ userId: "user-3", regionId: region3!.id, homeRegionId: region3!.id },
		{ userId: "user-4", regionId: region5!.id, homeRegionId: region5!.id },
		{ userId: "user-5", regionId: region3!.id, homeRegionId: region3!.id },
		// The two oligarchs of the independent states live in either.
		{ userId: "user-6", regionId: newYorkRegion!.id, homeRegionId: newYorkRegion!.id },
		{ userId: "user-7", regionId: texasRegion!.id, homeRegionId: texasRegion!.id }
	]);

	// ============ Wallets ============
	await db
		.insert(userWallets)
		.values([
			{ userId: "user-1", balance: 50000 },
			{ userId: "user-2", balance: 25000 },
			{ userId: "user-3", balance: 10000 },
			{ userId: "user-4", balance: 35000 },
			{ userId: "user-5", balance: 100000 },
			{ userId: "user-6", balance: 250000 },
			{ userId: "user-7", balance: 180000 },
			...BOT_PERSONA_IDS.map((id) => ({ userId: BOT_PERSONAS[id].accountId, balance: 20000 }))
		]);

	// ============ Personal stockpile ============
	// Enough for some workshop recipes but not others, so the production page
	// shows both met and short requirements.
	await db.insert(resourceInventory).values([
		{ userId: "user-1", resourceType: "iron", quantity: 40 },
		{ userId: "user-1", resourceType: "steel", quantity: 12 },
		{ userId: "user-1", resourceType: "wood", quantity: 25 },
		{ userId: "user-1", resourceType: "copper", quantity: 6 },
		{ userId: "user-1", resourceType: "gunpowder", quantity: 3 }
	]);

	// ============ State Treasury ============
	await db.insert(stateTreasury).values([
		{ stateId: state1!.id, balance: 500000, totalCollected: 750000, totalSpent: 250000 },
		{ stateId: state2!.id, balance: 1200000, totalCollected: 2000000, totalSpent: 800000 },
		{ stateId: state3!.id, balance: 100000, totalCollected: 150000, totalSpent: 50000 },
		{ stateId: state4!.id, balance: 250000, totalCollected: 300000, totalSpent: 50000 },
		{ stateId: state5!.id, balance: 180000, totalCollected: 220000, totalSpent: 40000 }
	]);

	// ============ Leaders + state stockpile ============
	// Alice leads Freedonia, so the admin account can try out government
	// actions (construction, proposals) in mock mode.
	await db.insert(presidents).values([
		{ userId: "user-1", stateId: state1!.id },
		{ userId: "user-3", stateId: state2!.id },
		// The oligarchs reign in the independent states they live in.
		{ userId: "user-6", stateId: state4!.id },
		{ userId: "user-7", stateId: state5!.id }
	]);
	// Alice also governs Freedonia's second region, so mock mode shows the
	// regional budget with its spending actions; region 1 shows it read-only.
	await db.insert(governors).values([
		{ userId: "user-2", regionId: region1!.id },
		{ userId: "user-1", regionId: region2!.id }
	]);

	// ============ Regional budgets ============
	// Freedonia leaves 25% of local tax to its regions, with region 2 at 30%.
	await db.update(states).set({ regionalTaxShare: 25 }).where(eq(states.id, state1!.id));
	const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);
	await db.insert(regionBudgets).values([
		{ regionId: region1!.id, balance: 37_400, totalCollected: 52_400, totalSpent: 15_000 },
		{ regionId: region2!.id, balance: 124_750, totalCollected: 164_750, totalSpent: 40_000, shareOverride: 30 }
	]);
	await db.insert(regionBudgetLedger).values([
		{
			regionId: region2!.id,
			kind: "tax_share",
			amount: 150_000,
			balanceAfter: 150_000,
			description: "30% of income tax",
			createdAt: hoursAgo(60)
		},
		{
			regionId: region2!.id,
			kind: "programme",
			amount: -40_000,
			balanceAfter: 110_000,
			description: "🧹 Street clean-up (10 days)",
			actorId: "user-1",
			createdAt: hoursAgo(30)
		},
		{
			regionId: region2!.id,
			kind: "tax_share",
			amount: 9_600,
			balanceAfter: 119_600,
			description: "30% of income tax",
			createdAt: hoursAgo(9)
		},
		{
			regionId: region2!.id,
			kind: "tax_share",
			amount: 5_150,
			balanceAfter: 124_750,
			description: "30% of mining tax",
			createdAt: hoursAgo(2)
		},
		{
			regionId: region1!.id,
			kind: "tax_share",
			amount: 52_400,
			balanceAfter: 52_400,
			description: "25% of income tax",
			createdAt: hoursAgo(40)
		},
		{
			regionId: region1!.id,
			kind: "programme",
			amount: -15_000,
			balanceAfter: 37_400,
			description: "🎉 Town festival (3 days)",
			actorId: "user-2",
			createdAt: hoursAgo(20)
		}
	]);
	await db.insert(regionProgrammes).values({
		regionId: region2!.id,
		kind: "cleanup",
		opinion: 4,
		cost: 40_000,
		startedBy: "user-1",
		startedAt: hoursAgo(30),
		endsAt: new Date(hoursAgo(30).getTime() + 10 * 86_400_000)
	});
	// Region 2's own stockpile, enough for a road or a school from the
	// regional budget; the rest is bought on the market as the region.
	await db.insert(regionResourceInventory).values([
		{ regionId: region2!.id, resourceType: "steel", quantity: 120 },
		{ regionId: region2!.id, resourceType: "wood", quantity: 450 },
		{ regionId: region2!.id, resourceType: "coal", quantity: 260 },
		{ regionId: region2!.id, resourceType: "copper", quantity: 40 }
	]);
	await db.insert(stateResourceInventory).values([
		{ stateId: state1!.id, resourceType: "steel", quantity: 400 },
		{ stateId: state1!.id, resourceType: "wood", quantity: 600 },
		{ stateId: state1!.id, resourceType: "coal", quantity: 500 }
	]);

	// ============ Companies + Budgets ============
	const [company1] = await db
		.insert(companies)
		.values({
			name: "Freedonia Mining Corp",
			ownerId: "user-1",
			description: "The largest mining operation in Freedonia"
		})
		.returning();
	const [company2] = await db
		.insert(companies)
		.values({
			name: "Eve's Industries",
			ownerId: "user-5",
			description: "Multi-sector industrial conglomerate"
		})
		.returning();

	await db.insert(companyBudgets).values([
		{ companyId: company1!.id, balance: 200000, totalDeposited: 300000, totalSpent: 100000 },
		{ companyId: company2!.id, balance: 500000, totalDeposited: 500000, totalSpent: 0 }
	]);

	// ============ Factories ============
	const [factory1] = await db
		.insert(factories)
		.values({
			name: "Iron Mine Alpha",
			companyId: company1!.id,
			regionId: region1!.id,
			factoryType: "mine",
			resourceOutput: "iron",
			maxWorkers: 10,
			workerWage: 1500,
			productionRate: 10
		})
		.returning();
	const [factory2] = await db
		.insert(factories)
		.values({
			name: "Steel Refinery Beta",
			companyId: company2!.id,
			regionId: region3!.id,
			factoryType: "refinery",
			resourceOutput: "steel",
			maxWorkers: 8,
			workerWage: 2000,
			productionRate: 5
		})
		.returning();
	await db.insert(factories).values({
		name: "Arms Factory Gamma",
		companyId: company2!.id,
		regionId: region3!.id,
		factoryType: "armaments",
		productOutput: "rifles",
		maxWorkers: 12,
		workerWage: 2500,
		productionRate: 3
	});

	// ============ Factory Workers ============
	await db.insert(factoryWorkers).values([
		{ userId: "user-3", factoryId: factory1!.id, jobType: "miner", wageAtShiftStart: 1500 },
		{ userId: "user-5", factoryId: factory2!.id, jobType: "refiner", wageAtShiftStart: 2000 }
	]);

	// ============ Resource Deposits ============
	// The iron mine in region 1 draws on a rich deposit; region 3 has a
	// nearly exhausted one to show falling yields.
	await db.insert(regionDeposits).values([
		{ regionId: region1!.id, resourceType: "iron", capacity: 12000, remaining: 12000 },
		{ regionId: region1!.id, resourceType: "wood", capacity: 6000, remaining: 6000 },
		{ regionId: region2!.id, resourceType: "coal", capacity: 9000, remaining: 9000 },
		{ regionId: region3!.id, resourceType: "copper", capacity: 8000, remaining: 600 },
		{ regionId: region4!.id, resourceType: "iron", capacity: 5000, remaining: 5000 }
	]);

	// ============ Market Listings ============
	await db.insert(marketListings).values([
		{ sellerId: "user-1", itemType: "resource", itemName: "iron", quantity: 50, pricePerUnit: 12 },
		{ sellerId: "user-5", itemType: "resource", itemName: "steel", quantity: 30, pricePerUnit: 55 },
		{ sellerId: "user-5", itemType: "product", itemName: "rifles", quantity: 10, pricePerUnit: 120 }
	]);

	// ============ Political Parties ============
	const [party1] = await db
		.insert(politicalParties)
		.values({
			name: "Freedom Party",
			abbreviation: "FP",
			color: "#3b82f6",
			ideology: "Liberal Democracy",
			description: "For freedom and prosperity",
			founderId: "user-1",
			stateId: state1!.id,
			autoAcceptMembers: true
		})
		.returning();
	const [party2] = await db
		.insert(politicalParties)
		.values({
			name: "Workers United",
			abbreviation: "WU",
			color: "#ef4444",
			ideology: "Social Democracy",
			description: "Workers of the world, unite",
			founderId: "user-3",
			stateId: state2!.id
		})
		.returning();

	await db.insert(partyMembers).values([
		{ userId: "user-1", partyId: party1!.id, role: "leader" },
		{ userId: "user-2", partyId: party1!.id, role: "member", acceptedBy: "user-1" },
		{ userId: "user-3", partyId: party2!.id, role: "leader" },
		{ userId: "user-5", partyId: party2!.id, role: "member", acceptedBy: "user-3" }
	]);

	// ============ Newspapers & Articles ============
	const [newspaper1] = await db.insert(newspapers).values({ name: "The Freedonia Times" }).returning();
	const [newspaper2] = await db.insert(newspapers).values({ name: "Sylvania Daily" }).returning();

	await db.insert(journalists).values([
		{ userId: "user-1", newspaperId: newspaper1!.id, rank: "owner" },
		{ userId: "user-5", newspaperId: newspaper2!.id, rank: "owner" },
		// Bot columnists keep the papers alive between players' posts.
		{ userId: "bot-quill", newspaperId: newspaper1!.id, rank: "author" },
		{ userId: "bot-rook", newspaperId: newspaper1!.id, rank: "author" },
		{ userId: "bot-hesper", newspaperId: newspaper2!.id, rank: "author" },
		{ userId: "bot-mira", newspaperId: newspaper2!.id, rank: "author" }
	]);

	await db.insert(articles).values([
		{
			title: "Welcome to the New Era",
			content: "<p>A new chapter begins for our great nation.</p>",
			authorId: "user-1",
			newspaperId: newspaper1!.id
		},
		{
			title: "Economic Report Q1",
			content: "<p>Steel production is up 15% this quarter.</p>",
			authorId: "user-5",
			newspaperId: newspaper2!.id
		},
		{
			title: "Border Tensions Rise",
			content: "<p>Reports indicate increased military activity.</p>",
			authorId: "user-2",
			newspaperId: newspaper1!.id
		}
	]);

	// ============ Military Units ============
	await db.insert(militaryUnits).values([
		{
			name: "1st Infantry Division",
			ownerId: "user-1",
			stateId: state1!.id,
			regionId: region1!.id,
			unitType: "infantry",
			isTraining: false
		},
		{
			name: "2nd Armor Brigade",
			ownerId: "user-3",
			stateId: state2!.id,
			regionId: region3!.id,
			unitType: "armor",
			organization: 85,
			supplyLevel: 90,
			isTraining: true,
			trainingStartedAt: new Date(),
			trainingCompletesAt: new Date(Date.now() + 3600000)
		},
		{
			name: "3rd Artillery Regiment",
			ownerId: "user-5",
			stateId: state2!.id,
			regionId: region4!.id,
			unitType: "artillery",
			organization: 95,
			supplyLevel: 80,
			isTraining: false
		}
	]);

	// A division and its supporting air wing, so the battle console has whole
	// formations to deploy and the formation designer something to show.
	const [divisionInfantry, divisionArmor, wingFighter] = await db
		.insert(militaryUnits)
		.values([
			{
				name: "1st Freedonian Rifles",
				ownerId: "user-1",
				stateId: state1!.id,
				regionId: region1!.id,
				unitType: "infantry",
				isTraining: false
			},
			{
				name: "1st Freedonian Armour",
				ownerId: "user-1",
				stateId: state1!.id,
				regionId: region1!.id,
				unitType: "armor",
				isTraining: false
			},
			{
				name: "1st Fighter Squadron",
				ownerId: "user-1",
				stateId: state1!.id,
				regionId: region1!.id,
				unitType: "fighter_squadron",
				isTraining: false
			}
		])
		.returning();
	const [divisionCommander] = await db
		.insert(commanders)
		.values({
			stateId: state1!.id,
			ownerId: "user-1",
			name: "General Marcia Voss",
			traitIds: ["bold", "logistician"],
			portrait: 1,
			experience: 40
		})
		.returning();
	const [demoDivision] = await db
		.insert(unitGroups)
		.values({
			stateId: state1!.id,
			ownerId: "user-1",
			kind: "division",
			name: "1st Freedonian Division",
			commanderId: divisionCommander!.id
		})
		.returning();
	const [demoWing] = await db
		.insert(unitGroups)
		.values({
			stateId: state1!.id,
			ownerId: "user-1",
			kind: "airgroup",
			name: "1st Air Wing",
			supportsGroupId: demoDivision!.id
		})
		.returning();
	await db
		.update(militaryUnits)
		.set({ groupId: demoDivision!.id })
		.where(inArray(militaryUnits.id, [divisionInfantry!.id, divisionArmor!.id]));
	await db.update(militaryUnits).set({ groupId: demoWing!.id }).where(eq(militaryUnits.id, wingFighter!.id));

	// ============ Wars ============
	// War 1: Empire of Sylvania attacks Republic of Freedonia (bloc vs bloc)
	const [war1] = await db
		.insert(wars)
		.values({
			attackerId: state2!.id,
			defenderId: state1!.id,
			attackerBlocId: bloc2!.id,
			defenderBlocId: bloc1!.id,
			declaredBy: "user-3",
			status: "active",
			exhaustion: 73,
			declaredAt: new Date(Date.now() - 86400000 * 3)
		})
		.returning();

	// War 2: Republic of Freedonia attacks Kingdom of Borduria
	const [war2] = await db
		.insert(wars)
		.values({
			attackerId: state1!.id,
			defenderId: state3!.id,
			attackerBlocId: bloc1!.id,
			declaredBy: "user-1",
			status: "active",
			exhaustion: 12,
			declaredAt: new Date(Date.now() - 86400000)
		})
		.returning();

	// ============ Battles ============
	// Battle 1: War1, active battle in region2 (Freedonia territory)
	const [battle1] = await db
		.insert(battles)
		.values({
			warId: war1!.id,
			regionId: region2!.id,
			attackerStateId: state2!.id,
			defenderStateId: state1!.id,
			phase: "active",
			terrain: "plains",
			attackerPlanningBonus: 5,
			defenderPlanningBonus: 3,
			status: "ongoing",
			startedBy: "user-3",
			preparationEndsAt: new Date(Date.now() - 3600000 * 6),
			planningStartedAt: new Date(Date.now() - 3600000 * 4),
			startedAt: new Date(Date.now() - 3600000 * 8)
		})
		.returning();

	// Battle 2: War1, preparation battle in region1 (Freedonia territory)
	const [battle2] = await db
		.insert(battles)
		.values({
			warId: war1!.id,
			regionId: region1!.id,
			attackerStateId: state2!.id,
			defenderStateId: state1!.id,
			phase: "preparation",
			terrain: "urban",
			attackerPlanningBonus: 0,
			defenderPlanningBonus: 0,
			status: "ongoing",
			startedBy: "user-5",
			preparationEndsAt: new Date(Date.now() + 3600000 * 2),
			startedAt: new Date(Date.now() - 1800000)
		})
		.returning();

	// Battle 3: War2, planning battle in region5 (Borduria territory)
	const [battle3] = await db
		.insert(battles)
		.values({
			warId: war2!.id,
			regionId: region5!.id,
			attackerStateId: state1!.id,
			defenderStateId: state3!.id,
			phase: "planning",
			terrain: "hills",
			attackerPlanningBonus: 2,
			defenderPlanningBonus: 0,
			status: "ongoing",
			startedBy: "user-1",
			preparationEndsAt: new Date(Date.now() - 3600000),
			planningStartedAt: new Date(Date.now() - 1800000),
			startedAt: new Date(Date.now() - 7200000)
		})
		.returning();

	// ============ Battle Participants ============
	// Need unit IDs — they were auto-generated, so query them
	const allUnits = await db.select().from(militaryUnits);
	const unit1 = allUnits.find((u) => u.name === "1st Infantry Division")!;
	const unit2 = allUnits.find((u) => u.name === "2nd Armor Brigade")!;
	const unit3 = allUnits.find((u) => u.name === "3rd Artillery Regiment")!;

	// Battle 1 participants
	await db.insert(battleParticipants).values([
		{
			battleId: battle1!.id,
			unitId: unit2.id,
			side: "attacker",
			currentStrength: 85,
			currentOrganization: 70,
			maxStrength: 100,
			damageTaken: 15,
			damageDealt: 25,
			isEngaged: true,
			isExhausted: false,
			joinedAt: new Date(Date.now() - 3600000 * 8),
			lastActionAt: new Date(Date.now() - 600000)
		},
		{
			battleId: battle1!.id,
			unitId: unit1.id,
			side: "defender",
			currentStrength: 90,
			currentOrganization: 80,
			maxStrength: 100,
			damageTaken: 10,
			damageDealt: 15,
			isEngaged: true,
			isExhausted: false,
			joinedAt: new Date(Date.now() - 3600000 * 8),
			lastActionAt: new Date(Date.now() - 600000)
		},
		{
			battleId: battle1!.id,
			unitId: unit3.id,
			side: "attacker",
			currentStrength: 95,
			currentOrganization: 75,
			maxStrength: 100,
			damageTaken: 5,
			damageDealt: 20,
			isEngaged: false,
			isExhausted: false,
			joinedAt: new Date(Date.now() - 3600000 * 4)
		}
	]);

	// Battle 3 participant
	await db.insert(battleParticipants).values({
		battleId: battle3!.id,
		unitId: unit1.id,
		side: "attacker",
		currentStrength: 100,
		currentOrganization: 100,
		maxStrength: 100,
		damageTaken: 0,
		damageDealt: 0,
		isEngaged: false,
		isExhausted: false,
		joinedAt: new Date(Date.now() - 7200000)
	});

	// ============ Battle Rounds (for battle1) ============
	await db.insert(battleRounds).values([
		{
			battleId: battle1!.id,
			roundNumber: 1,
			battlePhase: "active",
			attackerUnitsEngaged: 1,
			defenderUnitsEngaged: 1,
			attackerTotalDamage: 15,
			defenderTotalDamage: 10,
			attackerOrgLoss: 10,
			defenderOrgLoss: 15,
			attackerPlanningBonus: 5,
			defenderPlanningBonus: 3,
			roundedAt: new Date(Date.now() - 3600000 * 2)
		},
		{
			battleId: battle1!.id,
			roundNumber: 2,
			battlePhase: "active",
			attackerUnitsEngaged: 2,
			defenderUnitsEngaged: 1,
			attackerTotalDamage: 20,
			defenderTotalDamage: 5,
			attackerOrgLoss: 5,
			defenderOrgLoss: 10,
			attackerPlanningBonus: 5,
			defenderPlanningBonus: 3,
			roundedAt: new Date(Date.now() - 1800000)
		}
	]);

	// ============ Visas ============
	// One active and one expired visa for the signed-in admin, so the visa
	// pages render their real cards in mock mode and in the smoke test.
	const day = 24 * 60 * 60 * 1000;
	await db.insert(userVisas).values([
		{
			userId: "user-1",
			stateId: state2!.id,
			status: "active",
			expiresAt: new Date(Date.now() + 9 * day),
			cost: 2000,
			taxPaid: 200
		},
		{
			userId: "user-1",
			stateId: state3!.id,
			status: "expired",
			expiresAt: new Date(Date.now() - 3 * day),
			cost: 1500,
			taxPaid: 150
		}
	]);

	// ============ Recon: intel reports with imagery ============
	// Freedonia's passes over enemy regions (and its own embattled region 2)
	// in a spread of sensors and conditions, plus a recent SEAD strike on
	// region 4's radar and a strike on its fortifications, so /intel and the
	// region pages show recon imagery including the damage.
	const hour = 3600_000;
	await db.insert(strikes).values([
		{
			attackerStateId: state1!.id,
			targetStateId: state2!.id,
			warId: war1!.id,
			regionId: region4!.id,
			orderedBy: "user-1",
			tier: "operational",
			target: "radar",
			weapon: "cruise_missile",
			cost: 90000,
			outcome: "hit",
			interceptChance: 40,
			accuracy: 85,
			intelConfidence: 70,
			conditions: { weather: "clear", night: false, cover: "mountain" },
			damage: { levels: { radar: 1 } },
			createdAt: new Date(Date.now() - 5 * hour)
		},
		{
			attackerStateId: state1!.id,
			targetStateId: state2!.id,
			warId: war1!.id,
			regionId: region4!.id,
			orderedBy: "user-1",
			tier: "operational",
			target: "fortifications",
			weapon: "guided_bomb",
			cost: 40000,
			outcome: "hit",
			interceptChance: 20,
			accuracy: 80,
			intelConfidence: 60,
			conditions: { weather: "clear", night: false, cover: "mountain" },
			damage: { levels: { fortifications: 1 } },
			createdAt: new Date(Date.now() - 3 * hour)
		}
	]);
	const r4Units = [
		...Array(5).fill("armor"),
		...Array(3).fill("mechanized"),
		...Array(4).fill("artillery"),
		...Array(2).fill("air_defence"),
		...Array(6).fill("infantry")
	];
	const r3Units = [...Array(3).fill("armor"), ...Array(8).fill("infantry"), ...Array(2).fill("fighter_squadron")];
	const passes: {
		region: typeof region1;
		owner: typeof state1;
		sensor: SensorId;
		hoursAgo: number;
		conditions: ViewConditions;
		units: string[];
		battle?: boolean;
	}[] = [
		{
			region: region4,
			owner: state2,
			sensor: "sat_eo",
			hoursAgo: 1,
			conditions: { weather: "clear", night: false, cover: "mountain" },
			units: r4Units
		},
		{
			region: region4,
			owner: state2,
			sensor: "sat_ir",
			hoursAgo: 1.2,
			conditions: { weather: "clear", night: false, cover: "mountain" },
			units: r4Units
		},
		{
			region: region4,
			owner: state2,
			sensor: "sat_sar",
			hoursAgo: 1.4,
			conditions: { weather: "cloudy", night: false, cover: "mountain" },
			units: r4Units
		},
		{
			region: region4,
			owner: state2,
			sensor: "drone_ir",
			hoursAgo: 9,
			conditions: { weather: "clear", night: true, cover: "mountain" },
			units: r4Units
		},
		{
			region: region3,
			owner: state2,
			sensor: "drone_eo",
			hoursAgo: 2,
			conditions: { weather: "clear", night: false, cover: "forest" },
			units: r3Units
		},
		{
			region: region3,
			owner: state2,
			sensor: "sat_eo",
			hoursAgo: 5,
			conditions: { weather: "cloudy", night: false, cover: "forest" },
			units: r3Units
		},
		{
			region: region2,
			owner: state1,
			sensor: "drone_eo",
			hoursAgo: 0.5,
			conditions: { weather: "clear", night: false, cover: "open" },
			units: [...Array(6).fill("armor"), ...Array(3).fill("artillery")],
			battle: true
		},
		{
			region: region2,
			owner: state1,
			sensor: "sat_sar",
			hoursAgo: 0.7,
			conditions: { weather: "rain", night: false, cover: "open" },
			units: [...Array(6).fill("armor"), ...Array(3).fill("artillery"), "fighter_squadron"],
			battle: true
		},
		{
			region: region5,
			owner: state3,
			sensor: "drone_eo",
			hoursAgo: 3,
			conditions: { weather: "fog", night: false, cover: "open" },
			units: ["infantry", "infantry", "armor", "armor", "air_defence", "air_defence", "air_defence"]
		}
	];
	for (const [i, pass] of passes.entries()) {
		const at = new Date(Date.now() - pass.hoursAgo * hour);
		const s = SENSORS[pass.sensor];
		const [mission] = await db
			.insert(reconMissions)
			.values({
				launchedBy: "user-1",
				stateId: state1!.id,
				targetRegionId: pass.region!.id,
				targetStateId: pass.owner!.id,
				sensor: pass.sensor,
				cost: s.cost,
				status: "completed",
				launchedAt: new Date(at.getTime() - s.durationMinutes * 60_000),
				completesAt: at,
				completedAt: at
			})
			.returning();
		const r = pass.region!;
		const findings = scanRegion({
			sensor: pass.sensor,
			conditions: pass.conditions,
			hostileUnitTypes: pass.units,
			recentlyFired: pass.battle ? 2 : 0,
			airDefenceUnits: pass.units.filter((u) => u === "air_defence").length,
			radarLevels: r.radar ?? 0,
			owner: { id: pass.owner!.id, name: pass.owner!.name },
			buildings: {
				infrastructure: r.infrastructure ?? 0,
				economy: r.economy ?? 0,
				education: r.education ?? 0,
				hospitals: r.hospitals ?? 0,
				fortifications: r.fortifications ?? 0,
				radar: r.radar ?? 0,
				underConstruction: i % 4 === 0 ? 1 : 0
			},
			battle: pass.battle
				? {
						id: battle1!.id,
						phase: "active",
						attackerStateId: state2!.id,
						attackerStateName: state2!.name,
						defenderStateId: state1!.id,
						defenderStateName: state1!.name,
						attacker: { units: 2, strength: 180 },
						defender: { units: 1, strength: 90 }
					}
				: null,
			rng: seededRandom(hash32(i, 0x4ec0))
		});
		await db.insert(intelReports).values({
			missionId: mission!.id,
			stateId: state1!.id,
			regionId: r.id,
			targetStateId: pass.owner!.id,
			filedBy: "user-1",
			sensor: pass.sensor,
			findings,
			observedAt: at,
			expiresAt: new Date(at.getTime() + 24 * hour)
		});
	}

	// ============ Recon platforms ============
	// Owned hardware behind the recon passes: a satellite constellation for
	// orbital sensors and a drone pool for UAV sorties. One drone is written
	// off so the "replace a lost platform" flow is visible in mock mode.
	await db.insert(satellites).values([
		{
			stateId: state1!.id,
			name: "Liberty Eye-1",
			kind: "recon",
			orbit: "leo",
			health: 100,
			status: "operational",
			operationalAt: new Date(Date.now() - 30 * 24 * hour)
		},
		{
			stateId: state1!.id,
			name: "Liberty Eye-2",
			kind: "recon",
			orbit: "leo",
			health: 72,
			status: "damaged",
			operationalAt: new Date(Date.now() - 10 * 24 * hour)
		},
		{
			stateId: state2!.id,
			name: "Sylvanian Watch",
			kind: "recon",
			orbit: "leo",
			health: 100,
			status: "operational",
			operationalAt: new Date(Date.now() - 20 * 24 * hour)
		},
		{
			stateId: state3!.id,
			name: "Bordurian Sentry",
			kind: "recon",
			orbit: "leo",
			health: 100,
			status: "operational",
			operationalAt: new Date(Date.now() - 12 * 24 * hour)
		}
	]);
	await db.insert(reconDrones).values([
		{ stateId: state1!.id, model: "RQ-7 Scout", health: 100, status: "ready", purchasedBy: "user-1" },
		{ stateId: state1!.id, model: "RQ-7 Scout", health: 100, status: "ready", purchasedBy: "user-1" },
		{
			stateId: state1!.id,
			model: "RQ-7 Scout",
			health: 0,
			status: "lost",
			purchasedBy: "user-1",
			lostAt: new Date(Date.now() - 2 * hour)
		},
		{ stateId: state2!.id, model: "RQ-7 Scout", health: 100, status: "ready", purchasedBy: "user-3" },
		{ stateId: state3!.id, model: "RQ-7 Scout", health: 100, status: "ready", purchasedBy: "user-4" }
	]);

	// ============ Fleet at sea ============
	// Ports sit on the sea hex offshore of a coastal region, so they land in
	// the same place on the world map's hex layer and in the navy console.
	const seedRegions = await db
		.select({ id: regions.id, latitude: regions.latitude, longitude: regions.longitude })
		.from(regions);
	const occupiedHexes = new Set<string>();
	const libHex = portHexForRegion(freedoniaCoast!, seedRegions, occupiedHexes)!;
	occupiedHexes.add(hexKey(libHex));
	const sylHex = portHexForRegion(region9!, seedRegions, occupiedHexes)!;
	const [libertyPort] = await db
		.insert(seaPorts)
		.values({
			stateId: state1!.id,
			regionId: freedoniaCoast!.id,
			q: libHex.q,
			r: libHex.r,
			name: "Port Liberty",
			level: 1,
			fuelStock: 650,
			stock: { steel: 600, container: 240, fuel: 300 },
			builtBy: "user-1"
		})
		.returning();
	const [libertyDock] = await db
		.insert(seaDocks)
		.values({ portId: libertyPort!.id, stateId: state1!.id, q: libHex.q, r: libHex.r, level: 1, builtBy: "user-1" })
		.returning();
	await db.insert(fleetShips).values([
		{
			stateId: state1!.id,
			ownerId: "user-1",
			dockId: libertyDock!.id,
			name: "FNS Vanguard",
			shipClass: "frigate",
			q: libHex.q,
			r: libHex.r,
			health: 100,
			fuel: 160,
			status: "idle"
		},
		{
			stateId: state1!.id,
			ownerId: "user-1",
			dockId: libertyDock!.id,
			name: "FNS Meridian",
			shipClass: "carrier",
			q: libHex.q,
			r: libHex.r,
			health: 220,
			fuel: 240,
			status: "idle"
		},
		{
			stateId: state1!.id,
			ownerId: "user-1",
			dockId: libertyDock!.id,
			name: "MV Freelancer",
			shipClass: "container_ship",
			q: libHex.q,
			r: libHex.r,
			health: 80,
			fuel: 140,
			status: "idle"
		}
	]);
	const [sylvanPort] = await db
		.insert(seaPorts)
		.values({
			stateId: state2!.id,
			regionId: region9!.id,
			q: sylHex.q,
			r: sylHex.r,
			name: "Sylvan Naval Base",
			level: 1,
			fuelStock: 500,
			stock: { steel: 300 },
			builtBy: "user-3"
		})
		.returning();
	await db
		.insert(seaDocks)
		.values({ portId: sylvanPort!.id, stateId: state2!.id, q: sylHex.q, r: sylHex.r, level: 1, builtBy: "user-3" });
	await db.insert(fleetShips).values([
		{
			stateId: state2!.id,
			ownerId: "user-3",
			name: "SNS Ironclad",
			shipClass: "destroyer",
			q: sylHex.q,
			r: sylHex.r,
			health: 130,
			fuel: 150,
			status: "idle"
		},
		{
			stateId: state2!.id,
			ownerId: "user-3",
			name: "SNS Silent",
			shipClass: "torpedo_sub",
			q: sylHex.q,
			r: sylHex.r,
			health: 70,
			fuel: 120,
			status: "idle"
		}
	]);
	await db.insert(navalMines).values({
		stateId: state2!.id,
		q: Math.max(0, sylHex.q - 1),
		r: sylHex.r,
		strength: 100,
		laidBy: "user-3",
		expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000)
	});
	await db.insert(fleetEvents).values({
		stateId: state1!.id,
		kind: "port_built",
		q: libHex.q,
		r: libHex.r,
		message: "Port Liberty commissioned. The sea lanes are open.",
		createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000)
	});

	// One bill on the floor and one that failed, so the docket has both.
	const [openBill, lostBill] = await db
		.insert(parliamentaryProposals)
		.values([
			{
				stateId: state1!.id,
				proposalType: "tax" as const,
				proposedBy: "user-1",
				votingEndsAt: new Date(Date.now() + 40 * 60 * 60 * 1000)
			},
			{
				stateId: state1!.id,
				proposalType: "tax" as const,
				proposedBy: "user-2",
				status: "rejected" as const,
				createdAt: daysAgo(6),
				votingStartsAt: daysAgo(6),
				votingEndsAt: daysAgo(4)
			}
		])
		.returning();
	await db.insert(proposalTaxDetails).values([
		{ proposalId: openBill!.id, taxType: "income", taxRate: 12 },
		{ proposalId: lostBill!.id, taxType: "income", taxRate: 45 }
	]);
	await db.insert(parliamentaryVotes).values([
		{ proposalId: openBill!.id, voterId: "user-2", voteType: "for" },
		{ proposalId: lostBill!.id, voterId: "user-1", voteType: "against" },
		{ proposalId: lostBill!.id, voterId: "user-2", voteType: "for" }
	]);

	console.log("🌱 Mock database seeded successfully");
}

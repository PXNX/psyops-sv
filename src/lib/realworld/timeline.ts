/**
 * The actual path, Jan 2022 - Dec 2026: 200 dated real-world events
 * (wars, elections, crashes, disasters, breakthroughs), curated in
 * late 2026 and cross-checked against the 2025/2026 year pages;
 * entries marked (?) in the source were uncertain on exact detail.
 * `countries` are ISO3 codes matched from the actors named.
 */
import type { RwEvent } from "./types";

export const RW_TIMELINE: RwEvent[] = [
	{
		date: "2022-01-04",
		category: "health",
		severity: 4,
		countries: [],
		title: "COVID-19 Omicron wave peaks in many countries, record cases",
		detail: "COVID-19 Omicron wave peaks in many countries, record cases"
	},
	{
		date: "2022-01-15",
		category: "disaster",
		severity: 3,
		countries: ["TON"],
		title: "Massive undersea eruption and tsunami, communications cut",
		detail: "Massive undersea eruption and tsunami, communications cut"
	},
	{
		date: "2022-01-24",
		category: "war",
		severity: 4,
		countries: ["USA", "RUS", "UKR"],
		title: "Russia masses troops, West warns of invasion, evacuations begin",
		detail: "Russia masses troops, West warns of invasion, evacuations begin"
	},
	{
		date: "2022-02-04",
		category: "society",
		severity: 2,
		countries: ["CHN"],
		title: "Winter Olympics open Feb 4-20, diplomatic boycotts over Xinjiang",
		detail: "Winter Olympics open Feb 4-20, diplomatic boycotts over Xinjiang"
	},
	{
		date: "2022-02-21",
		category: "war",
		severity: 4,
		countries: ["RUS"],
		title: "Putin recognises separatist Donetsk and Luhansk republics",
		detail: "Putin recognises separatist Donetsk and Luhansk republics"
	},
	{
		date: "2022-02-24",
		category: "war",
		severity: 5,
		countries: ["RUS", "UKR"],
		title: "Russia launches full-scale invasion of Ukraine",
		detail: "Russia launches full-scale invasion of Ukraine"
	},
	{
		date: "2022-02-25",
		category: "politics",
		severity: 5,
		countries: ["USA", "GBR", "RUS"],
		title: "Sweeping Western sanctions on Russia, central bank reserves frozen, SWIFT bans",
		detail: "Sweeping Western sanctions on Russia, central bank reserves frozen, SWIFT bans"
	},
	{
		date: "2022-03",
		category: "economy",
		severity: 4,
		countries: [],
		title: "Central banks begin hiking rates, inflation surge accelerates after invasion",
		detail: "Central banks begin hiking rates, inflation surge accelerates after invasion"
	},
	{
		date: "2022-03-09",
		category: "war",
		severity: 4,
		countries: ["RUS", "UKR"],
		title: "Bombing of Mariupol maternity hospital during siege",
		detail: "Bombing of Mariupol maternity hospital during siege"
	},
	{
		date: "2022-03-16",
		category: "economy",
		severity: 4,
		countries: ["USA"],
		title: "Fed first hike of cycle, part of 2022-2023 hiking to 5.25% by Jul 2023",
		detail: "Fed first hike of cycle, part of 2022-2023 hiking to 5.25% by Jul 2023"
	},
	{
		date: "2022-04-03",
		category: "war",
		severity: 5,
		countries: ["UKR"],
		title: "Liberation of Bucha reveals mass civilian killings, war crimes investigations",
		detail: "Liberation of Bucha reveals mass civilian killings, war crimes investigations"
	},
	{
		date: "2022-04-14",
		category: "war",
		severity: 3,
		countries: ["RUS", "UKR"],
		title: "Ukrainian missiles sink Russian cruiser Moskva",
		detail: "Ukrainian missiles sink Russian cruiser Moskva"
	},
	{
		date: "2022-04-19",
		category: "war",
		severity: 4,
		countries: ["RUS"],
		title: "Russia opens Donbas offensive after Kyiv withdrawal",
		detail: "Russia opens Donbas offensive after Kyiv withdrawal"
	},
	{
		date: "2022-05",
		category: "health",
		severity: 3,
		countries: [],
		title: "Mpox spreads internationally, WHO declares PHEIC 2022-07-23",
		detail: "Mpox spreads internationally, WHO declares PHEIC 2022-07-23"
	},
	{
		date: "2022-06-10",
		category: "economy",
		severity: 4,
		countries: ["USA"],
		title: "US CPI hits 9.1 percent in June, 40-year high",
		detail: "US CPI hits 9.1 percent in June, 40-year high"
	},
	{
		date: "2022-06-22",
		category: "politics",
		severity: 4,
		countries: ["USA"],
		title: "Dobbs decision overturns federal abortion right",
		detail: "Dobbs decision overturns federal abortion right"
	},
	{
		date: "2022-07-09",
		category: "politics",
		severity: 3,
		countries: ["LKA"],
		title: "Mass protests storm presidential palace, Rajapaksa flees",
		detail: "Mass protests storm presidential palace, Rajapaksa flees"
	},
	{
		date: "2022-07-27",
		category: "war",
		severity: 3,
		countries: ["RUS", "UKR"],
		title: "UN-brokered Black Sea grain deal allows Ukrainian exports",
		detail: "UN-brokered Black Sea grain deal allows Ukrainian exports"
	},
	{
		date: "2022-08-02",
		category: "politics",
		severity: 4,
		countries: ["USA", "CHN"],
		title: "Pelosi Taiwan visit triggers Chinese military exercises around Taiwan",
		detail: "Pelosi Taiwan visit triggers Chinese military exercises around Taiwan"
	},
	{
		date: "2022-08-08",
		category: "war",
		severity: 4,
		countries: ["UKR"],
		title: "Fighting around Zaporizhzhia nuclear plant raises nuclear risk",
		detail: "Fighting around Zaporizhzhia nuclear plant raises nuclear risk"
	},
	{
		date: "2022-09-06",
		category: "politics",
		severity: 4,
		countries: ["GBR"],
		title: "Truss becomes PM, announces unfunded tax cuts, sterling crashes",
		detail: "Truss becomes PM, announces unfunded tax cuts, sterling crashes"
	},
	{
		date: "2022-09-08",
		category: "politics",
		severity: 5,
		countries: ["GBR"],
		title: "Queen Elizabeth II dies, Charles III proclaimed king",
		detail: "Queen Elizabeth II dies, Charles III proclaimed king"
	},
	{
		date: "2022-09-21",
		category: "war",
		severity: 5,
		countries: ["RUS", "UKR"],
		title: "Putin announces partial mobilisation, annexation referendums in occupied Ukraine",
		detail: "Putin announces partial mobilisation, annexation referendums in occupied Ukraine"
	},
	{
		date: "2022-09-26",
		category: "war",
		severity: 4,
		countries: ["RUS", "DEU"],
		title: "Nord Stream 1 and 2 pipelines sabotaged in Baltic Sea",
		detail: "Nord Stream 1 and 2 pipelines sabotaged in Baltic Sea"
	},
	{
		date: "2022-09-30",
		category: "war",
		severity: 5,
		countries: ["RUS", "UKR"],
		title: "Russia annexes Donetsk, Luhansk, Kherson, Zaporizhzhia despite condemnation",
		detail: "Russia annexes Donetsk, Luhansk, Kherson, Zaporizhzhia despite condemnation"
	},
	{
		date: "2022-10",
		category: "science",
		severity: 3,
		countries: [],
		title: "Peace to Ales Bialiatski, Memorial, Oleksandra Matviichuk, other prizes to Ernaux, Paabo, Aspect Clauser…",
		detail:
			"Peace to Ales Bialiatski, Memorial, Oleksandra Matviichuk, other prizes to Ernaux, Paabo, Aspect Clauser Zeilinger, Bertozzi Meldal Sharpless, Bernanke Diamond Dybvig"
	},
	{
		date: "2022-10-08",
		category: "war",
		severity: 3,
		countries: ["UKR"],
		title: "Explosion damages Kerch Crimea Bridge",
		detail: "Explosion damages Kerch Crimea Bridge"
	},
	{
		date: "2022-10-16",
		category: "politics",
		severity: 4,
		countries: ["CHN"],
		title: "Xi Jinping secures third term as CCP general secretary at 20th Congress",
		detail: "Xi Jinping secures third term as CCP general secretary at 20th Congress"
	},
	{
		date: "2022-10-20",
		category: "politics",
		severity: 4,
		countries: ["GBR"],
		title: "Truss resigns after 49 days, shortest premiership, Sunak succeeds Oct 25",
		detail: "Truss resigns after 49 days, shortest premiership, Sunak succeeds Oct 25"
	},
	{
		date: "2022-10-27",
		category: "tech",
		severity: 3,
		countries: [],
		title: "Musk completes Twitter takeover, later rebranded X",
		detail: "Musk completes Twitter takeover, later rebranded X"
	},
	{
		date: "2022-10-30",
		category: "politics",
		severity: 4,
		countries: ["BRA"],
		title: "Lula defeats Bolsonaro in runoff, elected president",
		detail: "Lula defeats Bolsonaro in runoff, elected president"
	},
	{
		date: "2022-11-11",
		category: "economy",
		severity: 3,
		countries: [],
		title: "Crypto exchange FTX collapses, fraud case follows",
		detail: "Crypto exchange FTX collapses, fraud case follows"
	},
	{
		date: "2022-11-16",
		category: "science",
		severity: 3,
		countries: [],
		title: "Artemis I uncrewed Orion lunar mission launches, returns Dec 11",
		detail: "Artemis I uncrewed Orion lunar mission launches, returns Dec 11"
	},
	{
		date: "2022-11-20",
		category: "society",
		severity: 3,
		countries: ["ARG", "FRA", "QAT"],
		title: "FIFA World Cup in Qatar Nov 20-Dec 18, Argentina and Messi win final vs France",
		detail: "FIFA World Cup in Qatar Nov 20-Dec 18, Argentina and Messi win final vs France"
	},
	{
		date: "2022-11-30",
		category: "tech",
		severity: 5,
		countries: [],
		title: "ChatGPT launches Nov 30, sparking generative AI boom",
		detail: "ChatGPT launches Nov 30, sparking generative AI boom"
	},
	{
		date: "2022-12-07",
		category: "politics",
		severity: 5,
		countries: ["CHN"],
		title: "China abruptly ends zero-COVID after protests, reopens Dec 2022",
		detail: "China abruptly ends zero-COVID after protests, reopens Dec 2022"
	},
	{
		date: "2023-01-01",
		category: "politics",
		severity: 3,
		countries: ["USA", "BRA"],
		title: "Lula inaugurated, Bolsonaro in USA",
		detail: "Lula inaugurated, Bolsonaro in USA"
	},
	{
		date: "2023-01-08",
		category: "politics",
		severity: 4,
		countries: ["BRA"],
		title: "Jan 8 Brasília riots, Bolsonaro supporters storm Congress, Supreme Court, Planalto",
		detail: "Jan 8 Brasília riots, Bolsonaro supporters storm Congress, Supreme Court, Planalto"
	},
	{
		date: "2023-01-19",
		category: "war",
		severity: 4,
		countries: ["DEU", "UKR"],
		title: "Germany and allies agree to send Leopard 2 and Abrams tanks",
		detail: "Germany and allies agree to send Leopard 2 and Abrams tanks"
	},
	{
		date: "2023-02-03",
		category: "tech",
		severity: 3,
		countries: ["USA"],
		title: "US shoots down Chinese surveillance balloon",
		detail: "US shoots down Chinese surveillance balloon"
	},
	{
		date: "2023-02-06",
		category: "disaster",
		severity: 5,
		countries: [],
		title: "M7.8 Gaziantep earthquake kills over 50,000 in Turkey and Syria",
		detail: "M7.8 Gaziantep earthquake kills over 50,000 in Turkey and Syria"
	},
	{
		date: "2023-03-10",
		category: "economy",
		severity: 5,
		countries: ["USA"],
		title: "Silicon Valley Bank fails, largest US bank failure since 2008, FDIC intervenes",
		detail: "Silicon Valley Bank fails, largest US bank failure since 2008, FDIC intervenes"
	},
	{
		date: "2023-03-10",
		category: "politics",
		severity: 4,
		countries: ["CHN"],
		title: "Xi re-elected China president Mar 10, third term formalised at NPC",
		detail: "Xi re-elected China president Mar 10, third term formalised at NPC"
	},
	{
		date: "2023-03-17",
		category: "politics",
		severity: 4,
		countries: [],
		title: "ICC issues arrest warrant for Putin over deportation of Ukrainian children",
		detail: "ICC issues arrest warrant for Putin over deportation of Ukrainian children"
	},
	{
		date: "2023-03-19",
		category: "economy",
		severity: 5,
		countries: [],
		title: "UBS agrees state-brokered takeover of Credit Suisse, ending 167-year bank",
		detail: "UBS agrees state-brokered takeover of Credit Suisse, ending 167-year bank"
	},
	{
		date: "2023-04-04",
		category: "politics",
		severity: 4,
		countries: ["FIN"],
		title: "Finland joins NATO as 31st member",
		detail: "Finland joins NATO as 31st member"
	},
	{
		date: "2023-04-15",
		category: "war",
		severity: 5,
		countries: ["SDN"],
		title: "Sudan civil war erupts, Khartoum SAF vs RSF, mass displacement follows",
		detail: "Sudan civil war erupts, Khartoum SAF vs RSF, mass displacement follows"
	},
	{
		date: "2023-04-26",
		category: "tech",
		severity: 4,
		countries: [],
		title: "AI boom accelerates, Nvidia earnings surge forecasts, market cap passes $1tn May",
		detail: "AI boom accelerates, Nvidia earnings surge forecasts, market cap passes $1tn May"
	},
	{
		date: "2023-05-03",
		category: "war",
		severity: 3,
		countries: ["RUS", "UKR"],
		title: "Alleged drone attack on Kremlin, Russia blames Ukraine",
		detail: "Alleged drone attack on Kremlin, Russia blames Ukraine"
	},
	{
		date: "2023-05-25",
		category: "tech",
		severity: 4,
		countries: [],
		title: "Nvidia market cap surges on AI chip demand, becomes most valuable chipmaker",
		detail: "Nvidia market cap surges on AI chip demand, becomes most valuable chipmaker"
	},
	{
		date: "2023-06-06",
		category: "war",
		severity: 5,
		countries: ["UKR"],
		title: "Kakhovka dam destroyed, flooding Kherson, blame traded",
		detail: "Kakhovka dam destroyed, flooding Kherson, blame traded"
	},
	{
		date: "2023-06-08",
		category: "war",
		severity: 5,
		countries: ["UKR"],
		title: "Ukraine launches long-awaited 2023 counteroffensive, limited gains against layered Russian defences",
		detail: "Ukraine launches long-awaited 2023 counteroffensive, limited gains against layered Russian defences"
	},
	{
		date: "2023-06-18",
		category: "disaster",
		severity: 4,
		countries: [],
		title: "Titan submersible implodes near Titanic wreck in North Atlantic, all five aboard lost",
		detail: "Titan submersible implodes near Titanic wreck in North Atlantic, all five aboard lost"
	},
	{
		date: "2023-06-23",
		category: "war",
		severity: 5,
		countries: ["RUS"],
		title: "Wagner mutiny, Prigozhin marches on Moscow, turns back Jun 24",
		detail: "Wagner mutiny, Prigozhin marches on Moscow, turns back Jun 24"
	},
	{
		date: "2023-06-24",
		category: "war",
		severity: 4,
		countries: ["RUS", "BLR"],
		title: "Wagner deal mediated, fighters move to Belarus",
		detail: "Wagner deal mediated, fighters move to Belarus"
	},
	{
		date: "2023-07-17",
		category: "war",
		severity: 4,
		countries: ["RUS"],
		title: "Russia withdraws from Black Sea grain initiative",
		detail: "Russia withdraws from Black Sea grain initiative"
	},
	{
		date: "2023-07-26",
		category: "disaster",
		severity: 4,
		countries: ["NER"],
		title: "Niger coup Jul 26, Gen Tchiani junta, ECOWAS crisis, Sahel juntas consolidate",
		detail: "Niger coup Jul 26, Gen Tchiani junta, ECOWAS crisis, Sahel juntas consolidate"
	},
	{
		date: "2023-08-08",
		category: "disaster",
		severity: 5,
		countries: ["USA"],
		title: "Maui wildfires kill about 100, Lahaina devastated, deadliest US wildfire in century",
		detail: "Maui wildfires kill about 100, Lahaina devastated, deadliest US wildfire in century"
	},
	{
		date: "2023-08-23",
		category: "science",
		severity: 4,
		countries: ["IND"],
		title: "Chandrayaan-3 lands near Moon south pole, first such landing",
		detail: "Chandrayaan-3 lands near Moon south pole, first such landing"
	},
	{
		date: "2023-08-23",
		category: "war",
		severity: 4,
		countries: ["RUS"],
		title: "Prigozhin dies in plane crash in Russia, weeks after mutiny",
		detail: "Prigozhin dies in plane crash in Russia, weeks after mutiny"
	},
	{
		date: "2023-09-08",
		category: "disaster",
		severity: 4,
		countries: ["MAR"],
		title: "M6.8 Al Haouz earthquake kills nearly 3,000",
		detail: "M6.8 Al Haouz earthquake kills nearly 3,000"
	},
	{
		date: "2023-09-09",
		category: "politics",
		severity: 3,
		countries: ["IND"],
		title: "G20 summit in New Delhi, African Union admitted as member",
		detail: "G20 summit in New Delhi, African Union admitted as member"
	},
	{
		date: "2023-09-10",
		category: "disaster",
		severity: 5,
		countries: ["LBY"],
		title: "Storm Daniel floods Derna after dam collapses, thousands killed",
		detail: "Storm Daniel floods Derna after dam collapses, thousands killed"
	},
	{
		date: "2023-09-19",
		category: "war",
		severity: 4,
		countries: ["AZE"],
		title: "Azerbaijan offensive retakes Nagorno-Karabakh, Armenian exodus follows",
		detail: "Azerbaijan offensive retakes Nagorno-Karabakh, Armenian exodus follows"
	},
	{
		date: "2023-10",
		category: "science",
		severity: 3,
		countries: [],
		title: "Peace to Narges Mohammadi, Literature Jon Fosse, Medicine Kariko Weissman, Physics Agostini Krausz…",
		detail:
			"Peace to Narges Mohammadi, Literature Jon Fosse, Medicine Kariko Weissman, Physics Agostini Krausz LHuillier, Chemistry Bawendi Brus Ekimov, Economics Goldin"
	},
	{
		date: "2023-10-07",
		category: "war",
		severity: 5,
		countries: ["ISR"],
		title: "Hamas attack on Israel kills 1,200, about 250 hostages taken, Israel launches Gaza war",
		detail: "Hamas attack on Israel kills 1,200, about 250 hostages taken, Israel launches Gaza war"
	},
	{
		date: "2023-10-27",
		category: "war",
		severity: 5,
		countries: ["ISR"],
		title: "Israel begins large-scale ground offensive in Gaza",
		detail: "Israel begins large-scale ground offensive in Gaza"
	},
	{
		date: "2023-11-24",
		category: "war",
		severity: 4,
		countries: ["ISR"],
		title: "First Gaza ceasefire and hostage-prisoner exchange begins",
		detail: "First Gaza ceasefire and hostage-prisoner exchange begins"
	},
	{
		date: "2023-12-01",
		category: "war",
		severity: 4,
		countries: ["ISR"],
		title: "Gaza truce collapses, Red Sea Houthi shipping attacks escalate",
		detail: "Gaza truce collapses, Red Sea Houthi shipping attacks escalate"
	},
	{
		date: "2024-01-11",
		category: "war",
		severity: 4,
		countries: ["USA", "GBR"],
		title: "US and UK strikes on Houthi targets in Yemen over Red Sea shipping attacks",
		detail: "US and UK strikes on Houthi targets in Yemen over Red Sea shipping attacks"
	},
	{
		date: "2024-01-13",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Lai wins Taiwan presidential election, DPP third term",
		detail: "Lai wins Taiwan presidential election, DPP third term"
	},
	{
		date: "2024-02-16",
		category: "politics",
		severity: 4,
		countries: ["RUS"],
		title: "Alexei Navalny dies in Arctic penal colony, announced by prison service",
		detail: "Alexei Navalny dies in Arctic penal colony, announced by prison service"
	},
	{
		date: "2024-03-22",
		category: "war",
		severity: 4,
		countries: [],
		title: "Terrorist attack on Crocus City Hall concert venue kills over 140",
		detail: "Terrorist attack on Crocus City Hall concert venue kills over 140"
	},
	{
		date: "2024-04-01",
		category: "war",
		severity: 4,
		countries: ["ISR"],
		title: "Israeli strike kills IRGC commanders in Damascus consulate",
		detail: "Israeli strike kills IRGC commanders in Damascus consulate"
	},
	{
		date: "2024-04-13",
		category: "war",
		severity: 5,
		countries: ["ISR"],
		title: "Iran launches first direct missile and drone attack on Israel, Operation True Promise",
		detail: "Iran launches first direct missile and drone attack on Israel, Operation True Promise"
	},
	{
		date: "2024-05-06",
		category: "war",
		severity: 5,
		countries: ["ISR"],
		title: "Israel orders Rafah evacuation and begins Rafah operation",
		detail: "Israel orders Rafah evacuation and begins Rafah operation"
	},
	{
		date: "2024-05-19",
		category: "disaster",
		severity: 4,
		countries: [],
		title: "President Ebrahim Raisi and FM Amirabdollahian die in helicopter crash",
		detail: "President Ebrahim Raisi and FM Amirabdollahian die in helicopter crash"
	},
	{
		date: "2024-06-28",
		category: "politics",
		severity: 4,
		countries: ["USA"],
		title: "Biden poor debate performance vs Trump intensifies pressure to withdraw",
		detail: "Biden poor debate performance vs Trump intensifies pressure to withdraw"
	},
	{
		date: "2024-07-04",
		category: "politics",
		severity: 5,
		countries: ["GBR"],
		title: "Labour landslide in UK general election, Starmer becomes PM Jul 5",
		detail: "Labour landslide in UK general election, Starmer becomes PM Jul 5"
	},
	{
		date: "2024-07-07",
		category: "politics",
		severity: 4,
		countries: ["FRA"],
		title: "Legislative elections produce hung parliament, left alliance first, no majority",
		detail: "Legislative elections produce hung parliament, left alliance first, no majority"
	},
	{
		date: "2024-07-13",
		category: "politics",
		severity: 5,
		countries: ["USA"],
		title: "Trump wounded by gunman at Butler Pennsylvania rally",
		detail: "Trump wounded by gunman at Butler Pennsylvania rally"
	},
	{
		date: "2024-07-21",
		category: "politics",
		severity: 4,
		countries: ["USA"],
		title: "Biden withdraws from 2024 race, endorses Harris",
		detail: "Biden withdraws from 2024 race, endorses Harris"
	},
	{
		date: "2024-07-26",
		category: "society",
		severity: 3,
		countries: [],
		title: "Paris Summer Olympics open Jul 26-Aug 11",
		detail: "Paris Summer Olympics open Jul 26-Aug 11"
	},
	{
		date: "2024-07-28",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Venezuela election disputed, opposition claims González win, Maduro declared winner",
		detail: "Venezuela election disputed, opposition claims González win, Maduro declared winner"
	},
	{
		date: "2024-07-31",
		category: "war",
		severity: 5,
		countries: [],
		title: "Hamas political leader Ismail Haniyeh assassinated in Tehran",
		detail: "Hamas political leader Ismail Haniyeh assassinated in Tehran"
	},
	{
		date: "2024-08-05",
		category: "politics",
		severity: 5,
		countries: ["BGD", "IND"],
		title: "Sheikh Hasina flees Bangladesh to India after uprising, interim government follows",
		detail: "Sheikh Hasina flees Bangladesh to India after uprising, interim government follows"
	},
	{
		date: "2024-08-06",
		category: "war",
		severity: 5,
		countries: ["RUS", "UKR"],
		title: "Ukrainian forces incursion into Russia Kursk region begins, largest cross-border move",
		detail: "Ukrainian forces incursion into Russia Kursk region begins, largest cross-border move"
	},
	{
		date: "2024-08-??",
		category: "health",
		severity: 3,
		countries: [],
		title: "WHO declares mpox PHEIC again Aug 14 over clade Ib in Africa",
		detail: "WHO declares mpox PHEIC again Aug 14 over clade Ib in Africa"
	},
	{
		date: "2024-09-17",
		category: "war",
		severity: 5,
		countries: ["LBN"],
		title: "Exploding pagers attack kills and wounds thousands of Hezbollah members",
		detail: "Exploding pagers attack kills and wounds thousands of Hezbollah members"
	},
	{
		date: "2024-09-18",
		category: "war",
		severity: 5,
		countries: ["LBN"],
		title: "Second wave of device explosions hits Hezbollah communications",
		detail: "Second wave of device explosions hits Hezbollah communications"
	},
	{
		date: "2024-09-27",
		category: "war",
		severity: 5,
		countries: ["LBN", "ISR"],
		title: "Israeli strike kills Hezbollah leader Hassan Nasrallah in Beirut bunker",
		detail: "Israeli strike kills Hezbollah leader Hassan Nasrallah in Beirut bunker"
	},
	{
		date: "2024-10",
		category: "science",
		severity: 3,
		countries: [],
		title:
			"Peace to Nihon Hidankyo atomic bomb survivors, Literature Han Kang, Medicine Ambros Ruvkun, Physics Hinton…",
		detail:
			"Peace to Nihon Hidankyo atomic bomb survivors, Literature Han Kang, Medicine Ambros Ruvkun, Physics Hinton Hopfield, Chemistry Baker Hassabis Jumper, Economics Acemoglu Johnson Robinson"
	},
	{
		date: "2024-10-01",
		category: "war",
		severity: 5,
		countries: ["ISR"],
		title: "Iran launches about 180 ballistic missiles at Israel, Operation True Promise 2",
		detail: "Iran launches about 180 ballistic missiles at Israel, Operation True Promise 2"
	},
	{
		date: "2024-10-07",
		category: "war",
		severity: 5,
		countries: ["LBN", "ISR"],
		title: "Israel ground invasion of southern Lebanon begins, Gaza war continues a year on",
		detail: "Israel ground invasion of southern Lebanon begins, Gaza war continues a year on"
	},
	{
		date: "2024-10-16",
		category: "war",
		severity: 4,
		countries: [],
		title: "Hamas leader Yahya Sinwar killed by IDF in Rafah",
		detail: "Hamas leader Yahya Sinwar killed by IDF in Rafah"
	},
	{
		date: "2024-10-26",
		category: "war",
		severity: 4,
		countries: ["ISR"],
		title: "Israel strikes Iranian air defences and missile sites in retaliation",
		detail: "Israel strikes Iranian air defences and missile sites in retaliation"
	},
	{
		date: "2024-11-05",
		category: "politics",
		severity: 5,
		countries: ["USA"],
		title: "Donald Trump defeats Kamala Harris, wins presidency and popular vote",
		detail: "Donald Trump defeats Kamala Harris, wins presidency and popular vote"
	},
	{
		date: "2024-11-06",
		category: "politics",
		severity: 4,
		countries: ["DEU"],
		title: "Scholz coalition collapses, snap election path to Feb 2025",
		detail: "Scholz coalition collapses, snap election path to Feb 2025"
	},
	{
		date: "2024-11-21",
		category: "politics",
		severity: 4,
		countries: [],
		title: "ICC issues arrest warrants for Netanyahu, Gallant and Hamas leaders",
		detail: "ICC issues arrest warrants for Netanyahu, Gallant and Hamas leaders"
	},
	{
		date: "2024-11-27",
		category: "war",
		severity: 4,
		countries: ["LBN", "ISR"],
		title: "Israel-Hezbollah ceasefire takes effect late November",
		detail: "Israel-Hezbollah ceasefire takes effect late November"
	},
	{
		date: "2024-12-03",
		category: "politics",
		severity: 5,
		countries: [],
		title: "President Yoon Suk Yeol declares martial law, parliament reverses it same night",
		detail: "President Yoon Suk Yeol declares martial law, parliament reverses it same night"
	},
	{
		date: "2024-12-08",
		category: "war",
		severity: 5,
		countries: ["RUS"],
		title: "Bashar al-Assad falls as HTS-led rebels take Damascus, Assad flees to Russia",
		detail: "Bashar al-Assad falls as HTS-led rebels take Damascus, Assad flees to Russia"
	},
	{
		date: "2024-12-14",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Yoon impeached by National Assembly, suspended from duties",
		detail: "Yoon impeached by National Assembly, suspended from duties"
	},
	{
		date: "2025-01-01",
		category: "economy",
		severity: 3,
		countries: ["UKR"],
		title: "Ukraine halts Russian gas transit as deal expires",
		detail: "Ukraine halts Russian gas transit as deal expires"
	},
	{
		date: "2025-01-07",
		category: "disaster",
		severity: 5,
		countries: [],
		title: "Southern California wildfires Jan 7 onward destroy over 13,000 structures, at least 29 dead",
		detail: "Southern California wildfires Jan 7 onward destroy over 13,000 structures, at least 29 dead"
	},
	{
		date: "2025-01-15",
		category: "war",
		severity: 4,
		countries: ["ISR"],
		title: "Israel and Hamas approve ceasefire, hostage exchange, effective Jan 19",
		detail: "Israel and Hamas approve ceasefire, hostage exchange, effective Jan 19"
	},
	{
		date: "2025-01-20",
		category: "politics",
		severity: 5,
		countries: ["USA"],
		title: "Donald Trump inaugurated as 47th US president, begins second-term executive orders and tariff threats",
		detail: "Donald Trump inaugurated as 47th US president, begins second-term executive orders and tariff threats"
	},
	{
		date: "2025-01-27",
		category: "tech",
		severity: 4,
		countries: [],
		title: "DeepSeek AI release triggers sharp tech selloff, Nvidia loses about $600bn in a day",
		detail: "DeepSeek AI release triggers sharp tech selloff, Nvidia loses about $600bn in a day"
	},
	{
		date: "2025-01-29",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Ahmed al-Sharaa appointed Syria transitional president",
		detail: "Ahmed al-Sharaa appointed Syria transitional president"
	},
	{
		date: "2025-02-04",
		category: "politics",
		severity: 4,
		countries: ["USA"],
		title: "Trump proposes US takeover of Gaza at Netanyahu White House visit",
		detail: "Trump proposes US takeover of Gaza at Netanyahu White House visit"
	},
	{
		date: "2025-02-23",
		category: "politics",
		severity: 4,
		countries: ["DEU"],
		title: "German federal election, CDU/CSU largest, AfD second",
		detail: "German federal election, CDU/CSU largest, AfD second"
	},
	{
		date: "2025-02-28",
		category: "politics",
		severity: 5,
		countries: [],
		title: "Trump and JD Vance clash with Zelenskyy at White House",
		detail: "Trump and JD Vance clash with Zelenskyy at White House"
	},
	{
		date: "2025-03-03",
		category: "war",
		severity: 4,
		countries: ["USA", "UKR"],
		title: "Trump administration pauses military aid to Ukraine after Oval Office row",
		detail: "Trump administration pauses military aid to Ukraine after Oval Office row"
	},
	{
		date: "2025-03-08",
		category: "war",
		severity: 4,
		countries: [],
		title: "Mass killings in Alawite coastal region after transitional forces clash with Assad loyalists",
		detail: "Mass killings in Alawite coastal region after transitional forces clash with Assad loyalists"
	},
	{
		date: "2025-03-18",
		category: "war",
		severity: 5,
		countries: ["ISR"],
		title: "Israel breaks Jan ceasefire with large Gaza bombardment",
		detail: "Israel breaks Jan ceasefire with large Gaza bombardment"
	},
	{
		date: "2025-03-19",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Istanbul mayor Ekrem Imamoglu arrested, nationwide protests",
		detail: "Istanbul mayor Ekrem Imamoglu arrested, nationwide protests"
	},
	{
		date: "2025-03-28",
		category: "disaster",
		severity: 5,
		countries: ["MMR"],
		title: "M7.7 Myanmar earthquake kills over 5,400",
		detail: "M7.7 Myanmar earthquake kills over 5,400"
	},
	{
		date: "2025-04-02",
		category: "economy",
		severity: 5,
		countries: [],
		title: "Trump imposes sweeping tariffs, 10 percent baseline, higher reciprocal rates",
		detail: "Trump imposes sweeping tariffs, 10 percent baseline, higher reciprocal rates"
	},
	{
		date: "2025-04-04",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Constitutional Court unanimously removes Yoon from office",
		detail: "Constitutional Court unanimously removes Yoon from office"
	},
	{
		date: "2025-04-21",
		category: "society",
		severity: 4,
		countries: [],
		title: "Pope Francis dies age 88",
		detail: "Pope Francis dies age 88"
	},
	{
		date: "2025-04-22",
		category: "war",
		severity: 4,
		countries: ["IND"],
		title: "Gunmen kill 26 tourists in Pahalgam, Kashmir",
		detail: "Gunmen kill 26 tourists in Pahalgam, Kashmir"
	},
	{
		date: "2025-04-28",
		category: "tech",
		severity: 3,
		countries: ["PRT", "ESP"],
		title: "Massive blackout hits Spain and Portugal for hours",
		detail: "Massive blackout hits Spain and Portugal for hours"
	},
	{
		date: "2025-04-30",
		category: "politics",
		severity: 4,
		countries: ["USA", "UKR"],
		title: "Ukraine-US minerals and reconstruction agreement signed",
		detail: "Ukraine-US minerals and reconstruction agreement signed"
	},
	{
		date: "2025-05-06",
		category: "politics",
		severity: 3,
		countries: ["DEU"],
		title: "Merz elected chancellor after unprecedented first-ballot defeat",
		detail: "Merz elected chancellor after unprecedented first-ballot defeat"
	},
	{
		date: "2025-05-07",
		category: "war",
		severity: 5,
		countries: ["PAK", "IND"],
		title: "India strikes Pakistan and Pakistan-administered Kashmir, Operation Sindoor, brief war to May 10 ceasefire",
		detail: "India strikes Pakistan and Pakistan-administered Kashmir, Operation Sindoor, brief war to May 10 ceasefire"
	},
	{
		date: "2025-05-08",
		category: "politics",
		severity: 4,
		countries: ["USA"],
		title: "Conclave elects Robert Prevost as Pope Leo XIV, first US-born pope",
		detail: "Conclave elects Robert Prevost as Pope Leo XIV, first US-born pope"
	},
	{
		date: "2025-06-01",
		category: "war",
		severity: 5,
		countries: ["UKR"],
		title: "Ukraine drone strikes hit over 40 Russian bombers at airbases",
		detail: "Ukraine drone strikes hit over 40 Russian bombers at airbases"
	},
	{
		date: "2025-06-03",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Lee Jae Myung wins snap presidential election after Yoon removal",
		detail: "Lee Jae Myung wins snap presidential election after Yoon removal"
	},
	{
		date: "2025-06-13",
		category: "war",
		severity: 5,
		countries: ["ISR"],
		title: "Israel strikes Iranian nuclear and military sites, kills commanders incl Hossein Salami",
		detail: "Israel strikes Iranian nuclear and military sites, kills commanders incl Hossein Salami"
	},
	{
		date: "2025-06-22",
		category: "war",
		severity: 5,
		countries: ["USA"],
		title: "US B-2 strikes Fordow, Natanz and Isfahan nuclear sites in Iran",
		detail: "US B-2 strikes Fordow, Natanz and Isfahan nuclear sites in Iran"
	},
	{
		date: "2025-06-23",
		category: "war",
		severity: 4,
		countries: ["QAT"],
		title: "Iran fires missiles at Al Udeid Air Base in Qatar, intercepted",
		detail: "Iran fires missiles at Al Udeid Air Base in Qatar, intercepted"
	},
	{
		date: "2025-06-24",
		category: "war",
		severity: 4,
		countries: ["USA", "ISR"],
		title: "US-brokered ceasefire ends Israel-Iran twelve-day war",
		detail: "US-brokered ceasefire ends Israel-Iran twelve-day war"
	},
	{
		date: "2025-07-04",
		category: "disaster",
		severity: 5,
		countries: [],
		title: "Hill Country Texas floods Jul 4-7 kill at least 135, Camp Mystic hardest hit",
		detail: "Hill Country Texas floods Jul 4-7 kill at least 135, Camp Mystic hardest hit"
	},
	{
		date: "2025-07-13",
		category: "war",
		severity: 4,
		countries: [],
		title: "Druze-Bedouin clashes in Sweida, Israeli strikes follow Jul 16",
		detail: "Druze-Bedouin clashes in Sweida, Israeli strikes follow Jul 16"
	},
	{
		date: "2025-07-24",
		category: "war",
		severity: 4,
		countries: ["KHM", "THA"],
		title: "Border clashes between Thailand and Cambodia kill dozens, displace over 100,000",
		detail: "Border clashes between Thailand and Cambodia kill dozens, displace over 100,000"
	},
	{
		date: "2025-08-08",
		category: "politics",
		severity: 4,
		countries: ["AZE", "ARM"],
		title: "Armenia and Azerbaijan sign peace deal in Washington, ending Nagorno-Karabakh hostilities",
		detail: "Armenia and Azerbaijan sign peace deal in Washington, ending Nagorno-Karabakh hostilities"
	},
	{
		date: "2025-08-15",
		category: "politics",
		severity: 4,
		countries: ["UKR"],
		title: "Trump and Putin meet Anchorage to discuss Ukraine war, no ceasefire agreed",
		detail: "Trump and Putin meet Anchorage to discuss Ukraine war, no ceasefire agreed"
	},
	{
		date: "2025-08-22",
		category: "health",
		severity: 5,
		countries: [],
		title: "UN-backed IPC confirms famine in Gaza City, Phase 5",
		detail: "UN-backed IPC confirms famine in Gaza City, Phase 5"
	},
	{
		date: "2025-08-31",
		category: "disaster",
		severity: 4,
		countries: ["AFG"],
		title: "M6.0 earthquake in eastern Afghanistan kills over 2,200",
		detail: "M6.0 earthquake in eastern Afghanistan kills over 2,200"
	},
	{
		date: "2025-09-08",
		category: "politics",
		severity: 4,
		countries: ["FRA"],
		title: "French PM Francois Bayrou loses confidence vote, government collapses",
		detail: "French PM Francois Bayrou loses confidence vote, government collapses"
	},
	{
		date: "2025-09-08",
		category: "politics",
		severity: 5,
		countries: ["NPL"],
		title: "Gen Z-led protests erupt in Nepal over social media ban and corruption, PM KP Sharma Oli resigns Sep 9",
		detail: "Gen Z-led protests erupt in Nepal over social media ban and corruption, PM KP Sharma Oli resigns Sep 9"
	},
	{
		date: "2025-09-09",
		category: "war",
		severity: 4,
		countries: ["ISR", "QAT"],
		title: "Israeli attack on Hamas leaders in Doha Qatar draws condemnation",
		detail: "Israeli attack on Hamas leaders in Doha Qatar draws condemnation"
	},
	{
		date: "2025-09-10",
		category: "war",
		severity: 5,
		countries: ["UKR", "POL"],
		title: "Russian drones enter Polish airspace during Ukraine attack, Poland invokes NATO Article 4",
		detail: "Russian drones enter Polish airspace during Ukraine attack, Poland invokes NATO Article 4"
	},
	{
		date: "2025-09-10",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Right-wing activist Charlie Kirk shot dead at Utah Valley University event",
		detail: "Right-wing activist Charlie Kirk shot dead at Utah Valley University event"
	},
	{
		date: "2025-09-11",
		category: "politics",
		severity: 4,
		countries: ["BRA"],
		title: "Brazil Supreme Court convicts Jair Bolsonaro, sentences 27 years for coup plot",
		detail: "Brazil Supreme Court convicts Jair Bolsonaro, sentences 27 years for coup plot"
	},
	{
		date: "2025-09-19",
		category: "politics",
		severity: 4,
		countries: ["GBR", "AUS", "CAN", "FRA"],
		title: "UK, Canada and Australia recognise Palestine Sep 21, France follows Sep 22",
		detail: "UK, Canada and Australia recognise Palestine Sep 21, France follows Sep 22"
	},
	{
		date: "2025-10",
		category: "science",
		severity: 3,
		countries: [],
		title: "Peace to Maria Corina Machado Venezuela, Literature Krasznahorkai, Medicine Brunkow Ramsdell Sakaguchi,…",
		detail:
			"Peace to Maria Corina Machado Venezuela, Literature Krasznahorkai, Medicine Brunkow Ramsdell Sakaguchi, Physics Clarke Devoret Martinis, Chemistry Kitagawa Robson Yaghi, Economics Mokyr Howitt Aghion"
	},
	{
		date: "2025-10-01",
		category: "war",
		severity: 4,
		countries: ["ISR"],
		title: "Israel intercepts Gaza aid flotilla, arrests activists from dozens of countries",
		detail: "Israel intercepts Gaza aid flotilla, arrests activists from dozens of countries"
	},
	{
		date: "2025-10-05",
		category: "politics",
		severity: 5,
		countries: ["ISR"],
		title: "Israel and Hamas agree first phase of Gaza peace deal",
		detail: "Israel and Hamas agree first phase of Gaza peace deal"
	},
	{
		date: "2025-10-13",
		category: "war",
		severity: 5,
		countries: ["ISR"],
		title: "Hamas releases last 20 living hostages, Israel releases Palestinian prisoners",
		detail: "Hamas releases last 20 living hostages, Israel releases Palestinian prisoners"
	},
	{
		date: "2025-10-14",
		category: "politics",
		severity: 4,
		countries: ["MDG"],
		title: "Military ousts President Andry Rajoelina after Gen Z protests",
		detail: "Military ousts President Andry Rajoelina after Gen Z protests"
	},
	{
		date: "2025-10-21",
		category: "politics",
		severity: 4,
		countries: ["JPN"],
		title: "Sanae Takaichi becomes Japan first female prime minister Oct 21",
		detail: "Sanae Takaichi becomes Japan first female prime minister Oct 21"
	},
	{
		date: "2025-10-28",
		category: "disaster",
		severity: 5,
		countries: ["JAM"],
		title: "Category 5 Hurricane Melissa hits Jamaica, strongest on record there",
		detail: "Category 5 Hurricane Melissa hits Jamaica, strongest on record there"
	},
	{
		date: "2025-10-29",
		category: "disaster",
		severity: 5,
		countries: ["SDN"],
		title: "RSF mass killings reported in El Fasher Darfur after takeover, estimated thousands",
		detail: "RSF mass killings reported in El Fasher Darfur after takeover, estimated thousands"
	},
	{
		date: "2025-11-17",
		category: "politics",
		severity: 4,
		countries: ["BGD"],
		title: "Sheikh Hasina sentenced to death in absentia by Bangladesh tribunal",
		detail: "Sheikh Hasina sentenced to death in absentia by Bangladesh tribunal"
	},
	{
		date: "2025-11-23",
		category: "politics",
		severity: 4,
		countries: ["GNB", "GIN"],
		title: "Military coup day before election results, President Embalo ousted",
		detail: "Military coup day before election results, President Embalo ousted"
	},
	{
		date: "2025-11-28",
		category: "disaster",
		severity: 4,
		countries: ["LKA", "IND"],
		title: "Flooding and landslides kill over 600 in Sri Lanka and South India",
		detail: "Flooding and landslides kill over 600 in Sri Lanka and South India"
	},
	{
		date: "2025-12-14",
		category: "disaster",
		severity: 4,
		countries: [],
		title: "Mass shooting at Bondi Beach Hanukkah event kills at least 16",
		detail: "Mass shooting at Bondi Beach Hanukkah event kills at least 16"
	},
	{
		date: "2025-12-19",
		category: "economy",
		severity: 4,
		countries: ["UKR"],
		title: "EU leaders approve 90bn euro loan for Ukraine for two years",
		detail: "EU leaders approve 90bn euro loan for Ukraine for two years"
	},
	{
		date: "2025-12-28",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Protests erupt in Iran over inflation and rial collapse, demands against Islamic Republic",
		detail: "Protests erupt in Iran over inflation and rial collapse, demands against Islamic Republic"
	},
	{
		date: "2026-01-03",
		category: "war",
		severity: 5,
		countries: ["USA"],
		title: "US airstrikes in Venezuela capture Nicolas Maduro and Cilia Flores, Operation Absolute Resolve (?)",
		detail: "US airstrikes in Venezuela capture Nicolas Maduro and Cilia Flores, Operation Absolute Resolve (?)"
	},
	{
		date: "2026-01-05",
		category: "politics",
		severity: 4,
		countries: [],
		title: "Delcy Rodriguez sworn in as acting president after Maduro capture",
		detail: "Delcy Rodriguez sworn in as acting president after Maduro capture"
	},
	{
		date: "2026-01-08",
		category: "politics",
		severity: 5,
		countries: [],
		title: "Iranian security forces violently suppress nationwide protests, tens of thousands reportedly killed Jan…",
		detail:
			"Iranian security forces violently suppress nationwide protests, tens of thousands reportedly killed Jan 8-9 (?)"
	},
	{
		date: "2026-01-14",
		category: "politics",
		severity: 4,
		countries: ["GRL", "DNK"],
		title: "Denmark and European allies deploy troops to Greenland amid Trump annexation threats",
		detail: "Denmark and European allies deploy troops to Greenland amid Trump annexation threats"
	},
	{
		date: "2026-01-20",
		category: "politics",
		severity: 4,
		countries: ["USA"],
		title: "United States formally leaves World Health Organization",
		detail: "United States formally leaves World Health Organization"
	},
	{
		date: "2026-01-26",
		category: "war",
		severity: 4,
		countries: [],
		title: "Body of last Israeli hostage Ran Gvili recovered in Gaza, hostage crisis ends per IDF",
		detail: "Body of last Israeli hostage Ran Gvili recovered in Gaza, hostage crisis ends per IDF"
	},
	{
		date: "2026-02-05",
		category: "politics",
		severity: 4,
		countries: ["USA", "RUS"],
		title: "New START nuclear arms treaty between USA and Russia expires without replacement",
		detail: "New START nuclear arms treaty between USA and Russia expires without replacement"
	},
	{
		date: "2026-02-06",
		category: "society",
		severity: 3,
		countries: [],
		title: "Winter Olympics in Milan and Cortina dAmpezzo Feb 6-22 2026",
		detail: "Winter Olympics in Milan and Cortina dAmpezzo Feb 6-22 2026"
	},
	{
		date: "2026-02-08",
		category: "politics",
		severity: 4,
		countries: ["JPN"],
		title: "PM Sanae Takaichi wins landslide supermajority in Japanese general election",
		detail: "PM Sanae Takaichi wins landslide supermajority in Japanese general election"
	},
	{
		date: "2026-02-26",
		category: "war",
		severity: 4,
		countries: ["AFG", "PAK"],
		title: "Pakistan declares open war against Taliban Afghanistan, border war escalates",
		detail: "Pakistan declares open war against Taliban Afghanistan, border war escalates"
	},
	{
		date: "2026-02-28",
		category: "war",
		severity: 5,
		countries: ["USA", "ISR"],
		title: "Israel and USA attack Iran, Supreme Leader Ali Khamenei assassinated, Iran retaliates and closes Hormuz",
		detail: "Israel and USA attack Iran, Supreme Leader Ali Khamenei assassinated, Iran retaliates and closes Hormuz"
	},
	{
		date: "2026-03-02",
		category: "war",
		severity: 5,
		countries: ["LBN", "ISR"],
		title: "Hezbollah launches strikes on Israel in retaliation for Khamenei killing",
		detail: "Hezbollah launches strikes on Israel in retaliation for Khamenei killing"
	},
	{
		date: "2026-03-08",
		category: "politics",
		severity: 5,
		countries: [],
		title: "Mojtaba Khamenei selected as third Supreme Leader of Iran",
		detail: "Mojtaba Khamenei selected as third Supreme Leader of Iran"
	},
	{
		date: "2026-04-01",
		category: "science",
		severity: 5,
		countries: [],
		title: "Artemis II crewed lunar flyby launches Apr 1, first crewed beyond low Earth orbit since 1972",
		detail: "Artemis II crewed lunar flyby launches Apr 1, first crewed beyond low Earth orbit since 1972"
	},
	{
		date: "2026-04-10",
		category: "science",
		severity: 3,
		countries: [],
		title: "Artemis II returns safely, splashdown near San Diego",
		detail: "Artemis II returns safely, splashdown near San Diego"
	},
	{
		date: "2026-04-12",
		category: "politics",
		severity: 4,
		countries: ["HUN"],
		title: "Peter Magyar Tisza Party landslide defeats Viktor Orban, ending 16 years Fidesz rule",
		detail: "Peter Magyar Tisza Party landslide defeats Viktor Orban, ending 16 years Fidesz rule"
	},
	{
		date: "2026-05-16",
		category: "health",
		severity: 4,
		countries: ["UGA"],
		title: "WHO declares Ebola outbreak in DRC Ituri and Uganda a public health emergency",
		detail: "WHO declares Ebola outbreak in DRC Ituri and Uganda a public health emergency"
	},
	{
		date: "2026-06-08",
		category: "disaster",
		severity: 4,
		countries: ["PHL"],
		title: "Magnitude 7.8 earthquake in Philippines kills 107 and injures 1,320",
		detail: "Magnitude 7.8 earthquake in Philippines kills 107 and injures 1,320"
	},
	{
		date: "2026-06-11",
		category: "society",
		severity: 3,
		countries: ["USA", "CAN", "MEX"],
		title: "World Cup in USA Canada Mexico Jun 11-Jul 19 2026",
		detail: "World Cup in USA Canada Mexico Jun 11-Jul 19 2026"
	},
	{
		date: "2026-06-15",
		category: "war",
		severity: 5,
		countries: ["USA"],
		title: "USA and Iran sign Islamabad Memorandum Jun 15-17 to end 2026 Iran war and reopen Hormuz",
		detail: "USA and Iran sign Islamabad Memorandum Jun 15-17 to end 2026 Iran war and reopen Hormuz"
	},
	{
		date: "2026-06-22",
		category: "politics",
		severity: 4,
		countries: ["GBR"],
		title: "Keir Starmer announces resignation as UK prime minister",
		detail: "Keir Starmer announces resignation as UK prime minister"
	},
	{
		date: "2026-06-24",
		category: "disaster",
		severity: 5,
		countries: [],
		title: "Twin M7.2 and M7.5 earthquakes in western Venezuela kill at least 6,500",
		detail: "Twin M7.2 and M7.5 earthquakes in western Venezuela kill at least 6,500"
	},
	{
		date: "2026-07-08",
		category: "war",
		severity: 5,
		countries: ["USA"],
		title: "Trump says Iran agreement over, US resumes strikes on Iran",
		detail: "Trump says Iran agreement over, US resumes strikes on Iran"
	},
	{
		date: "2026-07-19",
		category: "society",
		severity: 3,
		countries: ["ARG", "ESP"],
		title: "Spain beats defending champions Argentina 1-0 in extra time in World Cup final, Ferran Torres 106th minute",
		detail: "Spain beats defending champions Argentina 1-0 in extra time in World Cup final, Ferran Torres 106th minute"
	},
	{
		date: "2026-07-19",
		category: "politics",
		severity: 4,
		countries: ["GBR"],
		title: "Andy Burnham appointed PM by King Charles III succeeding Starmer",
		detail: "Andy Burnham appointed PM by King Charles III succeeding Starmer"
	},
	{
		date: "2026-07-22",
		category: "disaster",
		severity: 4,
		countries: ["PRT", "FRA", "ESP"],
		title: "Wildfires in France Portugal Spain force about 300,000 evacuations Jul 22-30",
		detail: "Wildfires in France Portugal Spain force about 300,000 evacuations Jul 22-30"
	},
	{
		date: "2026-08-10",
		category: "disaster",
		severity: 4,
		countries: ["COL"],
		title: "Earthquake in Colombia kills 358 and injures over 4,600",
		detail: "Earthquake in Colombia kills 358 and injures over 4,600"
	},
	{
		date: "2026-08-12",
		category: "science",
		severity: 2,
		countries: [],
		title: "Total solar eclipse over parts of Europe, first continental Europe since 1999",
		detail: "Total solar eclipse over parts of Europe, first continental Europe since 1999"
	},
	{
		date: "2026-08-24",
		category: "disaster",
		severity: 5,
		countries: ["NPL"],
		title: "Landslide and glacial collapse floods at Nepal-Tibet border kill at least 5,409, Gyirong Port destroyed",
		detail: "Landslide and glacial collapse floods at Nepal-Tibet border kill at least 5,409, Gyirong Port destroyed"
	},
	{
		date: "2026-09-18",
		category: "politics",
		severity: 4,
		countries: ["USA", "GRL", "DNK"],
		title: "Denmark Greenland USA agree expanded US Arctic presence respecting Danish sovereignty, signed Sep 22",
		detail: "Denmark Greenland USA agree expanded US Arctic presence respecting Danish sovereignty, signed Sep 22"
	},
	{
		date: "2026-10",
		category: "science",
		severity: 3,
		countries: [],
		title: "Peace to Navi Pillay, Literature Anne Carson, Medicine Deisseroth Hegemann Nagel, Physics Halzen IceCube,…",
		detail:
			"Peace to Navi Pillay, Literature Anne Carson, Medicine Deisseroth Hegemann Nagel, Physics Halzen IceCube, Chemistry Kagan Soai, Economics Hall Woodford - per 2026 year page (?)"
	},
	{
		date: "2026-10-11",
		category: "tech",
		severity: 4,
		countries: ["FRA"],
		title: "Cyberattack heats hundreds of French supermarket fridges to 50C, France later accuses Iran (?)",
		detail: "Cyberattack heats hundreds of French supermarket fridges to 50C, France later accuses Iran (?)"
	},
	{
		date: "2026-10-17",
		category: "politics",
		severity: 4,
		countries: ["FRA"],
		title: "Hundreds of thousands protest in France and Europe over cost of living and fuel prices",
		detail: "Hundreds of thousands protest in France and Europe over cost of living and fuel prices"
	},
	{
		date: "2026-10-24",
		category: "politics",
		severity: 4,
		countries: ["BRA"],
		title: "Lula defeats Flavio Bolsonaro in runoff, first Brazilian president re-elected to fourth term",
		detail: "Lula defeats Flavio Bolsonaro in runoff, first Brazilian president re-elected to fourth term"
	},
	{
		date: "2026-10-27",
		category: "politics",
		severity: 4,
		countries: ["ISR"],
		title: "Likud-led coalition loses Knesset majority, Gadi Eisenkot forms government Dec 10",
		detail: "Likud-led coalition loses Knesset majority, Gadi Eisenkot forms government Dec 10"
	},
	{
		date: "2026-11-03",
		category: "politics",
		severity: 4,
		countries: ["USA"],
		title: "Democrats achieve blue wave, win House and Senate majorities in 2026 midterms",
		detail: "Democrats achieve blue wave, win House and Senate majorities in 2026 midterms"
	},
	{
		date: "2026-11-18",
		category: "society",
		severity: 3,
		countries: [],
		title: "Rockstar releases GTA VI Nov 18-19, reported $2.36bn first-day sales, biggest entertainment launch",
		detail: "Rockstar releases GTA VI Nov 18-19, reported $2.36bn first-day sales, biggest entertainment launch"
	},
	{
		date: "2026-11-18",
		category: "politics",
		severity: 4,
		countries: ["MMR"],
		title: "ICJ finds Myanmar committed genocide against Rohingya, first state found guilty of genocide by…",
		detail:
			"ICJ finds Myanmar committed genocide against Rohingya, first state found guilty of genocide by international court (?)"
	},
	{
		date: "2026-11-20",
		category: "politics",
		severity: 3,
		countries: [],
		title: "COP31 in Antalya ends without overarching agreement over fossil fuel transition language",
		detail: "COP31 in Antalya ends without overarching agreement over fossil fuel transition language"
	},
	{
		date: "2026-11-29",
		category: "politics",
		severity: 4,
		countries: ["ESP"],
		title: "Alberto Nunez Feijoo right bloc wins majority, defeats Pedro Sanchez coalition",
		detail: "Alberto Nunez Feijoo right bloc wins majority, defeats Pedro Sanchez coalition"
	}
];

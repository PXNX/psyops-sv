/**
 * Curated real-world actors, baseline Jan 2022 -> Dec 2026.
 * Parties (363 in 62 countries), blocs, banks (incl. central banks),
 * companies, oligarchs/business figures and news outlets — compiled
 * Dec 2026 from official sites/Wikipedia infoboxes by research
 * subagents (files cross-checked against late-2026 pages). Domains
 * are official, so logos render via favicon services. Figures marked
 * (?) in the sources were approximate; leader-tenure parentheticals
 * were converted to leaderSince where parseable.
 */
import type { RwBank, RwBloc, RwCompany, RwOutlet, RwParty, RwPerson } from "./types";

export const RW_BLOCS: RwBloc[] = [
	{
		id: "eu",
		name: "European Union",
		short: "EU",
		kind: "union",
		domain: "europa.eu",
		note: "27 members; no new entrants 2022-26. Croatia adopted euro + joined Schengen 1 Jan 2023; Bulgaria adopted the euro 1 Jan 2026 (21st eurozone state). Von der Leyen 2nd Commission term 2024-29 after Jun 2024 EP election (EPP largest).",
		changes: ["2023-01-01 Croatia: euro + Schengen", "2026-01-01 Bulgaria: euro"]
	},
	{
		id: "nato",
		name: "North Atlantic Treaty Organization",
		short: "NATO",
		kind: "alliance",
		domain: "nato.int",
		note: "32 members. Finland joined 4 Apr 2023, Sweden 7 Mar 2024. Mark Rutte Secretary General from 1 Oct 2024 (succeeding Stoltenberg).",
		changes: ["2023-04-04 Finland joins", "2024-03-07 Sweden joins (32nd)"]
	},
	{
		id: "un",
		name: "United Nations",
		short: "UN",
		kind: "other",
		domain: "un.org",
		note: "193 members. US formally left WHO 22 Jan 2026 (per late-2026 records). UNGA voted Sep 2026 for wider Equal Earth projection use."
	},
	{
		id: "brics",
		name: "BRICS",
		short: "BRICS",
		kind: "other",
		note: "Egypt, Ethiopia, Iran, UAE joined 1 Jan 2024; Indonesia became 10th full member 6 Jan 2025; Argentina invited but declined under Milei; Saudi status never publicly confirmed (?).",
		changes: ["2024-01-01 Egypt/Ethiopia/Iran/UAE join", "2025-01-06 Indonesia 10th full member"]
	},
	{
		id: "sco",
		name: "Shanghai Cooperation Organisation",
		short: "SCO",
		kind: "other",
		domain: "sectsco.org",
		note: "Iran joined Jul 2023, Belarus Jul 2024 (10 members).",
		changes: ["2023-07 Iran joins", "2024-07 Belarus joins"]
	},
	{
		id: "asean",
		name: "Association of Southeast Asian Nations",
		short: "ASEAN",
		kind: "other",
		domain: "asean.org",
		note: "Timor-Leste admitted as 11th member Oct 2025 (?).",
		changes: ["2025-10-26 Timor-Leste joins (11th) (?)"]
	},
	{
		id: "au",
		name: "African Union",
		short: "AU",
		kind: "union",
		domain: "au.int",
		note: "AU took permanent G20 seat Sep 2023. Mahamoud Ali Youssouf Commission chair from Feb 2025."
	},
	{
		id: "arab-league",
		name: "Arab League",
		short: "LAS",
		kind: "other",
		domain: "leagueofarabstates.net",
		note: "22 members; Syria readmitted May 2023 after Assad-era suspension lifted post-2024 transition."
	},
	{
		id: "gcc",
		name: "Gulf Cooperation Council",
		short: "GCC",
		kind: "other",
		domain: "gcc-sg.org",
		note: "6 Gulf monarchies; no membership change. Gulf states struck during 2026 Iran war."
	},
	{
		id: "quad",
		name: "Quadrilateral Security Dialogue",
		short: "Quad",
		kind: "alliance",
		note: "US, India, Japan, Australia; no membership change 2022-26."
	},
	{
		id: "aukus",
		name: "AUKUS",
		short: "AUKUS",
		kind: "alliance",
		note: "Australia, UK, US nuclear-submarine pact (2021); implementation continued through 2026."
	},
	{
		id: "coe",
		name: "Council of Europe",
		short: "CoE",
		kind: "other",
		domain: "coe.int",
		note: "Russia expelled 16 Mar 2022 after invading Ukraine.",
		changes: ["2022-03-16 Russia expelled"]
	},
	{
		id: "commonwealth",
		name: "Commonwealth of Nations",
		short: "Commonwealth",
		kind: "other",
		domain: "thecommonwealth.org",
		note: "56 members. Queen Elizabeth II (head) died 8 Sep 2022; Charles III succeeded as head."
	},
	{
		id: "oas",
		name: "Organization of American States",
		short: "OAS",
		kind: "other",
		domain: "oas.org",
		note: "Albert Ramdin (Suriname) Secretary General from 2025 (?), succeeding Luis Almagro."
	},
	{
		id: "ecowas-aes",
		name: "ECOWAS / Alliance of Sahel States",
		short: "ECOWAS-AES",
		kind: "trade",
		domain: "ecowas.int",
		note: "Mali, Burkina Faso, Niger announced exit Jan 2024 (effective 2025 (?)) and formed the Alliance of Sahel States confederation after 2022-23 coups."
	},
	{
		id: "opec",
		name: "OPEC",
		short: "OPEC",
		kind: "trade",
		domain: "opec.org",
		note: "UAE left OPEC 1 May 2026 after six decades. Angola left Jan 2024."
	},
	{
		id: "csto",
		name: "Collective Security Treaty Organization",
		short: "CSTO",
		kind: "alliance",
		domain: "odkb-csto.org",
		note: "Armenia froze participation Feb 2024 but had not formally withdrawn by Dec 2026 (?)."
	},
	{
		id: "cptpp",
		name: "Comprehensive and Progressive Agreement for Trans-Pacific Partnership",
		short: "CPTPP",
		kind: "trade",
		note: "UK joined 15 Dec 2024."
	}
];

export const RW_PARTIES: RwParty[] = [
	{
		id: "labour-party",
		name: "Labour Party",
		short: "Lab",
		country: "GBR",
		ideology: "Social democracy, centre-left",
		leader2022: "Keir Starmer",
		leader2026: "Keir Starmer",
		domain: "labour.org.uk"
	},
	{
		id: "conservative-party",
		name: "Conservative Party",
		short: "Con",
		country: "GBR",
		ideology: "Conservative, centre-right",
		leader2022: "Boris Johnson",
		leader2026: "Kemi Badenoch",
		leaderSince: "2024-11",
		domain: "conservatives.com"
	},
	{
		id: "liberal-democrats",
		name: "Liberal Democrats",
		short: "Lib Dem",
		country: "GBR",
		ideology: "Liberal, centrism",
		leader2022: "Ed Davey",
		leader2026: "Ed Davey",
		domain: "libdems.org.uk"
	},
	{
		id: "reform-uk",
		name: "Reform UK",
		short: "Reform",
		country: "GBR",
		ideology: "Right-populist, nationalism",
		leader2022: "Richard Tice",
		leader2026: "Nigel Farage",
		domain: "reformparty.uk"
	},
	{
		id: "green-party-of-england-and-wales",
		name: "Green Party of England and Wales",
		short: "Green",
		country: "GBR",
		ideology: "Green politics, left",
		leader2022: "Carla Denyer & Adrian Ramsay",
		leader2026: "Zack Polanski",
		leaderSince: "2025-09",
		domain: "greenparty.org.uk"
	},
	{
		id: "scottish-national-party",
		name: "Scottish National Party",
		short: "SNP",
		country: "GBR",
		ideology: "Scottish nationalism, social democracy",
		leader2022: "Nicola Sturgeon",
		leader2026: "John Swinney",
		leaderSince: "2024-05",
		domain: "snp.org"
	},
	{
		id: "plaid-cymru",
		name: "Plaid Cymru",
		short: "Plaid",
		country: "GBR",
		ideology: "Welsh nationalism, democratic socialism",
		leader2022: "Adam Price",
		leader2026: "Rhun ap Iorwerth",
		domain: "plaidcymru.org"
	},
	{
		id: "fianna-f-il",
		name: "Fianna Fáil",
		short: "FF",
		country: "IRL",
		ideology: "Liberal conservatism / centrism",
		leader2022: "Micheál Martin",
		leader2026: "Micheál Martin",
		domain: "fiannafail.ie"
	},
	{
		id: "fine-gael",
		name: "Fine Gael",
		short: "FG",
		country: "IRL",
		ideology: "Christian democracy, liberal conservatism",
		leader2022: "Leo Varadkar",
		leader2026: "Simon Harris",
		domain: "finegael.ie"
	},
	{
		id: "sinn-f-in",
		name: "Sinn Féin",
		short: "SF",
		country: "IRL",
		ideology: "Democratic socialism, Irish republicanism",
		leader2022: "Mary Lou McDonald",
		leader2026: "Mary Lou McDonald",
		domain: "sinnfein.ie"
	},
	{
		id: "labour-party",
		name: "Labour Party",
		short: "Lab",
		country: "IRL",
		ideology: "Social democracy",
		leader2022: "Alan Kelly",
		leader2026: "Ivana Bacik",
		domain: "labour.ie"
	},
	{
		id: "social-democrats",
		name: "Social Democrats",
		short: "SocDem",
		country: "IRL",
		ideology: "Social democracy",
		leader2022: "Catherine Murphy & Róisín Shortall",
		leader2026: "Holly Cairns",
		domain: "socialdemocrats.ie"
	},
	{
		id: "green-party",
		name: "Green Party",
		short: "Green",
		country: "IRL",
		ideology: "Green politics",
		leader2022: "Eamon Ryan",
		leader2026: "Roderic O'Gorman",
		domain: "greenparty.ie"
	},
	{
		id: "renaissance-ex-lrem",
		name: "Renaissance (ex-LREM)",
		short: "RE",
		country: "FRA",
		ideology: "Liberal centrism, pro-EU",
		leader2022: "Emmanuel Macron / Stanislas Guerini",
		leader2026: "Emmanuel Macron",
		domain: "renaissance.eu"
	},
	{
		id: "rassemblement-national-national-rally",
		name: "Rassemblement National (National Rally)",
		short: "RN",
		country: "FRA",
		ideology: "Nationalism, right-populism",
		leader2022: "Marine Le Pen",
		leader2026: "Jordan Bardella",
		domain: "rassemblementnational.fr"
	},
	{
		id: "la-france-insoumise-france-unbowed",
		name: "La France Insoumise (France Unbowed)",
		short: "LFI",
		country: "FRA",
		ideology: "Democratic socialism, left-populism",
		leader2022: "Jean-Luc Mélenchon",
		leader2026: "Jean-Luc Mélenchon",
		domain: "lafranceinsoumise.fr"
	},
	{
		id: "parti-socialiste-socialist-party",
		name: "Parti Socialiste (Socialist Party)",
		short: "PS",
		country: "FRA",
		ideology: "Social democracy",
		leader2022: "Olivier Faure",
		leader2026: "Olivier Faure",
		domain: "parti-socialiste.fr"
	},
	{
		id: "les-r-publicains-the-republicans",
		name: "Les Républicains (The Republicans)",
		short: "LR",
		country: "FRA",
		ideology: "Gaullism, conservatism",
		leader2022: "Christian Jacob",
		leader2026: "Bruno Retailleau",
		leaderSince: "2024-12",
		domain: "les-republicains.fr"
	},
	{
		id: "mouvement-d-mocrate",
		name: "Mouvement Démocrate",
		short: "MoDem",
		country: "FRA",
		ideology: "Centrism, liberal",
		leader2022: "François Bayrou",
		leader2026: "François Bayrou",
		domain: "modem.fr"
	},
	{
		id: "les-cologistes-ex-eelv",
		name: "Les Écologistes (ex-EELV)",
		short: "Eco",
		country: "FRA",
		ideology: "Green politics",
		leader2022: "Julien Bayou",
		leader2026: "Marine Tondelier",
		leaderSince: "2022-12",
		domain: "les-ecologistes.fr"
	},
	{
		id: "christlich-demokratische-union-cdu",
		name: "Christlich Demokratische Union (CDU)",
		short: "CDU",
		country: "DEU",
		ideology: "Christian democracy, conservatism",
		leader2022: "Armin Laschet",
		leader2026: "Friedrich Merz",
		leaderSince: "2022-04",
		domain: "cdu.de"
	},
	{
		id: "christlich-soziale-union-csu-bavaria",
		name: "Christlich-Soziale Union (CSU, Bavaria)",
		short: "CSU",
		country: "DEU",
		ideology: "Christian democracy, conservatism",
		leader2022: "Markus Söder",
		leader2026: "Markus Söder",
		domain: "csu.de"
	},
	{
		id: "sozialdemokratische-partei-spd",
		name: "Sozialdemokratische Partei (SPD)",
		short: "SPD",
		country: "DEU",
		ideology: "Social democracy",
		leader2022: "Saskia Esken & Norbert Walter-Borjans / Lars Klingbeil",
		leader2026: "Lars Klingbeil",
		domain: "spd.de"
	},
	{
		id: "alternative-f-r-deutschland-afd",
		name: "Alternative für Deutschland (AfD)",
		short: "AfD",
		country: "DEU",
		ideology: "Far-right, nationalism",
		leader2022: "Tino Chrupalla & Alice Weidel",
		leader2026: "Alice Weidel & Tino Chrupalla",
		domain: "afd.de"
	},
	{
		id: "b-ndnis-90-die-gr-nen-greens",
		name: "Bündnis 90/Die Grünen (Greens)",
		short: "Grüne",
		country: "DEU",
		ideology: "Green politics",
		leader2022: "Ricarda Lang & Omid Nouripour",
		leader2026: "Felix Banaszak & Franziska Brantner",
		leaderSince: "2024-11",
		domain: "gruene.de"
	},
	{
		id: "die-linke-the-left",
		name: "Die Linke (The Left)",
		short: "Linke",
		country: "DEU",
		ideology: "Democratic socialism",
		leader2022: "Janine Wissler & Susanne Hennig-Wellsow",
		leader2026: "Ines Schwerdtner & Jan van Aken",
		leaderSince: "2025-02",
		domain: "die-linke.de"
	},
	{
		id: "b-ndnis-sahra-wagenknecht",
		name: "Bündnis Sahra Wagenknecht",
		short: "BSW",
		country: "DEU",
		ideology: "Left-conservatism, populism",
		leader2022: "—",
		leader2026: "Sahra Wagenknecht",
		domain: "bsw.de"
	},
	{
		id: "fratelli-d-italia-brothers-of-italy",
		name: "Fratelli d'Italia (Brothers of Italy)",
		short: "FdI",
		country: "ITA",
		ideology: "National conservatism, right",
		leader2022: "Giorgia Meloni",
		leader2026: "Giorgia Meloni",
		domain: "fratelli-italia.it"
	},
	{
		id: "partito-democratico-democratic-party",
		name: "Partito Democratico (Democratic Party)",
		short: "PD",
		country: "ITA",
		ideology: "Social democracy",
		leader2022: "Enrico Letta",
		leader2026: "Elly Schlein",
		leaderSince: "2023-03",
		domain: "partitodemocratico.it"
	},
	{
		id: "lega-league",
		name: "Lega (League)",
		short: "Lega",
		country: "ITA",
		ideology: "Right-populism, nationalism",
		leader2022: "Matteo Salvini",
		leader2026: "Matteo Salvini",
		domain: "lega.it"
	},
	{
		id: "forza-italia",
		name: "Forza Italia",
		short: "FI",
		country: "ITA",
		ideology: "Liberal conservatism",
		leader2022: "Silvio Berlusconi",
		leader2026: "Antonio Tajani",
		domain: "forzaitalia.it"
	},
	{
		id: "movimento-5-stelle-five-star",
		name: "Movimento 5 Stelle (Five Star)",
		short: "M5S",
		country: "ITA",
		ideology: "Populism, anti-establishment",
		leader2022: "Giuseppe Conte",
		leader2026: "Giuseppe Conte",
		domain: "movimento5stelle.it"
	},
	{
		id: "azione",
		name: "Azione",
		short: "Az",
		country: "ITA",
		ideology: "Liberal centrism",
		leader2022: "Carlo Calenda",
		leader2026: "Carlo Calenda",
		domain: "azionepolitica.it"
	},
	{
		id: "italia-viva",
		name: "Italia Viva",
		short: "IV",
		country: "ITA",
		ideology: "Liberal centrism",
		leader2022: "Matteo Renzi",
		leader2026: "Matteo Renzi",
		domain: "italiaviva.it"
	},
	{
		id: "partido-socialista-obrero-espa-ol-psoe",
		name: "Partido Socialista Obrero Español (PSOE)",
		short: "PSOE",
		country: "ESP",
		ideology: "Social democracy",
		leader2022: "Pedro Sánchez",
		leader2026: "Pedro Sánchez",
		domain: "psoe.es"
	},
	{
		id: "partido-popular-pp",
		name: "Partido Popular (PP)",
		short: "PP",
		country: "ESP",
		ideology: "Conservatism",
		leader2022: "Pablo Casado",
		leader2026: "Alberto Núñez Feijóo",
		leaderSince: "2022-04",
		domain: "pp.es"
	},
	{
		id: "vox",
		name: "Vox",
		short: "Vox",
		country: "ESP",
		ideology: "Far-right, nationalism",
		leader2022: "Santiago Abascal",
		leader2026: "Santiago Abascal",
		domain: "voxespana.es"
	},
	{
		id: "sumar",
		name: "Sumar",
		short: "Sumar",
		country: "ESP",
		ideology: "Left-wing, green/social democracy",
		leader2022: "—",
		leader2026: "Yolanda Díaz",
		domain: "sumar.es"
	},
	{
		id: "podemos",
		name: "Podemos",
		short: "Pod",
		country: "ESP",
		ideology: "Left populism",
		leader2022: "Ione Belarra",
		domain: "podemos.info"
	},
	{
		id: "ciudadanos-citizens",
		name: "Ciudadanos (Citizens)",
		short: "Cs",
		country: "ESP",
		ideology: "Liberal centrism",
		leader2022: "Inés Arrimadas",
		leader2026: "Patricia Guasp",
		domain: "ciudadanos-cs.org"
	},
	{
		id: "partido-socialista-ps",
		name: "Partido Socialista (PS)",
		short: "PS",
		country: "PRT",
		ideology: "Social democracy",
		leader2022: "António Costa",
		leader2026: "Pedro Nuno Santos",
		leaderSince: "2024-01",
		domain: "ps.pt"
	},
	{
		id: "partido-social-democrata-psd",
		name: "Partido Social Democrata (PSD)",
		short: "PSD",
		country: "PRT",
		ideology: "Conservatism, liberal conservatism",
		leader2022: "Rui Rio",
		leader2026: "Luís Montenegro",
		leaderSince: "2022-07",
		domain: "psd.pt"
	},
	{
		id: "chega-enough",
		name: "Chega (Enough)",
		short: "CH",
		country: "PRT",
		ideology: "Far-right, nationalism",
		leader2022: "André Ventura",
		leader2026: "André Ventura",
		domain: "partidochega.pt"
	},
	{
		id: "iniciativa-liberal-liberal-initiative",
		name: "Iniciativa Liberal (Liberal Initiative)",
		short: "IL",
		country: "PRT",
		ideology: "Classical liberalism",
		leader2022: "João Cotrim de Figueiredo",
		leader2026: "Mariana Leitão",
		domain: "iniciativaliberal.pt"
	},
	{
		id: "bloco-de-esquerda-left-bloc",
		name: "Bloco de Esquerda (Left Bloc)",
		short: "BE",
		country: "PRT",
		ideology: "Democratic socialism",
		leader2022: "Catarina Martins / Mariana Mortágua",
		leader2026: "Mariana Mortágua",
		domain: "bloco.org"
	},
	{
		id: "partido-comunista-portugu-s-pcp",
		name: "Partido Comunista Português (PCP)",
		short: "PCP",
		country: "PRT",
		ideology: "Communism",
		leader2022: "Jerónimo de Sousa",
		leader2026: "Paulo Raimundo",
		leaderSince: "2022-11",
		domain: "pcp.pt"
	},
	{
		id: "cds-pp-people-s-party",
		name: "CDS-PP (People's Party)",
		short: "CDS",
		country: "PRT",
		ideology: "Christian democracy, conservatism",
		leader2022: "Francisco Rodrigues dos Santos",
		leader2026: "Nuno Melo",
		domain: "cds.pt"
	},
	{
		id: "volkspartij-voor-vrijheid-en-democratie-",
		name: "Volkspartij voor Vrijheid en Democratie (VVD)",
		short: "VVD",
		country: "NLD",
		ideology: "Conservative liberalism",
		leader2022: "Mark Rutte",
		leader2026: "Dilan Yeşilgöz",
		leaderSince: "2023-07",
		domain: "vvd.nl"
	},
	{
		id: "partij-voor-de-vrijheid-pvv",
		name: "Partij voor de Vrijheid (PVV)",
		short: "PVV",
		country: "NLD",
		ideology: "Right-populism, nationalism",
		leader2022: "Geert Wilders",
		leader2026: "Geert Wilders",
		domain: "pvv.nl"
	},
	{
		id: "democraten-66-d66",
		name: "Democraten 66 (D66)",
		short: "D66",
		country: "NLD",
		ideology: "Social liberalism",
		leader2022: "Sigrid Kaag",
		leader2026: "Rob Jetten",
		leaderSince: "2023-08",
		domain: "d66.nl"
	},
	{
		id: "christen-democratisch-app-l-cda",
		name: "Christen-Democratisch Appèl (CDA)",
		short: "CDA",
		country: "NLD",
		ideology: "Christian democracy",
		leader2022: "Wopke Hoekstra",
		leader2026: "Henri Bontenbal",
		domain: "cda.nl"
	},
	{
		id: "groenlinks-pvda",
		name: "GroenLinks–PvdA",
		short: "GL/PvdA",
		country: "NLD",
		ideology: "Green-left / social democracy",
		leader2022: "Jesse Klaver / Attje Kuiken",
		leader2026: "Frans Timmermans",
		domain: "groenlinkspvda.nl"
	},
	{
		id: "boerburgerbeweging-bbb",
		name: "BoerBurgerBeweging (BBB)",
		short: "BBB",
		country: "NLD",
		ideology: "Agrarianism, right-populism",
		leader2022: "Caroline van der Plas",
		leader2026: "Caroline van der Plas",
		domain: "boerburgerbeweging.nl"
	},
	{
		id: "socialistische-partij-sp",
		name: "Socialistische Partij (SP)",
		short: "SP",
		country: "NLD",
		ideology: "Democratic socialism",
		leader2022: "Lilian Marijnissen",
		leader2026: "Jimmy Dijk",
		leaderSince: "2023-12",
		domain: "sp.nl"
	},
	{
		id: "forum-voor-democratie-fvd",
		name: "Forum voor Democratie (FVD)",
		short: "FVD",
		country: "NLD",
		ideology: "National conservatism",
		leader2022: "Thierry Baudet",
		leader2026: "Lidewij de Vos",
		domain: "forumvoordemocratie.nl"
	},
	{
		id: "nieuw-sociaal-contract-nsc",
		name: "Nieuw Sociaal Contract (NSC)",
		short: "NSC",
		country: "NLD",
		ideology: "Christian democracy, centrism",
		leader2022: "—",
		leader2026: "Pieter Omtzigt",
		domain: "nieuwsocialcontract.nl"
	},
	{
		id: "ja21",
		name: "JA21",
		short: "JA21",
		country: "NLD",
		ideology: "Conservative liberalism",
		leader2022: "Joost Eerdmans",
		leader2026: "Joost Eerdmans",
		domain: "ja21.nl"
	},
	{
		id: "nieuw-vlaamse-alliantie-n-va",
		name: "Nieuw-Vlaamse Alliantie (N-VA)",
		short: "N-VA",
		country: "BEL",
		ideology: "Flemish nationalism, conservatism",
		leader2022: "Bart De Wever",
		leader2026: "Bart De Wever",
		domain: "n-va.be"
	},
	{
		id: "mouvement-r-formateur",
		name: "Mouvement Réformateur",
		short: "MR",
		country: "BEL",
		ideology: "Liberal conservatism",
		leader2022: "Georges-Louis Bouchez",
		leader2026: "Georges-Louis Bouchez",
		domain: "mr.be"
	},
	{
		id: "parti-socialiste",
		name: "Parti Socialiste",
		short: "PS",
		country: "BEL",
		ideology: "Social democracy",
		leader2022: "Paul Magnette",
		leader2026: "Paul Magnette",
		domain: "ps.be"
	},
	{
		id: "les-engag-s-ex-cdh",
		name: "Les Engagés (ex-CDH)",
		short: "LE",
		country: "BEL",
		ideology: "Christian democracy, centrism",
		leader2022: "Maxime Prévot",
		leader2026: "Maxime Prévot",
		domain: "lesengages.be"
	},
	{
		id: "vooruit",
		name: "Vooruit",
		short: "Vooruit",
		country: "BEL",
		ideology: "Social democracy",
		leader2022: "Conner Rousseau",
		leader2026: "Conner Rousseau",
		domain: "vooruit.org"
	},
	{
		id: "vlaams-belang",
		name: "Vlaams Belang",
		short: "VB",
		country: "BEL",
		ideology: "Far-right, nationalism",
		leader2022: "Tom Van Grieken",
		leader2026: "Tom Van Grieken",
		domain: "vlaamsbelang.org"
	},
	{
		id: "open-vld",
		name: "Open VLD",
		short: "Open VLD",
		country: "BEL",
		ideology: "Liberalism",
		leader2022: "Egbert Lachaert",
		leader2026: "Eva De Bleeker",
		domain: "openvld.be"
	},
	{
		id: "ecolo-groen",
		name: "Ecolo / Groen",
		short: "Ecolo/Groen",
		country: "BEL",
		ideology: "Green politics",
		leader2022: "Jean-Marc Nollet / Jeremie Vaneeckhout & Nadia Naji",
		domain: "ecolo.be"
	},
	{
		id: "chr-schtlech-sozial-vollekspartei-csv",
		name: "Chrëschtlech Sozial Vollekspartei (CSV)",
		short: "CSV",
		country: "LUX",
		ideology: "Christian democracy, conservatism",
		leader2022: "Frank Engel",
		leader2026: "Luc Frieden",
		domain: "csv.lu"
	},
	{
		id: "luxembourg-socialist-workers-party",
		name: "Luxembourg Socialist Workers' Party",
		short: "LSAP",
		country: "LUX",
		ideology: "Social democracy",
		leader2022: "Yves Cruchten",
		leader2026: "Paulette Lenert",
		domain: "lsap.lu"
	},
	{
		id: "demokratesch-partei",
		name: "Demokratesch Partei",
		short: "DP",
		country: "LUX",
		ideology: "Liberalism",
		leader2022: "Xavier Bettel",
		leader2026: "Xavier Bettel",
		domain: "dp.lu"
	},
	{
		id: "d-i-gr-ng-the-greens",
		name: "déi Gréng (The Greens)",
		short: "Gréng",
		country: "LUX",
		ideology: "Green politics",
		leader2022: "François Benoy",
		leader2026: "Dan Biancalana",
		domain: "greng.lu"
	},
	{
		id: "alternativ-demokratesch-reformpartei",
		name: "Alternativ Demokratesch Reformpartei",
		short: "ADR",
		country: "LUX",
		ideology: "National conservatism",
		leader2022: "Jeff Engelen",
		leader2026: "Fred Keup",
		domain: "adr.lu"
	},
	{
		id: "schweizerische-volkspartei-udc-svp",
		name: "Schweizerische Volkspartei / UDC (SVP)",
		short: "SVP",
		country: "CHE",
		ideology: "National conservatism, right-populism",
		leader2022: "Marco Chiesa",
		leader2026: "Marco Chiesa",
		domain: "svp.ch"
	},
	{
		id: "sozialdemokratische-partei-sp",
		name: "Sozialdemokratische Partei (SP)",
		short: "SP",
		country: "CHE",
		ideology: "Social democracy",
		leader2022: "Cédric Wermuth & Mattea Meyer",
		leader2026: "Cédric Wermuth & Mattea Meyer",
		domain: "sp-ps.ch"
	},
	{
		id: "fdp-die-liberalen-fdp",
		name: "FDP.Die Liberalen (FDP)",
		short: "FDP",
		country: "CHE",
		ideology: "Liberalism",
		leader2022: "Thierry Burkart",
		leader2026: "Thierry Burkart",
		domain: "fdp.ch"
	},
	{
		id: "die-mitte-the-centre-ex-cvp",
		name: "Die Mitte (The Centre, ex-CVP)",
		short: "Mitte",
		country: "CHE",
		ideology: "Christian democracy, centrism",
		leader2022: "Gerhard Pfister",
		leader2026: "Gerhard Pfister",
		domain: "le-centre.ch"
	},
	{
		id: "gr-ne-green-party",
		name: "Grüne (Green Party)",
		short: "Grüne",
		country: "CHE",
		ideology: "Green politics",
		leader2022: "Balthasar Glättli",
		leader2026: "Lisa Mazzone",
		domain: "gruene.ch"
	},
	{
		id: "gr-nliberale-glp",
		name: "Grünliberale (GLP)",
		short: "GLP",
		country: "CHE",
		ideology: "Green liberalism",
		leader2022: "Jürg Grossen",
		leader2026: "Jürg Grossen",
		domain: "grunliberale.ch"
	},
	{
		id: "evangelische-volkspartei-evp",
		name: "Evangelische Volkspartei (EVP)",
		short: "EVP",
		country: "CHE",
		ideology: "Christian democracy",
		leader2022: "Nik Gugger",
		leader2026: "Nik Gugger",
		domain: "evppev.ch"
	},
	{
		id: "sterreichische-volkspartei-vp",
		name: "Österreichische Volkspartei (ÖVP)",
		short: "ÖVP",
		country: "AUT",
		ideology: "Christian democracy, conservatism",
		leader2022: "Karl Nehammer",
		leader2026: "Christian Stocker",
		leaderSince: "2025-01",
		domain: "oevp.at"
	},
	{
		id: "sozialdemokratische-partei-sp",
		name: "Sozialdemokratische Partei (SPÖ)",
		short: "SPÖ",
		country: "AUT",
		ideology: "Social democracy",
		leader2022: "Pamela Rendi-Wagner",
		leader2026: "Andreas Babler",
		leaderSince: "2023-11",
		domain: "spoe.at"
	},
	{
		id: "freiheitliche-partei-fp",
		name: "Freiheitliche Partei (FPÖ)",
		short: "FPÖ",
		country: "AUT",
		ideology: "Far-right, nationalism",
		leader2022: "Herbert Kickl",
		leader2026: "Herbert Kickl",
		domain: "fpoe.at"
	},
	{
		id: "die-gr-nen",
		name: "Die Grünen",
		short: "Grüne",
		country: "AUT",
		ideology: "Green politics",
		leader2022: "Werner Kogler",
		leader2026: "Leonore Gewessler",
		domain: "gruene.at"
	},
	{
		id: "neos-das-neue-sterreich",
		name: "NEOS – Das Neue Österreich",
		short: "NEOS",
		country: "AUT",
		ideology: "Liberalism, centrism",
		leader2022: "Beate Meinl-Reisinger",
		leader2026: "Beate Meinl-Reisinger",
		domain: "neos.eu"
	},
	{
		id: "socialdemokratiet-social-democrats",
		name: "Socialdemokratiet (Social Democrats)",
		short: "S / A",
		country: "DNK",
		ideology: "Social democracy",
		leader2022: "Mette Frederiksen",
		leader2026: "Mette Frederiksen",
		domain: "socialdemokratiet.dk"
	},
	{
		id: "venstre",
		name: "Venstre",
		short: "V",
		country: "DNK",
		ideology: "Liberal conservatism",
		leader2022: "Jakob Ellemann-Jensen",
		leader2026: "Troels Lund Poulsen",
		domain: "venstre.dk"
	},
	{
		id: "dansk-folkeparti-danish-people-s-party",
		name: "Dansk Folkeparti (Danish People's Party)",
		short: "DF",
		country: "DNK",
		ideology: "Right-populism, nationalism",
		leader2022: "Kristian Thulesen Dahl",
		leader2026: "Morten Messerschmidt",
		domain: "danskfolkeparti.dk"
	},
	{
		id: "socialistisk-folkeparti-sf",
		name: "Socialistisk Folkeparti (SF)",
		short: "SF",
		country: "DNK",
		ideology: "Green-left",
		leader2022: "Pia Olsen Dyhr",
		leader2026: "Pia Olsen Dyhr",
		domain: "sf.dk"
	},
	{
		id: "radikale-venstre-social-liberals",
		name: "Radikale Venstre (Social Liberals)",
		short: "RV / B",
		country: "DNK",
		ideology: "Social liberalism",
		leader2022: "Sofie Carsten Nielsen",
		leader2026: "Martin Lidegaard",
		domain: "radikale.dk"
	},
	{
		id: "enhedslisten-red-green-alliance",
		name: "Enhedslisten (Red-Green Alliance)",
		short: "EL",
		country: "DNK",
		ideology: "Left-wing, eco-socialism",
		leader2022: "Pernille Skipper",
		leader2026: "Pelle Dragsted",
		domain: "enhedslisten.dk"
	},
	{
		id: "det-konservative-folkeparti",
		name: "Det Konservative Folkeparti",
		short: "KF / C",
		country: "DNK",
		ideology: "Conservatism",
		leader2022: "Søren Pape Poulsen",
		leader2026: "Mona Juul",
		domain: "konservative.dk"
	},
	{
		id: "liberal-alliance",
		name: "Liberal Alliance",
		short: "LA / I",
		country: "DNK",
		ideology: "Classical liberalism",
		leader2022: "Alex Vanopslahbrougk",
		leader2026: "Alex Vanopslahbrougk",
		domain: "liberalalliance.dk"
	},
	{
		id: "danmarksdemokraterne",
		name: "Danmarksdemokraterne",
		short: "DD",
		country: "DNK",
		ideology: "National conservatism (founded 2022)",
		leader2022: "Inger Støjberg",
		leader2026: "Inger Støjberg",
		domain: "danmarksdemokraterne.dk"
	},
	{
		id: "arbeiderpartiet-labour",
		name: "Arbeiderpartiet (Labour)",
		short: "Ap",
		country: "NOR",
		ideology: "Social democracy",
		leader2022: "Jonas Gahr Støre",
		leader2026: "Jonas Gahr Støre",
		domain: "arbeiderpartiet.no"
	},
	{
		id: "h-yre-conservative",
		name: "Høyre (Conservative)",
		short: "H",
		country: "NOR",
		ideology: "Conservatism",
		leader2022: "Erna Solberg",
		leader2026: "Erna Solberg",
		domain: "hoyre.no"
	},
	{
		id: "fremskrittspartiet-progress-party",
		name: "Fremskrittspartiet (Progress Party)",
		short: "FrP",
		country: "NOR",
		ideology: "Right-populism",
		leader2022: "Sylvi Listhaug",
		leader2026: "Sylvi Listhaug",
		domain: "frp.no"
	},
	{
		id: "senterpartiet-centre-party",
		name: "Senterpartiet (Centre Party)",
		short: "Sp",
		country: "NOR",
		ideology: "Agrarianism, centrism",
		leader2022: "Trygve Slagsvold Vedum",
		leader2026: "Marit Arnstad",
		domain: "senterpartiet.no"
	},
	{
		id: "sosialistisk-venstreparti-sv",
		name: "Sosialistisk Venstreparti (SV)",
		short: "SV",
		country: "NOR",
		ideology: "Democratic socialism",
		leader2022: "Kirsti Bergstø",
		leader2026: "Kirsti Bergstø",
		domain: "sv.no"
	},
	{
		id: "r-dt-red",
		name: "Rødt (Red)",
		short: "R",
		country: "NOR",
		ideology: "Marxism, democratic socialism",
		leader2022: "Bjørnar Moxnes",
		leader2026: "Marie Sneve Martinussen",
		domain: "rodt.no"
	},
	{
		id: "milj-partiet-de-gr-nne-mdg",
		name: "Miljøpartiet De Grønne (MDG)",
		short: "MDG",
		country: "NOR",
		ideology: "Green politics",
		leader2022: "Une Aina Bastholm & Arild Hermstad",
		leader2026: "Arild Hermstad & Casa?",
		domain: "mdg.no"
	},
	{
		id: "venstre-liberal",
		name: "Venstre (Liberal)",
		short: "V",
		country: "NOR",
		ideology: "Social liberalism",
		leader2022: "Guri Melby",
		leader2026: "Guri Melby",
		domain: "venstre.no"
	},
	{
		id: "kristelig-folkeparti-krf",
		name: "Kristelig Folkeparti (KrF)",
		short: "KrF",
		country: "NOR",
		ideology: "Christian democracy",
		leader2022: "Kjell Ingolf Ropstad",
		leader2026: "Dag-Inge Ulstein",
		domain: "krf.no"
	},
	{
		id: "sveriges-socialdemokratiska-arbetarepart",
		name: "Sveriges socialdemokratiska arbetareparti (S)",
		short: "S",
		country: "SWE",
		ideology: "Social democracy",
		leader2022: "Magdalena Andersson",
		leader2026: "Magdalena Andersson",
		domain: "socialdemokraterna.se"
	},
	{
		id: "moderaterna-moderate-party",
		name: "Moderaterna (Moderate Party)",
		short: "M",
		country: "SWE",
		ideology: "Conservative liberalism",
		leader2022: "Ulf Kristersson",
		leader2026: "Ulf Kristersson",
		domain: "moderaterna.se"
	},
	{
		id: "sverigedemokraterna-sweden-democrats",
		name: "Sverigedemokraterna (Sweden Democrats)",
		short: "SD",
		country: "SWE",
		ideology: "Nationalism, right-populism",
		leader2022: "Jimmie Åkesson",
		leader2026: "Jimmie Åkesson",
		domain: "sd.se"
	},
	{
		id: "centerpartiet-centre-party",
		name: "Centerpartiet (Centre Party)",
		short: "C",
		country: "SWE",
		ideology: "Agrarian liberalism, centrism",
		leader2022: "Annie Lööf",
		leader2026: "Elisabeth Thand Ringqvist",
		leaderSince: "2025-05",
		domain: "centerpartiet.se"
	},
	{
		id: "v-nsterpartiet-left-party",
		name: "Vänsterpartiet (Left Party)",
		short: "V",
		country: "SWE",
		ideology: "Democratic socialism",
		leader2022: "Nooshi Dadgostar",
		leader2026: "Nooshi Dadgostar",
		domain: "vansterpartiet.se"
	},
	{
		id: "kristdemokraterna-christian-democrats",
		name: "Kristdemokraterna (Christian Democrats)",
		short: "KD",
		country: "SWE",
		ideology: "Christian democracy",
		leader2022: "Ebba Busch",
		leader2026: "Ebba Busch",
		domain: "kristdemokraterna.se"
	},
	{
		id: "liberalerna-liberals",
		name: "Liberalerna (Liberals)",
		short: "L",
		country: "SWE",
		ideology: "Liberalism",
		leader2022: "Johan Pehrson",
		leader2026: "Simona Mohamsson",
		leaderSince: "2025-05",
		domain: "liberalerna.se"
	},
	{
		id: "milj-partiet-green-party",
		name: "Miljöpartiet (Green Party)",
		short: "MP",
		country: "SWE",
		ideology: "Green politics",
		leader2022: "Märta Stenevi & Per Bolund",
		leader2026: "Daniel Helldén &",
		domain: "mp.se"
	},
	{
		id: "kansallinen-kokoomus-national-coalition",
		name: "Kansallinen Kokoomus (National Coalition)",
		short: "Kok",
		country: "FIN",
		ideology: "Conservative liberalism",
		leader2022: "Petteri Orpo",
		leader2026: "Petteri Orpo",
		domain: "kokoomus.fi"
	},
	{
		id: "suomen-sosialidemokraattinen-puolue-sdp",
		name: "Suomen Sosialidemokraattinen Puolue (SDP)",
		short: "SDP",
		country: "FIN",
		ideology: "Social democracy",
		leader2022: "Sanna Marin",
		leader2026: "Antti Lindtman",
		leaderSince: "2023-09",
		domain: "sdp.fi"
	},
	{
		id: "perussuomalaiset-finns-party",
		name: "Perussuomalaiset (Finns Party)",
		short: "PS",
		country: "FIN",
		ideology: "National conservatism, right-populism",
		leader2022: "Riikka Purra",
		leader2026: "Riikka Purra",
		domain: "perussuomalaiset.fi"
	},
	{
		id: "suomen-keskusta-centre-party",
		name: "Suomen Keskusta (Centre Party)",
		short: "Kesk",
		country: "FIN",
		ideology: "Agrarianism, centrism",
		leader2022: "Annika Saarikko",
		leader2026: "Antti Kaikkonen",
		domain: "keskusta.fi"
	},
	{
		id: "vihre-liitto-green-league",
		name: "Vihreä liitto (Green League)",
		short: "Vihr",
		country: "FIN",
		ideology: "Green politics",
		leader2022: "Maria Ohisalo",
		leader2026: "Sofia Virta",
		leaderSince: "2023-06",
		domain: "vihreat.fi"
	},
	{
		id: "vasemmistoliitto-left-alliance",
		name: "Vasemmistoliitto (Left Alliance)",
		short: "Vas",
		country: "FIN",
		ideology: "Democratic socialism",
		leader2022: "Li Andersson",
		leader2026: "Minja Koskela",
		leaderSince: "2024-10",
		domain: "vasemmisto.fi"
	},
	{
		id: "ruotsalainen-kansanpuolue-swedish-people",
		name: "Ruotsalainen kansanpuolue (Swedish People's Party)",
		short: "RKP",
		country: "FIN",
		ideology: "Liberalism, Swedish-speaking",
		leader2022: "Anna-Maja Henriksson",
		leader2026: "Anders Adlercreutz",
		leaderSince: "2024-06",
		domain: "rkp.fi"
	},
	{
		id: "kristillisdemokraatit-christian-democrat",
		name: "Kristillisdemokraatit (Christian Democrats)",
		short: "KD",
		country: "FIN",
		ideology: "Christian democracy",
		leader2022: "Sari Essayah",
		leader2026: "Sari Essayah",
		domain: "kristillisdemokraatit.fi"
	},
	{
		id: "samfylkingin-social-democratic-alliance",
		name: "Samfylkingin (Social Democratic Alliance)",
		short: "Samf",
		country: "ISL",
		ideology: "Social democracy",
		leader2022: "Kristrún Frostadóttir",
		leader2026: "Kristrún Frostadóttir",
		domain: "samfylkingin.is"
	},
	{
		id: "sj-lfst-isflokkurinn-independence-party",
		name: "Sjálfstæðisflokkurinn (Independence Party)",
		short: "Sjálfst.",
		country: "ISL",
		ideology: "Conservative liberalism",
		leader2022: "Bjarni Benediktsson",
		leader2026: "Guðlaugur Þór Þórðarson",
		domain: "independenceparty.is"
	},
	{
		id: "vinstrihreyfingin-gr-nt-frambo-left-gree",
		name: "Vinstrihreyfingin – grænt framboð (Left-Green)",
		short: "Vg",
		country: "ISL",
		ideology: "Democratic socialism, green",
		leader2022: "Katrín Jakobsdóttir",
		leader2026: "Svandís Svavarsdóttir",
		leaderSince: "2024-04",
		domain: "vg.is"
	},
	{
		id: "frams-knarflokkurinn-progressive-party",
		name: "Framsóknarflokkurinn (Progressive Party)",
		short: "Fram",
		country: "ISL",
		ideology: "Agrarian liberalism",
		leader2022: "Sigurður Ingi Jóhannsson",
		leader2026: "Guðni Ágústsson",
		domain: "framsokn.is"
	},
	{
		id: "vi-reisn-reform",
		name: "Viðreisn (Reform)",
		short: "Viðreisn",
		country: "ISL",
		ideology: "Liberalism",
		leader2022: "Þorgerður Katrín Gunnarsdóttir",
		leader2026: "Þorgerður Katrín Gunnarsdóttir",
		domain: "vidreisn.is"
	},
	{
		id: "mi-flokkurinn-centre-party",
		name: "Miðflokkurinn (Centre Party)",
		short: "Mið",
		country: "ISL",
		ideology: "Centrism, populism",
		leader2022: "Sigmundur Davíð Gunnlaugsson",
		leader2026: "Sigmundur Davíð Gunnlaugsson",
		domain: "midflokkurinn.is"
	},
	{
		id: "flokkur-f-lksins-people-s-party",
		name: "Flokkur fólksins (People's Party)",
		short: "FF",
		country: "ISL",
		ideology: "Populism, welfare",
		leader2022: "Inga Sæland",
		leader2026: "Inga Sæland",
		domain: "flokkurfolksins.is"
	},
	{
		id: "p-ratar-pirate-party",
		name: "Píratar (Pirate Party)",
		short: "Píratar",
		country: "ISL",
		ideology: "Pirate politics",
		leader2022: "task? collective",
		domain: "piratar.is"
	},
	{
		id: "eesti-reformierakond-reform-party",
		name: "Eesti Reformierakond (Reform Party)",
		short: "RE",
		country: "EST",
		ideology: "Liberal conservatism",
		leader2022: "Kaja Kallas",
		leader2026: "Kristen Michal",
		leaderSince: "2024-09",
		domain: "reform.ee"
	},
	{
		id: "eesti-konservatiivne-rahvaerakond-ekre",
		name: "Eesti Konservatiivne Rahvaerakond (EKRE)",
		short: "EKRE",
		country: "EST",
		ideology: "National conservatism",
		leader2022: "Martin Helme",
		leader2026: "Martin Helme",
		domain: "ekre.ee"
	},
	{
		id: "eesti-keskerakond-centre-party",
		name: "Eesti Keskerakond (Centre Party)",
		short: "K",
		country: "EST",
		ideology: "Centrism, social liberalism",
		leader2022: "Jüri Ratas",
		leader2026: "Mihhail Kõlvart",
		leaderSince: "2026-02",
		domain: "keskerakond.ee"
	},
	{
		id: "sotsiaaldemokraatlik-erakond-sde",
		name: "Sotsiaaldemokraatlik Erakond (SDE)",
		short: "SDE",
		country: "EST",
		ideology: "Social democracy",
		leader2022: "Lauri Läänemets",
		leader2026: "Lauri Läänemets",
		domain: "sotsid.ee"
	},
	{
		id: "eesti-200",
		name: "Eesti 200",
		short: "E200",
		country: "EST",
		ideology: "Liberal centrism",
		leader2022: "Kristina Kallas",
		leader2026: "Margus Tsahkna",
		domain: "eesti200.ee"
	},
	{
		id: "jaun-vienot-ba-new-unity",
		name: "Jaunā Vienotība (New Unity)",
		short: "JV",
		country: "LVA",
		ideology: "Christian democracy, liberal conservatism",
		leader2022: "Arturs Krišjānis Kariņš",
		leader2026: "Evika Siliņa",
		domain: "vienotiba.lv"
	},
	{
		id: "za-o-un-zemnieku-savien-ba-union-of-gree",
		name: "Zaļo un Zemnieku savienība (Union of Greens & Farmers)",
		short: "ZZS",
		country: "LVA",
		ideology: "Agrarianism, green conservatism",
		leader2022: "Armands Krauze",
		leader2026: "Armands Krauze",
		domain: "zzs.lv"
	},
	{
		id: "nacion-l-apvien-ba-national-alliance",
		name: "Nacionālā apvienība (National Alliance)",
		short: "NA",
		country: "LVA",
		ideology: "National conservatism",
		leader2022: "Raivis Dzintars",
		leader2026: "Raivis Dzintars",
		domain: "nacionalaapvieniba.lv"
	},
	{
		id: "apvienotais-saraksts-united-list",
		name: "Apvienotais saraksts (United List)",
		short: "AS",
		country: "LVA",
		ideology: "Centrism, regionalism",
		leader2022: "Edgars Tavars",
		leader2026: "Edgars Tavars",
		domain: "apvienotaissaraksts.lv"
	},
	{
		id: "progres-vie-progressives",
		name: "Progresīvie (Progressives)",
		short: "Pro",
		country: "LVA",
		ideology: "Green-left",
		leader2022: "Kaspars Briškens",
		leader2026: "Agnese Lāce",
		domain: "progresivie.lv"
	},
	{
		id: "latvija-pirmaj-viet-latvia-first",
		name: "Latvija Pirmajā vietā (Latvia First)",
		short: "LPV",
		country: "LVA",
		ideology: "Right populism",
		leader2022: "Ainārs Šlesers",
		leader2026: "Ainārs Šlesers",
		domain: "lpv.lv"
	},
	{
		id: "t-vyn-s-s-junga-lietuvos-krik-ionys-demo",
		name: "Tėvynės sąjunga – Lietuvos krikščionys demokratai (Homeland Union)",
		short: "TS-LKD",
		country: "LTU",
		ideology: "Christian democracy, conservatism",
		leader2022: "Ingrida Šimonytė",
		leader2026: "Laurynas Kasčiūnas",
		domain: "ts-lkd.lt"
	},
	{
		id: "lietuvos-socialdemokrat-partija-lsdp",
		name: "Lietuvos socialdemokratų partija (LSDP)",
		short: "LSDP",
		country: "LTU",
		ideology: "Social democracy",
		leader2022: "Vilija Blinkevičiūtė",
		leader2026: "Mindaugas Sinkevičius",
		domain: "lsdp.lt"
	},
	{
		id: "lietuvos-valstie-i-ir-ali-j-s-junga-lv-s",
		name: "Lietuvos valstiečių ir žaliųjų sąjunga (LVŽS)",
		short: "LVŽS",
		country: "LTU",
		ideology: "Agrarianism, green conservatism",
		leader2022: "Ramūnas Karbauskis",
		leader2026: "Ramūnas Karbauskis",
		domain: "lvzspartija.lt"
	},
	{
		id: "lietuvos-respublikos-liberal-s-j-dis-lib",
		name: "Lietuvos Respublikos liberalų sąjūdis (Liberal Movement)",
		short: "LRLS",
		country: "LTU",
		ideology: "Liberal conservatism",
		leader2022: "Viktorija Čmilytė-Nielsen",
		leader2026: "Viktorija Čmilytė-Nielsen",
		domain: "liberalai.lt"
	},
	{
		id: "nemuno-au-ra-nemunas-dawn",
		name: "Nemuno aušra (Nemunas Dawn)",
		short: "NA",
		country: "LTU",
		ideology: "Populism, centrism (founded 2023)",
		leader2022: "—",
		leader2026: "Remigijus Žemaitaitis",
		domain: "nemunoausra.lt"
	},
	{
		id: "laisv-s-partija-freedom-party",
		name: "Laisvės partija (Freedom Party)",
		short: "LP",
		country: "LTU",
		ideology: "Social liberalism",
		leader2022: "Aušrinė Armonaitė",
		leader2026: "Aušrinė Armonaitė",
		domain: "laisvespartija.lt"
	},
	{
		id: "prawo-i-sprawiedliwo-law-and-justice",
		name: "Prawo i Sprawiedliwość (Law and Justice)",
		short: "PiS",
		country: "POL",
		ideology: "National conservatism",
		leader2022: "Jarosław Kaczyński",
		leader2026: "Jarosław Kaczyński",
		domain: "pis.org.pl"
	},
	{
		id: "platforma-obywatelska-civic-platform-koa",
		name: "Platforma Obywatelska (Civic Platform) / Koalicja Obywatelska",
		short: "PO/KO",
		country: "POL",
		ideology: "Liberal conservatism",
		leader2022: "Donald Tusk",
		leader2026: "Donald Tusk",
		domain: "platforma.org"
	},
	{
		id: "polska-2050-poland-2050",
		name: "Polska 2050 (Poland 2050)",
		short: "PL2050",
		country: "POL",
		ideology: "Centrism",
		leader2022: "Szymon Hołownia",
		leader2026: "Szymon Hołownia",
		domain: "polska2050.pl"
	},
	{
		id: "polskie-stronnictwo-ludowe-polish-people",
		name: "Polskie Stronnictwo Ludowe (Polish People's Party)",
		short: "PSL",
		country: "POL",
		ideology: "Agrarianism, centrism",
		leader2022: "Władysław Kosiniak-Kamysz",
		leader2026: "Władysław Kosiniak-Kamysz",
		domain: "psl.pl"
	},
	{
		id: "nowa-lewica-new-left",
		name: "Nowa Lewica (New Left)",
		short: "NL",
		country: "POL",
		ideology: "Social democracy",
		leader2022: "Włodzimierz Czarzasty",
		leader2026: "Włodzimierz Czarzasty",
		domain: "nowalewica.pl"
	},
	{
		id: "konfederacja-confederation",
		name: "Konfederacja (Confederation)",
		short: "Konf",
		country: "POL",
		ideology: "Far-right, libertarian",
		leader2022: "Sławomir Mentzen & Krzysztof Bosak",
		leader2026: "Sławomir Mentzen",
		domain: "konfederacja.pl"
	},
	{
		id: "ano-2011",
		name: "ANO 2011",
		short: "ANO",
		country: "CZE",
		ideology: "Populism, centrism",
		leader2022: "Andrej Babiš",
		leader2026: "Andrej Babiš",
		domain: "ano2011.eu"
	},
	{
		id: "ob-ansk-demokratick-strana-ods",
		name: "Občanská demokratická strana (ODS)",
		short: "ODS",
		country: "CZE",
		ideology: "Conservative liberalism",
		leader2022: "Petr Fiala",
		leader2026: "Martin Kupka",
		leaderSince: "2026-01",
		domain: "ods.cz"
	},
	{
		id: "kdu-sl",
		name: "KDU-ČSL",
		short: "KDU-ČSL",
		country: "CZE",
		ideology: "Christian democracy",
		leader2022: "Marian Jurečka",
		leader2026: "Marian Jurečka",
		domain: "kdu.cz"
	},
	{
		id: "top-09",
		name: "TOP 09",
		short: "TOP 09",
		country: "CZE",
		ideology: "Liberal conservatism",
		leader2022: "Markéta Pekarová Adamová",
		leader2026: "David Hlaváček",
		domain: "top09.cz"
	},
	{
		id: "starostov-a-nez-visl-stan",
		name: "Starostové a nezávislí (STAN)",
		short: "STAN",
		country: "CZE",
		ideology: "Liberal centrism, regionalism",
		leader2022: "Vít Rakušan",
		leader2026: "Vít Rakušan",
		domain: "stan.cz"
	},
	{
		id: "esk-pir-tsk-strana-pirates",
		name: "Česká pirátská strana (Pirates)",
		short: "Piráti",
		country: "CZE",
		ideology: "Pirate politics",
		leader2022: "Ivan Bartoš",
		leader2026: "Zdeněk Hřib",
		leaderSince: "2024-11",
		domain: "pirati.cz"
	},
	{
		id: "svoboda-a-p-m-demokracie-spd",
		name: "Svoboda a přímá demokracie (SPD)",
		short: "SPD",
		country: "CZE",
		ideology: "Far-right, nationalism",
		leader2022: "Tomio Okamura",
		leader2026: "Tomio Okamura",
		domain: "spd.cz"
	},
	{
		id: "motorist-sob-auto",
		name: "Motoristé sobě (AUTO)",
		short: "AUTO",
		country: "CZE",
		ideology: "Right populism (founded 2022)",
		leader2022: "—",
		leader2026: "Petr Macinka",
		domain: "motoriste.eu"
	},
	{
		id: "smer-soci-lna-demokracia",
		name: "Smer – sociálna demokracia",
		short: "Smer",
		country: "SVK",
		ideology: "Social democracy, nationalism",
		leader2022: "Robert Fico",
		leader2026: "Robert Fico",
		domain: "smer.sk"
	},
	{
		id: "progres-vne-slovensko-progressive-slovak",
		name: "Progresívne Slovensko (Progressive Slovakia)",
		short: "PS",
		country: "SVK",
		ideology: "Liberalism, progressivism",
		leader2022: "Michal Šimečka",
		leader2026: "Michal Šimečka",
		domain: "progresivneslovensko.sk"
	},
	{
		id: "hlas-soci-lna-demokracia-voice",
		name: "Hlas – sociálna demokracia (Voice)",
		short: "Hlas",
		country: "SVK",
		ideology: "Social democracy",
		leader2022: "Peter Pellegrini",
		leader2026: "Matúš Šutaj Eštok",
		domain: "hlas.sk"
	},
	{
		id: "slovensko-ex-o-ano",
		name: "Slovensko (ex-OĽaNO)",
		short: "SK",
		country: "SVK",
		ideology: "Conservatism, populism",
		leader2022: "Igor Matovič",
		leader2026: "Igor Matovič",
		domain: "olano.sk"
	},
	{
		id: "kres-anskodemokratick-hnutie-kdh",
		name: "Kresťanskodemokratické hnutie (KDH)",
		short: "KDH",
		country: "SVK",
		ideology: "Christian democracy",
		leader2022: "Milan Majerský",
		leader2026: "Milan Majerský",
		domain: "kdh.sk"
	},
	{
		id: "sloboda-a-solidarita-sas",
		name: "Sloboda a Solidarita (SaS)",
		short: "SaS",
		country: "SVK",
		ideology: "Classical liberalism",
		leader2022: "Richard Sulík",
		leader2026: "Branislav Gröhling",
		domain: "sas.sk"
	},
	{
		id: "slovensk-n-rodn-strana-sns",
		name: "Slovenská národná strana (SNS)",
		short: "SNS",
		country: "SVK",
		ideology: "Nationalism",
		leader2022: "Andrej Danko",
		leader2026: "Andrej Danko",
		domain: "sns.sk"
	},
	{
		id: "fidesz-magyar-polg-ri-sz-vets-g",
		name: "Fidesz – Magyar Polgári Szövetség",
		short: "Fidesz",
		country: "HUN",
		ideology: "National conservatism, right-populism",
		leader2022: "Viktor Orbán",
		leader2026: "Viktor Orbán",
		domain: "fidesz.hu"
	},
	{
		id: "tisztelet-s-szabads-g-tisza",
		name: "Tisztelet és Szabadság (Tisza)",
		short: "Tisza",
		country: "HUN",
		ideology: "Centre-right, pro-EU, anti-corruption populism",
		leader2022: "—",
		leader2026: "Péter Magyar",
		leaderSince: "2024-07",
		domain: "tiszapart.hu"
	},
	{
		id: "kereszt-nydemokrata-n-pp-rt-kdnp",
		name: "Kereszténydemokrata Néppárt (KDNP)",
		short: "KDNP",
		country: "HUN",
		ideology: "Christian democracy",
		leader2022: "Zsolt Semjén",
		leader2026: "Zsolt Semjén",
		domain: "kdnp.hu"
	},
	{
		id: "demokratikus-koal-ci-dk",
		name: "Demokratikus Koalíció (DK)",
		short: "DK",
		country: "HUN",
		ideology: "Social liberalism",
		leader2022: "Ferenc Gyurcsány",
		leader2026: "Klára Dobrev",
		domain: "dkp.hu"
	},
	{
		id: "mi-haz-nk-mozgalom-our-homeland",
		name: "Mi Hazánk Mozgalom (Our Homeland)",
		short: "MH",
		country: "HUN",
		ideology: "Ultranationalism",
		leader2022: "László Toroczkai",
		leader2026: "László Toroczkai",
		domain: "mihazank.hu"
	},
	{
		id: "momentum-mozgalom",
		name: "Momentum Mozgalom",
		short: "Momentum",
		country: "HUN",
		ideology: "Liberal centrism",
		leader2022: "András Fekete-Győr / Anna Donáth",
		leader2026: "— (withdrew 2025)",
		domain: "momentum.hu"
	},
	{
		id: "jobbik",
		name: "Jobbik",
		short: "Jobbik",
		country: "HUN",
		ideology: "National conservatism",
		leader2022: "Péter Jakab",
		leader2026: "László György Lukács",
		domain: "jobbik.hu"
	},
	{
		id: "magyar-szocialista-p-rt-mszp",
		name: "Magyar Szocialista Párt (MSZP)",
		short: "MSZP",
		country: "HUN",
		ideology: "Social democracy",
		leader2022: "Bertalan Tóth",
		leader2026: "— (withdrew Feb 2026)",
		domain: "mszp.hu"
	},
	{
		id: "partidul-social-democrat-psd",
		name: "Partidul Social Democrat (PSD)",
		short: "PSD",
		country: "ROU",
		ideology: "Social democracy",
		leader2022: "Marcel Ciolacu",
		leader2026: "Sorin Grindeanu",
		domain: "psd.ro"
	},
	{
		id: "partidul-na-ional-liberal-pnl",
		name: "Partidul Național Liberal (PNL)",
		short: "PNL",
		country: "ROU",
		ideology: "Liberal conservatism",
		leader2022: "Florin Cîțu / Nicolae Ciucă",
		leader2026: "Ilie Bolojan",
		leaderSince: "2024-11",
		domain: "pnl.ro"
	},
	{
		id: "uniunea-salva-i-rom-nia-usr",
		name: "Uniunea Salvați România (USR)",
		short: "USR",
		country: "ROU",
		ideology: "Liberal centrism, anti-corruption",
		leader2022: "Cătălin Drulă",
		leader2026: "Dominic Fritz",
		domain: "usr.ro"
	},
	{
		id: "alian-a-pentru-unirea-rom-nilor-aur",
		name: "Alianța pentru Unirea Românilor (AUR)",
		short: "AUR",
		country: "ROU",
		ideology: "Far-right nationalism",
		leader2022: "George Simion",
		leader2026: "George Simion",
		domain: "aliantaur.ro"
	},
	{
		id: "s-o-s-rom-nia",
		name: "S.O.S. România",
		short: "SOS",
		country: "ROU",
		ideology: "Far-right",
		leader2022: "Diana Șoșoacă",
		leader2026: "Diana Șoșoacă",
		domain: "sosromania.ro"
	},
	{
		id: "udmr-rmdsz-hungarian-democratic-union",
		name: "UDMR/RMDSZ (Hungarian Democratic Union)",
		short: "UDMR",
		country: "ROU",
		ideology: "Hungarian minority, centrism",
		leader2022: "Hunor Kelemen",
		leader2026: "Hunor Kelemen",
		domain: "udmr.ro"
	},
	{
		id: "gerb-citizens-for-european-development",
		name: "GERB (Citizens for European Development)",
		short: "GERB",
		country: "BGR",
		ideology: "Centre-right conservatism",
		leader2022: "Boyko Borissov",
		leader2026: "Boyko Borissov",
		domain: "gerb.bg"
	},
	{
		id: "bulgarian-socialist-party-bsp",
		name: "Bulgarian Socialist Party (BSP)",
		short: "BSP",
		country: "BGR",
		ideology: "Social democracy",
		leader2022: "Kornelia Ninova",
		leader2026: "Atanas Zafirov",
		domain: "bsp.bg"
	},
	{
		id: "continuation-of-the-change-pp",
		name: "Continuation of the Change (PP)",
		short: "PP",
		country: "BGR",
		ideology: "Anti-corruption liberal centrism",
		leader2022: "Kiril Petkov & Asen Vasilev",
		leader2026: "Kiril Petkov / Asen Vasilev",
		domain: "continuebulgaria.com"
	},
	{
		id: "democrats-for-a-strong-bulgaria-db-allia",
		name: "Democrats for a Strong Bulgaria / DB alliance",
		short: "DB",
		country: "BGR",
		ideology: "Liberal conservatism",
		leader2022: "Hristo Ivanov",
		leader2026: "Atanas Atanasov",
		domain: "db.bg"
	},
	{
		id: "movement-for-rights-and-freedoms-dps",
		name: "Movement for Rights and Freedoms (DPS)",
		short: "DPS",
		country: "BGR",
		ideology: "Liberalism, Turkish minority",
		leader2022: "Mustafa Karadayı",
		leader2026: "Delyan Peevski",
		domain: "dps.bg"
	},
	{
		id: "vazrazhdane-revival",
		name: "Vazrazhdane (Revival)",
		short: "V",
		country: "BGR",
		ideology: "Far-right nationalism",
		leader2022: "Kostadin Kostadinov",
		leader2026: "Kostadin Kostadinov",
		domain: "vazrazhdane.bg"
	},
	{
		id: "there-is-such-a-people-itn",
		name: "There Is Such a People (ITN)",
		short: "ITN",
		country: "BGR",
		ideology: "Populism",
		leader2022: "Slavi Trifonov",
		leader2026: "Slavi Trifonov",
		domain: "itn.bg"
	},
	{
		id: "progressive-bulgaria",
		name: "Progressive Bulgaria",
		short: "PB",
		country: "BGR",
		ideology: "Centrism (Radev's party 2026)",
		leader2022: "—",
		leader2026: "Rumen Radev",
		domain: "progressivebulgaria.bg"
	},
	{
		id: "nea-dimokratia-new-democracy",
		name: "Nea Dimokratia (New Democracy)",
		short: "ND",
		country: "GRC",
		ideology: "Conservative liberalism",
		leader2022: "Kyriakos Mitsotakis",
		leader2026: "Kyriakos Mitsotakis",
		domain: "nd.gr"
	},
	{
		id: "syriza-syriza",
		name: "SYRIZA (Syriza)",
		short: "SYRIZA",
		country: "GRC",
		ideology: "Left-wing, democratic socialism",
		leader2022: "Alexis Tsipras",
		leader2026: "Sokratis Famellos",
		leaderSince: "2024-11",
		domain: "syriza.gr"
	},
	{
		id: "panellinio-sosialistiko-kinima-pasok",
		name: "Panellinio Sosialistiko Kinima (PASOK)",
		short: "PASOK",
		country: "GRC",
		ideology: "Social democracy",
		leader2022: "Nikos Androulakis",
		leader2026: "Nikos Androulakis",
		domain: "pasok.gr"
	},
	{
		id: "kommoynistiko-komma-elladas-kke",
		name: "Kommoynistiko Komma Elladas (KKE)",
		short: "KKE",
		country: "GRC",
		ideology: "Communism",
		leader2022: "Dimitris Koutsoumpas",
		leader2026: "Dimitris Koutsoumpas",
		domain: "kke.gr"
	},
	{
		id: "elliniki-lysi-greek-solution",
		name: "Elliniki Lysi (Greek Solution)",
		short: "EL",
		country: "GRC",
		ideology: "National conservatism",
		leader2022: "Kyriakos Velopoulos",
		leader2026: "Kyriakos Velopoulos",
		domain: "elliniki-lisi.gr"
	},
	{
		id: "plefsi-eleftherias-course-of-freedom",
		name: "Plefsi Eleftherias (Course of Freedom)",
		short: "PE",
		country: "GRC",
		ideology: "Left populism",
		leader2022: "Zoi Konstantopoulou",
		leader2026: "Zoi Konstantopoulou",
		domain: "plefsieleftherias.gr"
	},
	{
		id: "nea-aristera-new-left",
		name: "Nea Aristera (New Left)",
		short: "NA",
		country: "GRC",
		ideology: "Left-wing (2023 split)",
		leader2022: "—",
		leader2026: "Gabriel Sakellaridis",
		domain: "neaaristera.gr"
	},
	{
		id: "hrvatska-demokratska-zajednica-hdz",
		name: "Hrvatska demokratska zajednica (HDZ)",
		short: "HDZ",
		country: "HRV",
		ideology: "Christian democracy, conservatism",
		leader2022: "Andrej Plenković",
		leader2026: "Andrej Plenković",
		domain: "hdz.hr"
	},
	{
		id: "socijaldemokratska-partija-sdp",
		name: "Socijaldemokratska partija (SDP)",
		short: "SDP",
		country: "HRV",
		ideology: "Social democracy",
		leader2022: "Peđa Grbin",
		leader2026: "Peđa Grbin",
		domain: "sdp.hr"
	},
	{
		id: "domovinski-pokret-homeland-movement",
		name: "Domovinski pokret (Homeland Movement)",
		short: "DP",
		country: "HRV",
		ideology: "National conservatism",
		leader2022: "Miroslav Škoro",
		leader2026: "Ivan Penava",
		domain: "domovinskpokret.hr"
	},
	{
		id: "most-bridge",
		name: "Most (Bridge)",
		short: "Most",
		country: "HRV",
		ideology: "Liberal centrism",
		leader2022: "Božo Petrov",
		leader2026: "Božo Petrov",
		domain: "most.hr"
	},
	{
		id: "mo-emo-we-can",
		name: "Možemo! (We Can!)",
		short: "M",
		country: "HRV",
		ideology: "Green-left",
		leader2022: "Tomislav Tomašević & Sandra Benčić",
		domain: "mozemo.hr"
	},
	{
		id: "gibanje-svoboda-freedom-movement",
		name: "Gibanje Svoboda (Freedom Movement)",
		short: "GS",
		country: "SVN",
		ideology: "Liberal centrism",
		leader2022: "Robert Golob",
		leader2026: "Robert Golob",
		domain: "gibanjesvoboda.si"
	},
	{
		id: "slovenska-demokratska-stranka-sds",
		name: "Slovenska demokratska stranka (SDS)",
		short: "SDS",
		country: "SVN",
		ideology: "Conservative liberalism",
		leader2022: "Janez Janša",
		leader2026: "Janez Janša",
		domain: "sds.si"
	},
	{
		id: "socialni-demokrati-sd",
		name: "Socialni demokrati (SD)",
		short: "SD",
		country: "SVN",
		ideology: "Social democracy",
		leader2022: "Tanja Fajon",
		leader2026: "Matjaž Han",
		domain: "socialnidemokrati.si"
	},
	{
		id: "levica-the-left",
		name: "Levica (The Left)",
		short: "Levica",
		country: "SVN",
		ideology: "Democratic socialism",
		leader2022: "Luka Mesec",
		leader2026: "Luka Mesec",
		domain: "levica.si"
	},
	{
		id: "nova-slovenija-nsi",
		name: "Nova Slovenija (NSi)",
		short: "NSi",
		country: "SVN",
		ideology: "Christian democracy",
		leader2022: "Matej Tonin",
		leader2026: "Matej Tonin",
		domain: "nsi.si"
	},
	{
		id: "srpska-napredna-stranka-sns",
		name: "Srpska napredna stranka (SNS)",
		short: "SNS",
		country: "SRB",
		ideology: "National conservatism, populism",
		leader2022: "Aleksandar Vučić",
		leader2026: "Miloš Vučević",
		domain: "sns.org.rs"
	},
	{
		id: "socijalisti-ka-partija-srbije-sps",
		name: "Socijalistička partija Srbije (SPS)",
		short: "SPS",
		country: "SRB",
		ideology: "Social democracy",
		leader2022: "Ivica Dačić",
		leader2026: "Ivica Dačić",
		domain: "sps.rs"
	},
	{
		id: "stranka-slobode-i-pravde-ssp",
		name: "Stranka slobode i pravde (SSP)",
		short: "SSP",
		country: "SRB",
		ideology: "Social liberalism, opposition",
		leader2022: "Dragan Đilas",
		leader2026: "Dragan Đilas / Marinika Tepić",
		domain: "partyoffreedomandjustice.rs"
	},
	{
		id: "narodna-stranka-srce-etc",
		name: "Narodna stranka / SRCE etc",
		short: "Narodna stranka / SRCE etc",
		country: "SRB",
		ideology: "Opposition",
		leader2022: "Vuk Jeremić / Zdravko Ponoš",
		domain: "narodna.org.rs"
	},
	{
		id: "adalet-ve-kalk-nma-partisi-akp",
		name: "Adalet ve Kalkınma Partisi (AKP)",
		short: "AKP",
		country: "TUR",
		ideology: "Islamist conservatism",
		leader2022: "Recep Tayyip Erdoğan",
		leader2026: "Recep Tayyip Erdoğan",
		domain: "akparti.org.tr"
	},
	{
		id: "cumhuriyet-halk-partisi-chp",
		name: "Cumhuriyet Halk Partisi (CHP)",
		short: "CHP",
		country: "TUR",
		ideology: "Social democracy, Kemalism",
		leader2022: "Kemal Kılıçdaroğlu",
		leader2026: "Özgür Özel",
		leaderSince: "2023-11",
		domain: "chp.org.tr"
	},
	{
		id: "milliyet-i-hareket-partisi-mhp",
		name: "Milliyetçi Hareket Partisi (MHP)",
		short: "MHP",
		country: "TUR",
		ideology: "Ultranationalism",
		leader2022: "Devlet Bahçeli",
		leader2026: "Devlet Bahçeli",
		domain: "mhp.org.tr"
	},
	{
		id: "halklar-n-e-itlik-ve-demokrasi-partisi-d",
		name: "Halkların Eşitlik ve Demokrasi Partisi (DEM, ex-HDP)",
		short: "DEM",
		country: "TUR",
		ideology: "Kurdish rights, democratic socialism",
		leader2022: "Mithat Sancar / Pervin Buldan",
		leader2026: "Tuncer Bakırhan & Tülay Hatimoğulları",
		domain: "demparti.org.tr"
	},
	{
		id: "i-yi-parti-good-party",
		name: "İYİ Parti (Good Party)",
		short: "İYİ",
		country: "TUR",
		ideology: "National conservatism",
		leader2022: "Meral Akşener",
		leader2026: "Müsavat Dervişoğlu",
		leaderSince: "2024-04",
		domain: "iyiparti.org.tr"
	},
	{
		id: "zafer-partisi-victory-party",
		name: "Zafer Partisi (Victory Party)",
		short: "Zafer",
		country: "TUR",
		ideology: "Ultranationalism",
		leader2022: "Ümit Özdağ",
		leader2026: "Ümit Özdağ",
		domain: "zaferpartisi.org.tr"
	},
	{
		id: "democratic-party",
		name: "Democratic Party",
		short: "Dem",
		country: "USA",
		ideology: "Liberalism, social liberalism",
		leader2022: "Jaime Harrison",
		leader2026: "Ken Martin",
		domain: "democrats.org"
	},
	{
		id: "republican-party",
		name: "Republican Party",
		short: "Rep / GOP",
		country: "USA",
		ideology: "Conservatism, right-populism (Trump era)",
		leader2022: "Ronna McDaniel",
		leader2026: "Michael Whatley",
		domain: "gop.com"
	},
	{
		id: "libertarian-party",
		name: "Libertarian Party",
		short: "Lib",
		country: "USA",
		ideology: "Libertarianism",
		leader2022: "Angela McArdle",
		leader2026: "Angela McArdle",
		domain: "lp.org"
	},
	{
		id: "liberal-party-of-canada",
		name: "Liberal Party of Canada",
		short: "Lib",
		country: "CAN",
		ideology: "Liberalism, centrism",
		leader2022: "Justin Trudeau",
		leader2026: "Mark Carney",
		leaderSince: "2025-03",
		domain: "liberal.ca"
	},
	{
		id: "conservative-party-of-canada",
		name: "Conservative Party of Canada",
		short: "Con",
		country: "CAN",
		ideology: "Conservatism",
		leader2022: "Pierre Poilievre",
		leader2026: "Pierre Poilievre",
		domain: "conservative.ca"
	},
	{
		id: "new-democratic-party",
		name: "New Democratic Party",
		short: "NDP",
		country: "CAN",
		ideology: "Social democracy",
		leader2022: "Jagmeet Singh",
		leader2026: "Avi Lewis",
		domain: "ndp.ca"
	},
	{
		id: "bloc-qu-b-cois",
		name: "Bloc Québécois",
		short: "BQ",
		country: "CAN",
		ideology: "Quebec nationalism, social democracy",
		leader2022: "Yves-François Blanchet",
		leader2026: "Yves-François Blanchet",
		domain: "blocquebecois.org"
	},
	{
		id: "green-party-of-canada",
		name: "Green Party of Canada",
		short: "Green",
		country: "CAN",
		ideology: "Green politics",
		leader2022: "Elizabeth May & Amita Kuttner",
		leader2026: "Elizabeth May",
		domain: "greenparty.ca"
	},
	{
		id: "people-s-party-of-canada",
		name: "People's Party of Canada",
		short: "PPC",
		country: "CAN",
		ideology: "Right-populism",
		leader2022: "Maxime Bernier",
		leader2026: "Maxime Bernier",
		domain: "peoplesparty.ca"
	},
	{
		id: "movimiento-regeneraci-n-nacional",
		name: "Movimiento Regeneración Nacional",
		short: "Morena",
		country: "MEX",
		ideology: "Left nationalism, populism",
		leader2022: "Mario Delgado",
		leader2026: "Luisa María Alcalde",
		leaderSince: "2024-10",
		domain: "morena.si"
	},
	{
		id: "partido-acci-n-nacional",
		name: "Partido Acción Nacional",
		short: "PAN",
		country: "MEX",
		ideology: "Conservative liberalism",
		leader2022: "Marko Cortés",
		leader2026: "Jorge Romero",
		leaderSince: "2024-11",
		domain: "pan.org.mx"
	},
	{
		id: "partido-revolucionario-institucional",
		name: "Partido Revolucionario Institucional",
		short: "PRI",
		country: "MEX",
		ideology: "Centrism, former ruling",
		leader2022: "Alejandro Moreno",
		leader2026: "Alejandro Moreno",
		domain: "pri.org.mx"
	},
	{
		id: "movimiento-ciudadano",
		name: "Movimiento Ciudadano",
		short: "MC",
		country: "MEX",
		ideology: "Centrism, social liberalism",
		leader2022: "Dante Delgado",
		leader2026: "Jorge Álvarez Máynez",
		domain: "movimientociudadano.mx"
	},
	{
		id: "partido-verde-ecologista",
		name: "Partido Verde Ecologista",
		short: "PVEM",
		country: "MEX",
		ideology: "Green, opportunistic centrism",
		leader2022: "Karen Castrejón",
		leader2026: "Karen Castrejón",
		domain: "verde.org.mx"
	},
	{
		id: "pacto-hist-rico-historic-pact-colombia-h",
		name: "Pacto Histórico (Historic Pact) / Colombia Humana",
		short: "PH",
		country: "COL",
		ideology: "Left-wing",
		leader2022: "Gustavo Petro",
		leader2026: "Iván Cepeda",
		domain: "pactohistorico.co"
	},
	{
		id: "partido-liberal-colombiano",
		name: "Partido Liberal Colombiano",
		short: "PLC",
		country: "COL",
		ideology: "Liberalism",
		leader2022: "César Gaviria",
		leader2026: "César Gaviria",
		domain: "plc.org.co"
	},
	{
		id: "partido-conservador-colombiano",
		name: "Partido Conservador Colombiano",
		short: "PCC",
		country: "COL",
		ideology: "Conservatism",
		leader2022: "Efraín Cepeda",
		leader2026: "Efraín Cepeda",
		domain: "conservador.org"
	},
	{
		id: "centro-democr-tico",
		name: "Centro Democrático",
		short: "CD",
		country: "COL",
		ideology: "Right-wing conservatism",
		leader2022: "Álvaro Uribe founder",
		leader2026: "Gabriel Vallejo",
		domain: "centrodemocratico.com"
	},
	{
		id: "defensores-de-la-patria-defenders-of-the",
		name: "Defensores de la Patria (Defenders of the Homeland)",
		short: "DP",
		country: "COL",
		ideology: "Far-right (founded movement 2025)",
		leader2022: "—",
		leader2026: "Abelardo de la Espriella",
		domain: "defensoresdelapatria.co"
	},
	{
		id: "cambio-radical",
		name: "Cambio Radical",
		short: "CR",
		country: "COL",
		ideology: "Liberal centrism",
		leader2022: "Germán Vargas Lleras",
		leader2026: "Germán Vargas Lleras",
		domain: "cambiordical.com.co"
	},
	{
		id: "mais",
		name: "MAIS",
		short: "MAIS",
		country: "COL",
		ideology: "Indigenous, left",
		leader2022: "Martha Peralta",
		leader2026: "Martha Peralta",
		domain: "mais.com.co"
	},
	{
		id: "partido-dos-trabalhadores-workers-party",
		name: "Partido dos Trabalhadores (Workers' Party)",
		short: "PT",
		country: "BRA",
		ideology: "Social democracy, left",
		leader2022: "Gleisi Hoffmann",
		leader2026: "Edinho Silva",
		domain: "pt.org.br"
	},
	{
		id: "partido-liberal",
		name: "Partido Liberal",
		short: "PL",
		country: "BRA",
		ideology: "Right-wing liberalism, Bolsonarism",
		leader2022: "Valdemar Costa Neto",
		leader2026: "Valdemar Costa Neto",
		domain: "pl22.com.br"
	},
	{
		id: "uni-o-brasil",
		name: "União Brasil",
		short: "UB",
		country: "BRA",
		ideology: "Centrism, liberal conservatism",
		leader2022: "Luciano Bivar",
		leader2026: "Antônio Rueda",
		domain: "uniaobrasil.org.br"
	},
	{
		id: "movimento-democr-tico-brasileiro",
		name: "Movimento Democrático Brasileiro",
		short: "MDB",
		country: "BRA",
		ideology: "Centrism",
		leader2022: "Baleia Rossi",
		leader2026: "Baleia Rossi",
		domain: "mdb.org.br"
	},
	{
		id: "partido-social-democr-tico",
		name: "Partido Social Democrático",
		short: "PSD",
		country: "BRA",
		ideology: "Centrism",
		leader2022: "Gilberto Kassab",
		leader2026: "Gilberto Kassab",
		domain: "psd.org.br"
	},
	{
		id: "partido-socialista-brasileiro",
		name: "Partido Socialista Brasileiro",
		short: "PSB",
		country: "BRA",
		ideology: "Social democracy",
		leader2022: "Carlos Siqueira",
		leader2026: "Carlos Siqueira",
		domain: "psb40.org.br"
	},
	{
		id: "podemos",
		name: "Podemos",
		short: "Pod",
		country: "BRA",
		ideology: "Centrism, populism",
		leader2022: "Renata Abreu",
		leader2026: "Renata Abreu",
		domain: "podemos.org.br"
	},
	{
		id: "partido-novo",
		name: "Partido Novo",
		short: "Novo",
		country: "BRA",
		ideology: "Classical liberalism",
		leader2022: "Eduardo Ribeiro",
		leader2026: "Eduardo Ribeiro",
		domain: "novo.org.br"
	},
	{
		id: "republicanos",
		name: "Republicanos",
		short: "Rep",
		country: "BRA",
		ideology: "Conservative liberalism",
		leader2022: "Marcos Pereira",
		leader2026: "Marcos Pereira",
		domain: "republicanos10.org.br"
	},
	{
		id: "psol",
		name: "PSOL",
		short: "PSOL",
		country: "BRA",
		ideology: "Left-wing democratic socialism",
		leader2022: "Juliano Medeiros / Luiza Erundina",
		leader2026: "Paula Corradi",
		domain: "psol50.org.br"
	},
	{
		id: "partido-republicano",
		name: "Partido Republicano",
		short: "Rep",
		country: "CHL",
		ideology: "Far-right, national conservatism",
		leader2022: "José Antonio Kast",
		leader2026: "Arturo Squella",
		domain: "partidorepublicano.cl"
	},
	{
		id: "renovaci-n-nacional",
		name: "Renovación Nacional",
		short: "RN",
		country: "CHL",
		ideology: "Conservative liberalism",
		leader2022: "Francisco Chahuán",
		leader2026: "Rodrigo Galilea",
		domain: "rn.cl"
	},
	{
		id: "uni-n-dem-crata-independiente",
		name: "Unión Demócrata Independiente",
		short: "UDI",
		country: "CHL",
		ideology: "Christian democracy, conservatism",
		leader2022: "Javier Macaya",
		leader2026: "María José Hoffmann",
		domain: "udi.cl"
	},
	{
		id: "partido-comunista",
		name: "Partido Comunista",
		short: "PC",
		country: "CHL",
		ideology: "Communism",
		leader2022: "Guillermo Teillier",
		leader2026: "Lautaro Carmona",
		domain: "pcchile.cl"
	},
	{
		id: "frente-amplio-fa-party-2024-merger",
		name: "Frente Amplio / FA party (2024 merger)",
		short: "FA",
		country: "CHL",
		ideology: "Left-wing",
		leader2022: "Gabriel Boric",
		leader2026: "Constance Hadad",
		domain: "frenteamplio.org"
	},
	{
		id: "partido-socialista",
		name: "Partido Socialista",
		short: "PS",
		country: "CHL",
		ideology: "Social democracy",
		leader2022: "Paulina Vodanovic",
		leader2026: "Paulina Vodanovic",
		domain: "psocialista.cl"
	},
	{
		id: "partido-por-la-democracia",
		name: "Partido por la Democracia",
		short: "PPD",
		country: "CHL",
		ideology: "Social liberalism",
		leader2022: "Natalia Piergentili",
		leader2026: "Natalia Piergentili",
		domain: "ppd.cl"
	},
	{
		id: "ev-poli",
		name: "Evópoli",
		short: "Evópoli",
		country: "CHL",
		ideology: "Liberal centrism",
		leader2022: "Gloria Hutt",
		leader2026: "Gloria Hutt",
		domain: "evopoli.cl"
	},
	{
		id: "la-libertad-avanza",
		name: "La Libertad Avanza",
		short: "LLA",
		country: "ARG",
		ideology: "Right-libertarianism, far-right",
		leader2022: "Javier Milei",
		leader2026: "Javier Milei",
		domain: "lalibertadavanza.com"
	},
	{
		id: "partido-justicialista-peronist",
		name: "Partido Justicialista (Peronist)",
		short: "PJ",
		country: "ARG",
		ideology: "Peronism, centre-left",
		leader2022: "Alberto Fernández",
		leader2026: "Cristina Fernández de Kirchner",
		leaderSince: "2024-12",
		domain: "pj.org.ar"
	},
	{
		id: "uni-n-c-vica-radical",
		name: "Unión Cívica Radical",
		short: "UCR",
		country: "ARG",
		ideology: "Social liberalism, radicalism",
		leader2022: "Gerardo Morales",
		leader2026: "Martín Lousteau",
		leaderSince: "2023-12",
		domain: "ucr.org.ar"
	},
	{
		id: "propuesta-republicana",
		name: "Propuesta Republicana",
		short: "PRO",
		country: "ARG",
		ideology: "Liberal conservatism, centre-right",
		leader2022: "Patricia Bullrich",
		leader2026: "Mauricio Macri",
		leaderSince: "2024-03",
		domain: "pro.com.ar"
	},
	{
		id: "coalici-n-c-vica-ari",
		name: "Coalición Cívica ARI",
		short: "CC-ARI",
		country: "ARG",
		ideology: "Liberal centrism",
		leader2022: "Elisa Carrió",
		leader2026: "Elisa Carrió",
		domain: "coalicioncivica.org.ar"
	},
	{
		id: "chinese-communist-party",
		name: "Chinese Communist Party",
		short: "CCP / CPC",
		country: "CHN",
		ideology: "Marxism-Leninism, Chinese characteristics, Xi Jinping Thought",
		leader2022: "Xi Jinping",
		leader2026: "Xi Jinping",
		domain: "12371.cn"
	},
	{
		id: "liberal-democratic-party",
		name: "Liberal Democratic Party",
		short: "LDP",
		country: "JPN",
		ideology: "Conservatism, nationalism",
		leader2022: "Fumio Kishida",
		leader2026: "Sanae Takaichi",
		domain: "jimin.jp"
	},
	{
		id: "constitutional-democratic-party",
		name: "Constitutional Democratic Party",
		short: "CDP",
		country: "JPN",
		ideology: "Centrist/progressive, social liberalism",
		leader2022: "Yukio Edano → Yoshihiko Noda",
		leader2026: "Merged Jan 2026 into Centrist Reform Alliance",
		domain: "cdp-japan.jp"
	},
	{
		id: "komeito",
		name: "Komeito",
		short: "Komeito",
		country: "JPN",
		ideology: "Centrist, Buddhist-inspired, welfare",
		leader2022: "Natsuo Yamaguchi → Keiichi Ishii",
		leader2026: "CRA co-leader Jan–Feb 2026, then resigned",
		domain: "komeito.or.jp"
	},
	{
		id: "japan-innovation-party-nippon-ishin-no-k",
		name: "Japan Innovation Party (Nippon Ishin no Kai)",
		short: "Ishin",
		country: "JPN",
		ideology: "Libertarian conservatism, Osaka regionalism, anti-establishment",
		leader2022: "Ichirō Matsui → Nobuyuki Baba",
		leader2026: "Hirofumi Yoshimura + Fumitake Fujita",
		domain: "oishin.jp"
	},
	{
		id: "democratic-party-for-the-people",
		name: "Democratic Party For the People",
		short: "DPP / DPFP",
		country: "JPN",
		ideology: "Conservative/liberal centrist",
		leader2022: "Yūichirō Tamaki",
		leader2026: "Yūichirō Tamaki",
		domain: "dpp.or.jp"
	},
	{
		id: "japanese-communist-party",
		name: "Japanese Communist Party",
		short: "JCP",
		country: "JPN",
		ideology: "Communism",
		leader2022: "Kazuo Shii → Tomoko Tamura",
		leader2026: "Tomoko Tamura",
		domain: "jcp.or.jp"
	},
	{
		id: "reiwa-shinsengumi",
		name: "Reiwa Shinsengumi",
		short: "Reiwa",
		country: "JPN",
		ideology: "Progressivism, anti-austerity",
		leader2022: "Tarō Yamamoto",
		leader2026: "Tarō Yamamoto",
		domain: "reiwa-shinsengumi.com"
	},
	{
		id: "sanseit",
		name: "Sanseitō",
		short: "Sanseitō",
		country: "JPN",
		ideology: "Right-wing populism, ultraconservative",
		leader2022: "Sōhei Kamiya",
		leader2026: "Sōhei Kamiya",
		domain: "sanseito.jp"
	},
	{
		id: "democratic-party-of-korea",
		name: "Democratic Party of Korea",
		short: "DPK",
		country: "KOR",
		ideology: "Liberal, centre to centre-left",
		leader2022: "Song Young-gil",
		leader2026: "Jung Chung-rae",
		leaderSince: "2025-08",
		domain: "theminjoo.kr"
	},
	{
		id: "people-power-party",
		name: "People Power Party",
		short: "PPP",
		country: "KOR",
		ideology: "Conservative, nationalism",
		leader2022: "Lee Jun-seok",
		leader2026: "Jang Dong-hyeok",
		domain: "powerpeople.co.kr"
	},
	{
		id: "rebuilding-korea-party",
		name: "Rebuilding Korea Party",
		short: "RKP",
		country: "KOR",
		ideology: "Liberal reformist (Cho Kuk)",
		leader2022: "—",
		leader2026: "Cho Kuk",
		domain: "rebuildkorea.kr"
	},
	{
		id: "reform-party",
		name: "Reform Party",
		short: "Reform Party",
		country: "KOR",
		ideology: "Conservative liberal (Lee Jun-seok)",
		leader2022: "—",
		leader2026: "Lee Jun-seok",
		domain: "reformparty.kr"
	},
	{
		id: "democratic-progressive-party",
		name: "Democratic Progressive Party",
		short: "DPP",
		country: "TWN",
		ideology: "Liberal, Taiwanese nationalism, pro-independence/status quo",
		leader2022: "Tsai Ing-wen",
		leader2026: "Lai Ching-te",
		domain: "dpp.org.tw"
	},
	{
		id: "kuomintang",
		name: "Kuomintang",
		short: "KMT",
		country: "TWN",
		ideology: "Conservatism, Chinese nationalism, cross-strait conciliation",
		leader2022: "Eric Chu",
		leader2026: "**Cheng Li-wun**",
		domain: "kmt.org.tw"
	},
	{
		id: "taiwan-people-s-party",
		name: "Taiwan People's Party",
		short: "TPP",
		country: "TWN",
		ideology: "Centrism, populism, techno-anti-establishment",
		leader2022: "Ko Wen-je",
		leader2026: "Huang Kuo-chang",
		domain: "tpp.org.tw"
	},
	{
		id: "bharatiya-janata-party",
		name: "Bharatiya Janata Party",
		short: "BJP",
		country: "IND",
		ideology: "Hindutva (Hindu nationalism), right-wing populism, social conservatism",
		leader2022: "J. P. Nadda",
		leader2026: "**Nitin Nabin** — elected unopposed, took charge 20 Jan 2026",
		domain: "bjp.org"
	},
	{
		id: "indian-national-congress",
		name: "Indian National Congress",
		short: "INC/Congress",
		country: "IND",
		ideology: "Centre to centre-left, liberalism, secularism",
		leader2022: "Sonia Gandhi → **Mallikarjun Kharge**",
		leader2026: "Mallikarjun Kharge",
		domain: "inc.in"
	},
	{
		id: "aam-aadmi-party",
		name: "Aam Aadmi Party",
		short: "AAP",
		country: "IND",
		ideology: "Progressive populism, anti-corruption",
		leader2022: "Arvind Kejriwal",
		leader2026: "Arvind Kejriwal",
		domain: "aamaadmiparty.org"
	},
	{
		id: "trinamool-congress",
		name: "Trinamool Congress",
		short: "TMC/AITC",
		country: "IND",
		ideology: "Populism, Bengali regionalism",
		leader2022: "Mamata Banerjee",
		leader2026: "Mamata Banerjee",
		domain: "aitcofficial.org"
	},
	{
		id: "telugu-desam-party",
		name: "Telugu Desam Party",
		short: "TDP",
		country: "IND",
		ideology: "Regional (Andhra), market liberal",
		leader2022: "N. Chandrababu Naidu",
		leader2026: "N. Chandrababu Naidu",
		domain: "tdp.org.in"
	},
	{
		id: "janata-dal-united",
		name: "Janata Dal (United)",
		short: "JD(U)",
		country: "IND",
		ideology: "Centrist/regional (Bihar)",
		leader2022: "Nitish Kumar",
		leader2026: "Nitish Kumar",
		domain: "jdu.org.in"
	},
	{
		id: "pakistan-muslim-league-n",
		name: "Pakistan Muslim League (N)",
		short: "PML-N",
		country: "PAK",
		ideology: "Centre-right, conservatism, pro-business",
		leader2022: "Nawaz Sharif",
		leader2026: "Nawaz Sharif",
		domain: "pmln.org"
	},
	{
		id: "pakistan-people-s-party",
		name: "Pakistan People's Party",
		short: "PPP",
		country: "PAK",
		ideology: "Centre-left, social democracy",
		leader2022: "Bilawal Bhutto Zardari",
		leader2026: "Bilawal Bhutto Zardari",
		domain: "ppp.org.pk"
	},
	{
		id: "pakistan-tehreek-e-insaf",
		name: "Pakistan Tehreek-e-Insaf",
		short: "PTI",
		country: "PAK",
		ideology: "Populism, anti-corruption, nationalism",
		leader2022: "Imran Khan",
		leader2026: "Imran Khan",
		domain: "insaf.pk"
	},
	{
		id: "muttahida-qaumi-movement-pakistan",
		name: "Muttahida Qaumi Movement–Pakistan",
		short: "MQM-P",
		country: "PAK",
		ideology: "Urban liberal/regional",
		leader2022: "Khalid Maqbool Siddiqui",
		leader2026: "Khalid Maqbool Siddiqui",
		domain: "mqmpakistan.org"
	},
	{
		id: "awami-league",
		name: "Awami League",
		short: "AL",
		country: "BGD",
		ideology: "Centre-left, Bengali nationalism, secularism",
		leader2022: "Sheikh Hasina",
		leader2026: "Sheikh Hasina",
		domain: "awamileague.org"
	},
	{
		id: "bangladesh-nationalist-party",
		name: "Bangladesh Nationalist Party",
		short: "BNP",
		country: "BGD",
		ideology: "Centre-right, nationalism, market economy",
		leader2022: "Khaleda Zia",
		leader2026: "**Tarique Rahman**",
		domain: "bnpbd.org"
	},
	{
		id: "bangladesh-jamaat-e-islami",
		name: "Bangladesh Jamaat-e-Islami",
		short: "Jamaat",
		country: "BGD",
		ideology: "Islamism",
		leader2022: "Shafiqur Rahman",
		leader2026: "Shafiqur Rahman",
		domain: "jamaat-e-islami.org"
	},
	{
		id: "national-citizen-party",
		name: "National Citizen Party",
		short: "NCP",
		country: "BGD",
		ideology: "Student-movement, reformist (founded Feb 2025)",
		leader2022: "—",
		leader2026: "Nahid Islam",
		domain: "ncp.org.bd"
	},
	{
		id: "jatiya-party-ershad",
		name: "Jatiya Party (Ershad)",
		short: "JP",
		country: "BGD",
		ideology: "Centrist, Ershadist",
		leader2022: "G. M. Quader",
		leader2026: "G. M. Quader",
		domain: "jparty.org.bd"
	},
	{
		id: "national-people-s-power-jvp-led",
		name: "National People's Power (JVP-led)",
		short: "NPP",
		country: "LKA",
		ideology: "Left, Marxist-influenced, anti-corruption",
		leader2022: "Anura Kumara Dissanayake",
		leader2026: "Anura Kumara Dissanayake",
		domain: "npp.org.lk"
	},
	{
		id: "united-national-party",
		name: "United National Party",
		short: "UNP",
		country: "LKA",
		ideology: "Liberal conservatism",
		leader2022: "Ranil Wickremesinghe",
		leader2026: "Ranil Wickremesinghe",
		domain: "unp.lk"
	},
	{
		id: "samagi-jana-balawegaya",
		name: "Samagi Jana Balawegaya",
		short: "SJB",
		country: "LKA",
		ideology: "Centre-left/Social democracy",
		leader2022: "Sajith Premadasa",
		leader2026: "Sajith Premadasa",
		domain: "sjb.lk"
	},
	{
		id: "sri-lanka-people-s-party",
		name: "Sri Lanka People's Party",
		short: "SLPP",
		country: "LKA",
		ideology: "Nationalist",
		leader2022: "Mahinda Rajapaksa / Basil Rajapaksa",
		leader2026: "Namal Rajapaksa",
		domain: "slpp.lk"
	},
	{
		id: "nepali-congress",
		name: "Nepali Congress",
		short: "NC",
		country: "NPL",
		ideology: "Social democracy, centrist",
		leader2022: "Sher Bahadur Deuba",
		leader2026: "Gagan Thapa",
		domain: "nepali-congress.org"
	},
	{
		id: "cpn-unified-marxist-leninist",
		name: "CPN (Unified Marxist-Leninist)",
		short: "CPN-UML",
		country: "NPL",
		ideology: "Marxism-Leninism, nationalism",
		leader2022: "K. P. Sharma Oli",
		leader2026: "K. P. Sharma Oli",
		domain: "cpnuml.org"
	},
	{
		id: "rastriya-swatantra-party",
		name: "Rastriya Swatantra Party",
		short: "RSP",
		country: "NPL",
		ideology: "Liberal reform, anti-establishment (founded 2022)",
		leader2022: "Rabi Lamichhane",
		leader2026: "Rabi Lamichhane",
		domain: "rspnepal.org"
	},
	{
		id: "nepali-communist-party",
		name: "Nepali Communist Party",
		short: "NCP (Maoist Centre successor bloc)",
		country: "NPL",
		ideology: "Maoism/communism",
		leader2022: "Pushpa Kamal Dahal",
		leader2026: "Pushpa Kamal Dahal",
		domain: "ncp.org.np"
	},
	{
		id: "indonesian-democratic-party-of-struggle",
		name: "Indonesian Democratic Party of Struggle",
		short: "PDI-P",
		country: "IDN",
		ideology: "Nationalism, Pancasila, centre-left",
		leader2022: "Megawati Sukarnoputri",
		leader2026: "Megawati Sukarnoputri",
		domain: "pdiperjuangan.id"
	},
	{
		id: "golkar-party",
		name: "Golkar Party",
		short: "Golkar",
		country: "IDN",
		ideology: "Centrist, Pancasila, pro-business",
		leader2022: "Airlangga Hartarto → resigned Aug 2024",
		leader2026: "**Bahlil Lahadalia**",
		domain: "partaigolkar.or.id"
	},
	{
		id: "great-indonesia-movement",
		name: "Great Indonesia Movement",
		short: "Gerindra",
		country: "IDN",
		ideology: "Nationalism, populism, militarism",
		leader2022: "Prabowo Subianto",
		leader2026: "Prabowo Subianto",
		domain: "gerindra.id"
	},
	{
		id: "national-awakening-party",
		name: "National Awakening Party",
		short: "PKB",
		country: "IDN",
		ideology: "Islamic democratic (NU-aligned)",
		leader2022: "Muhaimin Iskandar",
		leader2026: "Muhaimin Iskandar",
		domain: "pkb.id"
	},
	{
		id: "nasdem-party",
		name: "NasDem Party",
		short: "NasDem",
		country: "IDN",
		ideology: "Liberal, secular nationalism",
		leader2022: "Surya Paloh",
		leader2026: "Surya Paloh",
		domain: "nasdem.id"
	},
	{
		id: "democratic-party",
		name: "Democratic Party",
		short: "Demokrat",
		country: "IDN",
		ideology: "Centre-right liberal/conservative",
		leader2022: "Agus Harimurti Yudhoyono",
		leader2026: "Agus Harimurti Yudhoyono",
		domain: "demokrat.or.id"
	},
	{
		id: "national-mandate-party",
		name: "National Mandate Party",
		short: "PAN",
		country: "IDN",
		ideology: "Islamic reformist, Pancasila",
		leader2022: "Zulkifli Hasan",
		leader2026: "Zulkifli Hasan",
		domain: "pan.or.id"
	},
	{
		id: "partido-federal-ng-pilipinas",
		name: "Partido Federal ng Pilipinas",
		short: "PFP",
		country: "PHL",
		ideology: "Federalism, nationalism",
		leader2022: "Ferdinand Marcos Jr.",
		leader2026: "Ferdinand Marcos Jr.",
		domain: "pfp.org.ph"
	},
	{
		id: "lakas-christian-muslim-democrats",
		name: "Lakas–Christian Muslim Democrats",
		short: "Lakas-CMD",
		country: "PHL",
		ideology: "Centre-right, conservatism",
		leader2022: "Martin Romualdez",
		leader2026: "Martin Romualdez",
		domain: "lakascmd.com.ph"
	},
	{
		id: "pdp-laban",
		name: "PDP-Laban",
		short: "PDP",
		country: "PHL",
		ideology: "Nationalism, left-populism (Duterte)",
		leader2022: "Rodrigo Duterte",
		leader2026: "Robin Padilla",
		domain: "pdplaban.org"
	},
	{
		id: "nationalist-people-s-coalition",
		name: "Nationalist People's Coalition",
		short: "NPC",
		country: "PHL",
		ideology: "Conservatism, regional",
		leader2022: "Tito Sotto III",
		leader2026: "Tito Sotto III",
		domain: "npc.org.ph"
	},
	{
		id: "nacionalista-party",
		name: "Nacionalista Party",
		short: "NP",
		country: "PHL",
		ideology: "Conservatism, nationalism",
		leader2022: "Manny Villar",
		leader2026: "Manny Villar",
		domain: "nacionalistaparty.com"
	},
	{
		id: "pheu-thai-party",
		name: "Pheu Thai Party",
		short: "PT",
		country: "THA",
		ideology: "Populism, Thaksin-aligned, social democracy",
		leader2022: "Chonlanan Srikaew",
		leader2026: "**Julapun Amornvivat**",
		domain: "pheuthai.org"
	},
	{
		id: "bhumjaithai-party",
		name: "Bhumjaithai Party",
		short: "BJT",
		country: "THA",
		ideology: "Conservatism, nationalism, regional",
		leader2022: "Anutin Charnvirakul",
		leader2026: "Anutin Charnvirakul",
		domain: "bhumjaithai.or.th"
	},
	{
		id: "people-s-party-ex-move-forward",
		name: "People's Party (ex-Move Forward)",
		short: "PP",
		country: "THA",
		ideology: "Progressive, democratic socialist, anti-monopoly",
		leader2022: "Pita Limjaroenrat",
		leader2026: "**Natthaphong Ruengpanyawut**",
		domain: "peoplesparty.in.th"
	},
	{
		id: "democrat-party",
		name: "Democrat Party",
		short: "DEM",
		country: "THA",
		ideology: "Liberal conservatism",
		leader2022: "Jurin Laksanawisit → Chalermchai Sri-on",
		leader2026: "**Abhisit Vejjajiva**",
		domain: "democrat.or.th"
	},
	{
		id: "kla-tham-party",
		name: "Kla Tham Party",
		short: "KT",
		country: "THA",
		ideology: "Conservative, Thamanat faction",
		leader2022: "Thamanat Prompow",
		leader2026: "Thamanat Prompow",
		domain: "klatham.in.th"
	},
	{
		id: "palang-pracharath",
		name: "Palang Pracharath",
		short: "PPRP",
		country: "THA",
		ideology: "Pro-military conservatism",
		leader2022: "Prawit Wongsuwan",
		leader2026: "Prawit Wongsuwan",
		domain: "phalangpracharath.or.th"
	},
	{
		id: "communist-party-of-vietnam",
		name: "Communist Party of Vietnam",
		short: "CPV",
		country: "VNM",
		ideology: "Marxism-Leninism",
		leader2022: "Nguyễn Phú Trọng",
		leader2026: "Tô Lâm",
		domain: "dangcongsan.vn"
	},
	{
		id: "people-s-justice-party-pkr",
		name: "People's Justice Party (PKR)",
		short: "PKR",
		country: "MYS",
		ideology: "Reformism, social liberalism",
		leader2022: "Anwar Ibrahim",
		leader2026: "Anwar Ibrahim",
		domain: "pkr.org.my"
	},
	{
		id: "democratic-action-party",
		name: "Democratic Action Party",
		short: "DAP",
		country: "MYS",
		ideology: "Social democracy, secular",
		leader2022: "Lim Guan Eng → Anthony Loke",
		leader2026: "Anthony Loke Siew Fook",
		domain: "dapmalaysia.org"
	},
	{
		id: "united-malays-national-organisation",
		name: "United Malays National Organisation",
		short: "UMNO",
		country: "MYS",
		ideology: "Malay conservatism, nationalism",
		leader2022: "Ahmad Zahid Hamidi",
		leader2026: "Ahmad Zahid Hamidi",
		domain: "umno.org.my"
	},
	{
		id: "malaysian-islamic-party",
		name: "Malaysian Islamic Party",
		short: "PAS",
		country: "MYS",
		ideology: "Islamism",
		leader2022: "Hadi Awang",
		leader2026: "Hadi Awang",
		domain: "pas.org.my"
	},
	{
		id: "malaysian-united-indigenous-party",
		name: "Malaysian United Indigenous Party",
		short: "Bersatu",
		country: "MYS",
		ideology: "Malay nationalism, populism",
		leader2022: "Muhyiddin Yassin",
		leader2026: "Muhyiddin Yassin",
		domain: "bersatu.org"
	},
	{
		id: "people-s-action-party",
		name: "People's Action Party",
		short: "PAP",
		country: "SGP",
		ideology: "Pragmatic conservatism, developmentalism",
		leader2022: "Lee Hsien Loong",
		leader2026: "Lawrence Wong",
		domain: "pap.org.sg"
	},
	{
		id: "workers-party",
		name: "Workers' Party",
		short: "WP",
		country: "SGP",
		ideology: "Social democracy",
		leader2022: "Pritam Singh",
		leader2026: "Pritam Singh",
		domain: "wp.sg"
	},
	{
		id: "union-solidarity-development-party",
		name: "Union Solidarity & Development Party",
		short: "USDP",
		country: "MMR",
		ideology: "Military-backed nationalism, conservatism",
		leader2022: "Khin Yi",
		leader2026: "Khin Yi",
		domain: "usdp.org.mm"
	},
	{
		id: "national-league-for-democracy",
		name: "National League for Democracy",
		short: "NLD",
		country: "MMR",
		ideology: "Liberal democracy",
		leader2022: "Aung San Suu Kyi",
		leader2026: "**Dissolved Mar 2023**",
		domain: "nldofficial.org"
	},
	{
		id: "australian-labor-party",
		name: "Australian Labor Party",
		short: "ALP/Labor",
		country: "AUS",
		ideology: "Social democracy, progressive",
		leader2022: "Anthony Albanese",
		leader2026: "Anthony Albanese",
		domain: "alp.org.au"
	},
	{
		id: "liberal-party-of-australia",
		name: "Liberal Party of Australia",
		short: "Liberals",
		country: "AUS",
		ideology: "Conservatism, liberal conservatism",
		leader2022: "Scott Morrison",
		leader2026: "**Angus Taylor**",
		domain: "liberal.org.au"
	},
	{
		id: "national-party",
		name: "National Party",
		short: "Nationals",
		country: "AUS",
		ideology: "Agrarian conservatism, regional",
		leader2022: "Barnaby Joyce → David Littleproud",
		leader2026: "David Littleproud",
		domain: "nationals.org.au"
	},
	{
		id: "australian-greens",
		name: "Australian Greens",
		short: "Greens",
		country: "AUS",
		ideology: "Green politics, democratic socialism",
		leader2022: "Adam Bandt",
		leader2026: "Larissa Waters",
		domain: "greens.org.au"
	},
	{
		id: "one-nation",
		name: "One Nation",
		short: "ON",
		country: "AUS",
		ideology: "Right-wing populism",
		leader2022: "Pauline Hanson",
		leader2026: "Pauline Hanson",
		domain: "onenation.org.au"
	},
	{
		id: "national-party",
		name: "National Party",
		short: "National",
		country: "NZL",
		ideology: "Conservative, liberal conservatism",
		leader2022: "Judith Collins → Christopher Luxon",
		leader2026: "Christopher Luxon",
		domain: "national.org.nz"
	},
	{
		id: "labour-party",
		name: "Labour Party",
		short: "Labour",
		country: "NZL",
		ideology: "Social democracy, progressive",
		leader2022: "Jacinda Ardern → Chris Hipkins",
		leader2026: "Chris Hipkins",
		domain: "labour.org.nz"
	},
	{
		id: "act-new-zealand",
		name: "ACT New Zealand",
		short: "ACT",
		country: "NZL",
		ideology: "Classical liberalism, libertarianism",
		leader2022: "David Seymour",
		leader2026: "David Seymour",
		domain: "act.org.nz"
	},
	{
		id: "new-zealand-first",
		name: "New Zealand First",
		short: "NZF",
		country: "NZL",
		ideology: "Populism, nationalism",
		leader2022: "Winston Peters",
		leader2026: "Winston Peters",
		domain: "nzfirst.org.nz"
	},
	{
		id: "green-party",
		name: "Green Party",
		short: "Greens",
		country: "NZL",
		ideology: "Green politics",
		leader2022: "James Shaw/Marama Davidson",
		leader2026: "Chlöe Swarbrick & Ricardo Menéndez March",
		domain: "greens.org.nz"
	},
	{
		id: "te-p-ti-m-ori",
		name: "Te Pāti Māori",
		short: "TPM",
		country: "NZL",
		ideology: "Māori rights, indigenous socialism",
		leader2022: "Debbie Ngarewa-Packer/Rawiri Waititi",
		leader2026: "Rawiri Waititi & Debbie Ngarewa-Packer",
		domain: "tpm.nz"
	},
	{
		id: "the-opportunity-party",
		name: "The Opportunity Party",
		short: "TOP",
		country: "NZL",
		ideology: "Centrist evidence-based liberalism",
		leader2022: "Shai Navot → Raf Manji",
		leader2026: "Raf Manji",
		domain: "top.org.nz"
	},
	{
		id: "faction-party",
		name: "Faction/party",
		short: "Short",
		country: "IRN",
		ideology: "Ideology",
		leader2022: "Leader 2022",
		leader2026: "Leader Dec 2026"
	},
	{
		id: "principlists-conservative-bloc-incl-irgc",
		name: "Principlists (conservative bloc incl. IRGC/Hezbollah Societies)",
		short: "Principlists (conservative bloc incl. IRGC/Hezbollah Societies)",
		country: "IRN",
		ideology: "Theocratic conservatism, anti-West",
		leader2022: "—"
	},
	{
		id: "islamic-coalition-party",
		name: "Islamic Coalition Party",
		short: "Motalefeh",
		country: "IRN",
		ideology: "Conservative Islamist",
		leader2022: "Mohammad Nabi Habibi → Asadollah Badamchian",
		leader2026: "Asadollah Badamchian",
		domain: "motalefeh.ir"
	},
	{
		id: "nation-s-future-party",
		name: "Nation's Future Party",
		short: "Mostaqbal Watan",
		country: "EGY",
		ideology: "Pro-Sisi centrist, nationalism",
		leader2022: "Mohamed Talaat",
		leader2026: "Ashraf Rashad el-Sherif",
		domain: "mustaqbal-watan.com"
	},
	{
		id: "republican-people-s-party",
		name: "Republican People's Party",
		short: "RPP",
		country: "EGY",
		ideology: "Liberal conservatism, pro-govt",
		leader2022: "Hazem El Gedawy",
		leader2026: "Hazem El Gedawy",
		domain: "rpp-egypt.org"
	},
	{
		id: "wafd-party",
		name: "Wafd Party",
		short: "Wafd",
		country: "EGY",
		ideology: "Liberalism (historic)",
		leader2022: "Abdel-Sanad Yamama",
		leader2026: "Abdel-Sanad Yamama",
		domain: "alwafdparty.org"
	},
	{
		id: "justice-development-party",
		name: "Justice & Development Party",
		short: "AKP",
		country: "TUR",
		ideology: "Islamist conservatism, nationalism, Erdoğanism",
		leader2022: "Recep Tayyip Erdoğan",
		leader2026: "Recep Tayyip Erdoğan",
		domain: "akparti.org.tr"
	},
	{
		id: "republican-people-s-party",
		name: "Republican People's Party",
		short: "CHP",
		country: "TUR",
		ideology: "Social democracy, Kemalism, secularism",
		leader2022: "Kemal Kılıçdaroğlu → **Özgür Özel**",
		leader2026: "Özgür Özel",
		domain: "chp.org.tr"
	},
	{
		id: "nationalist-movement-party",
		name: "Nationalist Movement Party",
		short: "MHP",
		country: "TUR",
		ideology: "Turkish ultranationalism",
		leader2022: "Devlet Bahçeli",
		leader2026: "Devlet Bahçeli",
		domain: "mhp.org.tr"
	},
	{
		id: "people-s-equality-democracy-party",
		name: "People's Equality & Democracy Party",
		short: "DEM (ex-HDP)",
		country: "TUR",
		ideology: "Kurdish rights, democratic socialism",
		leader2022: "Pervin Buldan/Mithat Sancar",
		leader2026: "Tülay Hatimoğulları & Tuncer Bakırhan",
		domain: "demparty.org"
	},
	{
		id: "good-party",
		name: "Good Party",
		short: "İYİ",
		country: "TUR",
		ideology: "Turkish nationalism, liberal conservatism",
		leader2022: "Meral Akşener → Müsavat Dervişoğlu",
		leader2026: "Müsavat Dervişoğlu",
		domain: "iyiparti.org.tr"
	},
	{
		id: "victory-party",
		name: "Victory Party",
		short: "Zafer",
		country: "TUR",
		ideology: "Anti-refugee ultranationalism",
		leader2022: "Ümit Özdağ",
		leader2026: "Ümit Özdağ",
		domain: "zaferpartisi.org"
	},
	{
		id: "all-progressives-congress",
		name: "All Progressives Congress",
		short: "APC",
		country: "NGA",
		ideology: "Centre-right, conservatism, federalism",
		leader2022: "Abdullahi Adamu",
		leader2026: "**Nentawe Goshwe Yilwatda**",
		domain: "officialapc.ng"
	},
	{
		id: "people-s-democratic-party",
		name: "People's Democratic Party",
		short: "PDP",
		country: "NGA",
		ideology: "Centre to centre-left, social liberalism",
		leader2022: "Iyorchia Ayu",
		leader2026: "Kabiru Tanimu Turaki",
		domain: "peoplesdemocraticparty.org.ng"
	},
	{
		id: "labour-party",
		name: "Labour Party",
		short: "LP",
		country: "NGA",
		ideology: "Social democracy, labourism",
		leader2022: "Julius Abure",
		leader2026: "Julius Abure",
		domain: "labourparty.org.ng"
	},
	{
		id: "african-democratic-congress",
		name: "African Democratic Congress",
		short: "ADC",
		country: "NGA",
		ideology: "Centre-left",
		leader2022: "Ralph Nwosu",
		leader2026: "Coalition adopted Jul 2025 by Atiku/Obi/El-Rufai opposition alliance",
		domain: "adcparty.com.ng"
	},
	{
		id: "african-national-congress",
		name: "African National Congress",
		short: "ANC",
		country: "ZAF",
		ideology: "Social democracy, left nationalism",
		leader2022: "Cyril Ramaphosa",
		leader2026: "Cyril Ramaphosa",
		domain: "anc.org.za"
	},
	{
		id: "democratic-alliance",
		name: "Democratic Alliance",
		short: "DA",
		country: "ZAF",
		ideology: "Liberalism, liberal conservatism",
		leader2022: "John Steenhuisen",
		leader2026: "**Geordin Hill-Lewis**",
		domain: "da.org.za"
	},
	{
		id: "economic-freedom-fighters",
		name: "Economic Freedom Fighters",
		short: "EFF",
		country: "ZAF",
		ideology: "Marxism-Leninism, left populism",
		leader2022: "Julius Malema",
		leader2026: "Julius Malema",
		domain: "effonline.org"
	},
	{
		id: "umkhonto-wesizwe",
		name: "uMkhonto weSizwe",
		short: "MK",
		country: "ZAF",
		ideology: "Left-wing populism, Zuma faction",
		leader2022: "—",
		leader2026: "Jacob Zuma",
		domain: "mkparty.org.za"
	},
	{
		id: "inkatha-freedom-party",
		name: "Inkatha Freedom Party",
		short: "IFP",
		country: "ZAF",
		ideology: "Conservative, Zulu regionalism",
		leader2022: "Velenkosini Hlabisa",
		leader2026: "Velenkosini Hlabisa",
		domain: "ifp.org.za"
	},
	{
		id: "actionsa",
		name: "ActionSA",
		short: "ActionSA",
		country: "ZAF",
		ideology: "Liberal conservatism",
		leader2022: "Herman Mashaba",
		leader2026: "Herman Mashaba",
		domain: "actionsa.co.za"
	},
	{
		id: "united-democratic-alliance",
		name: "United Democratic Alliance",
		short: "UDA",
		country: "KEN",
		ideology: "Centre-right, populism, hustler economics",
		leader2022: "William Ruto",
		leader2026: "William Ruto",
		domain: "udakenya.or.ke"
	},
	{
		id: "orange-democratic-movement",
		name: "Orange Democratic Movement",
		short: "ODM",
		country: "KEN",
		ideology: "Social democracy, centre-left",
		leader2022: "Raila Odinga",
		leader2026: "**Oburu Odinga** — acting after Raila's death 15 Oct 2025, later confirmed leader",
		domain: "theodm.co.ke"
	},
	{
		id: "jubilee-party",
		name: "Jubilee Party",
		short: "Jubilee",
		country: "KEN",
		ideology: "Centrist liberal conservatism",
		leader2022: "Uhuru Kenyatta",
		leader2026: "Uhuru Kenyatta",
		domain: "jubileeparty.co.ke"
	},
	{
		id: "wiper-democratic-movement",
		name: "Wiper Democratic Movement",
		short: "Wiper",
		country: "KEN",
		ideology: "Liberalism",
		leader2022: "Kalonzo Musyoka",
		leader2026: "Kalonzo Musyoka",
		domain: "wiperparty.org"
	},
	{
		id: "dap-kenya",
		name: "DAP-Kenya",
		short: "DAP-K",
		country: "KEN",
		ideology: "Social democracy",
		leader2022: "Eugene Wamalwa",
		leader2026: "Eugene Wamalwa",
		domain: "dapk.org"
	},
	{
		id: "prosperity-party",
		name: "Prosperity Party",
		short: "PP",
		country: "ETH",
		ideology: "Nationalism, developmentalism, pan-Ethiopianism",
		leader2022: "Abiy Ahmed",
		leader2026: "Abiy Ahmed",
		domain: "prosperityparty.org"
	},
	{
		id: "tigray-people-s-liberation-front",
		name: "Tigray People's Liberation Front",
		short: "TPLF",
		country: "ETH",
		ideology: "Tigrayan nationalism, left",
		leader2022: "Debretsion Gebremichael",
		leader2026: "Getachew Reda",
		domain: "tplf.org"
	}
];

export const RW_BANKS: RwBank[] = [
	{
		id: "industrial-and-commercial-bank-of-china-",
		name: "Industrial and Commercial Bank of China (ICBC)",
		kind: "commercial",
		country: "CHN",
		city: "Beijing",
		leader2022: "Chen Siqing, chairman",
		leader2026: "Liao Lin, chairman; Liu Jun, president",
		domain: "icbc.com.cn",
		assets2022Bn: 5540.0,
		note: "~5,540 (2022); world's largest bank by assets. Majority state-owned (Central Huijin/Ministry of Finance)."
	},
	{
		id: "china-construction-bank-ccb",
		name: "China Construction Bank (CCB)",
		kind: "commercial",
		country: "CHN",
		city: "Beijing",
		leader2022: "Tian Xuebing, chairman; Wang Jiang, president",
		leader2026: "Zhang Jinliang",
		domain: "ccb.com",
		assets2022Bn: 4900.0,
		note: "~4,900 (2022); state-owned “big four”."
	},
	{
		id: "agricultural-bank-of-china-abc",
		name: "Agricultural Bank of China (ABC)",
		kind: "commercial",
		country: "CHN",
		city: "Beijing",
		leader2022: "Sun Deshun, chairman",
		leader2026: "Zhao Huan, president; chairman",
		domain: "abchina.com",
		assets2022Bn: 5200.0,
		note: "~5,200 (2022); state-owned big four."
	},
	{
		id: "bank-of-china-boc",
		name: "Bank of China (BOC)",
		kind: "commercial",
		country: "CHN",
		city: "Beijing",
		leader2022: "Liu Lianhe, chairman; Liu Jin, president",
		leader2026: "Ge Haijiao, chairman & president",
		domain: "boc.cn",
		assets2022Bn: 4200.0,
		note: "~4,200 (2022); state-owned big four."
	},
	{
		id: "jpmorgan-chase",
		name: "JPMorgan Chase",
		kind: "commercial",
		country: "USA",
		city: "New York",
		leader2022: "Jamie Dimon, chairman/CEO",
		leader2026: "Jamie Dimon",
		domain: "jpmorganchase.com",
		assets2022Bn: 3670.0,
		note: "~3,670 (2022); largest US bank."
	},
	{
		id: "bank-of-america",
		name: "Bank of America",
		kind: "commercial",
		country: "USA",
		city: "Charlotte",
		leader2022: "Brian Moynihan, chairman/CEO",
		leader2026: "Brian Moynihan",
		domain: "bankofamerica.com",
		assets2022Bn: 3050.0,
		note: "~3,050 (2022)"
	},
	{
		id: "citigroup",
		name: "Citigroup",
		kind: "commercial",
		country: "USA",
		city: "New York",
		leader2022: "Jane Fraser, CEO",
		leader2026: "Jane Fraser",
		domain: "citigroup.com",
		assets2022Bn: 2410.0,
		note: "~2,410 (2022)"
	},
	{
		id: "wells-fargo",
		name: "Wells Fargo",
		kind: "commercial",
		country: "USA",
		city: "San Francisco",
		leader2022: "Charles Scharf, CEO",
		leader2026: "Charles Scharf",
		domain: "wellsfargo.com",
		assets2022Bn: 1930.0,
		note: "~1,930 (2022)"
	},
	{
		id: "goldman-sachs",
		name: "Goldman Sachs",
		kind: "commercial",
		country: "USA",
		city: "New York",
		leader2022: "David Solomon, chairman/CEO",
		leader2026: "David Solomon",
		domain: "goldmansachs.com",
		assets2022Bn: 1680.0,
		note: "~1,680 (2022)"
	},
	{
		id: "morgan-stanley",
		name: "Morgan Stanley",
		kind: "commercial",
		country: "USA",
		city: "New York",
		leader2022: "James Gorman, chairman/CEO",
		leader2026: "Ted Pick, chairman/CEO",
		domain: "morganstanley.com",
		assets2022Bn: 1150.0,
		note: "~1,150 (2022)"
	},
	{
		id: "hsbc-holdings",
		name: "HSBC Holdings",
		kind: "commercial",
		country: "GBR",
		city: "London",
		leader2022: "Noel Quinn, group CEO",
		leader2026: "Georges Elhedery, group CEO",
		domain: "hsbc.com",
		assets2022Bn: 3000.0,
		note: "~3,000 (2022); Europe's 2nd-largest by assets (2026: ~3,210)"
	},
	{
		id: "bnp-paribas",
		name: "BNP Paribas",
		kind: "commercial",
		country: "FRA",
		city: "Paris",
		leader2022: "Jean-Laurent Bonnafé, CEO",
		leader2026: "Jean-Laurent Bonnafé",
		domain: "bnpparibas.com",
		assets2022Bn: 2500.0,
		note: "~2,500 (2022, EUR)"
	},
	{
		id: "cr-dit-agricole",
		name: "Crédit Agricole",
		kind: "commercial",
		country: "FRA",
		city: "Paris/Montrouge",
		leader2022: "Philippe Brassac, DG",
		leader2026: "Olivier Gavalda",
		domain: "credit-agricole.com",
		assets2022Bn: 2300.0,
		note: "~2,300 (2022, EUR); incl. LCL/Amundi group assets"
	},
	{
		id: "soci-t-g-n-rale",
		name: "Société Générale",
		kind: "commercial",
		country: "FRA",
		city: "Paris",
		leader2022: "Frédéric Oudéa, CEO",
		leader2026: "Slawomir Krupa, CEO",
		domain: "societegenerale.com",
		assets2022Bn: 1500.0,
		note: "~1,500 (2022, EUR); also socgen.com"
	},
	{
		id: "barclays",
		name: "Barclays",
		kind: "commercial",
		country: "GBR",
		city: "London",
		leader2022: "C.S. Venkatakrishnan",
		leader2026: "C.S. Venkatakrishnan",
		domain: "barclays.com",
		assets2022Bn: 1580.0,
		note: "~1,580 (2022)"
	},
	{
		id: "ubs-group",
		name: "UBS Group",
		kind: "commercial",
		country: "CHE",
		city: "Zurich/Basel",
		leader2022: "Ralph Hamers, group CEO",
		leader2026: "Sergio Ermotti, group CEO",
		domain: "ubs.com",
		assets2022Bn: 1100.0,
		note: "~1,100 pre-takeover; took over Credit Suisse in emergency rescue Mar–Jun 2023, then ~1,700 assets; 1,617 (2025)"
	},
	{
		id: "credit-suisse",
		name: "Credit Suisse",
		kind: "commercial",
		country: "CHE",
		city: "Zurich",
		leader2022: "Thomas Gottstein, CEO",
		leader2026: "— taken over by UBS 2023",
		domain: "credit-suisse.com",
		note: "Defunct as independent bank: taken over by UBS in Mar-Jun 2023. Collapsed Mar 2023; brand wound down 2023–25. Do not use as a 2026 independent actor."
	},
	{
		id: "santander-banco-santander",
		name: "Santander (Banco Santander)",
		kind: "commercial",
		country: "ESP",
		city: "Santander/Madrid",
		leader2022: "Ana Botín, executive chair; José Antonio Álvarez, CEO",
		leader2026: "Ana Botín",
		domain: "santander.com",
		assets2022Bn: 1800.0,
		note: "~1,800 (2022, EUR)"
	},
	{
		id: "deutsche-bank",
		name: "Deutsche Bank",
		kind: "commercial",
		country: "DEU",
		city: "Frankfurt",
		leader2022: "Christian Sewing, CEO",
		leader2026: "Christian Sewing",
		domain: "db.com",
		assets2022Bn: 1340.0,
		note: "~1,340 (2022, EUR); 1,435 EUR bn (2025)"
	},
	{
		id: "mitsubishi-ufj-financial-group-mufg",
		name: "Mitsubishi UFJ Financial Group (MUFG)",
		kind: "commercial",
		country: "JPN",
		city: "Tokyo",
		leader2022: "Hironori Kamezawa, president/Group CEO",
		leader2026: "Jun'ichi Hanzawa, president & Group CEO",
		domain: "mufg.jp",
		assets2022Bn: 2600.0,
		note: "~2,600 (2022); Japan's largest financial group"
	},
	{
		id: "royal-bank-of-canada-rbc",
		name: "Royal Bank of Canada (RBC)",
		kind: "commercial",
		country: "CAN",
		city: "Toronto (corp.) / Montreal (head office)",
		leader2022: "David I. McKay, president/CEO",
		leader2026: "David I. McKay",
		domain: "rbc.com",
		assets2022Bn: 1440.0,
		note: "~1,440 USD bn / CAD ~2,000 (2022) (?)"
	},
	{
		id: "toronto-dominion-bank-td",
		name: "Toronto-Dominion Bank (TD)",
		kind: "commercial",
		country: "CAN",
		city: "Toronto",
		leader2022: "Bharat Masrani, president/CEO",
		leader2026: "Raymond Chun, president/CEO",
		domain: "td.com",
		assets2022Bn: 1390.0,
		note: "~1,390 USD bn / CAD ~1,910 (2022) (?)"
	},
	{
		id: "state-bank-of-india-sbi",
		name: "State Bank of India (SBI)",
		kind: "commercial",
		country: "IND",
		city: "Mumbai",
		leader2022: "Dinesh Kumar Khara, chairman",
		leader2026: "Challa Sreenivasulu Setty",
		domain: "sbi.co.in",
		assets2022Bn: 700.0,
		note: "~700 (2022) (?)"
	},
	{
		id: "federal-reserve-board-of-governors",
		name: "Federal Reserve (Board of Governors)",
		kind: "central",
		country: "USA",
		city: "Washington DC",
		leader2022: "Jerome H. Powell, chair",
		leader2026: "Kevin Warsh, chair",
		domain: "federalreserve.gov",
		note: "Powell's 2nd chair term expired 15 May 2026."
	},
	{
		id: "european-central-bank-ecb",
		name: "European Central Bank (ECB)",
		kind: "central",
		country: "DEU",
		city: "Frankfurt",
		leader2022: "Christine Lagarde, president",
		leader2026: "Christine Lagarde",
		domain: "ecb.europa.eu",
		note: "Euro-area central bank."
	},
	{
		id: "bank-of-england",
		name: "Bank of England",
		kind: "central",
		country: "GBR",
		city: "London",
		leader2022: "Andrew Bailey, governor",
		leader2026: "Andrew Bailey",
		domain: "bankofengland.co.uk"
	},
	{
		id: "bank-of-japan",
		name: "Bank of Japan",
		kind: "central",
		country: "JPN",
		city: "Tokyo",
		leader2022: "Haruhiko Kuroda, governor",
		leader2026: "Kazuo Ueda, governor",
		domain: "boj.or.jp"
	},
	{
		id: "people-s-bank-of-china-pboc",
		name: "People's Bank of China (PBoC)",
		kind: "central",
		country: "CHN",
		city: "Beijing",
		leader2022: "Yi Gang, governor",
		leader2026: "Pan Gongsheng, governor",
		domain: "pbc.gov.cn",
		note: "Pan was ICBC chairman before PBoC."
	},
	{
		id: "deutsche-bundesbank",
		name: "Deutsche Bundesbank",
		kind: "central",
		country: "DEU",
		city: "Frankfurt",
		leader2022: "Joachim Nagel, president",
		leader2026: "Joachim Nagel",
		domain: "bundesbank.de",
		note: "ECB/Eurosystem member."
	},
	{
		id: "swiss-national-bank-snb",
		name: "Swiss National Bank (SNB)",
		kind: "central",
		country: "CHE",
		city: "Zurich/Bern",
		leader2022: "Thomas Jordan, chairman GB",
		leader2026: "Martin Schlegel, chairman GB",
		domain: "snb.ch"
	},
	{
		id: "bank-of-canada",
		name: "Bank of Canada",
		kind: "central",
		country: "CAN",
		city: "Ottawa",
		leader2022: "Tiff Macklem, governor",
		leader2026: "Tiff Macklem",
		domain: "bankofcanada.ca",
		note: "Also bank-banque-canada.ca"
	},
	{
		id: "reserve-bank-of-australia",
		name: "Reserve Bank of Australia",
		kind: "central",
		country: "AUS",
		city: "Sydney",
		leader2022: "Philip Lowe, governor",
		leader2026: "Michele Bullock, governor",
		domain: "rba.gov.au"
	},
	{
		id: "reserve-bank-of-india",
		name: "Reserve Bank of India",
		kind: "central",
		country: "IND",
		city: "Mumbai",
		leader2022: "Shaktikanta Das, governor",
		leader2026: "Sanjay Malhotra, governor",
		domain: "rbi.org.in"
	},
	{
		id: "bank-of-korea",
		name: "Bank of Korea",
		kind: "central",
		country: "KOR",
		city: "Seoul",
		leader2022: "Lee Ju-yeol, governor",
		leader2026: "Hyun Song Shin",
		domain: "bok.or.kr"
	},
	{
		id: "central-bank-of-russia",
		name: "Central Bank of Russia",
		kind: "central",
		country: "RUS",
		city: "Moscow",
		leader2022: "Elvira Nabiullina, governor",
		leader2026: "Elvira Nabiullina",
		domain: "cbr.ru",
		note: "Reserves in USD/EUR/GBP largely frozen by G7 from Feb 2022 (see §5)."
	},
	{
		id: "saudi-central-bank-sama",
		name: "Saudi Central Bank (SAMA)",
		kind: "central",
		country: "SAU",
		city: "Riyadh",
		leader2022: "Fahad Al Mubarak, governor",
		leader2026: "Ayman Al-Sayari, governor",
		domain: "sama.gov.sa"
	}
];

export const RW_COMPANIES: RwCompany[] = [
	{
		id: "apple",
		name: "Apple",
		sector: "company",
		country: "USA",
		city: "Cupertino",
		leader2022: "Tim Cook, CEO",
		leader2026: "John Ternus, CEO",
		domain: "apple.com",
		marketCap2022Bn: 2070.0,
		note: "~2,070 (end-2022); first $3tn company Jan 2022; >$5tn peak Oct 2026 (?)"
	},
	{
		id: "microsoft",
		name: "Microsoft",
		sector: "company",
		country: "USA",
		city: "Redmond",
		leader2022: "Satya Nadella, chairman/CEO",
		leader2026: "Satya Nadella",
		domain: "microsoft.com",
		marketCap2022Bn: 1790.0,
		note: "~1,790 (end-2022)"
	},
	{
		id: "nvidia",
		name: "Nvidia",
		sector: "company",
		country: "USA",
		city: "Santa Clara",
		leader2022: "Jensen Huang, founder/president/CEO",
		leader2026: "Jensen Huang",
		domain: "nvidia.com",
		marketCap2022Bn: 360.0,
		note: "~360 (end-2022); passed $1tn May 2023, $4tn Jul 2025, $5tn Oct 2025 — AI boom, largest company 2025–26"
	},
	{
		id: "alphabet-google",
		name: "Alphabet (Google)",
		sector: "company",
		country: "USA",
		city: "Mountain View",
		leader2022: "Sundar Pichai, CEO",
		leader2026: "Sundar Pichai",
		domain: "abc.xyz",
		marketCap2022Bn: 1150.0,
		note: "Official Alphabet domain; consumer brand google.com. ~1,150 (end-2022)"
	},
	{
		id: "amazon",
		name: "Amazon",
		sector: "company",
		country: "USA",
		city: "Seattle",
		leader2022: "Andy Jassy, president/CEO",
		leader2026: "Andy Jassy",
		domain: "amazon.com",
		marketCap2022Bn: 860.0,
		note: "~860 (end-2022)"
	},
	{
		id: "meta-platforms-ex-facebook",
		name: "Meta Platforms (ex-Facebook)",
		sector: "company",
		country: "USA",
		city: "Menlo Park",
		leader2022: "Mark Zuckerberg, founder/chairman/CEO",
		leader2026: "Mark Zuckerberg",
		domain: "meta.com",
		marketCap2022Bn: 320.0,
		note: "Renamed Facebook→Meta Oct 2021. ~320 (end-2022, trough)"
	},
	{
		id: "tesla",
		name: "Tesla",
		sector: "company",
		country: "USA",
		city: "Austin",
		leader2022: "Elon Musk, CEO",
		leader2026: "Elon Musk",
		domain: "tesla.com",
		marketCap2022Bn: 390.0,
		note: "~390 (end-2022)"
	},
	{
		id: "berkshire-hathaway",
		name: "Berkshire Hathaway",
		sector: "company",
		country: "USA",
		city: "Omaha",
		leader2022: "Warren Buffett, chairman/CEO",
		leader2026: "Greg Abel, CEO",
		domain: "berkshirehathaway.com",
		marketCap2022Bn: 590.0,
		note: "~590 (end-2022); passed $1tn Aug 2024"
	},
	{
		id: "tsmc-taiwan-semiconductor",
		name: "TSMC (Taiwan Semiconductor)",
		sector: "company",
		country: "TWN",
		city: "Hsinchu",
		leader2022: "Mark Liu, chairman; C.C. Wei, CEO",
		leader2026: "Che-Chia Wei",
		domain: "tsmc.com",
		marketCap2022Bn: 430.0,
		note: "~430 (end-2022); world's largest dedicated foundry (~70% share); $1tn+ Oct 2024"
	},
	{
		id: "saudi-aramco",
		name: "Saudi Aramco",
		sector: "company",
		country: "SAU",
		city: "Dhahran",
		leader2022: "Amin H. Nasser, president/CEO; Yasir Al-Rumayyan, chairman",
		leader2026: "Amin H. Nasser; Yasir Al-Rumayyan",
		domain: "aramco.com",
		marketCap2022Bn: 2100.0,
		note: "~2,100 end-2022, peak 2,520 May 2022; majority Saudi-state/PIF owned"
	},
	{
		id: "exxonmobil",
		name: "ExxonMobil",
		sector: "company",
		country: "USA",
		city: "Houston (Spring)",
		leader2022: "Darren Woods, chairman/CEO",
		leader2026: "Darren Woods",
		domain: "exxonmobil.com",
		marketCap2022Bn: 430.0,
		note: "~430 (end-2022)"
	},
	{
		id: "samsung-electronics",
		name: "Samsung Electronics",
		sector: "company",
		country: "KOR",
		city: "Suwon",
		leader2022: "Lee Jae-yong, executive chairman",
		leader2026: "Lee Jae-yong, executive chairman; Jun Young-hyun",
		leaderSince: "2022-10",
		domain: "samsung.com",
		marketCap2022Bn: 330.0,
		note: "~330 (end-2022) (?) ; ~1.2tn Sep 2026"
	},
	{
		id: "broadcom",
		name: "Broadcom",
		sector: "company",
		country: "USA",
		city: "Palo Alto",
		leader2022: "Hock Tan, president/CEO",
		leader2026: "Hock Tan",
		domain: "broadcom.com",
		marketCap2022Bn: 340.0,
		note: "~340 (end-2022) (?) ; $1tn Dec 2024"
	},
	{
		id: "walmart",
		name: "Walmart",
		sector: "company",
		country: "USA",
		city: "Bentonville",
		leader2022: "Doug McMillon, president/CEO",
		leader2026: "John Furner",
		domain: "walmart.com",
		marketCap2022Bn: 380.0,
		note: "~380 (end-2022) (?)"
	},
	{
		id: "eli-lilly",
		name: "Eli Lilly",
		sector: "company",
		country: "USA",
		city: "Indianapolis",
		leader2022: "David Ricks, chairman/CEO",
		leader2026: "David Ricks",
		domain: "lilly.com",
		marketCap2022Bn: 330.0,
		note: "~330 (end-2022) (?) ; $1tn Nov 2025 (GLP-1)"
	},
	{
		id: "spacex",
		name: "SpaceX",
		sector: "company",
		country: "USA",
		city: "Hawthorne/Starbase",
		leader2022: "Elon Musk, founder/CEO/CTO",
		leader2026: "Elon Musk",
		domain: "spacex.com",
		note: "Private in 2022 (~$127bn valuation Dec 2022); listed Jun 2026 (?) — treat as newly public in 2026 scenario"
	}
];

export const RW_PEOPLE: RwPerson[] = [
	{
		id: "elon-musk",
		name: "Elon Musk",
		country: "USA",
		role: "business figure / oligarch",
		domain: "tesla.com",
		note: "Flagship also spacex.com"
	},
	{
		id: "jeff-bezos",
		name: "Jeff Bezos",
		country: "USA",
		role: "business figure / oligarch",
		domain: "amazon.com",
		note: "#1 Forbes 2018–21"
	},
	{ id: "bill-gates", name: "Bill Gates", country: "USA", role: "business figure / oligarch", domain: "microsoft.com" },
	{
		id: "mark-zuckerberg",
		name: "Mark Zuckerberg",
		country: "USA",
		role: "business figure / oligarch",
		domain: "meta.com"
	},
	{
		id: "larry-page-sergey-brin",
		name: "Larry Page & Sergey Brin",
		country: "USA",
		role: "business figure / oligarch",
		domain: "abc.xyz"
	},
	{
		id: "larry-ellison",
		name: "Larry Ellison",
		country: "USA",
		role: "business figure / oligarch",
		domain: "oracle.com"
	},
	{
		id: "bernard-arnault",
		name: "Bernard Arnault",
		country: "FRA",
		role: "business figure / oligarch",
		domain: "lvmh.com",
		note: "Europe's richest; luxury empire incl. Dior, Tiffany"
	},
	{
		id: "mukesh-ambani",
		name: "Mukesh Ambani",
		country: "IND",
		role: "business figure / oligarch",
		domain: "ril.com",
		note: "Asia's richest (mostly) 2022–24"
	},
	{
		id: "gautam-adani",
		name: "Gautam Adani",
		country: "IND",
		role: "business figure / oligarch",
		wealth2022Bn: 100.0,
		domain: "adani.com",
		note: "Rose to #2 globally 2022, then Hindenburg short-seller report Jan 2023 wiped ~$100bn+; US indictment Nov 2024 (denied)"
	},
	{
		id: "jack-ma-ma-yun",
		name: "Jack Ma (Ma Yun)",
		country: "CHN",
		role: "business figure / oligarch",
		domain: "alibaba.com",
		note: "Disappeared from public life late 2020–2022 after Ant IPO halted"
	},
	{
		id: "ma-huateng-pony-ma",
		name: "Ma Huateng (“Pony Ma”)",
		country: "CHN",
		role: "business figure / oligarch",
		domain: "tencent.com",
		note: "WeChat/QQ; China's richest tech figure in most years"
	},
	{
		id: "roman-abramovich",
		name: "Roman Abramovich",
		country: "RUS",
		role: "business figure / oligarch",
		domain: "evraz.com",
		note: "EU/UK sanctioned Mar 2022; forced Chelsea sale (completed May 2022, £2.5bn held frozen); Evraz stake frozen"
	},
	{
		id: "oleg-deripaska",
		name: "Oleg Deripaska",
		country: "RUS",
		role: "business figure / oligarch",
		domain: "enplusgroup.com",
		note: "US-sanctioned since 2018 (SDN); Rusal also rusal.com"
	},
	{
		id: "alisher-usmanov",
		name: "Alisher Usmanov",
		country: "RUS",
		role: "business figure / oligarch",
		domain: "usm.com",
		note: "EU sanctioned Feb/Mar 2022; former Arsenal shareholder exits English football; yachts seized"
	},
	{
		id: "mikhail-fridman-petr-aven",
		name: "Mikhail Fridman (& Petr Aven)",
		country: "RUS",
		role: "business figure / oligarch",
		domain: "letterone.com",
		note: "EU/UK sanctioned Mar 2022, assets frozen, travel bans; litigation ongoing"
	},
	{
		id: "vladimir-potanin",
		name: "Vladimir Potanin",
		country: "RUS",
		role: "business figure / oligarch",
		domain: "norilsknickel.com",
		note: "Sanctioned by US (2022) / UK / EU (later packages) but Nornickel not fully embargoed (palladium/nickel critical)"
	},
	{
		id: "gennady-timchenko",
		name: "Gennady Timchenko",
		country: "RUS",
		role: "business figure / oligarch",
		domain: "volga.com",
		note: "US-sanctioned since 2014; EU 2022"
	},
	{
		id: "rinat-akhmetov",
		name: "Rinat Akhmetov",
		country: "UKR",
		role: "business figure / oligarch",
		domain: "scm.com.ua",
		note: "Voluntarily exited media (2022) under de-oligarchisation law"
	},
	{
		id: "igor-kolomoisky",
		name: "Igor Kolomoisky",
		country: "UKR",
		role: "business figure / oligarch",
		domain: "privatbank.ua",
		note: "Flagship bank seized by state years before 2022"
	},
	{
		id: "mohammed-bin-salman",
		name: "Mohammed bin Salman",
		country: "SAU",
		role: "business figure / oligarch",
		domain: "pif.gov.sa",
		note: "Wealth is state/royal, excluded from Forbes billionaire list"
	},
	{
		id: "tamim-bin-hamad-al-thani",
		name: "Tamim bin Hamad Al Thani",
		country: "QAT",
		role: "business figure / oligarch",
		domain: "qia.qa",
		note: "State wealth excluded from Forbes list; PSG/Qatar Airways are state vehicles"
	},
	{
		id: "aliko-dangote",
		name: "Aliko Dangote",
		country: "NGA",
		role: "business figure / oligarch",
		domain: "dangote.com",
		note: "Africa's richest person throughout"
	},
	{
		id: "carlos-slim-hel",
		name: "Carlos Slim Helú",
		country: "MEX",
		role: "business figure / oligarch",
		domain: "amx.com",
		note: "Flagship also grupocarso.com.mx"
	},
	{
		id: "gina-rinehart",
		name: "Gina Rinehart",
		country: "AUS",
		role: "business figure / oligarch",
		domain: "hancockprospecting.com.au",
		note: "Australia's richest person; iron ore / coal"
	},
	{
		id: "lee-jae-yong",
		name: "Lee Jae-yong",
		country: "KOR",
		role: "business figure / oligarch",
		domain: "samsung.com",
		note: "Convicted 2017/2021 bribery cases; pardoned 2022"
	},
	{
		id: "masayoshi-son",
		name: "Masayoshi Son",
		country: "JPN",
		role: "business figure / oligarch",
		domain: "softbank.jp",
		note: "Flagship Vision Fund losses 2022; pivoted to AI/Arm"
	},
	{
		id: "prajogo-pangestu",
		name: "Prajogo Pangestu",
		country: "IDN",
		role: "business figure / oligarch",
		domain: "barito-pacific.com",
		note: "Included as regional (SE Asia) counterpoint to Hartono tobacco/banking family (bca.co.id)"
	}
];

export const RW_OUTLETS: RwOutlet[] = [
	{
		id: "new-york-times",
		name: "New York Times",
		country: "USA",
		type: "newspaper",
		owner: "NYT Co. (Sulzberger family, dual-class); Carlos Slim stake exited 2022",
		lean: "Left",
		domain: "nytimes.com",
		founded: 1851,
		note: "Newspaper; independent. Exec. ed. Dean Baquet → Joe Kahn Jun 2022; publisher A.G. Sulzberger"
	},
	{
		id: "washington-post",
		name: "Washington Post",
		country: "USA",
		type: "newspaper",
		owner: "Jeff Bezos (Nash Holdings)",
		lean: "Left",
		domain: "washingtonpost.com",
		founded: 1877,
		note: "Newspaper; independent. Ed. Sally Buzbee → Matt Murray Oct 2024; Bezos blocked Harris endorsement Oct 2024, ~250k subs cancelled"
	},
	{
		id: "wall-street-journal",
		name: "Wall Street Journal",
		country: "USA",
		type: "newspaper",
		owner: "News Corp / Dow Jones (Murdoch trust)",
		lean: "Right",
		domain: "wsj.com",
		founded: 1889,
		note: "Newspaper; independent. News pages centre, opinion right. Ed. Matt Murray → Emma Tucker Feb 2023 (?)"
	},
	{
		id: "cnn",
		name: "CNN",
		country: "USA",
		type: "tv",
		owner: "Warner Bros. Discovery 2022– ; by late 2026 listed under Skydance",
		lean: "Left",
		domain: "cnn.com",
		founded: 1980,
		note: "Cable TV; independent. Pres. Jeff Zucker resigned Feb 2022 → Chris Licht May 2022–Jun 2023 (fired) → CEO Mark Thompson Oct 2023–"
	},
	{
		id: "fox-news",
		name: "Fox News",
		country: "USA",
		type: "tv",
		owner: "Fox Corp. (Murdoch family trust)",
		lean: "Right",
		domain: "foxnews.com",
		founded: 1996,
		note: "Cable TV; independent. Dominion defamation settled $787.5m Apr 2023; Tucker Carlson fired Apr 2023. CEO Suzanne Scott"
	},
	{
		id: "msnbc-ms-now",
		name: "MSNBC → MS NOW",
		country: "USA",
		type: "tv",
		owner: "NBCUniversal/Comcast → Versant spin-off (Jan 2026)",
		lean: "Left",
		domain: "ms.now",
		founded: 1996,
		note: "Cable TV; independent. Rebranded MS NOW 15 Nov 2025. Pres. Rashida Jones → Rebecca Kutler Feb 2025"
	},
	{
		id: "npr",
		name: "NPR",
		country: "USA",
		type: "digital",
		owner: "NPR (nonprofit; member stations)",
		lean: "Left",
		domain: "npr.org",
		founded: 1970,
		note: "Radio/digital; independent, partly public-funded via CPB. CEO John Lansing → Katherine Maher Mar 2024; 2025 Trump EO / Congress rescinded CPB funding, NPR sued"
	},
	{
		id: "ap",
		name: "AP",
		country: "USA",
		type: "wire",
		owner: "Associated Press (cooperative nonprofit, member-owned)",
		lean: "Centre",
		domain: "apnews.com",
		founded: 1846,
		note: 'Wire; independent. CEO Daisy Veerasingham. 2025 White House pool ban over "Gulf of America" naming dispute (see Wires)'
	},
	{
		id: "reuters",
		name: "Reuters",
		country: "USA",
		type: "wire",
		owner: "Thomson Reuters Corp. (Woodbridge/Thomson family)",
		lean: "Centre",
		domain: "reuters.com",
		founded: 1851,
		note: "Wire; independent. Ed.-in-chief Alessandra Galloni 2021– (?)"
	},
	{
		id: "bloomberg",
		name: "Bloomberg",
		country: "USA",
		type: "wire",
		owner: "Bloomberg LP (Michael Bloomberg)",
		lean: "Centre",
		domain: "bloomberg.com",
		founded: 1981,
		note: "Wire/digital/TV; independent. Ed.-in-chief John Micklethwait 2015– (?)"
	},
	{
		id: "usa-today",
		name: "USA Today",
		country: "USA",
		type: "newspaper",
		owner: "Gannett Co.",
		lean: "Centre",
		domain: "usatoday.com",
		founded: 1982,
		note: "Newspaper chain; independent. Ed. Nicole Carroll → Amanda Barber 2023 (?)"
	},
	{
		id: "los-angeles-times",
		name: "Los Angeles Times",
		country: "USA",
		type: "newspaper",
		owner: "Patrick Soon-Shiong (Nant Capital)",
		lean: "Left",
		domain: "latimes.com",
		founded: 1881,
		note: "Newspaper; independent. Soon-Shiong blocked Harris endorsement Oct 2024 (as Bezos/WaPo); ed. Terry Tang from 2023"
	},
	{
		id: "nbc-news",
		name: "NBC News",
		country: "USA",
		type: "tv",
		owner: "Comcast / NBCUniversal",
		lean: "Centre",
		domain: "nbcnews.com",
		founded: 1926,
		note: "TV network; independent"
	},
	{
		id: "cbs-news",
		name: "CBS News",
		country: "USA",
		type: "tv",
		owner: "Paramount → Paramount Skydance (Ellison) from Aug 2025",
		lean: "Centre",
		domain: "cbsnews.com",
		founded: 1927,
		note: "TV network; independent. Bari Weiss appointed CBS News ed.-in-chief Oct 2025 under new owner"
	},
	{
		id: "abc-news",
		name: "ABC News",
		country: "USA",
		type: "tv",
		owner: "Walt Disney Co.",
		lean: "Centre",
		domain: "abcnews.go.com",
		founded: 1945,
		note: "TV network; independent. Disney settled Trump/Stephanopoulos suit for $15m Dec 2024"
	},
	{
		id: "bbc",
		name: "BBC",
		country: "GBR",
		type: "tv",
		owner: "BBC (Royal Charter corporation, licence fee)",
		lean: "Centre",
		domain: "bbc.com",
		founded: 1922,
		note: "TV/radio/digital; public-state, independent by charter. DG Tim Davie 2020–resigned Nov 2025 (Panorama/Trump-speech row) → Matt Brittin DG by late 2026; Chair Samir Shah"
	},
	{
		id: "guardian",
		name: "Guardian",
		country: "GBR",
		type: "newspaper",
		owner: "Scott Trust / Guardian Media Group",
		lean: "Left",
		domain: "theguardian.com",
		founded: 1821,
		note: "Newspaper; independent (trust, no shareholders). Ed. Katharine Viner 2015–2025 (?) transition; GMG sold Observer to Tortoise Media Sep 2024"
	},
	{
		id: "the-times",
		name: "The Times",
		country: "GBR",
		type: "newspaper",
		owner: "News UK (News Corp.)",
		lean: "Right",
		domain: "thetimes.co.uk",
		note: "Newspaper; independent. Ed. Tony Gallagher 2022– (?)"
	},
	{
		id: "daily-telegraph",
		name: "Daily Telegraph",
		country: "GBR",
		type: "newspaper",
		owner: "Barclay family → receivership (Lloyds) 2023 → Axel Springer SE (completed 30 Jun 2026)",
		lean: "Right",
		domain: "telegraph.co.uk",
		founded: 1855,
		note: "Newspaper; independent. Abu Dhabi/RedBird IMI bid blocked 2023–24 (new UK law bars foreign-state newspaper ownership); RedBird bid collapsed Nov 2025; Springer paid £575m. Ed. Christopher Evans"
	},
	{
		id: "financial-times",
		name: "Financial Times",
		country: "GBR",
		type: "newspaper",
		owner: "Nikkei Inc. (Japan, since 2015)",
		lean: "Centre",
		domain: "ft.com",
		founded: 1888,
		note: "Newspaper (business); independent. Ed. Roula Khalaf 2020– (?) possible 2025/26 transition"
	},
	{
		id: "daily-mail",
		name: "Daily Mail",
		country: "GBR",
		type: "newspaper",
		owner: "DMGT (Harmsworth/Rothermere)",
		lean: "Right",
		domain: "dailymail.co.uk",
		founded: 1896,
		note: "Tabloid newspaper/digital; independent. Ed. Ted Verity. DMGT agreed Telegraph deal Nov 2025 but Springer won 2026"
	},
	{
		id: "economist",
		name: "Economist",
		country: "GBR",
		type: "newspaper",
		owner: "Economist Group (largest shareholder Exor; staff trusts)",
		lean: "Centre",
		domain: "economist.com",
		founded: 1843,
		note: "Magazine (weekly); independent. Ed. Zanny Minton Beddoes 2015– (?) possible transition"
	},
	{
		id: "sky-news",
		name: "Sky News",
		country: "GBR",
		type: "tv",
		owner: "Sky Group (Comcast)",
		lean: "Centre",
		domain: "news.sky.com",
		founded: 1989,
		note: "TV/digital; independent"
	},
	{
		id: "channel-4",
		name: "Channel 4",
		country: "GBR",
		type: "tv",
		owner: "Channel 4 (state-owned public corp.)",
		lean: "Centre",
		domain: "channel4.com",
		founded: 1982,
		note: "TV; public-state, independent remit"
	},
	{
		id: "le-monde",
		name: "Le Monde",
		country: "FRA",
		type: "newspaper",
		owner: "Groupe Le Monde (journalist independence pact; investors incl. Křetínský group (?))",
		lean: "Left",
		domain: "lemonde.fr",
		founded: 1944,
		note: "Newspaper; independent. Ed. Jérôme Fenoglio 2015– (?)"
	},
	{
		id: "der-spiegel",
		name: "Der Spiegel",
		country: "DEU",
		type: "newspaper",
		owner: "Spiegel-Verlag (employee-owned)",
		lean: "Left",
		domain: "spiegel.de",
		founded: 1947,
		note: "Magazine; independent. Ed.-in-chief Barbara Hans → Steffen Klusmann 2023 (?)"
	},
	{
		id: "bild",
		name: "Bild",
		country: "DEU",
		type: "newspaper",
		owner: "Axel Springer SE",
		lean: "Right",
		domain: "bild.de",
		founded: 1952,
		note: "Tabloid; independent. Springer also acquired UK Telegraph 2026"
	},
	{
		id: "faz",
		name: "FAZ",
		country: "DEU",
		type: "newspaper",
		owner: "FAZIT (FAZ publishers' foundation/company)",
		lean: "Right",
		domain: "faz.net",
		founded: 1949,
		note: "Newspaper; independent (centre-right news, conservative opinion)"
	},
	{
		id: "el-pa-s",
		name: "El País",
		country: "ESP",
		type: "newspaper",
		owner: "PRISA (Amber Capital largest shareholder)",
		lean: "Left",
		domain: "elpais.com",
		founded: 1976,
		note: "Newspaper; independent. Ed. Javier Moreno → Pepa Bueno 2023"
	},
	{
		id: "corriere-della-sera",
		name: "Corriere della Sera",
		country: "ITA",
		type: "newspaper",
		owner: "RCS MediaGroup (Cairo Communication controlling)",
		lean: "Centre",
		domain: "corriere.it",
		founded: 1876,
		note: "Newspaper; independent"
	},
	{
		id: "ard",
		name: "ARD",
		country: "DEU",
		type: "tv",
		owner: "ARD consortium of regional public broadcasters",
		lean: "Centre",
		domain: "ard.de",
		founded: 1950,
		note: "TV/radio; public-state, independent by law"
	},
	{
		id: "zdf",
		name: "ZDF",
		country: "DEU",
		type: "tv",
		owner: "ZDF (public broadcaster, Länder treaty)",
		lean: "Centre",
		domain: "zdf.de",
		founded: 1961,
		note: "TV; public-state. Director Norbert Himmler 2021– (?)"
	},
	{
		id: "france-t-l-visions",
		name: "France Télévisions",
		country: "FRA",
		type: "tv",
		owner: "French state",
		lean: "State",
		domain: "francetvinfo.fr",
		founded: 1992,
		note: "TV; public-state. 2022 licence fee abolished, replaced by VAT allocation — funding/politics row"
	},
	{
		id: "rai",
		name: "RAI",
		country: "ITA",
		type: "tv",
		owner: "RAI S.p.A. (Italian state ~99.5%)",
		lean: "State",
		domain: "rai.it",
		founded: 1954,
		note: "TV/radio; public-state. 1924 as radio. Criticism of Meloni-government influence 2023–"
	},
	{
		id: "france-24",
		name: "France 24",
		country: "FRA",
		type: "tv",
		owner: "France Médias Monde (French state)",
		lean: "State",
		domain: "france24.com",
		founded: 2006,
		note: "TV/digital international; public-state"
	},
	{
		id: "deutsche-welle",
		name: "Deutsche Welle",
		country: "DEU",
		type: "tv",
		owner: "Federal Republic of Germany (public law)",
		lean: "State",
		domain: "dw.com",
		founded: 1953,
		note: "International TV/radio/digital; public-state"
	},
	{
		id: "euronews",
		name: "Euronews",
		country: "FRA",
		type: "tv",
		owner: "Alpac Capital (acquired majority 2022)",
		lean: "Centre",
		domain: "euronews.com",
		founded: 1993,
		note: "TV/digital multilingual; independent"
	},
	{
		id: "rt-sputnik-note",
		name: "RT / Sputnik (note)",
		country: "RUS",
		type: "tv",
		owner: "Russian state (ANO TV-Novosti / Rossiya Segodnya)",
		lean: "State",
		domain: "rt.com",
		founded: 2005,
		note: "TV/digital; STATE. EU banned RT+Sputnik 2 Mar 2022; UK Ofcom revoked RT licence 18 Mar 2022; US DOJ seized 32 domains Sep 2024. Persists via mirrors/other platforms"
	},
	{
		id: "nhk",
		name: "NHK",
		country: "JPN",
		type: "tv",
		owner: "NHK (public corporation, receiver fees)",
		lean: "Centre",
		domain: "nhk.or.jp",
		founded: 1926,
		note: "TV/radio; public-state. Pres. Maeda Terunobu → Inaba Nobuo Jan 2023"
	},
	{
		id: "asahi-shimbun",
		name: "Asahi Shimbun",
		country: "JPN",
		type: "newspaper",
		owner: "Asahi Shimbun Co.",
		lean: "Left",
		domain: "asahi.com",
		founded: 1879,
		note: "Newspaper; independent (centre-left)"
	},
	{
		id: "yomiuri-shimbun",
		name: "Yomiuri Shimbun",
		country: "JPN",
		type: "newspaper",
		owner: "Yomiuri Shimbun Holdings (Watanabe family)",
		lean: "Right",
		domain: "yomiuri.co.jp",
		founded: 1874,
		note: "Newspaper; independent (conservative)"
	},
	{
		id: "people-s-daily",
		name: "People's Daily",
		country: "CHN",
		type: "newspaper",
		owner: "CCP Central Committee / People's Daily Press",
		lean: "State",
		domain: "people.com.cn",
		founded: 1948,
		note: "Newspaper; STATE (party organ)"
	},
	{
		id: "xinhua",
		name: "Xinhua",
		country: "CHN",
		type: "wire",
		owner: "People's Republic of China (state)",
		lean: "State",
		domain: "xinhuanet.com",
		founded: 1931,
		note: "Wire; STATE. Now also news.cn"
	},
	{
		id: "global-times",
		name: "Global Times",
		country: "CHN",
		type: "newspaper",
		owner: "People's Daily Press",
		lean: "State",
		domain: "globaltimes.cn",
		founded: 1993,
		note: "Tabloid/digital; STATE (nationalist)"
	},
	{
		id: "china-daily",
		name: "China Daily",
		country: "CHN",
		type: "newspaper",
		owner: "China Daily Press (state, under party)",
		lean: "State",
		domain: "chinadaily.com.cn",
		founded: 1981,
		note: "Newspaper (English); STATE"
	},
	{
		id: "south-china-morning-post",
		name: "South China Morning Post",
		country: "HKG",
		type: "newspaper",
		owner: "Alibaba Group",
		lean: "Centre",
		domain: "scmp.com",
		founded: 1903,
		note: "Newspaper/digital; independent formally, pro-Beijing line since 2016 takeover; HK National Security Law pressure ongoing"
	},
	{
		id: "straits-times",
		name: "Straits Times",
		country: "SGP",
		type: "newspaper",
		owner: "SPH Media Trust",
		lean: "Centre",
		domain: "straitstimes.com",
		founded: 1845,
		note: "Newspaper; establishment/pro-government; SPH restructured into nonprofit trust (govt-funded) Dec 2021"
	},
	{
		id: "hindustan-times",
		name: "Hindustan Times",
		country: "IND",
		type: "newspaper",
		owner: "HT Media (Birla family)",
		lean: "Centre",
		domain: "hindustantimes.com",
		founded: 1924,
		note: "Newspaper/digital; independent (establishment)"
	},
	{
		id: "times-of-india",
		name: "Times of India",
		country: "IND",
		type: "newspaper",
		owner: "Bennett, Coleman & Co. / Times Group (Jain/Sahu family)",
		lean: "Right",
		domain: "timesofindia.indiatimes.com",
		founded: 1838,
		note: "Newspaper/digital; independent, pro-BJP commercial tilt"
	},
	{
		id: "ndtv",
		name: "NDTV",
		country: "IND",
		type: "tv",
		owner: "Adani Group (64.71% from Dec 2022)",
		lean: "Right",
		domain: "ndtv.com",
		founded: 1984,
		note: "TV/digital; independent → pro-government after takeover. Founders Prannoy+Radhika Roy sold majority to Adani Aug–Dec 2022; star anchors (Ravish Kumar etc.) resigned; CEO Rahul Kanwal 2024–"
	},
	{
		id: "dawn",
		name: "Dawn",
		country: "PAK",
		type: "newspaper",
		owner: "Dawn Media Group (Haroon family)",
		lean: "Left",
		domain: "dawn.com",
		founded: 1947,
		note: "Newspaper (English); independent (liberal)"
	},
	{
		id: "jakarta-post",
		name: "Jakarta Post",
		country: "IDN",
		type: "newspaper",
		owner: "PT Bina Media Tenggara (media-company consortium)",
		lean: "Centre",
		domain: "thejakartapost.com",
		founded: 1983,
		note: "Newspaper (English); independent"
	},
	{
		id: "korea-times",
		name: "Korea Times",
		country: "KOR",
		type: "newspaper",
		owner: "Hankook Ilbo Media Group",
		lean: "Centre",
		domain: "koreatimes.co.kr",
		founded: 1950,
		note: "Newspaper (English); independent (conservative-leaning)"
	},
	{
		id: "joongang-ilbo-joongang-daily",
		name: "JoongAng Ilbo / JoongAng Daily",
		country: "KOR",
		type: "newspaper",
		owner: "JoongAng Media Network (JMnet/JTBC)",
		lean: "Centre",
		domain: "joongangdaily.com",
		founded: 1965,
		note: "Newspaper (Korean + English daily); independent"
	},
	{
		id: "al-jazeera",
		name: "Al Jazeera",
		country: "QAT",
		type: "tv",
		owner: "State of Qatar (Al Jazeera Media Network)",
		lean: "State",
		domain: "aljazeera.com",
		founded: 1996,
		note: "TV/digital; STATE-funded, editorially independent-ish (?) — critical on many states, soft on Qatar. Israel passed law banning Al Jazeera offices Apr 2024, raids/closures followed"
	},
	{
		id: "al-arabiya",
		name: "Al Arabiya",
		country: "SAU",
		type: "tv",
		owner: "MBC Group (Saudi PIF major shareholder from 2022)",
		lean: "State",
		domain: "alarabiya.net",
		founded: 2003,
		note: "TV/digital; STATE-aligned Saudi. English service: english.alarabiya.net (?) alarabiya.net"
	},
	{
		id: "tasnim",
		name: "Tasnim",
		country: "IRN",
		type: "wire",
		owner: "Tasnim News Agency (state/IRGC-linked (?))",
		lean: "State",
		domain: "tasnimnews.com",
		founded: 2012,
		note: "Wire/digital; STATE (semi-official)"
	},
	{
		id: "press-tv",
		name: "Press TV",
		country: "IRN",
		type: "tv",
		owner: "Islamic Republic of Iran Broadcasting (state)",
		lean: "State",
		domain: "presstv.ir",
		founded: 2007,
		note: "TV/digital English; STATE. UK Ofcom revoked licence 2012 (pre-baseline)"
	},
	{
		id: "anadolu-agency",
		name: "Anadolu Agency",
		country: "TUR",
		type: "wire",
		owner: "Turkish state (via foundation/shareholders)",
		lean: "State",
		domain: "anadolu.com.tr",
		founded: 1920,
		note: "Wire; STATE"
	},
	{
		id: "haaretz",
		name: "Haaretz",
		country: "ISR",
		type: "newspaper",
		owner: "Haaretz Media Group (Schocken family)",
		lean: "Left",
		domain: "haaretz.com",
		founded: 1919,
		note: "Newspaper (Hebrew/English); independent (liberal)"
	},
	{
		id: "daily-nation",
		name: "Daily Nation",
		country: "KEN",
		type: "newspaper",
		owner: "Nation Media Group (Aga Khan network largest shareholder)",
		lean: "Centre",
		domain: "nation.africa",
		founded: 1960,
		note: "Newspaper/digital; independent"
	},
	{
		id: "premium-times",
		name: "Premium Times",
		country: "NGA",
		type: "newspaper",
		owner: "Premium Times Services Ltd (independent Nigerian)",
		lean: "Centre",
		domain: "premiumtimesng.com",
		founded: 2011,
		note: "Digital investigative; independent. Ed./publisher Dapo Olorunyomi"
	},
	{
		id: "channels-tv",
		name: "Channels TV",
		country: "NGA",
		type: "tv",
		owner: "Channels Media Group (John Momoh)",
		lean: "Centre",
		domain: "channelstv.com",
		founded: 1995,
		note: "TV; independent (commercial)"
	},
	{
		id: "sabc",
		name: "SABC",
		country: "ZAF",
		type: "tv",
		owner: "South African Broadcasting Corp. (state public corp.)",
		lean: "State",
		domain: "sabcnews.com",
		founded: 1936,
		note: "TV/radio; public-state"
	},
	{
		id: "news24",
		name: "News24",
		country: "ZAF",
		type: "newspaper",
		owner: "Media24 (Naspers/Prosus)",
		lean: "Centre",
		domain: "news24.com",
		founded: 1998,
		note: "Digital (ex-newspaper sites); independent"
	},
	{
		id: "enca",
		name: "eNCA",
		country: "ZAF",
		type: "tv",
		owner: "eMedia (VenFin)",
		lean: "Centre",
		domain: "enca.com",
		founded: 2008,
		note: "TV; independent"
	},
	{
		id: "trt-world",
		name: "TRT World",
		country: "TUR",
		type: "tv",
		owner: "TRT — Turkish Radio and Television Corporation (state)",
		lean: "State",
		domain: "trtworld.com",
		founded: 2015,
		note: "TV/digital English international; STATE (pro-Ankara). Parent TRT founded 1927/1964"
	},
	{
		id: "folha-de-s-paulo",
		name: "Folha de S.Paulo",
		country: "BRA",
		type: "newspaper",
		owner: "Grupo Folha / Folha da Manhã (Friás family)",
		lean: "Left",
		domain: "folha.uol.com.br",
		founded: 1921,
		note: "Newspaper/digital; independent (centre-left)"
	},
	{
		id: "globo-o-globo-tv-globo",
		name: "Globo (O Globo / TV Globo)",
		country: "BRA",
		type: "tv",
		owner: "Grupo Globo (Marinho family)",
		lean: "Centre",
		domain: "oglobo.globo.com",
		founded: 1925,
		note: "Newspaper 1925, TV Globo 1965; independent. G1 (g1.globo.com) is main digital news"
	},
	{
		id: "el-universal",
		name: "El Universal",
		country: "MEX",
		type: "newspaper",
		owner: "Compañía Periodística Nacional (Ealy Ortiz family)",
		lean: "Centre",
		domain: "eluniversal.com.mx",
		founded: 1916,
		note: "Newspaper/digital; independent"
	},
	{
		id: "clar-n",
		name: "Clarín",
		country: "ARG",
		type: "newspaper",
		owner: "Grupo Clarín (Héctor Magnetto, CEO/major holder)",
		lean: "Centre",
		domain: "clarin.com",
		founded: 1945,
		note: "Newspaper/digital; independent. Historically anti-Kirchnerist; Milei era from Dec 2023"
	},
	{
		id: "la-naci-n",
		name: "La Nación",
		country: "ARG",
		type: "newspaper",
		owner: "S.A. La Nación (Mitre/Saguier family)",
		lean: "Right",
		domain: "lanacion.com.ar",
		founded: 1870,
		note: "Newspaper/digital; independent (conservative)"
	},
	{
		id: "afp",
		name: "AFP",
		country: "FRA",
		type: "wire",
		owner: "Agence France-Presse (1957 statute cooperative; state overseen, editorially independent)",
		lean: "Centre",
		domain: "afp.com",
		founded: 1834,
		note: "Wire; public-wire independent. Chair Fabrice Fries 2018– (?)"
	},
	{
		id: "dpa",
		name: "dpa",
		country: "DEU",
		type: "wire",
		owner: "Deutsche Presse-Agentur (cooperative of German media cos.)",
		lean: "Centre",
		domain: "dpa.com",
		founded: 1949,
		note: "Wire; independent cooperative"
	},
	{
		id: "efe",
		name: "EFE",
		country: "ESP",
		type: "wire",
		owner: "Agencia EFE (Spanish state SEPI)",
		lean: "State",
		domain: "efe.com",
		founded: 1939,
		note: "Wire; STATE"
	},
	{
		id: "ansa",
		name: "ANSA",
		country: "ITA",
		type: "wire",
		owner: "ANSA cooperative (Italian newspapers)",
		lean: "Centre",
		domain: "ansa.it",
		founded: 1945,
		note: "Wire; independent cooperative"
	},
	{
		id: "pti",
		name: "PTI",
		country: "IND",
		type: "wire",
		owner: "Press Trust of India (nonprofit newspaper cooperative)",
		lean: "Centre",
		domain: "pti.in",
		founded: 1947,
		note: "Wire; independent cooperative"
	},
	{
		id: "yonhap",
		name: "Yonhap",
		country: "KOR",
		type: "wire",
		owner: "Yonhap News Agency (state-designated; mixed shareholders)",
		lean: "State",
		domain: "en.yna.co.kr",
		founded: 1980,
		note: "Wire; STATE-designated, formally independent (?)"
	},
	{
		id: "kyodo-news",
		name: "Kyodo News",
		country: "JPN",
		type: "wire",
		owner: "Kyodo News (media cooperative)",
		lean: "Centre",
		domain: "kyodonews.net",
		founded: 1945,
		note: "Wire; independent cooperative"
	}
];

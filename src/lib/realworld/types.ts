/**
 * Real-world layer types: the 2022 baseline and the actual 2022-2026 path.
 *
 * Countries come wholesale from the World Bank WDI (see countries.ts);
 * parties, blocs, banks, companies, outlets, leaders and timeline events
 * are curated real-world records (see actors.ts / leaders.ts / timeline.ts),
 * each carrying an official domain so the UI can render real logos via
 * favicon services. This layer is static data plus a pure replay/projection
 * function — it never mutates the deterministic Chronicle simulation.
 */

/** [year, population, gdpBnUsd, gdpPerCapitaUsd] */
export type RwSeriesRow = [number, number | null, number | null, number | null];

export interface RwCountry {
	code: string; // ISO3
	iso2: string; // ISO2, for flagcdn
	name: string;
	capital: string;
	lat: number | null;
	lon: number | null;
	region: string;
	income: string;
	series: RwSeriesRow[];
}

export type RwOffice = "headOfState" | "headOfGovernment";

/** A named holder of an office in the Jan-2022 baseline. */
export interface RwBaselineLeader {
	country: string; // ISO3
	headOfState?: string;
	headOfGovernment?: string;
	/** ISO3 of the governing party/bloc in Jan 2022, if curated. */
	party2022?: string;
}

/** A real change of office holder between Jan 2022 and Dec 2026. */
export interface RwLeaderChange {
	date: string; // YYYY-MM-DD
	country: string; // ISO3
	office: RwOffice;
	from?: string;
	to: string;
	/** Party short name or id of the incoming holder, if known. */
	party?: string;
	reason?: string; // election, resignation, death, coup, impeachment, …
}

export interface RwParty {
	id: string;
	name: string;
	short: string;
	country: string; // ISO3, or bloc id for supranational parties (EPP, PES…)
	ideology: string;
	leader2022: string;
	/** Leader at Dec 2026 (or latest known), with the month they took over. */
	leader2026?: string;
	leaderSince?: string; // YYYY-MM
	/** Official domain for logo rendering; absent where none was verified. */
	domain?: string;
	note?: string;
}

export interface RwBloc {
	id: string;
	name: string;
	short: string;
	kind: "union" | "alliance" | "trade" | "other";
	domain?: string;
	note: string;
	/** Headline 2022-2026 membership/governance facts. */
	changes?: string[];
}

export type RwBankKind = "commercial" | "central";

export interface RwBank {
	id: string;
	name: string;
	kind: RwBankKind;
	country: string; // ISO3 HQ
	city: string;
	leader2022: string;
	leader2026?: string;
	leaderSince?: string;
	domain: string;
	/** Total assets 2022, US$ billions (approximate, marked in data). */
	assets2022Bn?: number;
	note?: string;
}

export interface RwCompany {
	id: string;
	name: string;
	sector: string;
	country: string; // ISO3 HQ
	city: string;
	leader2022: string; // CEO (or founder/owner where relevant)
	leader2026?: string;
	leaderSince?: string;
	domain: string;
	marketCap2022Bn?: number;
	note?: string;
}

export interface RwOutlet {
	id: string;
	name: string;
	country: string; // ISO3
	type: "newspaper" | "tv" | "wire" | "digital" | "broadcaster";
	owner: string;
	lean: string; // left / centre-left / centre / centre-right / right / state / …
	domain: string;
	founded?: number;
	note?: string;
}

export interface RwPerson {
	id: string;
	name: string;
	country: string; // ISO3 (nationality/base)
	role: string; // oligarch, founder, monarch, …
	company?: string; // RwCompany id or free-text flagship
	/** Approx. net worth 2022, US$ billions, where publicly estimated. */
	wealth2022Bn?: number;
	domain?: string; // flagship company domain for a logo, if distinct
	note?: string;
}

export type RwEventCategory = "war" | "politics" | "economy" | "disaster" | "science" | "health" | "society" | "tech";

export interface RwEvent {
	date: string; // YYYY-MM-DD or YYYY-MM
	category: RwEventCategory;
	title: string;
	detail: string;
	/** ISO3 codes principally involved. */
	countries: string[];
	/** 1..5 impact on the world path. */
	severity: 1 | 2 | 3 | 4 | 5;
}

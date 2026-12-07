// The state's military industrial base as it actually stands in the world.
//
// Every factory in a state's regions counts, whoever owns it: a private
// dockyard builds the same hulls for the navy as a state works. The pure
// counting, bonus and gate rules live in military-industry.config.ts; this
// service only reads the rows and hands them over.
//
// No SvelteKit virtual modules at the top level (tests import this file).
import { eq } from "drizzle-orm";
import type { Database } from "../../db";
import { factories, regions } from "../../schema";
import { militaryIndustryCounts, type MilitaryIndustryBase } from "#lib/config/index.js";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Db = Database | Tx;

/** Count the military plants in every region of `stateId`, regardless of factory owner. */
export async function stateMilitaryIndustry(db: Db, stateId: number): Promise<MilitaryIndustryBase> {
	const rows = await db
		.select({ factoryType: factories.factoryType })
		.from(factories)
		.innerJoin(regions, eq(factories.regionId, regions.id))
		.where(eq(regions.stateId, stateId));
	return militaryIndustryCounts(rows.map((row) => row.factoryType));
}

/** Counts for several states at once, so a dock tick does not query per job. */
export async function militaryIndustryByState(
	db: Db,
	stateIds: Iterable<number>
): Promise<Map<number, MilitaryIndustryBase>> {
	const ids = [...new Set(stateIds)];
	const out = new Map<number, MilitaryIndustryBase>();
	for (const id of ids) out.set(id, await stateMilitaryIndustry(db, id));
	return out;
}

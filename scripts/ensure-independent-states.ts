/**
 * Add the independent states of New York and Texas to a live world.
 *
 * Idempotent: states are matched by name, the heartland region by state, and
 * the treasury and presidency by their unique keys - re-running changes
 * nothing. The two presidents are the richest players who hold no other
 * office, so no existing president or governor is displaced; their residence
 * is moved into the state they now rule, and the previous value is printed so
 * the change can be undone by hand.
 *
 * Usage (reads .env when DATABASE_URL is unset):
 *   bun --smol scripts/ensure-independent-states.ts
 */
import "dotenv/config";
import postgres from "postgres";

const STATES = [
	{
		name: "New York",
		description: "An independent state on the Atlantic seaboard",
		population: 120,
		rating: 6,
		latitude: "40.7128",
		longitude: "-74.0060",
		terrain: "urban"
	},
	{
		name: "Texas",
		description: "An independent state on the Gulf plain",
		population: 110,
		rating: 5,
		latitude: "29.7604",
		longitude: "-95.3698",
		terrain: "plains"
	}
] as const;

const sql = postgres(process.env.DATABASE_URL || "postgresql://localhost:5432/rw");

try {
	const stateIds: number[] = [];
	for (const def of STATES) {
		let [state] = await sql<{ id: number }[]>`select id from states where name = ${def.name} limit 1`;
		if (!state) {
			[state] = await sql<{ id: number }[]>`
				insert into states (name, description, population, rating)
				values (${def.name}, ${def.description}, ${def.population}, ${def.rating})
				returning id
			`;
			console.log(`+ state ${def.name} (#${state!.id})`);
		} else {
			console.log(`= state ${def.name} (#${state.id}) already exists`);
		}
		stateIds.push(state!.id);

		let [region] = await sql<{ id: number }[]>`select id from regions where state_id = ${state!.id} limit 1`;
		if (!region) {
			[region] = await sql<{ id: number }[]>`
				insert into regions (state_id, latitude, longitude, terrain, rating, infrastructure, powerplants, education, hospitals)
				values (${state!.id}, ${def.latitude}, ${def.longitude}, ${def.terrain}::terrain_type, ${def.rating}, 4, 4, 3, 2)
				returning id
			`;
			console.log(`+ region #${region!.id} for ${def.name}`);
		} else {
			console.log(`= region #${region.id} for ${def.name} already exists`);
		}

		const inserted = await sql`
			insert into state_treasury (state_id, balance)
			values (${state!.id}, 250000)
			on conflict (state_id) do nothing
			returning id
		`;
		if (inserted.length) console.log(`+ treasury for ${def.name}`);
	}

	// The oligarchs: richest players with no presidency or governorship.
	const oligarchs = await sql<{ id: string; name: string | null; balance: bigint }[]>`
		select a.id, p.name, w.balance
		from account a
		join user_wallets w on w.user_id = a.id
		left join user_profiles p on p.account_id = a.id
		where not exists (select 1 from presidents pr where pr.user_id = a.id)
			and not exists (select 1 from governors g where g.user_id = a.id)
		order by w.balance desc
		limit ${stateIds.length}
	`;

	for (const [i, stateId] of stateIds.entries()) {
		const oligarch = oligarchs[i];
		if (!oligarch) {
			console.log(`! no free oligarch left for state #${stateId}`);
			continue;
		}
		const seated = await sql`
			insert into presidents (user_id, state_id) values (${oligarch.id}, ${stateId})
			on conflict (state_id) do nothing
			returning id
		`;
		if (!seated.length) {
			console.log(`= state #${stateId} already has a president`);
			continue;
		}
		const [old] = await sql<{ region_id: number; home_region_id: number }[]>`
			select region_id, home_region_id from residences where user_id = ${oligarch.id}
		`;
		const [target] = await sql<
			{ id: number }[]
		>`select id from regions where state_id = ${stateId} order by id limit 1`;
		if (old) {
			await sql`
				update residences
				set region_id = ${target!.id}, home_region_id = ${target!.id},
					region_changed_at = now(), home_region_changed_at = now()
				where user_id = ${oligarch.id}
			`;
		} else {
			await sql`
				insert into residences (user_id, region_id, home_region_id)
				values (${oligarch.id}, ${target!.id}, ${target!.id})
			`;
		}
		console.log(
			`+ ${oligarch.name ?? oligarch.id} (${oligarch.id}) is president of state #${stateId}, resident in region #${target!.id}` +
				(old ? ` (was region #${old.region_id}, home #${old.home_region_id})` : " (no previous residence)")
		);
	}
} finally {
	await sql.end();
}

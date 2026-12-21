#!/usr/bin/env bun
/**
 * Create the world's bot residents in a live database. Idempotent: accounts,
 * profiles, wallets and bot rows are matched by account id and left alone when
 * they already exist. The activity cron (services/bots.ts) then lets the due
 * ones speak in their own voices.
 *
 * Usage (reads .env when DATABASE_URL is unset):
 *   bun --smol scripts/seed-bots.ts
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { BOT_PERSONAS, BOT_PERSONA_IDS } from "../src/lib/config/index.js";
import * as schema from "../src/lib/server/schema";

const client = postgres(process.env.DATABASE_URL || "postgresql://localhost:5432/rw");
const db = drizzle(client, { schema });

try {
	// A bot with a newspaper also writes dispatches (services/bots.ts).
	const papers = await db.select({ id: schema.newspapers.id }).from(schema.newspapers).orderBy(schema.newspapers.id);
	for (const [index, id] of BOT_PERSONA_IDS.entries()) {
		const persona = BOT_PERSONAS[id];
		await db
			.insert(schema.accounts)
			.values({ id: persona.accountId, email: `${persona.accountId}@bots.example.com` })
			.onConflictDoNothing();
		await db
			.insert(schema.userProfiles)
			.values({ accountId: persona.accountId, name: persona.name, bio: persona.blurb })
			.onConflictDoNothing();
		await db.insert(schema.userWallets).values({ userId: persona.accountId, balance: 20_000 }).onConflictDoNothing();
		await db
			.insert(schema.botProfiles)
			.values({ accountId: persona.accountId, persona: id, lastActedAt: new Date(0) })
			.onConflictDoNothing();
		if (papers.length > 0) {
			const [held] = await db
				.select({ id: schema.journalists.id })
				.from(schema.journalists)
				.where(eq(schema.journalists.userId, persona.accountId))
				.limit(1);
			if (!held) {
				await db
					.insert(schema.journalists)
					.values({ userId: persona.accountId, newspaperId: papers[index % papers.length]!.id, rank: "author" })
					.onConflictDoNothing();
			}
		}
		console.log(`bot ${id} (${persona.accountId}) ready`);
	}
} finally {
	await client.end();
}

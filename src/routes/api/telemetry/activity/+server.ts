import { json } from "@sveltejs/kit";
import { and, eq, sql } from "drizzle-orm";
import { db } from "#lib/server/db.js";
import { userPageActivity } from "#lib/server/schema.js";
import type { RequestHandler } from "./$types";

const PAGE_KEYS = new Set([
	"overview",
	"chronicle",
	"map",
	"intel",
	"ops",
	"supply",
	"posts",
	"comms",
	"market",
	"bonds",
	"armaments",
	"civic",
	"training",
	"domains",
	"production",
	"seasons",
	"profile",
	"admin",
	"auth",
	"other"
]);

function normalizePageKey(v: unknown): string {
	if (typeof v !== "string") return "other";
	const k = v.trim().toLowerCase();
	return PAGE_KEYS.has(k) ? k : "other";
}

export const POST: RequestHandler = async ({ locals, request }) => {
	const account = locals.account;
	if (!account) return json({ ok: false }, { status: 401 });

	let body: any;
	try {
		body = await request.json();
	} catch {
		return json({ ok: false, error: "Invalid JSON" }, { status: 400 });
	}

	const pageKey = normalizePageKey(body?.pageKey);
	const seconds = Math.max(0, Math.min(120, Math.floor(Number(body?.seconds ?? 0))));
	const hits = Math.max(0, Math.min(20, Math.floor(Number(body?.hits ?? 0))));
	if (seconds <= 0 && hits <= 0) return json({ ok: true, ignored: true });

	const day = new Date().toISOString().slice(0, 10);
	const now = new Date();

	await db
		.insert(userPageActivity)
		.values({ userId: account.id, day, pageKey, seconds, hits, lastSeenAt: now })
		.onConflictDoUpdate({
			target: [userPageActivity.userId, userPageActivity.day, userPageActivity.pageKey],
			set: {
				seconds: sql`${userPageActivity.seconds} + ${seconds}`,
				hits: sql`${userPageActivity.hits} + ${hits}`,
				lastSeenAt: now
			}
		});

	return json({ ok: true });
};

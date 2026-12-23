// src/routes/api/live/signal/+server.ts
// Passing signals between players: "is typing", a cheer over a battle, a ping
// on the allied map. They travel the live log and are never worth an error
// page, so a refused signal just answers with its status.
import { and, eq, or } from "drizzle-orm";
import { liveTopic, parseSignal } from "#lib/config/index.js";
import { db } from "#lib/server/db.js";
import { allowedTopics, publish } from "#lib/server/live/index.js";
import { TokenBucket } from "#lib/server/rate-limit.js";
import { userBlocks, userProfiles } from "#lib/server/schema.js";
import type { RequestHandler } from "./$types";

/** Per player: a burst of twelve, then one a second. */
const throttle = new TokenBucket<string>(12, 1);

const status = (code: number) => new Response(null, { status: code });

export const POST: RequestHandler = async ({ locals, request }) => {
	const account = locals.account;
	if (!account) return status(401);
	const signal = parseSignal(await request.json().catch(() => null));
	if (!signal) return status(400);
	if (!throttle.consume(account.id, 1)) return status(429);

	const [profile] = await db
		.select({ name: userProfiles.name })
		.from(userProfiles)
		.where(eq(userProfiles.accountId, account.id))
		.limit(1);
	const name = profile?.name ?? "Someone";

	// Typing in a direct chat is told to the other person, on their own line.
	if (signal.kind === "typing" && signal.topic.startsWith("user:")) {
		const otherId = signal.topic.slice("user:".length);
		const [blocked] = await db
			.select({ id: userBlocks.id })
			.from(userBlocks)
			.where(
				or(
					and(eq(userBlocks.userId, account.id), eq(userBlocks.blockedUserId, otherId)),
					and(eq(userBlocks.userId, otherId), eq(userBlocks.blockedUserId, account.id))
				)
			)
			.limit(1);
		if (blocked || otherId === account.id) return status(403);
		await publish(db, {
			topic: liveTopic.user(otherId),
			kind: "typing",
			actorId: account.id,
			data: { name, with: account.id }
		});
		return status(204);
	}

	if ((await allowedTopics(db, account.id, [signal.topic])).length === 0) return status(403);
	const { kind, topic, ...data } = signal;
	await publish(db, { topic, kind, actorId: account.id, data: { ...data, name } });
	return status(204);
};

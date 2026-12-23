// src/routes/api/live/+server.ts
// The live link. One stream per browser tab carries everything that tab wants
// to hear: chat, the battle on screen, market prints, who else is here.
//
// `?mode=poll` answers the same question once as JSON, for networks that do not
// let an event stream through.
import { json } from "@sveltejs/kit";
import { LIVE, liveTopic, type LiveEvent, type LivePresence } from "#lib/config/game/live.config.js";
import { db } from "#lib/server/db.js";
import { allowedTopics, liveHub } from "#lib/server/live/index.js";
import { recordDuration } from "#lib/server/telemetry.js";
import type { RequestHandler } from "./$types";

function readCursor(request: Request, url: URL): number | null {
	const raw = request.headers.get("last-event-id") ?? url.searchParams.get("after");
	if (raw === null || raw === "") return null;
	const id = Number(raw);
	return Number.isSafeInteger(id) && id >= 0 ? id : null;
}

export const GET: RequestHandler = async ({ locals, request, url }) => {
	// Layout guards never run for endpoints, so an anonymous caller ends here.
	const account = locals.account;
	if (!account) return new Response("Unauthorized", { status: 401 });

	const hub = liveHub();
	const requested = (url.searchParams.get("topics") ?? "").split(",").filter(Boolean);
	const topics = [liveTopic.user(account.id), ...(await allowedTopics(db, account.id, requested))];
	const visible = url.searchParams.get("quiet") !== "1";
	const after = readCursor(request, url);

	if (url.searchParams.get("mode") === "poll") {
		const cursor = await hub.newestId();
		const missed = after === null ? { events: [], complete: true } : await hub.replay(topics, after);
		return json(
			{ cursor, ...missed, presence: await hub.presence(topics) },
			{ headers: { "cache-control": "no-store" } }
		);
	}

	const encoder = new TextEncoder();
	const openedAt = performance.now();
	let close = () => {};

	const stream = new ReadableStream<Uint8Array>({
		async start(controller) {
			let open = true;
			let leave: (() => Promise<void>) | null = null;
			const timers: { beat?: ReturnType<typeof setInterval>; end?: ReturnType<typeof setTimeout> } = {};

			close = () => {
				if (!open) return;
				open = false;
				clearInterval(timers.beat);
				clearTimeout(timers.end);
				void leave?.();
				recordDuration("live.stream", performance.now() - openedAt);
				try {
					controller.close();
				} catch {
					// Already closed by the other end.
				}
			};

			const send = (event: string, data: unknown, id?: number) => {
				if (!open) return;
				// A reader that stopped taking data is gone, even if nobody said so.
				if ((controller.desiredSize ?? 0) < -64) return close();
				try {
					controller.enqueue(
						encoder.encode(`${id === undefined ? "" : `id: ${id}\n`}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
					);
				} catch {
					close();
				}
			};

			request.signal.addEventListener("abort", () => close(), { once: true });

			leave = await hub.join({
				accountId: account.id,
				topics: new Set(topics),
				visible,
				onEvent: (event: LiveEvent) => send("live", event, event.id),
				onPresence: (presence: LivePresence) => send("presence", presence)
			});
			if (!open) return void leave();

			// The id on this message is the starting point after a dropped link,
			// even if nothing at all happens until then.
			send("hello", { topics, now: Date.now() }, after ?? hub.cursor);
			if (after !== null) {
				const missed = await hub.replay(topics, after).catch(() => ({ events: [], complete: false }));
				if (!missed.complete) send("resync", {}, hub.cursor);
				else for (const event of missed.events) send("live", event, event.id);
			}

			timers.beat = setInterval(() => send("beat", {}, hub.cursor), LIVE.HEARTBEAT_MS);
			timers.end = setTimeout(() => {
				send("bye", {}, hub.cursor);
				close();
			}, LIVE.STREAM_LIFETIME_MS);
		},
		cancel() {
			close();
		}
	});

	return new Response(stream, {
		headers: {
			"Content-Type": "text/event-stream; charset=utf-8",
			"Cache-Control": "no-cache, no-transform",
			// Keep reverse proxies from collecting the stream before passing it on.
			"X-Accel-Buffering": "no"
		}
	});
};

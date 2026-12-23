// src/lib/server/live/page-changes.ts
// Every form action changes something other players may be looking at. Rather
// than teaching each of them to say so, a hook announces a successful action to
// everyone on the same page and on the pages above it, and books what it was
// worth to the player's career.
import { creditFor } from "#lib/config/game/career.config.js";
import { liveTopic, pageTopic } from "#lib/config/game/live.config.js";
import type { Database } from "../db";
import { creditCareer } from "../services/career";
import { publish } from "./publish";

/** Presence topics of the pages that show what an action on `pathname` changed. */
export function pagesChangedBy(pathname: string): string[] {
	const parts = pathname.split("/").filter(Boolean);
	if (parts.length === 0) return [liveTopic.at("/")];
	const topics: string[] = [];
	for (let length = parts.length; length >= 1; length--) {
		// "/market/steel" belongs to "/market", but "/state/1/economy" says
		// nothing about the list of all states.
		if (length === 1 && parts.length > 2) break;
		const topic = pageTopic(`/${parts.slice(0, length).join("/")}`);
		if (topic) topics.push(topic);
	}
	return topics;
}

/** Whether SvelteKit's answer to a form action means that something changed. */
async function succeeded(response: Response): Promise<boolean> {
	if (response.status >= 400) return false;
	if (!response.headers.get("content-type")?.includes("application/json")) return true;
	try {
		const answer = (await response.clone().json()) as { type?: string };
		return answer.type === "success" || answer.type === "redirect";
	} catch {
		return false;
	}
}

/** The name of the form action a request calls, or null when it calls none. */
export function actionName(request: Request, url: URL): string | null {
	if (request.method !== "POST") return null;
	const named = /^\?\/(\w+)/.exec(url.search);
	if (named) return named[1]!;
	return request.headers.get("x-sveltekit-action") === "true" ? "default" : null;
}

export async function announceAction(
	db: Database,
	request: { pathname: string; action: string },
	response: Response,
	actorId: string
): Promise<void> {
	const topics = pagesChangedBy(request.pathname);
	const credit = creditFor(request.pathname, request.action);
	if ((topics.length === 0 && !credit) || !(await succeeded(response))) return;
	await Promise.all([
		publish(
			db,
			topics.map((topic) => ({ topic, kind: "changed", actorId }))
		),
		credit && creditCareer(db, actorId, credit)
	]);
}

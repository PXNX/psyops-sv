// src/lib/server/live/page-changes.ts
// Every form action changes something other players may be looking at. Rather
// than teaching each of them to say so, a hook announces a successful action to
// everyone on the same page and on the pages above it.
import { liveTopic, pageTopic } from "#lib/config/game/live.config.js";
import type { Database } from "../db";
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

export async function announceAction(
	db: Database,
	request: { pathname: string; search: string; method: string },
	response: Response,
	actorId: string | null
): Promise<void> {
	if (request.method !== "POST" || !actorId || !request.search.startsWith("?/")) return;
	const topics = pagesChangedBy(request.pathname);
	if (topics.length === 0 || !(await succeeded(response))) return;
	await publish(
		db,
		topics.map((topic) => ({ topic, kind: "changed", actorId }))
	);
}

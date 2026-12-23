// src/lib/server/live/index.ts
// The running app's hub, wired to the real database and logo storage.
import { getLogoUrl } from "../backblaze";
import { db } from "../db";
import { LiveHub } from "./hub";

export { recentHeadlines, recentPings } from "./headlines";
export { allowedTopics } from "./access";
export { publish, type LiveNotice } from "./publish";

// Kept on globalThis so a hot reload in development does not leave a second
// hub polling behind the first. A reload that replaced the database replaces
// the hub too, or it would go on listening to the old one.
const KEY = Symbol.for("psyops.live-hub");
const store = globalThis as unknown as Record<symbol, { hub: LiveHub; db: typeof db } | undefined>;

export function liveHub(): LiveHub {
	if (store[KEY]?.db !== db) store[KEY] = { hub: new LiveHub(db, getLogoUrl), db };
	return store[KEY]!.hub;
}

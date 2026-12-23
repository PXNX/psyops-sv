// src/lib/server/live/index.ts
// The running app's hub, wired to the real database and logo storage.
import { getLogoUrl } from "../backblaze";
import { db } from "../db";
import { LiveHub } from "./hub";

export { recentHeadlines } from "./headlines";
export { allowedTopics } from "./access";
export { publish, type LiveNotice } from "./publish";

// Kept on globalThis so a hot reload in development does not leave a second
// hub polling behind the first.
const KEY = Symbol.for("psyops.live-hub");
const store = globalThis as unknown as Record<symbol, LiveHub | undefined>;

export function liveHub(): LiveHub {
	return (store[KEY] ??= new LiveHub(db, getLogoUrl));
}

// Per-request memo store. Page loads often ask the same small lookup (a
// state's bloc, a user's presidency, a state's name) several times through
// different helpers; this dedupes those round trips without ever leaking
// values between requests. Backed by AsyncLocalStorage so it follows the
// async chain of one request and disappears when the request ends.
import { AsyncLocalStorage } from "node:async_hooks";

const storage = new AsyncLocalStorage<Map<string, unknown>>();

/** Run `fn` with a fresh memo store attached to its async context. */
export function runWithRequestCache<T>(fn: () => T): T {
	return storage.run(new Map(), fn);
}

/** Memoize an async lookup for the rest of the current request.
 *  Caches the promise, so concurrent callers share one query. Outside a
 *  request (cron jobs, scripts, tests) it simply calls `load`. */
export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
	const store = storage.getStore();
	if (!store) return load();
	const hit = store.get(key);
	if (hit !== undefined) return hit as Promise<T>;
	const value = load().catch((err: unknown) => {
		// Never keep a rejection: a later caller should get a fresh attempt.
		store.delete(key);
		throw err;
	});
	store.set(key, value);
	return value;
}

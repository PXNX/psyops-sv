import { toast } from "#lib/ui/toast.svelte.js";

/** One request to the duel desk. Says what went wrong and returns null then. */
export async function askDuels<T = { id: number }>(body: Record<string, unknown>, quiet = false): Promise<T | null> {
	try {
		const res = await fetch("/api/duels", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body)
		});
		const answer = await res.json().catch(() => null);
		if (res.ok) return answer as T;
		if (!quiet) toast.error(answer?.error ?? "The table did not answer. Try again.");
	} catch {
		if (!quiet) toast.error("No connection. Try again in a moment.");
	}
	return null;
}

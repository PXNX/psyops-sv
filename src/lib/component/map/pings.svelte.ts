// Marks that residents of one state put on the map for each other. They arrive
// over the live link, fade after ten minutes and are never stored as anything
// but the notice itself.
import { liveTopic, PING_LIFE_MS, PING_MARKS, type LiveEvent, type PingMark } from "#lib/config/index.js";
import { onLive } from "#lib/live.svelte.js";
import { toast } from "#lib/ui/toast.svelte.js";
import { feedback } from "#lib/utils/feedback.js";
import { latLonToMap, mapToLatLon } from "#lib/utils/military.js";

export interface MapPing {
	id: number;
	mark: PingMark;
	name: string;
	x: number;
	y: number;
	at: number;
}

export function toPing(event: LiveEvent): MapPing | null {
	const { mark: markId, lng, lat, name } = event.data;
	const mark = PING_MARKS.find((known) => known.id === markId);
	if (event.kind !== "ping" || !mark || typeof lng !== "number" || typeof lat !== "number") return null;
	return {
		id: event.id,
		mark,
		name: typeof name === "string" ? name : "Someone",
		...latLonToMap(lat, lng),
		at: Date.parse(event.at)
	};
}

/** Call during component setup. `earlier` are the pings from before the page opened. */
export function mapPings(stateId: () => number | null, earlier: () => LiveEvent[], now: () => Date) {
	let heard = $state.raw<LiveEvent[]>([]);
	let mark = $state<PingMark | null>(null);
	let open = $state(false);
	let sending = false;

	onLive(
		() => {
			const id = stateId();
			return id ? liveTopic.allies(id) : null;
		},
		(event) => {
			if (event.kind === "ping") heard = [...heard, event].slice(-40);
		}
	);

	const all = $derived.by(() => {
		const byId = new Map<number, MapPing>();
		for (const event of [...earlier(), ...heard]) {
			const ping = toPing(event);
			if (ping) byId.set(ping.id, ping);
		}
		return [...byId.values()].sort((a, b) => b.at - a.at);
	});
	const shown = $derived(all.filter((ping) => now().getTime() - ping.at < PING_LIFE_MS));

	return {
		get shown() {
			return shown;
		},
		get available() {
			return stateId() !== null;
		},
		/** The mark the next tap on the map puts down. */
		get mark() {
			return mark;
		},
		set mark(next: PingMark | null) {
			mark = next;
		},
		get open() {
			return open;
		},
		toggle(next = !open) {
			open = next;
			mark = next ? (mark ?? PING_MARKS[0]!) : null;
		},
		async place(x: number, y: number): Promise<void> {
			const home = stateId();
			if (!mark || home === null || sending) return;
			sending = true;
			feedback("tap");
			const { lat, lon } = mapToLatLon(x, y);
			try {
				const res = await fetch("/api/live/signal", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ kind: "ping", topic: liveTopic.allies(home), mark: mark.id, lng: lon, lat })
				});
				if (res.status === 429) toast.info("Slow down a little: that was a lot of marks at once.");
				else if (!res.ok) toast.error("The mark didn't go out. Try again.");
			} catch {
				toast.error("No connection. Try again in a moment.");
			} finally {
				sending = false;
			}
		}
	};
}

export type MapPings = ReturnType<typeof mapPings>;

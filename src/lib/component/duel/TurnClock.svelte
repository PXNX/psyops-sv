<!-- Time left for a turn, on the server's clock. Turns red near the end. -->
<script lang="ts">
	import FluentTimer from "~icons/fluent/timer-20-filled";
	import { live } from "#lib/live.svelte.js";

	interface Props {
		endsAt: string;
		seconds: number;
		/** Called once when the time is up. */
		onend?: () => void;
		class?: string;
	}
	const { endsAt, seconds, onend, class: className = "" }: Props = $props();

	let now = $state(live.now());
	let rang = "";
	$effect(() => {
		const end = Date.parse(endsAt);
		const tick = () => {
			now = live.now();
			if (now > end && rang !== endsAt) {
				rang = endsAt;
				onend?.();
			}
		};
		tick();
		const timer = setInterval(tick, 500);
		return () => clearInterval(timer);
	});

	const left = $derived(Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1_000)));
	const text = $derived(
		left >= 3_600
			? `${Math.floor(left / 3_600)} h ${String(Math.floor((left % 3_600) / 60)).padStart(2, "0")} m`
			: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`
	);
	const low = $derived(left <= Math.min(20, seconds / 4));
</script>

<span
	class={["data inline-flex items-center gap-1 text-sm font-bold", low ? "text-hostile-fg" : "text-fg", className]}
	role="timer"
	aria-label="Time left for this turn"
>
	<FluentTimer class={["size-4", low && "motion-safe:animate-pulse"]} aria-hidden="true" />
	{text}
</span>

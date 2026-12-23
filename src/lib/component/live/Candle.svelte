<!-- A candle for a state or bloc that is gone. Everyone may light one; the
     count and the flame are shared, live, with whoever stands there too. -->
<script lang="ts">
	import { CANDLE, liveTopic, type ReactionTally } from "#lib/config/index.js";
	import { onLive } from "#lib/live.svelte.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { feedback } from "#lib/utils/feedback.js";

	interface Props {
		subject: string;
		name: string;
		tally: ReactionTally | undefined;
		class?: string;
	}
	const { subject, name, tally, class: className = "" }: Props = $props();

	/** What this page learnt after loading; tied to the tally it was built on. */
	let heard = $state.raw<{ base: ReactionTally | undefined; count: number; mine: boolean } | null>(null);
	let busy = $state(false);

	const loaded = $derived({ count: tally?.counts[CANDLE] ?? 0, mine: tally?.mine.includes(CANDLE) ?? false });
	const now = $derived(heard && heard.base === tally ? heard : loaded);

	onLive(
		() => liveTopic.at("/fallen"),
		(event) => {
			if (event.kind !== "reaction" || event.data.subject !== subject || busy) return;
			const counts = event.data.counts as Record<string, number>;
			heard = { base: tally, count: counts[CANDLE] ?? 0, mine: now.mine };
		}
	);

	async function toggle() {
		if (busy) return;
		busy = true;
		const before = { count: now.count, mine: now.mine };
		heard = { base: tally, count: Math.max(0, before.count + (before.mine ? -1 : 1)), mine: !before.mine };
		feedback("tap");
		try {
			const response = await fetch("/api/reactions", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ subject, kind: CANDLE })
			});
			const answer = await response.json();
			if (!response.ok) throw new Error(answer.error);
			heard = {
				base: tally,
				count: (answer as ReactionTally).counts[CANDLE] ?? 0,
				mine: (answer as ReactionTally).mine.includes(CANDLE)
			};
		} catch (err) {
			heard = { base: tally, ...before };
			toast.error((err instanceof Error && err.message) || "The candle would not light");
		} finally {
			busy = false;
		}
	}
</script>

<button
	type="button"
	class={[
		"press-spring flex min-h-11 items-center gap-2.5 rounded-sm border px-3 text-xs transition-colors",
		now.mine ? "border-warning/50 text-fg" : "border-line/30 text-fg-muted hover:border-line/60 hover:text-fg",
		className
	]}
	aria-pressed={now.mine}
	aria-label="{now.mine ? 'Put out your candle' : 'Light a candle'} for {name}, {now.count} burning"
	onclick={toggle}
>
	<svg viewBox="0 0 20 32" class={["h-8 w-5 shrink-0", { lit: now.count > 0 }]} aria-hidden="true">
		<ellipse class="glow" cx="10" cy="9" rx="9.5" ry="9" />
		<path class="flame" d="M10 2c3.2 4 4.4 6 4.4 8.2A4.4 4.4 0 0 1 10 14.6a4.4 4.4 0 0 1-4.4-4.4C5.6 8 6.8 6 10 2Z" />
		<path class="core" d="M10 7.4c1.4 1.7 2 2.7 2 3.8a2 2 0 0 1-4 0c0-1.1.6-2.1 2-3.8Z" />
		<path d="M10 13.4v4" stroke="currentColor" stroke-width="1" />
		<path
			d="M5.5 17.5h9V31h-9z"
			fill="var(--color-paper)"
			stroke="currentColor"
			stroke-opacity=".45"
			stroke-width=".8"
		/>
	</svg>
	<span>{now.mine ? "Your candle burns" : "Light a candle"}</span>
	{#if now.count > 0}<span class="data ml-auto text-sm font-bold text-fg">{now.count}</span>{/if}
</button>

<style>
	.glow,
	.flame,
	.core {
		opacity: 0;
		transition: opacity 0.5s ease;
	}
	.glow {
		fill: var(--color-warning);
	}
	.flame {
		fill: var(--color-warning);
		transform-origin: 10px 14.6px;
	}
	.core {
		fill: var(--color-paper);
	}
	.lit .glow {
		opacity: 0.16;
	}
	.lit .flame,
	.lit .core {
		opacity: 1;
	}
	/* A flame that has just been lit leaps up and settles within five seconds. */
	@media (prefers-reduced-motion: no-preference) {
		.lit .flame {
			animation: flicker 0.8s ease-in-out 6 alternate;
		}
		button:hover .flame {
			animation-iteration-count: infinite;
		}
	}
	@keyframes flicker {
		0% {
			transform: scale(1, 1) skewX(0deg);
		}
		40% {
			transform: scale(0.93, 1.08) skewX(3deg);
		}
		70% {
			transform: scale(1.04, 0.95) skewX(-3deg);
		}
		100% {
			transform: scale(0.97, 1.05) skewX(1.5deg);
		}
	}
</style>

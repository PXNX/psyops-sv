<!-- Emotes for a shared moment: a press floats up over the scene for everyone
     watching. Nothing is stored. The parent needs `position: relative`; the
     emotes rise over its whole area. -->
<script lang="ts">
	import { prefersReducedMotion } from "svelte/motion";
	import { CHEERS } from "#lib/config/game/social.config.js";
	import { onLive } from "#lib/live.svelte.js";
	import { feedback } from "#lib/utils/feedback.js";

	interface Props {
		topic: string;
		/** The signed-in player, whose own cheers are shown without waiting. */
		selfId?: string | null;
		class?: string;
	}

	let { topic, selfId = null, class: className = "" }: Props = $props();

	interface Floater {
		id: number;
		emote: string;
		left: number;
		drift: number;
		name: string | null;
	}
	let floaters = $state<Floater[]>([]);
	let seq = 0;
	let lastSent = 0;

	function float(emote: string, name: string | null) {
		const id = ++seq;
		floaters = [
			...floaters.slice(-24),
			{ id, emote, left: 8 + Math.random() * 84, drift: Math.random() * 40 - 20, name }
		];
		// Also covers reduced motion, where no animation ever ends.
		setTimeout(() => (floaters = floaters.filter((floater) => floater.id !== id)), 2_600);
	}

	onLive(
		() => topic,
		(event) => {
			if (event.kind !== "cheer" || (selfId && event.actorId === selfId)) return;
			if (typeof event.data.emote === "string") {
				float(event.data.emote, typeof event.data.name === "string" ? event.data.name : null);
			}
		}
	);

	function cheer(emote: string) {
		const now = Date.now();
		if (now - lastSent < 350) return;
		lastSent = now;
		float(emote, null);
		feedback("tap");
		void fetch("/api/live/signal", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ kind: "cheer", topic, emote })
		}).catch(() => {});
	}
</script>

<div class={["flex items-center gap-0.5", className]} role="group" aria-label="Cheer">
	{#each CHEERS as emote (emote)}
		<button
			type="button"
			class="press-spring grid size-10 place-items-center rounded-sm text-lg hover:bg-fg/10 focus-visible:outline-2 focus-visible:outline-primary"
			style="--press-scale: 0.75"
			aria-label="Cheer with {emote}"
			onclick={() => cheer(emote)}
		>
			{emote}
		</button>
	{/each}
</div>

<div class="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
	{#each floaters as floater (floater.id)}
		<span
			class={["floater", { still: prefersReducedMotion.current }]}
			style:left="{floater.left}%"
			style:--drift="{floater.drift}px"
		>
			<span class="text-2xl">{floater.emote}</span>
			{#if floater.name}<span class="tag">{floater.name}</span>{/if}
		</span>
	{/each}
</div>

<style>
	@reference "../../../app.css";

	.floater {
		@apply absolute bottom-2 flex flex-col items-center;
	}
	.floater:not(.still) {
		animation: float-away 2.5s cubic-bezier(0.2, 0.7, 0.3, 1) both;
	}
	.tag {
		@apply rounded-sm bg-surface-1/80 px-1 text-[10px] whitespace-nowrap text-fg-soft;
	}
	@keyframes float-away {
		0% {
			opacity: 0;
			transform: translate(0, 20px) scale(0.5);
		}
		15% {
			opacity: 1;
			transform: translate(0, 0) scale(1.15);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--drift), -180px) scale(0.95);
		}
	}
</style>

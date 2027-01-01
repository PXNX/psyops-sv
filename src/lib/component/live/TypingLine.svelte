<!-- "Bob is typing" under a conversation. Keeps its height when nobody is, so
     the composer below never jumps. -->
<script lang="ts">
	import { fade } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import { TYPING_FADE_MS } from "#lib/config/game/social.config.js";
	import { onLive } from "#lib/live.svelte.js";

	interface Props {
		topic: string;
		selfId: string;
		/** On a personal line: only this player's typing counts. */
		from?: string | null;
	}

	let { topic, selfId, from = null }: Props = $props();

	let typists = $state<{ id: string; name: string; until: number }[]>([]);

	onLive(
		() => topic,
		(event) => {
			const id = event.actorId;
			if (!id || id === selfId || (from && id !== from)) return;
			// A message from someone means they are done typing it.
			if (event.kind === "chat.message") typists = typists.filter((typist) => typist.id !== id);
			if (event.kind !== "typing") return;
			const until = Date.now() + TYPING_FADE_MS;
			typists = [
				...typists.filter((typist) => typist.id !== id),
				{ id, name: String(event.data.name ?? "Someone"), until }
			];
		}
	);

	$effect(() => {
		if (typists.length === 0) return;
		const timer = setInterval(() => {
			const now = Date.now();
			if (typists.some((typist) => typist.until <= now)) typists = typists.filter((typist) => typist.until > now);
		}, 700);
		return () => clearInterval(timer);
	});

	const line = $derived(
		typists.length === 1
			? `${typists[0]!.name} is typing`
			: typists.length === 2
				? `${typists[0]!.name} and ${typists[1]!.name} are typing`
				: `${typists.length} people are typing`
	);
</script>

<div class="flex h-5 items-center gap-2 px-1 text-xs text-fg-muted" aria-live="polite">
	{#if typists.length > 0}
		<span class="flex items-center gap-2" transition:fade={{ duration: prefersReducedMotion.current ? 0 : 120 }}>
			<span class="key" aria-hidden="true"><i></i><i></i><i></i></span>
			<span class="truncate">{line}</span>
		</span>
	{/if}
</div>

<style>
	@reference "../../../app.css";

	.key {
		@apply flex items-end gap-0.5;
	}
	.key i {
		@apply size-1 rounded-full bg-primary;
	}
	@media (prefers-reduced-motion: no-preference) {
		.key i {
			animation: key-tap 1s ease-in-out infinite;
		}
		.key i:nth-child(2) {
			animation-delay: 0.15s;
		}
		.key i:nth-child(3) {
			animation-delay: 0.3s;
		}
	}
	@keyframes key-tap {
		0%,
		60%,
		100% {
			transform: none;
		}
		30% {
			transform: translateY(-4px);
		}
	}
</style>

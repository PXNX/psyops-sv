<!-- The state of the live link, in words and as a lamp. -->
<script lang="ts">
	import { live, type LinkStatus } from "#lib/live.svelte.js";

	let { compact = false }: { compact?: boolean } = $props();

	const STATES: Record<LinkStatus, { label: string; hint: string; lamp: string }> = {
		idle: { label: "Link idle", hint: "Nothing to listen to", lamp: "bg-fg-faint" },
		connecting: { label: "Dialling", hint: "Opening the live link", lamp: "bg-primary motion-safe:animate-pulse" },
		live: { label: "Link live", hint: "Other players' actions appear as they happen", lamp: "bg-positive" },
		retrying: {
			label: "Reconnecting",
			hint: "The link dropped; dialling again",
			lamp: "bg-primary motion-safe:animate-pulse"
		},
		paused: { label: "Link paused", hint: "The tab was hidden for a while", lamp: "bg-fg-faint" },
		polling: {
			label: "Link slow",
			hint: "This network blocks the live link, so updates take a few seconds",
			lamp: "bg-primary"
		},
		offline: { label: "Offline", hint: "No network connection", lamp: "bg-hostile" }
	};
	const state = $derived(STATES[live.status]);
</script>

<span class="flex items-center gap-1.5 whitespace-nowrap" title={state.hint}>
	<span class={["size-1.5 rounded-full", state.lamp]} aria-hidden="true"></span>
	<span class={{ "sr-only": compact }}>{state.label}</span>
</span>

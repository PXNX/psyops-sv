<!-- The record of a state, bloc or party, inline on its page. The entries
     stream in after the page renders; the latest few show first. -->
<script lang="ts">
	import type { HistoryEntry } from "#lib/server/services/military/history.js";
	import HistoryTimeline from "#lib/component/HistoryTimeline.svelte";
	import Button from "#lib/component/ui/Button.svelte";

	let {
		entries,
		title = "History",
		initial = 5
	}: { entries: Promise<HistoryEntry[]>; title?: string; initial?: number } = $props();

	let expanded = $state(false);
</script>

<section id="history" class="panel rounded-sm p-5 space-y-3 scroll-mt-4">
	<h2 class="section-title">{title}</h2>
	{#await entries}
		<div class="space-y-2" aria-busy="true" aria-label="Loading history">
			{#each [0, 1, 2] as i (i)}
				<div class="h-14 rounded-sm bg-surface-3 animate-pulse"></div>
			{/each}
		</div>
	{:then all}
		<HistoryTimeline entries={expanded ? all : all.slice(0, initial)} />
		{#if all.length > initial}
			<Button size="sm" variant="secondary" onclick={() => (expanded = !expanded)}>
				{expanded ? "Show less" : `Show all ${all.length} entries`}
			</Button>
		{/if}
	{:catch}
		<p class="text-sm text-fg-muted">The record could not be loaded.</p>
	{/await}
</section>

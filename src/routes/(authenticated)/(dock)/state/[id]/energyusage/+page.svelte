<!-- src/routes/(authenticated)/(dock)/state/[id]/energyusage/+page.svelte -->
<!-- How every state compares on power consumption, linking to the energy desk for details. -->
<script lang="ts">
	import FluentFlash20Filled from "~icons/fluent/flash-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import IntelValue from "#lib/component/intel/IntelValue.svelte";
	import IntelNote from "#lib/component/intel/IntelNote.svelte";
	import { Button } from "#lib/component/ui/index.js";

	let { data } = $props();
</script>

<svelte:head>
	<title>Energy usage · {data.state.name} · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		documentTitle={false}
		title="Energy usage"
		subtitle={data.state.name}
		icon={FluentFlash20Filled}
		backHref="/state/{data.state.id}"
		backLabel={data.state.name}
	>
		{#snippet actions()}
			<Button href="/state/{data.state.id}/energy" variant="secondary" size="sm">Energy desk →</Button>
		{/snippet}
	</PageHeader>

	{#if !data.intel.exact}
		<IntelNote stateId={data.state.id} group="energy" level={data.intel.level} />
	{/if}

	{#if !data.usage}
		<section class="panel rounded-sm p-5 text-sm text-fg-muted">
			No energy ledger has been recorded for this state yet — the first daily tick creates one.
		</section>
	{/if}

	<section class="panel animate-rise-in rounded-sm p-4 sm:p-5" style="--rise-delay: 140ms">
		<h2 class="section-title mb-1">All states, ranked by consumption</h2>
		<p class="mb-3 text-xs text-fg-muted">
			Other states are ranked by your estimates; only your own state's figures are exact.
		</p>
		<div class="max-h-[32rem] overflow-y-auto rounded-sm border border-line/20">
			{#each data.ranking as row, i (row.id)}
				<a
					href="/state/{row.id}/energyusage"
					class="flex items-center gap-3 border-b border-line/10 px-3 py-2 text-sm last:border-0 hover:bg-surface-5 {row.id ===
					data.state.id
						? 'bg-primary/10 text-primary-fg'
						: ''}"
				>
					<span class="w-5 shrink-0 font-mono text-xs text-fg-faint">#{i + 1}</span>
					<span class="min-w-0 flex-1 truncate">{row.name}</span>
					<IntelValue estimate={row.used} unit=" MW" wrap class="shrink-0 justify-end text-right font-semibold" />
				</a>
			{/each}
		</div>
	</section>
</PageContainer>

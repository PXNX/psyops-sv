<!-- src/routes/(authenticated)/(dock)/user/[id]/ProfileComposition.svelte -->
<!-- A stacked share bar with its legend, shared by the profile subpages so
     karma sources and net worth holdings read the same way. -->
<script lang="ts">
	interface CompositionSegment {
		label: string;
		value: number;
		/** Tailwind background class for the slice and its legend dot. */
		color: string;
		/** Preformatted value for the legend; defaults to the locale number. */
		display?: string;
	}

	interface Props {
		segments: CompositionSegment[];
		/** Denominator for the shares; defaults to the sum of positive segments. */
		total?: number;
		ariaLabel?: string;
		showLegend?: boolean;
		class?: string;
	}

	let { segments, total, ariaLabel = "Composition", showLegend = true, class: className = "" }: Props = $props();

	const positive = $derived(segments.filter((segment) => segment.value > 0));
	const sum = $derived(positive.reduce((acc, segment) => acc + segment.value, 0));
	// Never divide by zero, and never let a rounded-up total clip a slice.
	const denominator = $derived(Math.max(total ?? 0, sum, 1));
	const share = (value: number) => (value / denominator) * 100;
	const valueLabel = (segment: CompositionSegment) => segment.display ?? segment.value.toLocaleString("en-US");
</script>

<div class={className}>
	<div class="flex h-2.5 overflow-hidden rounded-full bg-line/10" role="img" aria-label={ariaLabel}>
		{#each positive as segment (segment.label)}
			<div
				class="{segment.color} h-full transition-all duration-500"
				style="width: {share(segment.value)}%"
				title="{segment.label}: {valueLabel(segment)}"
			></div>
		{/each}
	</div>
	{#if showLegend}
		<ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-fg-muted">
			{#each positive as segment (segment.label)}
				<li class="flex items-center gap-1.5">
					<span class="size-2 shrink-0 rounded-full {segment.color}"></span>
					{segment.label}
					<span class="font-mono text-fg-faint">{valueLabel(segment)}</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>

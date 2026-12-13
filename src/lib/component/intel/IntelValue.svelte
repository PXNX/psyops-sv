<!-- One figure as the viewer knows it: the exact number, or a letter grade
     (A confirmed … F unknown) next to the honest interval. No invented
     average and no range slider - an uncertain figure is never dressed up as
     a precise one. The tooltip says what the grade means and how to sharpen
     it. -->
<script lang="ts">
	import { compactNumber, improveHint, tierLetter, type Estimate } from "#lib/utils/intel-estimate.js";

	interface Props {
		estimate: Estimate;
		/** Appended to numbers, e.g. "%" or " MW". */
		unit?: string;
		/** "block" for stat cards, "inline" for compact rows. */
		variant?: "block" | "inline";
		/** Inline only: let the interval break onto its own line in narrow cells. */
		wrap?: boolean;
		class?: string;
	}
	let { estimate: e, unit = "", variant = "inline", wrap = false, class: className = "" }: Props = $props();

	const hint = $derived(improveHint(e));
	const letter = $derived(tierLetter(e.tier));
	// The interval is all the viewer gets to see for a range - there is no
	// "average" to show, since the true value can be anywhere inside it.
	const interval = $derived(e.kind === "range" ? `${compactNumber(e.low)}–${compactNumber(e.high)}${unit}` : "");
</script>

{#snippet grade()}
	<span
		class="grid size-6 shrink-0 place-items-center rounded-sm border border-line/25 bg-surface-3 font-mono text-xs font-bold text-fg"
		aria-hidden="true"
	>
		{letter}
	</span>
{/snippet}

{#if variant === "block"}
	<span class="block min-w-0 {className}" title={e.kind === "exact" ? undefined : hint}>
		{#if e.kind === "hidden"}
			<span class="flex items-center gap-2">
				{@render grade()}
				<span class="font-mono text-sm text-fg-muted">not known</span>
			</span>
		{:else if e.kind === "exact"}
			<span class="truncate font-mono text-lg font-bold text-fg sm:text-xl">{e.value.toLocaleString()}{unit}</span>
		{:else}
			<span class="flex min-w-0 items-center gap-2">
				{@render grade()}
				<span class="min-w-0 truncate font-mono text-sm text-fg-muted">{interval}</span>
			</span>
		{/if}
	</span>
{:else}
	<span class="inline-flex min-w-0 items-center gap-1 {className}" title={e.kind === "exact" ? undefined : hint}>
		{#if e.kind === "hidden"}
			<span class="font-mono">—</span>
		{:else if e.kind === "exact"}
			<span class="font-mono">{e.value.toLocaleString()}{unit}</span>
		{:else}
			<span class="inline-flex min-w-0 items-baseline gap-1 font-mono {wrap ? 'max-w-full flex-wrap' : 'truncate'}">
				<span class="font-semibold text-fg-soft">{letter}</span>
				<span class="truncate text-fg-muted">{interval}</span>
			</span>
		{/if}
	</span>
{/if}

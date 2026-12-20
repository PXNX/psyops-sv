<!-- src/lib/component/ExplainNumber.svelte -->
<!-- A number that explains itself: tap or click it and a bottom sheet opens
     with the reason, the formula or the current drivers behind it. -->
<script lang="ts">
	import BottomSheet from "./BottomSheet.svelte";
	import type { Snippet } from "svelte";

	interface Props {
		/** Sheet title, e.g. "Grain price". */
		label: string;
		/** The number as it is displayed. */
		value: string;
		/** One-line plain-words meaning, shown first in the sheet. */
		summary?: string;
		/** Extra detail: drivers, formula, current reasons. */
		children?: Snippet;
		class?: string;
	}

	let { label, value, summary, children, class: className = "" }: Props = $props();

	let open = $state(false);
</script>

<button
	type="button"
	class="tap-target cursor-help text-left underline decoration-fg-faint/50 decoration-dotted underline-offset-4 transition-colors hover:decoration-primary {className}"
	onclick={() => (open = true)}
	aria-haspopup="dialog"
	aria-label="{label}: {value} - explain"
>
	{value}
</button>

<BottomSheet bind:open title={label}>
	<p class="text-lg font-bold text-fg">{value}</p>
	{#if summary}
		<p class="mt-1 text-sm text-fg-body">{summary}</p>
	{/if}
	{#if children}
		<div class="mt-3 space-y-2 text-sm text-fg-muted">{@render children()}</div>
	{/if}
</BottomSheet>

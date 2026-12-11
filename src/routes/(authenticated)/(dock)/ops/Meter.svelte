<!-- src/routes/(authenticated)/(dock)/ops/Meter.svelte -->
<!-- A labelled thin bar for a 0-100 figure (exposure, strength, experience).
     The value is also in the text so the bar is never the only cue. Spans only,
     so it stays valid inside a button or a label. -->
<script lang="ts">
	interface Props {
		label: string;
		/** 0-100. */
		value: number;
		/** Tailwind background class for the fill. */
		tone?: string;
		/** Text on the right; defaults to the rounded value. */
		display?: string;
		title?: string;
		class?: string;
	}
	let { label, value, tone = "bg-primary", display, title, class: className = "" }: Props = $props();
	const clamped = $derived(Math.max(0, Math.min(100, value)));
</script>

<span class="block min-w-0 {className}" {title}>
	<span class="flex items-baseline justify-between gap-2 text-[10px] leading-none">
		<span class="truncate tracking-wide text-fg-faint uppercase">{label}</span>
		<span class="data shrink-0 text-[11px] text-fg-soft">{display ?? Math.round(clamped)}</span>
	</span>
	<span
		class="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-0/70 ring-1 ring-line/10"
		role="meter"
		aria-label={label}
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={Math.round(clamped)}
	>
		<span
			class="block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none {tone}"
			style:width="{clamped}%"
		></span>
	</span>
</span>

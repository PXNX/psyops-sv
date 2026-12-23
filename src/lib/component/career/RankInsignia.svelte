<!-- The sleeve patch of a career rank, drawn from what the rank wears. -->
<script lang="ts">
	import type { Insignia } from "#lib/config/index.js";

	const { insignia, class: className = "size-8" }: { insignia: Insignia; class?: string } = $props();

	const chevrons = $derived(insignia.chevrons ?? 0);
	const bars = $derived(insignia.bars ?? 0);
	const stars = $derived(insignia.stars ?? 0);
	const rows = $derived((chevrons ? chevrons * 5 + 3 : 0) + bars * 5 + (stars ? 10 : 0));
	const top = $derived(20 - rows / 2);

	/** Five-pointed star around the origin. */
	const STAR = Array.from({ length: 10 }, (_, i) => {
		const radius = i % 2 === 0 ? 4.6 : 1.9;
		const angle = (Math.PI / 5) * i - Math.PI / 2;
		return `${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`;
	}).join(" ");
	// Four or five stars overlap a little rather than leave the patch.
	const gap = $derived(stars > 3 ? 24 / (stars - 1) : 9);
</script>

<svg viewBox="0 0 40 40" class={className} fill="none" aria-hidden="true">
	{#if rows === 0}
		<circle cx="20" cy="20" r="3" fill="currentColor" opacity="0.5" />
	{/if}
	{#each { length: chevrons } as _, i (i)}
		<path d="M10 {top + 6 + i * 5} L20 {top + i * 5} L30 {top + 6 + i * 5}" stroke="currentColor" stroke-width="2.6" />
	{/each}
	{#each { length: bars } as _, i (i)}
		<rect
			x="11"
			y={top + (chevrons ? chevrons * 5 + 4 : 0) + (stars ? 10 : 0) + i * 5}
			width="18"
			height="3"
			fill="currentColor"
		/>
	{/each}
	{#each { length: stars } as _, i (i)}
		<polygon
			points={STAR}
			fill="currentColor"
			transform="translate({20 + (i - (stars - 1) / 2) * gap} {top + 5})"
			stroke="var(--color-surface-2)"
			stroke-width="0.5"
		/>
	{/each}
	{#if insignia.wreath}
		<path
			d="M7 17 C6 27 12 34 20 35 C28 34 34 27 33 17"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-dasharray="3.2 1.6"
			opacity="0.75"
		/>
	{/if}
</svg>

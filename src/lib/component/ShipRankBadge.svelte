<!-- src/lib/component/ShipRankBadge.svelte -->
<!-- Crew rank insignia for a ship: chevrons plus the rank name, derived from experience. -->
<script lang="ts">
	import { Badge } from "#lib/component/ui/index.js";
	import { shipRank, type ShipRankDef } from "#lib/config/index.js";

	interface Props {
		experience?: number;
		rank?: ShipRankDef;
		size?: "xs" | "sm" | "md";
		showLabel?: boolean;
		class?: string;
	}

	let { experience = 0, rank, size = "xs", showLabel = true, class: className = "" }: Props = $props();

	const held = $derived(rank ?? shipRank(experience));
</script>

<span title="{held.label} crew · {held.chevrons} chevron{held.chevrons === 1 ? '' : 's'}">
	<Badge tone={held.tone} {size} class={className}>
		<svg
			class="shrink-0"
			width={held.chevrons * 3}
			height="6"
			viewBox="0 0 {held.chevrons * 3} 6"
			fill="none"
			stroke="currentColor"
			stroke-width="1.2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			{#each Array.from({ length: held.chevrons }) as _, i (i)}
				<path d="M{i * 3 + 0.4} 5 L{i * 3 + 1.5} 1.2 L{i * 3 + 2.6} 5" />
			{/each}
		</svg>
		{#if showLabel}{held.label}{/if}
	</Badge>
</span>

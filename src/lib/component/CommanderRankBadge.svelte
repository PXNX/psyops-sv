<!-- src/lib/component/CommanderRankBadge.svelte -->
<!-- Rank badge derived from experience, for every place a commander is shown. -->
<script lang="ts">
	import { Badge } from "#lib/component/ui/index.js";
	import { commanderLevel, commanderRank, type CommanderRank } from "#lib/config/index.js";

	interface Props {
		experience?: number;
		level?: number;
		rank?: CommanderRank;
		size?: "xs" | "sm" | "md";
		class?: string;
	}

	let { experience = 0, level, rank, size = "xs", class: className = "" }: Props = $props();

	const held = $derived(rank ?? commanderRank(level ?? commanderLevel(experience)));
</script>

<Badge tone={held.tone} {size} class={className}>{held.label}</Badge>

<!-- src/lib/component/ShipRankMeter.svelte -->
<!-- A ship's crew card: rank insignia, an XP bar towards the next rank and a
     tooltip spelling out the rank's modifiers. Used by the navy console and
     the map's hull panel so both read the same numbers. -->
<script lang="ts">
	import ShipRankBadge from "./ShipRankBadge.svelte";
	import { shipRankModifiers, shipRankProgress } from "#lib/config/index.js";

	interface Props {
		experience: number;
		kills?: number | null;
		/** Drop the modifier line where space is tight (map side panel). */
		compact?: boolean;
		class?: string;
	}

	let { experience, kills = null, compact = false, class: className = "" }: Props = $props();

	const progress = $derived(shipRankProgress(experience));
	const mods = $derived(shipRankModifiers(experience));
	const percent = (value: number) => Math.max(0, Math.min(100, value)).toFixed(2);
	const bonus = (value: number) => Math.round((value - 1) * 100);
	const tooltip = $derived(
		`${progress.rank.label} crew · ${
			progress.next ? `${progress.into}/${progress.needed} XP to ${progress.next.label}` : "top rank"
		} · +${bonus(mods.damage)}% damage, +${bonus(mods.defence)}% defence, +${bonus(mods.repairSpeed)}% repair speed`
	);
</script>

<div class={className} title={tooltip}>
	<div class="flex items-center justify-between gap-2">
		<ShipRankBadge {experience} />
		<span class="text-[10px] text-fg-muted">
			{progress.next ? `${progress.into}/${progress.needed} XP` : "max rank"}{kills != null
				? ` · ${kills} kill${kills === 1 ? "" : "s"}`
				: ""}
		</span>
	</div>
	<div
		class="mt-1 h-1 rounded-full bg-surface-6"
		role="progressbar"
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={Math.round(progress.percent)}
		aria-label="Crew experience"
	>
		<div class="h-full rounded-full bg-primary" style:width="{percent(progress.percent)}%"></div>
	</div>
	{#if !compact}
		<div class="mt-1 text-[10px] text-fg-muted">
			+{bonus(mods.damage)}% damage · +{bonus(mods.defence)}% defence · +{bonus(mods.repairSpeed)}% repair
		</div>
	{/if}
</div>

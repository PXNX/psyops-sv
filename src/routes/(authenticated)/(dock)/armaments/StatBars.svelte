<!-- Four hardware stats as paired bars. A second set, when present, is the
     comparison item — the same component serves both sides of the comparison. -->
<script lang="ts">
	import type { ArmamentStats } from "#lib/config/game/armaments.config.js";
	import { STAT_LABEL } from "./view.js";

	let {
		stats,
		compare = null
	}: { stats: ArmamentStats; compare?: ArmamentStats | null } = $props();

	const keys = Object.keys(STAT_LABEL) as (keyof ArmamentStats)[];
</script>

<dl class="space-y-2">
	{#each keys as key (key)}
		<div class="grid grid-cols-[5.5rem_1fr] items-center gap-2">
			<dt class="text-[11px] text-fg-muted">{STAT_LABEL[key]}</dt>
			<dd class="space-y-1">
				<span class="flex items-center gap-1.5">
					<span class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-7">
						<span class="block h-full rounded-full bg-primary" style:width="{stats[key] * 10}%"></span>
					</span>
					<span class="data w-4 text-right text-[10px] text-fg">{stats[key]}</span>
				</span>
				{#if compare}
					<span class="flex items-center gap-1.5">
						<span class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-7">
							<span class="block h-full rounded-full bg-friendly" style:width="{compare[key] * 10}%"></span>
						</span>
						<span class="data w-4 text-right text-[10px] text-fg-muted">{compare[key]}</span>
					</span>
				{/if}
			</dd>
		</div>
	{/each}
</dl>

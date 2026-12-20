<!-- src/lib/component/ConstructionQueue.svelte -->
<!-- Buildings under construction across regions, each with live progress. -->
<script lang="ts">
	import EmojiConstruction from "~icons/fluent-emoji/construction";
	import { BUILDING_TEMPLATES, isBuildingType } from "#lib/config/index.js";
	import { regionCoatUrl } from "#lib/utils/formatting.js";
	import ConstructionProgress from "./ConstructionProgress.svelte";

	interface Item {
		id: number;
		name: string;
		type: string;
		startedAt: Date | string | null;
		completesAt: Date | string | null;
		toLevel?: number;
		regionId?: number;
		regionName?: string;
		builtByName?: string;
	}

	let { items }: { items: Item[] } = $props();
</script>

<ul class="grid gap-3 sm:grid-cols-2">
	{#each items as item (item.id)}
		{const template = $derived(isBuildingType(item.type) ? BUILDING_TEMPLATES[item.type] : null)}
		<li class="panel-muted rounded-sm p-3 space-y-3 animate-rise-in">
			<div class="flex items-center gap-3">
				<div
					class="size-11 shrink-0 rounded-sm bg-primary/12 border border-primary/35 flex items-center justify-center text-2xl"
					aria-hidden="true"
				>
					{#if template?.icon}{template.icon}{:else}<EmojiConstruction class="size-6" />{/if}
				</div>
				<div class="min-w-0 flex-1">
					<p class="font-bold text-fg truncate">{template?.name ?? item.name}</p>
					<p class="text-xs text-fg-muted truncate">
						{#if item.regionId && item.regionName}
							<a
								href="/region/{item.regionId}/construction"
								class="inline-flex items-center gap-1 text-friendly-fg hover:text-fg"
							>
								<img src={regionCoatUrl(item.regionId, 32)} alt="" class="size-3.5" loading="lazy" />
								{item.regionName}
							</a>
						{/if}
						{#if item.builtByName}· by {item.builtByName}{/if}
					</p>
				</div>
			</div>
			<ConstructionProgress startedAt={item.startedAt} completesAt={item.completesAt} toLevel={item.toLevel} />
		</li>
	{/each}
</ul>

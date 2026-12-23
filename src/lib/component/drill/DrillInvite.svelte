<!-- A way into the drill that belongs to a page. -->
<script lang="ts">
	import FluentPlay from "~icons/fluent/play-16-filled";
	import { drillById, type DrillId } from "#lib/config/index.js";
	import { DRILL_ICONS } from "./icons.js";

	const { drill: id, class: className = "" }: { drill: DrillId; class?: string } = $props();
	const drill = $derived(drillById(id)!);
	const Icon = $derived(DRILL_ICONS[id]);
</script>

<a
	href="/drills?play={id}"
	class={["panel-interactive group flex min-h-14 min-w-0 items-center gap-3 rounded-sm px-4 py-2.5", className]}
>
	<Icon class="size-6 shrink-0 text-primary-fg" aria-hidden="true" />
	<span class="min-w-0 flex-1">
		<span class="block text-sm font-semibold text-fg">{drill.name}</span>
		<span class="block truncate text-xs text-fg-muted">{drill.brief}</span>
	</span>
	<span class="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-primary-fg">
		<FluentPlay class="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /> Play
	</span>
</a>

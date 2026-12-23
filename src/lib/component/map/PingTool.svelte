<!-- Choose a mark and tap the map to show it to everyone in the state. The list
     doubles as the way to reach a ping that is off screen. -->
<script lang="ts">
	import { PING_MARKS } from "#lib/config/index.js";
	import IconDismiss from "~icons/fluent/dismiss-20-regular";
	import IconLook from "~icons/fluent/eye-20-filled";
	import IconAttack from "~icons/fluent/target-20-filled";
	import IconDefend from "~icons/fluent/shield-20-filled";
	import IconDanger from "~icons/fluent/warning-20-filled";
	import { Button, IconButton } from "#lib/component/ui/index.js";
	import { ageLabel } from "#lib/utils/military.js";
	import type { MapPing, MapPings } from "./pings.svelte";

	interface Props {
		pings: MapPings;
		now: Date;
		onlocate: (ping: MapPing) => void;
		oncentre: () => void;
	}
	const { pings, now, onlocate, oncentre }: Props = $props();

	const ICONS = { look: IconLook, attack: IconAttack, defend: IconDefend, danger: IconDanger };
	const TONES = {
		look: "text-primary-fg",
		attack: "text-hostile-fg",
		defend: "text-positive-fg",
		danger: "text-warning"
	};
</script>

<section
	class="panel absolute top-14 left-1/2 z-20 w-[min(22rem,calc(100%-1rem))] -translate-x-1/2 rounded-sm p-2 md:top-2"
	aria-label="Map pings"
>
	<div class="flex items-center justify-between gap-2 pl-1">
		<p class="text-xs text-fg-soft">Tap the map to mark it for your state</p>
		<IconButton icon={IconDismiss} label="Stop marking" size="sm" shape="square" onclick={() => pings.toggle(false)} />
	</div>
	<div class="mt-1 grid grid-cols-4 gap-1" role="group" aria-label="Mark">
		{#each PING_MARKS as mark (mark.id)}
			{const Icon = $derived(ICONS[mark.tone])}
			{const chosen = $derived(pings.mark?.id === mark.id)}
			<button
				type="button"
				class="press-spring flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-sm border text-[11px] leading-tight {chosen
					? 'border-primary bg-primary/15 text-fg'
					: 'border-line/20 text-fg-soft hover:border-primary/50'}"
				aria-pressed={chosen}
				onclick={() => (pings.mark = mark)}
			>
				<Icon class="size-4 {TONES[mark.tone]}" aria-hidden="true" />
				{mark.label}
			</button>
		{/each}
	</div>
	<Button variant="ghost" size="sm" class="mt-1 w-full" onclick={oncentre}>Mark the centre of the view</Button>
	{#if pings.shown.length}
		<ul class="mt-1 max-h-28 overflow-y-auto border-t border-line/15 pt-1">
			{#each pings.shown.slice(0, 8) as ping (ping.id)}
				{const Icon = $derived(ICONS[ping.mark.tone])}
				<li>
					<button
						type="button"
						class="flex min-h-10 w-full items-center gap-2 rounded-sm px-1.5 text-left text-xs hover:bg-fg/5"
						onclick={() => onlocate(ping)}
					>
						<Icon class="size-4 shrink-0 {TONES[ping.mark.tone]}" aria-hidden="true" />
						<span class="min-w-0 truncate"><b class="font-semibold text-fg">{ping.name}</b> · {ping.mark.label}</span>
						<span class="data ml-auto shrink-0 text-fg-muted">{ageLabel(new Date(ping.at), now)}</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>

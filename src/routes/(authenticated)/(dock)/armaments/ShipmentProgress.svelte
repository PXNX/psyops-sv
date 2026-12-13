<!-- A delivery's journey at a glance: where it is, how far, when it lands. -->
<script lang="ts">
	import { eta, progress } from "./view.js";

	let {
		createdAt,
		arrivesAt,
		deliveredAt = null,
		now
	}: {
		createdAt: Date | string;
		arrivesAt: Date | string;
		deliveredAt?: Date | string | null;
		now: number;
	} = $props();

	const done = $derived(!!deliveredAt || progress(createdAt, arrivesAt, now) >= 1);
	const pct = $derived(Math.round((done ? 1 : progress(createdAt, arrivesAt, now)) * 100));
	const label = $derived(deliveredAt ? "Delivered" : done ? "Arriving" : eta(arrivesAt, now));
</script>

<div class="flex items-center gap-2">
	<div
		class="relative h-2 flex-1 overflow-hidden rounded-full bg-surface-7"
		role="progressbar"
		aria-label="Shipment progress"
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={pct}
	>
		<span
			class="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 {done
				? 'bg-positive'
				: 'bg-friendly'}"
			style:width="{pct}%"
		></span>
	</div>
	<span class="data w-9 shrink-0 text-right text-[10px] {done ? 'text-positive-fg' : 'text-fg-muted'}">{pct}%</span>
	<span class="w-[4.5rem] shrink-0 text-right text-[11px] {done ? 'text-positive-fg' : 'text-fg-soft'}">{label}</span>
</div>

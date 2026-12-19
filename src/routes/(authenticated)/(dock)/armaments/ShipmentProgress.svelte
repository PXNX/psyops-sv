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
	<progress
		class="progress {done ? 'progress-success' : 'progress-secondary'} h-2 flex-1"
		max={100}
		value={pct}
		aria-label="Shipment progress"
	></progress>
	<span class="data w-9 shrink-0 text-right text-[10px] {done ? 'text-positive-fg' : 'text-fg-muted'}">{pct}%</span>
	<span class="w-[4.5rem] shrink-0 text-right text-[11px] {done ? 'text-positive-fg' : 'text-fg-soft'}">{label}</span>
</div>

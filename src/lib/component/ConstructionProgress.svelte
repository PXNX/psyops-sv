<!-- src/lib/component/ConstructionProgress.svelte -->
<!-- One building going up: level transition, a live striped progress bar,
     percentage and a ticking countdown. Reloads the page data when it's done. -->
<script lang="ts">
	import EmojiConstruction from "~icons/fluent-emoji/construction";
	import { invalidateAll } from "$app/navigation";
	import { formatDateTime } from "#lib/utils/formatting.js";

	interface Props {
		startedAt: Date | string | null;
		completesAt: Date | string | null;
		/** Level the building reaches when finished. */
		toLevel?: number;
		compact?: boolean;
	}

	let { startedAt, completesAt, toLevel, compact = false }: Props = $props();

	let now = $state(Date.now());
	let reloaded = false;
	$effect(() => {
		const timer = setInterval(() => {
			now = Date.now();
			if (!reloaded && end && now >= end) {
				reloaded = true;
				invalidateAll();
			}
		}, 1000);
		return () => clearInterval(timer);
	});

	const start = $derived(startedAt ? new Date(startedAt).getTime() : 0);
	const end = $derived(completesAt ? new Date(completesAt).getTime() : 0);
	const pct = $derived(end > start ? Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100)) : 100);
	const left = $derived(Math.max(0, end - now));

	const pad = (n: number) => String(n).padStart(2, "0");
	const countdown = $derived.by(() => {
		if (left <= 0) return "Finishing…";
		const s = Math.floor(left / 1000);
		const d = Math.floor(s / 86400);
		const h = Math.floor((s % 86400) / 3600);
		const m = Math.floor((s % 3600) / 60);
		return d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m` : `${pad(h)}:${pad(m)}:${pad(s % 60)}`;
	});
</script>

<div class="space-y-1.5" role="group" aria-label="Construction progress">
	<div class="flex items-baseline justify-between gap-2 text-xs">
		<span class="text-primary-fg font-semibold flex items-center gap-1.5">
			<span class="inline-block motion-safe:animate-bounce" aria-hidden="true"
				><EmojiConstruction class="size-4" /></span
			>
			{#if toLevel}Building level {toLevel}{:else}Under construction{/if}
		</span>
		<span class="font-mono text-fg tabular-nums">{pct.toFixed(pct < 10 ? 1 : 0)}%</span>
	</div>
	<progress
		class="progress-stripes progress-glide {compact
			? 'h-2'
			: 'h-3'} block w-full overflow-hidden rounded-full border border-line/15 bg-surface-4 [--progress-duration:1000ms] [--progress-ease:linear]"
		value={pct}
		max={100}
		aria-label="Construction progress"
	></progress>
	<div class="flex items-baseline justify-between gap-2 text-xs">
		<span class="font-mono font-bold text-primary-fg tabular-nums">{countdown}</span>
		{#if !compact && completesAt}
			<span class="text-fg-muted truncate">done {formatDateTime(completesAt)}</span>
		{/if}
	</div>
</div>

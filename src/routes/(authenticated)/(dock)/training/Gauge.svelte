<!-- A dial instrument for the Forces HQ board: a semicircular gauge with a
     needle, quarter ticks and the figure printed under it. -->
<script lang="ts">
	import type { Component } from "svelte";

	interface Props {
		label: string;
		value: number | null;
		suffix?: string;
		hint?: string;
		icon?: Component;
		/** Colour class for the arc and the figure (e.g. text-warning). */
		tone?: string;
		title?: string;
	}
	let { label, value, suffix = "", hint, icon: Icon, tone = "text-fg", title }: Props = $props();

	// Half-circle dial of radius 40 in a 100×58 box.
	const RADIUS = 40;
	const CIRC = Math.PI * RADIUS;
	const pct = $derived(value == null ? 0 : Math.max(0, Math.min(100, value)));
	const needle = $derived(-90 + (pct / 100) * 180);
	const arc = $derived(Math.max(0.01, (pct / 100) * CIRC));
</script>

<div class="min-w-0 px-4 py-3" {title}>
	<p class="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-fg-muted uppercase">
		{#if Icon}<Icon class="size-3.5 shrink-0" />{/if}
		<span class="truncate">{label}</span>
	</p>
	<div class="relative mt-1">
		<svg
			viewBox="0 0 100 58"
			class="mx-auto block w-full max-w-40"
			role="img"
			aria-label="{label}: {value ?? 'no data'}{suffix}"
		>
			<!-- track -->
			<path
				d="M 10 50 A 40 40 0 0 1 90 50"
				fill="none"
				stroke="var(--color-surface-0)"
				stroke-width="6"
				stroke-linecap="round"
			/>
			<!-- quarter ticks -->
			{#each [0, 25, 50, 75, 100] as t (t)}
				<line
					x1="50"
					y1="7.5"
					x2="50"
					y2="11.5"
					transform="rotate({-90 + t * 1.8} 50 50)"
					stroke="var(--color-line)"
					stroke-opacity="0.35"
					stroke-width="1"
				/>
			{/each}
			<!-- value arc -->
			<path
				d="M 10 50 A 40 40 0 0 1 90 50"
				fill="none"
				stroke="currentColor"
				stroke-width="6"
				stroke-linecap="round"
				stroke-dasharray="{arc} {CIRC}"
				class={tone}
			/>
			<!-- needle -->
			<line
				x1="50"
				y1="50"
				x2="50"
				y2="18"
				stroke="currentColor"
				stroke-width="1.5"
				stroke-linecap="round"
				transform="rotate({needle} 50 50)"
				class="text-fg-body"
			/>
			<circle cx="50" cy="50" r="3" fill="currentColor" class="text-fg-muted" />
		</svg>
		<p class="data -mt-1 text-center text-xl leading-none font-semibold {value == null ? 'text-fg-faint' : tone}">
			{value == null ? "—" : value}{#if value != null && suffix}<span class="ml-0.5 text-xs text-fg-muted">
					{suffix}
				</span>{/if}
		</p>
	</div>
	{#if hint}<p class="mt-1 truncate text-[11px] text-fg-muted">{hint}</p>{/if}
</div>

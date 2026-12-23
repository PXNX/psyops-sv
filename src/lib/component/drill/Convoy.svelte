<!-- Convoy route: cross from left to right for the least danger. -->
<script lang="ts">
	import FluentVehicleTruck from "~icons/fluent/vehicle-truck-20-filled";
	import { CONVOY_GRID, convoyMap, isConvoyStep } from "#lib/config/index.js";
	import { feedback } from "#lib/utils/feedback.js";

	const { seed, onfinish }: { seed: number; onfinish: (moves: string[]) => void } = $props();
	const map = $derived(convoyMap(seed));
	let path = $state<number[]>([]);
	const danger = $derived(path.reduce((sum, cell) => sum + map[cell]!, 0));
	const arrived = $derived(path.length > 0 && path.at(-1)! % CONVOY_GRID.SIZE === CONVOY_GRID.SIZE - 1);
	const open = (cell: number) => !path.includes(cell) && isConvoyStep(path.at(-1) ?? null, cell);

	function step(cell: number) {
		const at = path.indexOf(cell);
		// Driving back over a square undoes everything after it.
		if (at >= 0) path = at === path.length - 1 ? path.slice(0, -1) : path.slice(0, at + 1);
		else if (open(cell)) path = [...path, cell];
		else return;
		feedback("tap");
	}
</script>

<div class="mx-auto w-full max-w-md space-y-3">
	<div class="flex items-center justify-between text-xs text-fg-muted">
		<span>{path.length === 0 ? "Start anywhere on the left edge" : arrived ? "Across" : "Keep going right"}</span>
		<span>Danger <span class="data text-base font-bold text-fg">{danger}</span></span>
	</div>
	<div
		class="grid gap-1 rounded-sm border border-line/25 bg-surface-0 p-2"
		style:grid-template-columns="repeat({CONVOY_GRID.SIZE}, minmax(0, 1fr))"
	>
		{#each map as cost, cell (cell)}
			{const at = $derived(path.indexOf(cell))}
			{const head = $derived(at >= 0 && at === path.length - 1)}
			<button
				type="button"
				class="square data relative grid aspect-square place-items-center rounded-sm text-sm {at >= 0
					? 'on'
					: open(cell)
						? 'near'
						: ''}"
				style:--risk="{cost * 9}%"
				onclick={() => step(cell)}
				aria-label="Row {Math.floor(cell / CONVOY_GRID.SIZE) + 1}, column {(cell % CONVOY_GRID.SIZE) +
					1}, danger {cost}{at >= 0 ? ', on the route' : ''}"
			>
				{#if head}<FluentVehicleTruck class="size-6" aria-hidden="true" />{:else}{cost}{/if}
			</button>
		{/each}
	</div>
	<button
		type="button"
		class="press-spring h-12 w-full rounded-sm bg-primary text-sm font-bold text-primary-content disabled:opacity-40"
		disabled={!arrived}
		onclick={() => onfinish(path.map(String))}
	>
		{arrived ? `Send the convoy at ${danger} danger` : "Reach the right edge"}
	</button>
</div>

<style>
	.square {
		color: var(--color-fg-soft);
		background: color-mix(in oklab, var(--color-hostile) var(--risk), var(--color-surface-7));
		border: 1px solid transparent;
		transition:
			background-color 0.15s,
			border-color 0.15s;
	}
	.near {
		border-color: color-mix(in oklab, var(--color-primary) 60%, transparent);
	}
	.near:hover {
		border-color: var(--color-primary);
	}
	.on {
		color: var(--color-primary-content);
		background: var(--color-primary);
		font-weight: 700;
	}
</style>

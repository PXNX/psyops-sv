<!-- src/routes/(authenticated)/(dock)/seasons/[id]/ScenarioMap.svelte -->
<!-- One scenario's hex battlefield. Terrain is drawn once per tile; side
     colours tint cities and units. When `onhex` is set the tiles become
     buttons (click or Enter/Space), which is how moves and attacks are made. -->
<script lang="ts">
	import {
		HEX_SIZE,
		hexPolygon,
		hexToPixel,
		scenarioUnitSpec,
		type ScenarioBattle,
		type ScenarioRunState,
		type ScenarioTile
	} from "#lib/config/index.js";

	let {
		battle,
		state,
		selectedId = null,
		reachable = [],
		onhex
	}: {
		battle: ScenarioBattle;
		state: ScenarioRunState;
		selectedId?: string | null;
		reachable?: { q: number; r: number }[];
		onhex?: (tile: ScenarioTile) => void;
	} = $props();

	const pad = HEX_SIZE * 1.4;
	const viewBox = $derived.by(() => {
		const centers = battle.tiles.map((tile) => hexToPixel(tile));
		const minX = Math.min(...centers.map((c) => c.x));
		const minY = Math.min(...centers.map((c) => c.y));
		const maxX = Math.max(...centers.map((c) => c.x));
		const maxY = Math.max(...centers.map((c) => c.y));
		return `${minX - pad} ${minY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`;
	});

	const key = (tile: { q: number; r: number }) => `${tile.q},${tile.r}`;
	const sideFor = (id: string | undefined) => battle.sides.find((side) => side.id === id);
	const unitAt = (tile: ScenarioTile) => state.units.find((unit) => unit.q === tile.q && unit.r === tile.r);
	const isReachable = (tile: ScenarioTile) => reachable.some((hex) => hex.q === tile.q && hex.r === tile.r);

	function tileLabel(tile: ScenarioTile): string {
		const parts = [`Hex ${tile.q},${tile.r}`, tile.terrain];
		if (tile.name) parts.push(tile.name);
		const unit = unitAt(tile);
		if (unit) parts.push(`${sideFor(unit.side)?.name ?? unit.side} ${scenarioUnitSpec(unit.kind).label}`);
		return parts.join(", ");
	}
</script>

<svg {viewBox} class="block w-full select-none" role="group" aria-label="Scenario battlefield">
	{#each battle.tiles as tile (key(tile))}
		{const centre = $derived(hexToPixel(tile))}
		{const unit = $derived(unitAt(tile))}
		{const owner = $derived(sideFor(state.owners[key(tile)]))}
		{const unitSide = $derived(sideFor(unit?.side))}
		{const points = $derived(hexPolygon(tile))}
		<g>
			<polygon {points} class="terrain terrain-{tile.terrain}" />
			{#if owner}
				<polygon {points} fill={owner.color} opacity="0.18" />
			{/if}
			{#if isReachable(tile)}
				<polygon {points} class="reachable" />
			{/if}
			{#if tile.terrain === "city"}
				<circle cx={centre.x} cy={centre.y - HEX_SIZE * 0.5} r="7" fill={owner?.color ?? "var(--color-fg-muted)"} />
				<text x={centre.x} y={centre.y + HEX_SIZE * 0.62} text-anchor="middle" class="city-name">
					{tile.name ?? "City"}
				</text>
			{/if}
			{#if unit}
				<circle
					cx={centre.x}
					cy={centre.y}
					r={HEX_SIZE * 0.46}
					fill={unitSide?.color ?? "var(--color-surface-7)"}
					stroke={selectedId === unit.id ? "var(--color-fg)" : "var(--color-surface-1)"}
					stroke-width={selectedId === unit.id ? 4 : 2}
					opacity="0.92"
				/>
				<text x={centre.x} y={centre.y + 6} text-anchor="middle" class="unit-icon">
					{scenarioUnitSpec(unit.kind).icon}
				</text>
			{/if}
			{#if onhex}
				<polygon
					{points}
					class="hit"
					role="button"
					tabindex="0"
					aria-label={tileLabel(tile)}
					onclick={() => onhex(tile)}
					onkeydown={(event) => {
						if (event.key === "Enter" || event.key === " ") {
							event.preventDefault();
							onhex(tile);
						}
					}}
				/>
			{/if}
		</g>
	{/each}
</svg>

<style>
	.terrain {
		stroke: color-mix(in oklab, var(--color-fg) 14%, transparent);
		stroke-width: 1;
	}
	.terrain-plain {
		fill: var(--color-surface-3);
	}
	.terrain-forest {
		fill: color-mix(in oklab, var(--color-positive) 30%, var(--color-surface-3));
	}
	.terrain-hills {
		fill: color-mix(in oklab, var(--color-warning) 26%, var(--color-surface-3));
	}
	.terrain-city {
		fill: color-mix(in oklab, var(--color-primary) 24%, var(--color-surface-3));
	}
	.terrain-sea {
		fill: color-mix(in oklab, var(--color-primary) 14%, var(--color-surface-1));
	}
	.reachable {
		fill: color-mix(in oklab, var(--color-primary) 32%, transparent);
		stroke: var(--color-primary);
		stroke-width: 2;
	}
	.city-name {
		font-size: 10px;
		fill: var(--color-fg-body);
		font-weight: 600;
	}
	.unit-icon {
		font-size: 20px;
		pointer-events: none;
	}
	.hit {
		fill: transparent;
		cursor: pointer;
	}
	.hit:hover {
		fill: color-mix(in oklab, var(--color-fg) 8%, transparent);
	}
	.hit:focus-visible {
		stroke: var(--color-primary);
		stroke-width: 2.5;
		outline: none;
	}
</style>

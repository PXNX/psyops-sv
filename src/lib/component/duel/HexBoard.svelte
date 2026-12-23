<!-- A hex battlefield with wargame counters: terrain and cities below, units
     that glide between hexes on top, and the damage of a blow rising from
     whoever took it. When `onhex` is set, the tiles in `targets` and
     `reachable` and the player's own units become buttons. -->
<script lang="ts">
	import { untrack } from "svelte";
	import { fade, scale } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import {
		type DuelBlow,
		HEX_SIZE,
		hexPolygon,
		hexToPixel,
		type ScenarioBattle,
		type ScenarioRunState,
		type ScenarioTile,
		scenarioUnitSpec
	} from "#lib/config/index.js";

	interface Props {
		battle: ScenarioBattle;
		board: ScenarioRunState;
		selectedId?: string | null;
		reachable?: { q: number; r: number }[];
		/** Enemy unit id → damage the selected unit would do. */
		targets?: Map<string, number>;
		/** The side whose units answer to clicks. */
		ownSide?: string | null;
		blow?: DuelBlow | null;
		label?: string;
		onhex?: (tile: ScenarioTile) => void;
	}
	const {
		battle,
		board,
		selectedId = null,
		reachable = [],
		targets = new Map(),
		ownSide = null,
		blow = null,
		label = "Battlefield",
		onhex
	}: Props = $props();

	const PAD = HEX_SIZE * 1.15;
	const viewBox = $derived.by(() => {
		const centres = battle.tiles.map((tile) => hexToPixel(tile));
		const xs = centres.map(({ x }) => x);
		const ys = centres.map(({ y }) => y);
		const [left, top] = [Math.min(...xs) - PAD, Math.min(...ys) - PAD];
		return `${left} ${top} ${Math.max(...xs) - left + PAD} ${Math.max(...ys) - top + PAD}`;
	});

	const keyOf = ({ q, r }: { q: number; r: number }) => `${q},${r}`;
	const colorOf = (side: string | undefined) => battle.sides.find(({ id }) => id === side)?.color;
	const inReach = $derived(new Set(reachable.map(keyOf)));
	const unitsAt = $derived(new Map(board.units.map((unit) => [keyOf(unit), unit])));

	const live = (tile: ScenarioTile) => {
		const unit = unitsAt.get(keyOf(tile));
		return inReach.has(keyOf(tile)) || (!!unit && (unit.side === ownSide || targets.has(unit.id)));
	};

	function describe(tile: ScenarioTile): string {
		const unit = unitsAt.get(keyOf(tile));
		const side = battle.sides.find(({ id }) => id === unit?.side)?.name;
		return [
			tile.name ?? tile.terrain,
			`hex ${tile.q}, ${tile.r}`,
			unit && `${side} ${scenarioUnitSpec(unit.kind).label}, strength ${unit.hp}`,
			unit && targets.has(unit.id) && `attack for ${targets.get(unit.id)}`,
			inReach.has(keyOf(tile)) && "move here"
		]
			.filter(Boolean)
			.join(", ");
	}

	// Damage is read off the board itself, so it shows for every kind of match.
	interface Hit {
		id: number;
		x: number;
		y: number;
		damage: number;
	}
	let hits = $state.raw<Hit[]>([]);
	let shot = $state.raw<{ id: number; from: { x: number; y: number }; to: { x: number; y: number } } | null>(null);
	let seq = 0;
	let before = new Map<string, { hp: number; q: number; r: number }>();
	let turnBefore = 0;

	$effect(() => {
		const units = board.units;
		const turn = board.turn;
		untrack(() => {
			const now = new Map(units.map(({ id, hp, q, r }) => [id, { hp, q, r }]));
			// A new match starts on a fresh board; nobody was hurt by that.
			const fresh = before.size > 0 && turn >= turnBefore;
			const landed = [...before].flatMap(([id, old]) => {
				const damage = old.hp - (now.get(id)?.hp ?? 0);
				return fresh && damage > 0 ? [{ id: ++seq, ...hexToPixel(old), damage }] : [];
			});
			if (landed.length > 0) {
				hits = [...hits, ...landed];
				const ids = new Set(landed.map((hit) => hit.id));
				setTimeout(() => (hits = hits.filter((hit) => !ids.has(hit.id))), 1_300);
				const shooter = blow && now.get(blow.unitId);
				if (blow && shooter) {
					const id = ++seq;
					shot = { id, from: hexToPixel(shooter), to: hexToPixel(blow) };
					setTimeout(() => shot?.id === id && (shot = null), 450);
				}
			}
			before = now;
			turnBefore = turn;
		});
	});
	const still = $derived(prefersReducedMotion.current);
</script>

<svg {viewBox} class="block w-full select-none" role="group" aria-label={label}>
	{#each battle.tiles as tile (keyOf(tile))}
		{const { x, y } = $derived(hexToPixel(tile))}
		{const owner = $derived(colorOf(board.owners[keyOf(tile)]))}
		{const points = $derived(hexPolygon(tile))}
		<polygon {points} class="terrain {tile.terrain}" />
		<g transform="translate({x} {y})" class="glyph {tile.terrain}" aria-hidden="true">
			{#if tile.terrain === "forest"}
				<path d="M-26 -14l8 -15 8 15zM-10 -20l8 -15 8 15zM12 -12l8 -15 8 15z" />
			{:else if tile.terrain === "hills"}
				<path d="M-30 -16q10 -18 20 0M-10 -22q12 -20 24 0M8 -14q9 -14 18 0" />
			{:else if tile.terrain === "sea"}
				<path d="M-26 -10q7 -7 14 0t14 0t14 0M-20 8q7 -7 14 0t14 0t14 0" />
			{:else if tile.terrain === "city"}
				<path d="M-26 -22v-10h9v10zM-14 -22v-18h10v18zM-1 -22v-13h9v13zM11 -22v-8h12v8z" />
			{/if}
		</g>
		{#if owner}
			{#key owner}
				<polygon {points} fill={owner} stroke={owner} class="owned" in:fade={{ duration: still ? 0 : 500 }} />
			{/key}
		{/if}
		{#if tile.name}
			<text {x} y={y + HEX_SIZE * 0.68} text-anchor="middle" class="city-name">{tile.name}</text>
		{/if}
		{#if inReach.has(keyOf(tile))}
			<polygon {points} class="reach" />
			<circle cx={x} cy={y} r="7" class="reach-dot" />
		{/if}
	{/each}

	{#each board.units as unit (unit.id)}
		{const { x, y } = $derived(hexToPixel(unit))}
		{const spec = $derived(scenarioUnitSpec(unit.kind))}
		<g class="unit" style:transform="translate({x}px, {y}px)" out:fade={{ duration: still ? 0 : 500, delay: 200 }}>
			<g class={["counter", { selected: unit.id === selectedId, spent: unit.acted, target: targets.has(unit.id) }]}>
				<rect x="-31" y="-24" width="62" height="46" rx="4" fill={colorOf(unit.side)} class="card" />
				<g class="symbol">
					<rect x="-17" y="-17" width="34" height="22" />
					{#if unit.kind === "infantry"}
						<path d="M-17 -17l34 22M17 -17l-34 22" />
					{:else if unit.kind === "armour"}
						<ellipse cx="0" cy="-6" rx="11" ry="6" />
					{:else}
						<circle cx="0" cy="-6" r="4" class="solid" />
					{/if}
				</g>
				<rect x="-25" y="11" width="50" height="5" rx="2" class="bar" />
				<rect x="-25" y="11" width={(50 * Math.max(0, unit.hp)) / spec.hp} height="5" rx="2" class="hp" />
			</g>
			{#if targets.has(unit.id)}
				<g in:scale={{ duration: still ? 0 : 160 }} class="odds">
					<circle cx="29" cy="-24" r="15" />
					<text x="29" y="-18.5" text-anchor="middle">−{targets.get(unit.id)}</text>
				</g>
			{/if}
		</g>
	{/each}

	{#if shot}
		{#key shot.id}
			<line x1={shot.from.x} y1={shot.from.y} x2={shot.to.x} y2={shot.to.y} class="shot" pathLength="1" />
		{/key}
	{/if}
	{#each hits as hit (hit.id)}
		<g transform="translate({hit.x} {hit.y})" aria-hidden="true">
			<circle r="12" class="burst" />
			<text y="-6" text-anchor="middle" class="damage">−{hit.damage}</text>
		</g>
	{/each}

	{#if onhex}
		{#each battle.tiles as tile (keyOf(tile))}
			{const active = $derived(live(tile))}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<polygon
				points={hexPolygon(tile)}
				class={["hit", { active }]}
				role="button"
				tabindex={active ? 0 : -1}
				aria-disabled={!active}
				aria-label={describe(tile)}
				onclick={() => onhex(tile)}
				onkeydown={(event) => {
					if (event.key !== "Enter" && event.key !== " ") return;
					event.preventDefault();
					onhex(tile);
				}}
			/>
		{/each}
	{/if}
</svg>

<style>
	.terrain {
		stroke: color-mix(in oklab, var(--color-fg) 16%, transparent);
		stroke-width: 1.5;
		fill: var(--color-surface-3);
	}
	.terrain.forest {
		fill: color-mix(in oklab, var(--color-positive) 22%, var(--color-surface-3));
	}
	.terrain.hills {
		fill: color-mix(in oklab, var(--color-warning) 18%, var(--color-surface-3));
	}
	.terrain.city {
		fill: var(--color-surface-6);
	}
	.terrain.sea {
		fill: color-mix(in oklab, var(--color-friendly) 20%, var(--color-surface-1));
	}
	.glyph {
		fill: none;
		stroke: color-mix(in oklab, var(--color-fg) 34%, transparent);
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.glyph.forest,
	.glyph.city {
		stroke: none;
		fill: color-mix(in oklab, var(--color-fg) 26%, transparent);
	}
	.owned {
		fill-opacity: 0.2;
		stroke-width: 4;
		stroke-opacity: 0.75;
	}
	.city-name {
		font-size: 15px;
		font-weight: 700;
		fill: var(--color-fg);
		paint-order: stroke;
		stroke: var(--color-surface-1);
		stroke-width: 4px;
		stroke-linejoin: round;
	}
	.reach {
		fill: color-mix(in oklab, var(--color-primary) 20%, transparent);
		stroke: var(--color-primary);
		stroke-width: 2.5;
	}
	.reach-dot {
		fill: var(--color-primary);
	}
	.unit,
	.odds,
	.shot,
	.damage,
	.burst {
		pointer-events: none;
	}
	.card {
		stroke: rgb(0 0 0 / 0.55);
		stroke-width: 2;
	}
	.symbol {
		fill: none;
		stroke: white;
		stroke-width: 2.5;
	}
	.symbol .solid {
		fill: white;
	}
	.bar {
		fill: rgb(0 0 0 / 0.5);
	}
	.hp {
		fill: white;
	}
	.spent {
		opacity: 0.5;
	}
	.selected .card {
		stroke: var(--color-fg);
		stroke-width: 4;
	}
	.target .card {
		stroke: var(--color-error);
		stroke-width: 4;
	}
	.odds circle {
		fill: var(--color-error);
	}
	.odds text,
	.damage {
		font-family: var(--font-mono);
		font-weight: 800;
		fill: white;
		font-size: 16px;
	}
	.damage {
		font-size: 34px;
		paint-order: stroke;
		stroke: rgb(0 0 0 / 0.75);
		stroke-width: 6px;
	}
	.burst {
		fill: none;
		stroke: var(--color-error);
		stroke-width: 5;
		opacity: 0;
	}
	.shot {
		stroke: var(--color-warning);
		stroke-width: 6;
		stroke-linecap: round;
	}
	.hit {
		fill: transparent;
		outline: none;
	}
	.hit.active {
		cursor: pointer;
	}
	.hit.active:hover {
		fill: color-mix(in oklab, var(--color-fg) 12%, transparent);
	}
	.hit:focus-visible {
		stroke: var(--color-fg);
		stroke-width: 4;
	}

	@media (prefers-reduced-motion: no-preference) {
		.unit {
			transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
		}
		.counter {
			transition: opacity 200ms ease;
		}
		.selected {
			animation: lift 220ms cubic-bezier(0.34, 1.5, 0.5, 1) forwards;
		}
		.hp {
			transition: width 400ms ease 150ms;
		}
		.damage {
			animation: rise 1.25s cubic-bezier(0.22, 1, 0.36, 1) forwards;
		}
		.burst {
			animation: burst 500ms ease-out;
		}
		.shot {
			stroke-dasharray: 0.35 1;
			animation: fly 260ms ease-in forwards;
		}
	}
	@keyframes lift {
		to {
			transform: translateY(-5px) scale(1.08);
		}
	}
	@keyframes rise {
		from {
			transform: translateY(14px) scale(0.6);
			opacity: 0;
		}
		25% {
			transform: translateY(0) scale(1.15);
			opacity: 1;
		}
		to {
			transform: translateY(-46px) scale(1);
			opacity: 0;
		}
	}
	@keyframes burst {
		from {
			transform: scale(0.4);
			opacity: 1;
		}
		to {
			transform: scale(4);
			opacity: 0;
		}
	}
	@keyframes fly {
		from {
			stroke-dashoffset: 0.35;
		}
		to {
			stroke-dashoffset: -1;
		}
	}
</style>

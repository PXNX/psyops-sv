<!-- Live fire range: targets pop up one after another, each for a moment. -->
<script lang="ts">
	import { onMount } from "svelte";
	import { RANGE_TARGETS, rangeTargets } from "#lib/config/index.js";
	import { feedback } from "#lib/utils/feedback.js";

	const { seed, onfinish }: { seed: number; onfinish: (moves: string[]) => void } = $props();
	const targets = $derived(rangeTargets(seed));

	let index = $state(0);
	let up = $state(false);
	let upAt = 0;
	let moves: string[] = [];
	let hits = $state(0);
	let holes = $state<{ id: number; x: number; y: number; hit: boolean; ms?: number }[]>([]);
	let timer: ReturnType<typeof setTimeout>;
	let field: HTMLElement;

	function next() {
		up = false;
		if (moves.length >= RANGE_TARGETS) {
			timer = setTimeout(() => onfinish(moves), 500);
			return;
		}
		index = moves.length;
		timer = setTimeout(() => {
			up = true;
			upAt = performance.now();
			timer = setTimeout(() => {
				moves.push("-");
				next();
			}, targets[index]!.upMs);
		}, targets[index]!.waitMs);
	}

	function shoot(event: PointerEvent | MouseEvent) {
		const box = field.getBoundingClientRect();
		// A keyboard press has no position; it hits whatever is standing.
		const keyboard = event.type === "click";
		const target = targets[index]!;
		const centre = { x: (target.x / 100) * box.width, y: (target.y / 100) * box.height };
		const spot = keyboard ? centre : { x: event.clientX - box.left, y: event.clientY - box.top };
		const hit = up && Math.hypot(spot.x - centre.x, spot.y - centre.y) <= target.size / 2 + 4;
		const ms = Math.round(performance.now() - upAt);
		holes = [...holes.slice(-14), { id: Date.now() + holes.length, ...spot, hit, ms: hit ? ms : undefined }];
		if (!hit) return;
		clearTimeout(timer);
		hits++;
		feedback("tap");
		moves.push(String(ms));
		next();
	}

	onMount(() => {
		next();
		return () => clearTimeout(timer);
	});
</script>

<div class="space-y-2">
	<div class="flex items-center justify-between text-xs text-fg-muted">
		<span>Target <span class="data text-fg">{Math.min(index + 1, RANGE_TARGETS)}</span> of {RANGE_TARGETS}</span>
		<span><span class="data text-fg">{hits}</span> hit</span>
	</div>
	<button
		type="button"
		bind:this={field}
		class="field relative block h-72 w-full cursor-crosshair touch-none overflow-hidden rounded-sm border border-line/25 sm:h-80"
		aria-label="Firing range. Shoot when a target is up."
		onpointerdown={shoot}
		onclick={(event) => event.detail === 0 && shoot(event)}
	>
		{#each holes as hole (hole.id)}
			<span class={["hole", { hit: hole.hit }]} style:left="{hole.x}px" style:top="{hole.y}px">
				{#if hole.ms}<span class="ms data">{hole.ms}</span>{/if}
			</span>
		{/each}
		{#if up}
			{const target = $derived(targets[index]!)}
			<span
				class="target"
				style:left="{target.x}%"
				style:top="{target.y}%"
				style:width="{target.size}px"
				style:--up="{target.upMs}ms"
			></span>
		{/if}
	</button>
</div>

<style>
	.field {
		background:
			linear-gradient(to bottom, transparent 62%, color-mix(in oklab, var(--color-positive) 14%, transparent)),
			repeating-linear-gradient(
				90deg,
				transparent 0 59px,
				color-mix(in oklab, var(--color-line) 9%, transparent) 59px 60px
			),
			var(--color-surface-0);
	}
	.target {
		position: absolute;
		aspect-ratio: 1;
		translate: -50% -50%;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			var(--color-hostile) 0 16%,
			var(--color-fg) 17% 34%,
			var(--color-hostile) 35% 54%,
			var(--color-fg) 55% 74%,
			var(--color-hostile) 75%
		);
	}
	.hole {
		position: absolute;
		width: 7px;
		aspect-ratio: 1;
		translate: -50% -50%;
		border-radius: 50%;
		background: var(--color-surface-10);
		box-shadow: 0 0 0 1px color-mix(in oklab, var(--color-line) 40%, transparent);
		pointer-events: none;
	}
	.hole.hit {
		background: var(--color-primary);
	}
	.ms {
		position: absolute;
		bottom: 8px;
		left: 50%;
		translate: -50% 0;
		font-size: 11px;
		color: var(--color-primary-fg);
	}
	@media (prefers-reduced-motion: no-preference) {
		.target {
			animation:
				pop 0.12s ease-out,
				drop var(--up) linear;
		}
		.ms {
			animation: rise 0.9s ease-out both;
		}
	}
	@keyframes pop {
		from {
			transform: scaleY(0.1);
		}
	}
	@keyframes drop {
		75% {
			opacity: 1;
		}
		to {
			opacity: 0.35;
		}
	}
	@keyframes rise {
		to {
			opacity: 0;
			transform: translateY(-22px);
		}
	}
</style>

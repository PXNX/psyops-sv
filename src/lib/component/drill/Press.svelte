<!-- Drop forge: stop the marker over the mould. Six blows, each faster. -->
<script lang="ts">
	import { onMount } from "svelte";
	import { PRESS_BLOWS, PRESS_REACH, pressBlows, pressBlowScore, pressMarker } from "#lib/config/index.js";
	import { feedback } from "#lib/utils/feedback.js";

	const { seed, onfinish }: { seed: number; onfinish: (moves: string[]) => void } = $props();
	const blows = $derived(pressBlows(seed));

	let index = $state(0);
	let marker = $state(0);
	let struck = $state(false);
	let scores = $state<number[]>([]);
	const moves: string[] = [];
	let startedAt = 0;
	let frame = 0;
	let timer: ReturnType<typeof setTimeout>;

	function run(now: number) {
		startedAt ||= now;
		marker = pressMarker(now - startedAt, blows[index]!.crossMs);
		frame = requestAnimationFrame(run);
	}
	function strike() {
		if (struck || !startedAt) return;
		const ms = Math.round(performance.now() - startedAt);
		cancelAnimationFrame(frame);
		struck = true;
		marker = pressMarker(ms, blows[index]!.crossMs);
		moves.push(String(ms));
		const score = pressBlowScore(blows[index]!, ms);
		scores = [...scores, score];
		feedback(score > 60 ? "success" : "tap");
		timer = setTimeout(() => {
			if (moves.length >= PRESS_BLOWS) return onfinish(moves);
			index++;
			struck = false;
			startedAt = 0;
			frame = requestAnimationFrame(run);
		}, 750);
	}
	onMount(() => {
		frame = requestAnimationFrame(run);
		return () => {
			cancelAnimationFrame(frame);
			clearTimeout(timer);
		};
	});
	const glow = $derived(scores.at(-1) ?? 0);
</script>

<svelte:window
	onkeydown={(event) => {
		if (event.code !== "Space" || event.repeat) return;
		event.preventDefault();
		strike();
	}}
/>

<div class="mx-auto w-full max-w-lg space-y-4">
	<div class="flex justify-center gap-2" aria-label="Blows">
		{#each { length: PRESS_BLOWS } as _, i (i)}
			<span
				class="data grid h-8 w-10 place-items-center rounded-sm border text-xs {i === index && !struck
					? 'border-primary text-primary-fg'
					: 'border-line/20 text-fg-muted'}"
			>
				{scores[i] === undefined ? "·" : Math.round(scores[i])}
			</span>
		{/each}
	</div>

	<div class="relative h-40 overflow-hidden rounded-sm border border-line/25 bg-surface-0">
		<!-- The mould on the rail -->
		<div class="absolute inset-x-4 bottom-6 h-3 rounded-full bg-surface-10">
			<div
				class="absolute -inset-y-2 rounded-sm border border-primary/50 bg-primary/15"
				style:left="{(blows[index]!.at - PRESS_REACH / 2) * 100}%"
				style:width="{PRESS_REACH * 100}%"
			></div>
			<div class="absolute -inset-y-2 w-1 -translate-x-1/2 bg-primary" style:left="{blows[index]!.at * 100}%"></div>
			<!-- The hammer runs along above it and drops when struck -->
			<div class="absolute bottom-0 -translate-x-1/2" style:left="{marker * 100}%">
				<div class={["hammer", { struck }]}>
					<span class="block h-16 w-1.5 bg-line/50"></span>
					<span class="block h-7 w-10 rounded-sm bg-fg-soft"></span>
				</div>
				{#if struck}
					<span class="spark" style:--glow={glow / 100} aria-hidden="true"></span>
				{/if}
			</div>
		</div>
	</div>
	<button
		type="button"
		class="press-spring h-16 w-full rounded-sm bg-primary text-lg font-black tracking-wide text-primary-content"
		onpointerdown={strike}
		onclick={(event) => event.detail === 0 && strike()}
	>
		Strike
	</button>
	<p class="hidden text-center text-[11px] text-fg-muted md:block">Space works too</p>
</div>

<style>
	.hammer {
		display: grid;
		justify-items: center;
		transform: translateY(-34px);
	}
	.hammer.struck {
		transform: translateY(-4px);
		transition: transform 0.07s ease-in;
	}
	.spark {
		position: absolute;
		bottom: -14px;
		left: 50%;
		width: 90px;
		aspect-ratio: 1;
		translate: -50% 30%;
		border-radius: 50%;
		opacity: var(--glow);
		background: radial-gradient(circle, var(--color-primary), transparent 65%);
	}
	@media (prefers-reduced-motion: no-preference) {
		.spark {
			animation: burst 0.6s ease-out both;
		}
	}
	@keyframes burst {
		from {
			transform: scale(0.3);
		}
		to {
			transform: scale(1.8);
			opacity: 0;
		}
	}
</style>

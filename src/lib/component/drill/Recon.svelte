<!-- Photo recon: remember where the vehicles stood, then mark them. -->
<script lang="ts">
	import FluentVehicleTruck from "~icons/fluent/vehicle-truck-20-filled";
	import { onMount } from "svelte";
	import { RECON_PHOTO, reconPhotos } from "#lib/config/index.js";
	import { feedback } from "#lib/utils/feedback.js";

	const { seed, onfinish }: { seed: number; onfinish: (moves: string[]) => void } = $props();
	const photos = $derived(reconPhotos(seed));
	let index = $state(0);
	let phase = $state<"look" | "mark" | "check">("look");
	let marked = $state<number[]>([]);
	const moves: string[] = [];
	let timer: ReturnType<typeof setTimeout>;
	const photo = $derived(photos[index]!);

	function show() {
		phase = "look";
		marked = [];
		timer = setTimeout(() => (phase = "mark"), RECON_PHOTO.SHOW_MS);
	}
	function mark(cell: number) {
		if (phase !== "mark") return;
		feedback("tap");
		marked = marked.includes(cell) ? marked.filter((other) => other !== cell) : [...marked, cell];
		if (marked.length < photo.length) return;
		phase = "check";
		moves.push(marked.join(","));
		feedback(photo.every((other) => marked.includes(other)) ? "success" : "error");
		timer = setTimeout(() => {
			if (moves.length >= photos.length) return onfinish(moves);
			index++;
			show();
		}, 1_100);
	}
	onMount(() => {
		show();
		return () => clearTimeout(timer);
	});
</script>

<div class="mx-auto w-full max-w-sm space-y-3">
	<div class="flex items-center justify-between text-xs text-fg-muted">
		<span>Photo <span class="data text-fg">{index + 1}</span> of {photos.length}</span>
		<span role="status">
			{#if phase === "look"}Look closely{:else if phase === "mark"}Mark {photo.length - marked.length} more{:else}
				{photo.filter((cell) => marked.includes(cell)).length} of {photo.length} right{/if}
		</span>
	</div>
	<div class="h-1 overflow-hidden rounded-full bg-line/20" aria-hidden="true">
		{#key index}{#if phase === "look"}<div
					class="fuse h-full bg-primary"
					style:--show="{RECON_PHOTO.SHOW_MS}ms"
				></div>{/if}{/key}
	</div>
	<div
		class={["photo grid gap-1 rounded-sm border border-line/25 p-2", { exposed: phase === "look" }]}
		style:grid-template-columns="repeat({RECON_PHOTO.SIZE}, minmax(0, 1fr))"
	>
		{#each { length: RECON_PHOTO.SIZE ** 2 } as _, cell (cell)}
			{const there = $derived(photo.includes(cell))}
			{const picked = $derived(marked.includes(cell))}
			{const seen = $derived(phase === "look" ? there : phase === "check" && there)}
			<button
				type="button"
				class="grid aspect-square place-items-center rounded-sm border transition-colors duration-100 {phase === 'check'
					? there && picked
						? 'border-positive bg-positive/20 text-positive-fg'
						: there
							? 'border-primary/60 text-primary-fg'
							: picked
								? 'border-hostile bg-hostile/20'
								: 'border-line/10'
					: picked
						? 'border-primary bg-primary/25'
						: 'border-line/15 bg-surface-7/60'} {phase === 'mark' ? 'hover:border-primary/60' : ''}"
				disabled={phase !== "mark"}
				onclick={() => mark(cell)}
				aria-label="Row {Math.floor(cell / RECON_PHOTO.SIZE) + 1}, column {(cell % RECON_PHOTO.SIZE) + 1}{seen
					? ', vehicle'
					: ''}{picked ? ', marked' : ''}"
			>
				{#if seen}<FluentVehicleTruck class="size-7" aria-hidden="true" />{/if}
			</button>
		{/each}
	</div>
</div>

<style>
	.photo {
		background: var(--color-surface-0);
		transition: background-color 0.3s;
	}
	.photo.exposed {
		background: color-mix(in oklab, var(--color-positive) 14%, var(--color-surface-0));
	}
	.fuse {
		transform-origin: left;
		animation: burn var(--show) linear both;
	}
	@keyframes burn {
		to {
			transform: scaleX(0);
		}
	}
</style>

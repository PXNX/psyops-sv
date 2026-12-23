<!-- Tune the intercept: two dials, two traces, make them one. -->
<script lang="ts">
	import { SIGNAL_ROUNDS, type SignalDials, signalMatch, signalTargets, signalTrace } from "#lib/config/index.js";
	import { feedback } from "#lib/utils/feedback.js";

	const { seed, onfinish }: { seed: number; onfinish: (moves: string[]) => void } = $props();
	const targets = $derived(signalTargets(seed));
	let round = $state(0);
	let pitch = $state(50);
	let shift = $state(50);
	const moves: string[] = [];
	let locked = $state<number | null>(null);

	const WIDTH = 480;
	const HEIGHT = 150;
	const trace = (dials: SignalDials) =>
		Array.from({ length: 161 }, (_, i) => {
			const x = i / 160;
			return `${i ? "L" : "M"}${(x * WIDTH).toFixed(1)} ${(HEIGHT / 2 - signalTrace(dials, x) * 58).toFixed(1)}`;
		}).join("");
	const theirs = $derived(trace(targets[round]!));
	const ours = $derived(trace({ pitch, shift }));
	// The needle tells warm from cold, not the exact number.
	const strength = $derived(Math.round(signalMatch(targets[round]!, { pitch, shift }) / 10));

	function lock() {
		if (locked !== null) return;
		moves.push(`${pitch},${shift}`);
		locked = signalMatch(targets[round]!, { pitch, shift });
		feedback(locked >= 80 ? "success" : "tap");
		setTimeout(() => {
			if (moves.length >= SIGNAL_ROUNDS) return onfinish(moves);
			round++;
			pitch = 50;
			shift = 50;
			locked = null;
		}, 900);
	}
</script>

<div class="mx-auto w-full max-w-lg space-y-4">
	<div class="flex items-center justify-between text-xs text-fg-muted">
		<span>Signal <span class="data text-fg">{round + 1}</span> of {SIGNAL_ROUNDS}</span>
		<span class="flex items-end gap-0.5" aria-label="Signal strength {strength} of 10">
			{#each { length: 10 } as _, i (i)}
				<span class="w-1.5 rounded-[1px] {i < strength ? 'bg-positive' : 'bg-line/25'}" style:height="{5 + i * 1.3}px"
				></span>
			{/each}
		</span>
	</div>
	<div class="scope relative overflow-hidden rounded-sm border border-line/25">
		<svg viewBox="0 0 {WIDTH} {HEIGHT}" class="block w-full" role="img" aria-label="Two traces, theirs and yours">
			<path d={theirs} fill="none" stroke="var(--color-hostile)" stroke-width="5" opacity="0.4" />
			<path
				d={ours}
				fill="none"
				stroke="var(--color-positive)"
				stroke-width="2"
				style="filter: drop-shadow(0 0 4px var(--color-positive))"
			/>
		</svg>
		{#if locked !== null}
			<p class="absolute inset-0 grid place-items-center bg-surface-0/70 text-2xl font-black text-fg">
				{locked}% match
			</p>
		{/if}
	</div>
	{#each [{ label: "Pitch", get: () => pitch, set: (value: number) => (pitch = value) }, { label: "Shift", get: () => shift, set: (value: number) => (shift = value) }] as dial (dial.label)}
		<label class="block text-xs text-fg-muted">
			<span class="flex justify-between"><span>{dial.label}</span><span class="data text-fg">{dial.get()}</span></span>
			<input
				type="range"
				min="0"
				max="100"
				class="range range-primary range-sm mt-2 w-full"
				disabled={locked !== null}
				bind:value={dial.get, dial.set}
			/>
		</label>
	{/each}
	<button
		type="button"
		class="press-spring h-12 w-full rounded-sm bg-primary text-sm font-bold text-primary-content disabled:opacity-40"
		disabled={locked !== null}
		onclick={lock}
	>
		Lock it in
	</button>
</div>

<style>
	.scope {
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 9.9%,
				color-mix(in oklab, var(--color-line) 12%, transparent) 9.9% 10%
			),
			repeating-linear-gradient(
				0deg,
				transparent 0 24.6%,
				color-mix(in oklab, var(--color-line) 12%, transparent) 24.6% 25%
			),
			var(--color-surface-0);
	}
</style>

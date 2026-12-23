<!-- Teletype: send the line exactly as written. -->
<script lang="ts">
	import { onMount } from "svelte";
	import { wireAccuracy, wireSpeed, wireText } from "#lib/config/index.js";

	const { seed, onfinish }: { seed: number; onfinish: (moves: string[]) => void } = $props();
	const text = $derived(wireText(seed));
	let typed = $state("");
	let startedAt = 0;
	let now = $state(0);
	let input: HTMLInputElement;
	let sent = false;

	onMount(() => {
		input.focus();
		startedAt = performance.now();
		const timer = setInterval(() => (now = performance.now() - startedAt), 250);
		return () => clearInterval(timer);
	});
	const speed = $derived(typed ? Math.round(wireSpeed(typed, now)) : 0);
	const slips = $derived([...typed].filter((letter, i) => letter !== text[i]).length);

	function send() {
		if (sent || !typed) return;
		sent = true;
		onfinish([typed]);
	}
	function oninput() {
		// The last letter sends it, unless there is a slip left to fix.
		if (typed.length >= text.length && wireAccuracy(text, typed) === 1) send();
	}
</script>

<div class="mx-auto w-full max-w-xl space-y-4">
	<div class="flex items-center justify-between text-xs text-fg-muted">
		<span><span class="data text-fg">{speed}</span> words a minute</span>
		<span class={slips ? "text-hostile-fg" : ""}>{slips} {slips === 1 ? "slip" : "slips"}</span>
	</div>
	<p class="paper rounded-sm p-5 font-mono text-base leading-relaxed sm:text-lg" aria-label={text}>
		{#each text as letter, i (i)}
			<span
				class={i < typed.length
					? typed[i] === letter
						? "text-fg-faint"
						: "bg-hostile/25 text-hostile-fg"
					: i === typed.length
						? "caret"
						: ""}
				aria-hidden="true">{letter}</span
			>
		{/each}
	</p>
	<form
		class="flex gap-2"
		onsubmit={(event) => {
			event.preventDefault();
			send();
		}}
	>
		<input
			bind:this={input}
			bind:value={typed}
			{oninput}
			onpaste={(event) => event.preventDefault()}
			class="input h-12 min-w-0 flex-1 font-mono"
			aria-label="Type the dispatch"
			autocomplete="off"
			autocorrect="off"
			autocapitalize="off"
			spellcheck="false"
			maxlength={text.length + 10}
		/>
		<button
			type="submit"
			class="press-spring h-12 rounded-sm bg-primary px-5 text-sm font-bold text-primary-content disabled:opacity-40"
			disabled={typed.length < text.length * 0.6}
		>
			Send
		</button>
	</form>
</div>

<style>
	.caret {
		box-shadow: inset 0 -2px 0 var(--color-primary);
	}
</style>

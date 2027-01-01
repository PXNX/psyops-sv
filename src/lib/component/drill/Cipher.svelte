<!-- Codebreaker: guess the key, read the lamps. The key stays on the server. -->
<script lang="ts">
	import FluentBackspace from "~icons/fluent/backspace-20-filled";
	import { fly } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import { CIPHER } from "#lib/config/index.js";
	import { feedback } from "#lib/utils/feedback.js";

	interface Props {
		onguess: (guess: string) => Promise<{ exact: number; near: number } | null>;
	}
	const { onguess }: Props = $props();

	const SYMBOLS = [...CIPHER.SYMBOLS];
	const GLYPH: Record<string, string> = { A: "▲", B: "●", C: "■", D: "◆", E: "✚", F: "★" };
	const TINT: Record<string, string> = {
		A: "text-hostile-fg",
		B: "text-friendly-fg",
		C: "text-positive-fg",
		D: "text-politics-fg",
		E: "text-primary-fg",
		F: "text-fg"
	};
	let tried = $state<{ guess: string; exact: number; near: number }[]>([]);
	let draft = $state("");
	let busy = $state(false);

	function press(symbol: string) {
		if (busy || draft.length >= CIPHER.LENGTH) return;
		feedback("tap");
		draft += symbol;
	}
	const erase = () => (draft = draft.slice(0, -1));
	async function send() {
		if (busy || draft.length < CIPHER.LENGTH) return;
		busy = true;
		const guess = draft;
		const answer = await onguess(guess);
		busy = false;
		if (!answer) return;
		tried = [...tried, { guess, ...answer }];
		draft = "";
		if (answer.exact < CIPHER.LENGTH) feedback("tap");
	}
	function onkeydown(event: KeyboardEvent) {
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const symbol = event.key.toUpperCase();
		const digit = SYMBOLS[Number(event.key) - 1];
		if (SYMBOLS.includes(symbol)) press(symbol);
		else if (digit) press(digit);
		else if (event.key === "Backspace") erase();
		else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) void send();
	}
</script>

<svelte:window {onkeydown} />

<div class="mx-auto w-full max-w-sm space-y-3">
	<ol class="space-y-1.5" aria-label="Tries">
		{#each { length: CIPHER.TRIES } as _, row (row)}
			{const line = $derived(tried[row])}
			{const current = $derived(row === tried.length)}
			<li
				class="flex items-center gap-2 rounded-sm border px-2 py-1.5 {current
					? 'border-primary/50 bg-primary/8'
					: 'border-line/10 bg-surface-2/50'}"
			>
				<span class="data w-4 text-center text-[11px] text-fg-faint">{row + 1}</span>
				{#each { length: CIPHER.LENGTH } as _, i (i)}
					{const symbol = $derived(line?.guess[i] ?? (current ? draft[i] : undefined))}
					<span
						class="grid size-9 place-items-center rounded-sm border border-line/20 bg-surface-0 text-lg {symbol
							? TINT[symbol]
							: ''}"
					>
						{#if symbol}<span
								in:fly={{ y: prefersReducedMotion.current ? 0 : -8, duration: prefersReducedMotion.current ? 0 : 120 }}
								aria-label={symbol}>{GLYPH[symbol]}</span
							>{/if}
					</span>
				{/each}
				<span
					class="ml-auto grid grid-cols-2 gap-1"
					aria-label={line ? `${line.exact} in place, ${line.near} elsewhere` : undefined}
				>
					{#each { length: CIPHER.LENGTH } as _, i (i)}
						<span
							class="size-2.5 rounded-full border transition-colors duration-300 {line && i < line.exact
								? 'border-positive bg-positive'
								: line && i < line.exact + line.near
									? 'border-primary bg-transparent'
									: 'border-line/20'}"
							style:transition-delay="{i * 90}ms"
						></span>
					{/each}
				</span>
			</li>
		{/each}
	</ol>
	<p class="flex items-center justify-center gap-4 text-[11px] text-fg-muted">
		<span class="flex items-center gap-1"><span class="size-2.5 rounded-full bg-positive"></span> in place</span>
		<span class="flex items-center gap-1">
			<span class="size-2.5 rounded-full border border-primary"></span> right symbol, wrong place
		</span>
	</p>
	<div class="grid grid-cols-6 gap-1.5">
		{#each SYMBOLS as symbol (symbol)}
			<button
				type="button"
				class="press-spring grid h-12 place-items-center rounded-sm border border-line/25 bg-surface-7 text-xl hover:border-primary/60 {TINT[
					symbol
				]}"
				onclick={() => press(symbol)}
				aria-label="Symbol {symbol}"
			>
				{GLYPH[symbol]}
			</button>
		{/each}
	</div>
	<div class="flex gap-2">
		<button
			type="button"
			class="press-spring grid h-12 w-14 place-items-center rounded-sm border border-line/25 text-fg-soft hover:bg-surface-7"
			onclick={erase}
			aria-label="Erase the last symbol"
		>
			<FluentBackspace class="size-5" />
		</button>
		<button
			type="button"
			class="press-spring h-12 flex-1 rounded-sm bg-primary text-sm font-bold text-primary-content disabled:opacity-40"
			disabled={draft.length < CIPHER.LENGTH || busy}
			onclick={send}
		>
			Try this key
		</button>
	</div>
</div>

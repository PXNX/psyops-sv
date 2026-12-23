<!-- The word drill: a definition is read out, pick its term. One slip ends the
     run; the longest run is kept on this device. -->
<script lang="ts">
	import { onMount, untrack } from "svelte";
	import FluentCheckmark from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss from "~icons/fluent/dismiss-20-filled";
	import FluentFire from "~icons/fluent/fire-16-filled";
	import IconButton from "#lib/component/ui/IconButton.svelte";
	import { drawGlossaryQuestion, type GlossaryEntry, type GlossaryQuestion } from "#lib/config/glossary.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { feedback } from "#lib/utils/feedback.js";

	const { entries, onclose }: { entries: readonly GlossaryEntry[]; onclose: () => void } = $props();

	const BEST_KEY = "psyops:word-drill-best";
	/** Terms are not asked again until this many others have come up. */
	const MEMORY = 12;

	let asked: string[] = [];
	let question = $state.raw<GlossaryQuestion | null>(null);
	let picked = $state<string | null>(null);
	let run = $state(0);
	let best = $state(0);
	let root: HTMLElement;
	let nextButton = $state<HTMLButtonElement>();
	let timer: ReturnType<typeof setTimeout> | undefined;

	const right = $derived(picked !== null && picked === question?.id);
	const answer = $derived(question?.options.find((option) => option.id === question!.id));

	function next() {
		clearTimeout(timer);
		if (picked !== null && !right) run = 0;
		picked = null;
		question = drawGlossaryQuestion(entries, Math.random, asked);
		if (question) asked = [question.id, ...asked].slice(0, Math.min(MEMORY, entries.length - 1));
	}

	// Changing the areas above changes what is asked, but keeps the run.
	$effect(() => {
		void entries.length;
		void entries[0]?.id;
		untrack(next);
	});

	onMount(() => {
		best = Number(localStorage.getItem(BEST_KEY)) || 0;
		root.scrollIntoView({ block: "nearest" });
		return () => clearTimeout(timer);
	});

	function pick(id: string) {
		if (!question || picked !== null) return;
		picked = id;
		if (id !== question.id) {
			feedback("error");
			setTimeout(() => nextButton?.focus());
			return;
		}
		run += 1;
		feedback("success");
		if (run > best) {
			best = run;
			localStorage.setItem(BEST_KEY, String(best));
			if (best % 5 === 0) celebrate(root);
		}
		timer = setTimeout(next, 900);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		if ((event.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable]")) return;
		const option = question?.options[Number(event.key) - 1];
		if (option) pick(option.id);
	}
</script>

<svelte:window {onkeydown} />

<section bind:this={root} class="paper animate-rise-in relative rounded-sm p-4 sm:p-6" aria-label="Word drill">
	<div class="flex items-center gap-4 border-b border-line/25 pb-2">
		<h2 class="font-mono text-[10px] tracking-[0.26em] text-fg-muted uppercase">Word drill</h2>
		<p class="ml-auto flex items-center gap-1 text-sm text-fg" aria-live="polite">
			<FluentFire class={["size-4", run > 0 ? "text-warning" : "text-fg-faint"]} aria-hidden="true" />
			{#key run}<span class={["data font-bold", { "animate-pop-in": run > 0 }]}>{run}</span>{/key}
			<span class="text-xs text-fg-muted">in a row · best {best}</span>
		</p>
		<IconButton icon={FluentDismiss} label="Close the word drill" size="sm" onclick={onclose} />
	</div>

	{#if question}
		<p class="mt-4 min-h-24 font-serif text-lg leading-relaxed text-fg sm:text-xl">{question.clue}</p>
		<div class="mt-4 grid gap-2 sm:grid-cols-2">
			{#each question.options as option, i (`${question.id}-${option.id}`)}
				{const state = $derived(
					picked === null ? "open" : option.id === question!.id ? "right" : option.id === picked ? "wrong" : "off"
				)}
				<button
					type="button"
					class={["option press-spring", state]}
					disabled={picked !== null}
					onclick={() => pick(option.id)}
				>
					<span class="data text-xs text-fg-muted" aria-hidden="true">{i + 1}</span>
					<span class="min-w-0 flex-1 text-left">{option.term}</span>
					{#if state === "right"}<FluentCheckmark class="size-5" aria-hidden="true" />{/if}
					{#if state === "wrong"}<FluentDismiss class="size-5" aria-hidden="true" />{/if}
				</button>
			{/each}
		</div>
		<div class="mt-3 flex min-h-11 flex-wrap items-center gap-3 text-sm" aria-live="polite">
			{#if picked !== null && !right}
				<p class="text-fg-soft">
					It was <a class="link font-semibold" href="#{question.id}">{answer?.term}</a>.
				</p>
				<button
					bind:this={nextButton}
					type="button"
					class="press-spring ml-auto min-h-11 rounded-sm bg-primary px-5 text-sm font-semibold text-primary-content"
					onclick={next}
				>
					Start again
				</button>
			{:else if right}
				<p class="font-semibold text-positive-fg">Right.</p>
			{/if}
		</div>
	{:else}
		<p class="py-8 text-center text-sm text-fg-muted">Pick an area with at least four terms.</p>
	{/if}
</section>

<style>
	@reference "../../../../app.css";

	.option {
		@apply flex min-h-12 items-center gap-3 rounded-sm border border-line/30 px-4 text-sm font-semibold text-fg;
		transition:
			background-color 0.15s ease,
			border-color 0.15s ease,
			opacity 0.15s ease;
	}
	.option.open:hover {
		@apply border-line/70;
		background: color-mix(in oklab, var(--color-ink) 6%, transparent);
	}
	.option.right {
		@apply border-positive bg-positive/20;
	}
	.option.wrong {
		@apply border-hostile bg-hostile/20;
	}
	.option.off {
		opacity: 0.45;
	}
	@media (prefers-reduced-motion: no-preference) {
		.option.wrong {
			animation: refuse 0.32s ease;
		}
	}
	@keyframes refuse {
		25% {
			transform: translateX(-5px);
		}
		60% {
			transform: translateX(4px);
		}
	}
</style>

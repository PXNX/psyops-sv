<!-- Call how something will end. One call per player; how the others called it
     shows once yours is in, and the outcome settles it. -->
<script lang="ts">
	import FluentTargetArrow from "~icons/fluent/target-arrow-20-filled";
	import type { ForecastView } from "#lib/config/index.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { feedback } from "#lib/utils/feedback.js";

	interface Props {
		view: ForecastView;
		options: { id: string; label: string; color?: string }[];
		question?: string;
		class?: string;
	}
	const { view, options, question = "Call it", class: className = "" }: Props = $props();

	let answered = $state.raw<ForecastView | null>(null);
	let sending = $state<string | null>(null);
	let root = $state<HTMLElement>();
	// A fresh load wins once it knows about the call too.
	const current = $derived(view.mine || answered?.subject !== view.subject ? view : answered);
	const shown = $derived(current.calls !== null);
	const share = (id: string) => (current.total ? ((current.calls?.[id] ?? 0) / current.total) * 100 : 0);
	const right = $derived(current.outcome !== null && current.mine === current.outcome);

	async function call(pick: string) {
		sending = pick;
		try {
			const res = await fetch("/api/forecast", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ subject: view.subject, pick })
			});
			const answer = await res.json().catch(() => null);
			if (!res.ok) {
				feedback("error");
				toast.error(answer?.error ?? "Your call didn't go through. Try again.");
				return;
			}
			answered = answer;
			celebrate(root);
		} catch {
			toast.error("No connection. Try again in a moment.");
		} finally {
			sending = null;
		}
	}
</script>

{#if current.open || current.total > 0}
	<div bind:this={root} class={["space-y-2", className]} role="group" aria-label={question}>
		<p class="flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
			<FluentTargetArrow class="size-4 shrink-0 text-primary-fg" aria-hidden="true" />
			<span class="font-semibold text-fg">{question}</span>
			<span class="ml-auto">
				{#if current.outcome !== null && current.mine}
					<span class={right ? "font-semibold text-positive-fg" : ""}>{right ? "You called it" : "Not this time"}</span>
				{:else if current.total > 0}
					{current.total} {current.total === 1 ? "call" : "calls"} so far
				{:else}
					Be the first to call it
				{/if}
			</span>
		</p>
		<div
			class="grid gap-1.5 {options.length === 2
				? 'grid-cols-2'
				: options.length === 3
					? 'sm:grid-cols-3'
					: 'sm:grid-cols-2'}"
		>
			{#each options as option (option.id)}
				{const mine = $derived(current.mine === option.id)}
				<button
					type="button"
					class="press-spring relative min-h-11 overflow-hidden rounded-sm border px-3 py-2 text-left text-sm disabled:cursor-default {mine
						? 'border-primary bg-primary/10'
						: 'border-line/25 bg-surface-2/50 enabled:hover:border-primary/60'}"
					disabled={!current.open || current.mine !== null || sending !== null}
					aria-pressed={mine}
					onclick={() => call(option.id)}
				>
					{#if shown}
						<span
							class="absolute inset-y-0 left-0 w-full origin-left bg-primary/15 transition-transform duration-700 ease-out motion-reduce:transition-none"
							style:transform="scaleX({share(option.id) / 100})"
							aria-hidden="true"
						></span>
					{/if}
					<span class="relative flex items-center gap-2">
						{#if option.color}
							<span class="size-2.5 shrink-0 rounded-full" style:background={option.color} aria-hidden="true"></span>
						{/if}
						<span class="min-w-0 truncate font-medium text-fg">{option.label}</span>
						<span class="ml-auto flex shrink-0 items-center gap-1.5">
							{#if current.outcome === option.id}<span class="text-xs font-semibold text-positive-fg">Happened</span
								>{/if}
							{#if shown}<span class="data text-xs text-fg-soft">{Math.round(share(option.id))}%</span>{/if}
							{#if sending === option.id}<span class="loading loading-ring loading-xs"></span>{/if}
						</span>
					</span>
				</button>
			{/each}
		</div>
	</div>
{/if}

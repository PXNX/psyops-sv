<!-- Header for the About subpages and the changelog: an official-notice
     masthead over the tabbed document set. -->
<script lang="ts">
	import type { Snippet } from "svelte";
	import AboutNav from "./AboutNav.svelte";

	interface Props {
		title: string;
		description?: string;
		/** Small line under the summary, e.g. "Last updated December 2026". */
		meta?: string;
		actions?: Snippet;
	}

	let { title, description, meta, actions }: Props = $props();
</script>

<header class="space-y-5">
	<AboutNav />
	<div class="border-y-[3px] border-double border-line/30 py-4">
		<div class="flex flex-wrap items-start justify-between gap-5">
			<div class="min-w-0">
				<p class="font-mono text-[10px] tracking-[0.3em] text-fg-faint uppercase">Official notice · PsyOps</p>
				<h1 class="mt-1.5 font-serif text-3xl leading-tight text-heading md:text-4xl">{title}</h1>
				{#if description}
					<p class="mt-2 max-w-2xl text-sm leading-relaxed text-fg-soft md:text-base">{description}</p>
				{/if}
				{#if meta}
					<p class="mt-2 font-mono text-[11px] tracking-[0.16em] text-fg-muted uppercase">{meta}</p>
				{/if}
				{#if actions}
					<div class="mt-4 flex flex-wrap items-center gap-2">{@render actions()}</div>
				{/if}
			</div>
			<div class="hidden shrink-0 sm:block" aria-hidden="true">
				<div class="grid size-24 place-items-center rounded-full border-[3px] border-double border-line/35">
					<div class="grid size-[4.55rem] place-items-center rounded-full border border-line/20 text-center">
						<div>
							<div class="font-serif text-xl leading-none text-heading">
								P<span class="text-[0.65em]">S</span>Y
							</div>
							<div class="mt-1 font-mono text-[7px] tracking-[0.18em] text-fg-faint uppercase">Official</div>
							<div class="font-mono text-[7px] tracking-[0.18em] text-fg-faint uppercase">Notice</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
</header>

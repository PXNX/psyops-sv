<!-- Header for the About subpages and the changelog: the shared page strip,
     then a plain title, summary and optional meta line. -->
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

<header class="space-y-6">
	<AboutNav />
	<div>
		<h1 class="font-serif text-3xl leading-tight text-heading md:text-4xl">{title}</h1>
		{#if description}
			<p class="mt-2 max-w-2xl text-sm leading-relaxed text-fg-soft md:text-base">{description}</p>
		{/if}
		{#if meta}
			<p class="mt-2 text-xs text-fg-muted">{meta}</p>
		{/if}
		{#if actions}
			<div class="mt-4 flex flex-wrap items-center gap-2">{@render actions()}</div>
		{/if}
	</div>
</header>

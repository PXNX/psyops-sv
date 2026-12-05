<script lang="ts">
	import Seo from "#lib/component/Seo.svelte";
	import { Badge } from "#lib/component/ui/index.js";
	import FluentLink20Regular from "~icons/fluent/link-20-regular";
	import FluentCheckmark20Regular from "~icons/fluent/checkmark-20-regular";

	const { data } = $props();
	const Content = $derived(data.component);
	let copied = $state(false);

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(location.href);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {}
	}
</script>

<Seo
	title="{data.meta.title} · PsyOps Docs"
	description={data.meta.description || `Guide to ${data.meta.title} in PsyOps.`}
	type="article"
/>

<header class="not-prose mb-8 pb-6 border-b border-line/15">
	<div class="flex flex-wrap items-center gap-2 mb-3">
		{#if data.meta.category}
			<Badge tone="neutral" size="sm">{data.meta.category}</Badge>
		{/if}
		<span class="text-[11px] text-fg-muted">Guide {data.meta.order < 900 ? `#${data.meta.order}` : ''}</span>
		<button type="button" class="ml-auto inline-flex items-center gap-1.5 rounded-sm border border-line/20 bg-surface-3/40 px-2.5 py-1.5 text-[11px] text-fg-muted hover:text-fg hover:border-line/40 transition" onclick={copyLink}>
			{#if copied}
				<FluentCheckmark20Regular class="size-3.5 text-positive-fg" /> Copied
			{:else}
				<FluentLink20Regular class="size-3.5" /> Copy link
			{/if}
		</button>
	</div>
	<h1 class="font-serif text-3xl md:text-4xl text-heading leading-tight">{data.meta.title}</h1>
	{#if data.meta.description}
		<p class="mt-3 text-base text-fg-soft leading-relaxed max-w-3xl">{data.meta.description}</p>
	{/if}
</header>

<Content />

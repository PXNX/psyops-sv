<script lang="ts">
	import Seo from "#lib/component/Seo.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import FluentLink20Regular from "~icons/fluent/link-20-regular";
	import FluentCheckmark20Regular from "~icons/fluent/checkmark-20-regular";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentList20Filled from "~icons/fluent/list-20-filled";
	import FluentArrowLeft20Filled from "~icons/fluent/arrow-left-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";

	const { data } = $props();
	const Content = $derived(data.component);
	let copied = $state(false);

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(location.href);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			// Clipboard unavailable: leave the button in its idle state.
		}
	}
</script>

<Seo
	title="{data.meta.title} · PsyOps Docs"
	description={data.meta.description || `Guide to ${data.meta.title} in PsyOps.`}
	type="article"
/>

<header class="not-prose mb-6 border-b border-line/15 pb-5">
	<a
		href="/docs"
		class="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
	>
		<FluentArrowLeft20Filled class="size-3.5" /> All guides
	</a>
	<div class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
		{#if data.meta.category}
			<Badge tone="neutral" size="sm">{data.meta.category}</Badge>
		{/if}
		<span class="inline-flex items-center gap-1 text-[11px] text-fg-muted">
			<FluentClock20Filled class="size-3" />
			{data.stats.minutes} min read
		</span>
		<span class="text-fg-faint" aria-hidden="true">·</span>
		<span class="inline-flex items-center gap-1 text-[11px] text-fg-muted">
			<FluentList20Filled class="size-3" />
			{data.stats.sections} sections
		</span>
		<span class="ml-auto">
			<Button
				variant="secondary"
				size="xs"
				onclick={copyLink}
				icon={copied ? FluentCheckmark20Regular : FluentLink20Regular}
			>
				{copied ? "Copied" : "Copy link"}
			</Button>
			<span class="sr-only" aria-live="polite">{copied ? "Link copied to clipboard" : ""}</span>
		</span>
	</div>
	<h1 class="mt-3 font-serif text-3xl leading-tight text-heading md:text-4xl">{data.meta.title}</h1>
	{#if data.meta.description}
		<p class="mt-3 max-w-3xl text-base leading-relaxed text-fg-soft">{data.meta.description}</p>
	{/if}
</header>

<Content />

<footer
	class="not-prose mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/15 pt-4 text-xs text-fg-muted"
>
	<a href="/docs" class="text-primary-fg hover:text-primary-hover hover:underline">Back to all guides</a>
	<span aria-hidden="true" class="text-fg-faint">·</span>
	<span>Something unclear?</span>
	<a
		href="/about/support"
		class="inline-flex items-center gap-1 text-primary-fg hover:text-primary-hover hover:underline"
	>
		<FluentChat20Filled class="size-3" /> Ask support
	</a>
</footer>

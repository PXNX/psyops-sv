<!-- Consistent page header for every About subpage: breadcrumb, tinted icon,
     title, summary and optional meta badge, followed by the cross-page nav. -->
<script lang="ts">
	import type { Component, Snippet } from "svelte";
	import Badge from "../ui/Badge.svelte";
	import AboutNav from "./AboutNav.svelte";
	import { TONE_TILE, type AboutTone } from "./tone.js";

	interface Props {
		title: string;
		description: string;
		icon: Component;
		/** Breadcrumb tail, e.g. "Legal" or "Project". */
		section: string;
		/** Small badge under the summary, e.g. "Effective January 2025". */
		meta?: string;
		tone?: AboutTone;
		actions?: Snippet;
	}

	let { title, description, icon: Icon, section, meta, tone = "primary", actions }: Props = $props();
</script>

<header class="panel rounded-sm p-5 md:p-7">
	<nav aria-label="Breadcrumb" class="text-xs text-fg-muted">
		<a
			href="/about"
			class="rounded-sm hover:text-fg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
		>
			About
		</a>
		<span class="px-1.5 text-fg-faint" aria-hidden="true">/</span>
		<span aria-current="page">{section}</span>
	</nav>

	<div class="mt-4 flex items-start gap-4">
		<span class="flex size-12 shrink-0 items-center justify-center rounded-sm border {TONE_TILE[tone]}">
			<Icon class="size-6" />
		</span>
		<div class="min-w-0">
			<h1 class="font-serif text-3xl leading-tight text-heading md:text-4xl">{title}</h1>
			<p class="mt-2 max-w-2xl text-sm leading-relaxed text-fg-soft md:text-base">{description}</p>
			{#if meta}
				<div class="mt-3"><Badge tone="neutral" size="xs">{meta}</Badge></div>
			{/if}
		</div>
	</div>

	{#if actions}
		<div class="mt-5 flex flex-wrap items-center gap-2">{@render actions()}</div>
	{/if}

	<div class="mt-5 border-t border-line/15 pt-4">
		<AboutNav />
	</div>
</header>

<!-- About hub: a short, quiet index of the pages about the game itself --
     documentation, release notes, credits and the legal/help pages. -->
<script lang="ts">
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentCertificate20Filled from "~icons/fluent/certificate-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentBookOpen20Filled from "~icons/fluent/book-open-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import Seo from "#lib/component/Seo.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const links = $derived([
		{
			href: "/docs",
			title: "Documentation",
			description: `${data.docsCount} guides across ${data.docsCategories} categories: politics, economy, war, intel and daily life.`,
			icon: FluentBookOpen20Filled,
			tone: "text-friendly-fg"
		},
		{
			href: "/changelog",
			title: "Changelog",
			description: data.latest
				? `Latest: ${data.latest.version}${data.latest.title ? ` - ${data.latest.title}` : ""}`
				: "Every release, grouped by features and fixes.",
			icon: FluentHistory20Filled,
			tone: "text-primary-fg"
		},
		{
			href: "/about/licenses",
			title: "Licenses & credits",
			description: `The ${data.licenses.length} open source packages and ${data.iconSets.length} icon sets PsyOps builds on.`,
			icon: FluentCertificate20Filled,
			tone: "text-positive-fg"
		},
		{
			href: "/about/support",
			title: "Support",
			description: "Report a bug, ask a question or reach the team.",
			icon: FluentChat20Filled,
			tone: "text-politics-fg"
		}
	]);
</script>

<Seo
	title="About · PsyOps"
	description="PsyOps is a global political simulation: build a state, command its forces, shape public opinion and write the story everyone else reads."
/>

<PageContainer maxWidth="3xl" class="py-12">
	<div class="animate-soft-in space-y-8">
		<header class="flex items-center gap-4">
			<img loading="lazy" decoding="async" alt="PsyOps logo" class="size-14 shrink-0" src="/logo.svg" />
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<h1 class="font-serif text-3xl text-heading">PsyOps</h1>
					<Badge tone="amber" size="xs">v{data.version}</Badge>
				</div>
				<p class="mt-1 max-w-xl text-sm leading-relaxed text-fg-soft">
					A global political simulation: build a state, command its forces and shape public opinion.
				</p>
			</div>
		</header>

		<div class="flex flex-wrap gap-2">
			<Button href="/docs" iconRight={FluentArrowRight20Filled}>Read the docs</Button>
			<Button href="/changelog" variant="secondary">Changelog</Button>
		</div>

		<nav class="panel divide-y divide-line/10 overflow-hidden rounded-sm" aria-label="About PsyOps">
			{#each links as link (link.href)}
				<a href={link.href} class="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-5">
					<link.icon class="size-5 shrink-0 {link.tone}" />
					<span class="min-w-0 flex-1">
						<span class="block text-sm font-medium text-heading transition-colors group-hover:text-primary-hover">
							{link.title}
						</span>
						<span class="mt-0.5 block text-xs leading-relaxed text-fg-muted">{link.description}</span>
					</span>
					<FluentChevronRight20Filled
						class="size-3.5 shrink-0 text-fg-faint transition-colors group-hover:text-primary-hover"
					/>
				</a>
			{/each}
		</nav>

		<footer class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line/20 pt-5 text-xs text-fg-muted">
			<a href="/about/terms" class="hover:text-primary-hover hover:underline">Terms</a>
			<a href="/about/privacy" class="hover:text-primary-hover hover:underline">Privacy</a>
			<a href="/about/support" class="hover:text-primary-hover hover:underline">Support</a>
			<span class="ml-auto">Made for players who like their politics with a little intrigue.</span>
		</footer>
	</div>
</PageContainer>

<!-- About hub: the landing page for everything around the game itself --
     guides, release notes, credits and the legal/help pages. -->
<script lang="ts">
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentCertificate20Filled from "~icons/fluent/certificate-20-filled";
	import FluentImage20Filled from "~icons/fluent/image-20-filled";
	import FluentDocumentText20Filled from "~icons/fluent/document-text-20-filled";
	import FluentPersonShield24Regular from "~icons/fluent/person-shield-24-regular";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentBookOpen20Filled from "~icons/fluent/book-open-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import Seo from "#lib/component/Seo.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const iconCount = $derived(data.iconSets.reduce((sum, set) => sum + (set.total ?? 0), 0));

	const stats = $derived([
		{ value: data.docsCount, label: "Guides" },
		{ value: data.docsCategories, label: "Categories" },
		{ value: data.licenses.length, label: "Open source packages" },
		{ value: data.iconSets.length, label: "Icon sets" }
	]);

	const featured = $derived([
		{
			href: "/docs",
			title: "Documentation",
			description:
				"Guides for every system: politics, economy, war, intel and daily life. Search a mechanic or start with the intro.",
			meta: `${data.docsCount} guides · ${data.docsCategories} categories`,
			icon: FluentBookOpen20Filled,
			accent: "border-friendly/30 bg-friendly-bg/18 text-friendly-fg",
			cta: "Browse the docs"
		},
		{
			href: "/changelog",
			title: "Changelog",
			description: data.latest
				? `Latest release ${data.latest.version}${data.latest.title ? `: ${data.latest.title}` : ""}.`
				: "Every release, grouped by features and fixes.",
			meta: data.latest ? `${data.latest.total} changes in the latest entry` : "Release history",
			icon: FluentHistory20Filled,
			accent: "border-primary/30 bg-primary/12 text-primary-fg",
			cta: "See what changed"
		}
	]);

	const project = $derived([
		{
			href: "/about/licenses",
			title: "Licenses",
			description: `The ${data.licenses.length} open source packages PsyOps builds on.`,
			meta: "Credits",
			icon: FluentCertificate20Filled,
			accent: "border-positive/30 bg-positive-bg/18 text-positive-fg"
		},
		{
			href: "/about/licenses#icons",
			title: "Icons & assets",
			description: `${data.iconSets.length} icon sets${iconCount ? `, ${iconCount.toLocaleString()} icons` : ""} and the people who drew them.`,
			meta: "Design",
			icon: FluentImage20Filled,
			accent: "border-primary/30 bg-primary/12 text-primary-fg"
		}
	]);

	const legal = [
		{
			href: "/about/terms",
			title: "Terms of Service",
			description: "The rules for playing here.",
			icon: FluentDocumentText20Filled,
			accent: "border-politics/30 bg-politics-bg/15 text-politics-fg"
		},
		{
			href: "/about/privacy",
			title: "Privacy Policy",
			description: "What we store and your data rights.",
			icon: FluentPersonShield24Regular,
			accent: "border-friendly/30 bg-friendly-bg/18 text-friendly-fg"
		},
		{
			href: "/about/support",
			title: "Support",
			description: "Contact us or report a bug.",
			icon: FluentChat20Filled,
			accent: "border-positive/30 bg-positive-bg/18 text-positive-fg"
		}
	];
</script>

<Seo
	title="About · PsyOps"
	description="PsyOps is a global political simulation: build a state, command its forces, shape public opinion and write the story everyone else reads."
/>

<PageContainer maxWidth="5xl" class="py-12">
	<div class="animate-soft-in space-y-10">
		<header class="panel rounded-sm p-6 md:p-8">
			<div class="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
				<div class="flex items-center gap-4 md:gap-5">
					<div class="panel-muted flex size-20 shrink-0 items-center justify-center md:size-24">
						<img loading="lazy" decoding="async" alt="PsyOps logo" class="size-16 md:size-20" src="/logo.svg" />
					</div>
					<div class="min-w-0">
						<div class="flex flex-wrap items-center gap-2">
							<h1 class="font-serif text-4xl text-heading">PsyOps</h1>
							<Badge tone="amber" size="xs">v{data.version}</Badge>
						</div>
						<p class="mt-2 max-w-xl text-sm leading-relaxed text-fg-soft">
							A global political simulation: build a state, command its forces, shape public opinion and write the story
							everyone else reads.
						</p>
					</div>
				</div>
				<div class="flex flex-wrap gap-2 md:shrink-0">
					<Button href="/docs" iconRight={FluentArrowRight20Filled}>Read the docs</Button>
					<Button href="/changelog" variant="secondary">Changelog</Button>
				</div>
			</div>

			<dl class="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
				{#each stats as stat, i (stat.label)}
					<div class="panel-muted animate-rise-in rounded-sm p-3" style="--rise-delay: {i * 45}ms">
						<dt class="text-[10px] uppercase tracking-wide text-fg-muted">{stat.label}</dt>
						<dd class="mt-0.5 text-2xl font-bold tabular-nums text-heading">{stat.value.toLocaleString()}</dd>
					</div>
				{/each}
			</dl>
		</header>

		<section aria-labelledby="start-heading">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2 id="start-heading" class="section-title">Start here</h2>
					<p class="mt-1 text-sm text-fg-muted">Learn the game, then check what changed.</p>
				</div>
				<a href="/docs/intro" class="text-xs text-primary-fg hover:text-primary-hover hover:underline">
					New player? Read the intro
				</a>
			</div>
			<div class="mt-4 grid gap-3 md:grid-cols-2">
				{#each featured as card, i (card.href)}
					<a
						href={card.href}
						class="panel-interactive soft-lift animate-rise-in group flex flex-col rounded-sm p-5 no-underline"
						style="--rise-delay: {i * 60}ms"
					>
						<div class="flex items-start justify-between gap-3">
							<span class="flex size-11 shrink-0 items-center justify-center rounded-sm border {card.accent}">
								<card.icon class="size-5" />
							</span>
							<FluentChevronRight20Filled
								class="mt-1 size-4 shrink-0 text-fg-faint transition-transform group-hover:translate-x-0.5 group-hover:text-primary-hover"
							/>
						</div>
						<h3 class="mt-4 font-serif text-xl text-heading group-hover:text-primary-hover">{card.title}</h3>
						<p class="mt-1.5 flex-1 text-sm leading-relaxed text-fg-muted">{card.description}</p>
						<div class="mt-4 flex flex-wrap items-center gap-2 border-t border-line/10 pt-3">
							<Badge tone="neutral" size="xs">{card.meta}</Badge>
							<span class="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary-fg">
								{card.cta}
								<FluentChevronRight20Filled class="size-3" />
							</span>
						</div>
					</a>
				{/each}
			</div>
		</section>

		{#if data.latest}
			<section aria-labelledby="latest-heading">
				<h2 id="latest-heading" class="section-title">Latest release</h2>
				<div class="panel animate-rise-in mt-3 rounded-sm p-5">
					<div class="flex flex-wrap items-center gap-2">
						<Badge tone="amber" size="xs">{data.latest.version}</Badge>
						{#if data.latest.title}<span class="text-sm font-medium text-fg">{data.latest.title}</span>{/if}
						<a href="/changelog" class="ml-auto text-xs text-primary-fg hover:text-primary-hover hover:underline">
							All releases
						</a>
					</div>
					<ul class="mt-3 space-y-1.5">
						{#each data.latest.items as item}
							<li class="flex gap-2 text-sm leading-relaxed text-fg-soft">
								<span class="mt-2 size-1 shrink-0 rounded-full bg-fg-faint"></span>
								<span>{item}</span>
							</li>
						{/each}
					</ul>
					{#if data.latest.total > data.latest.items.length}
						<p class="mt-3 text-xs text-fg-muted">
							+{data.latest.total - data.latest.items.length} more in this release
						</p>
					{/if}
				</div>
			</section>
		{/if}

		<div class="grid gap-8 md:grid-cols-2">
			<section aria-labelledby="project-heading">
				<h2 id="project-heading" class="section-title">The project</h2>
				<p class="mt-1 text-sm text-fg-muted">Credits and the things PsyOps is built from.</p>
				<div class="mt-4 space-y-3">
					{#each project as card, i (card.href)}
						<a
							href={card.href}
							class="panel-interactive soft-lift animate-rise-in group flex items-start gap-3 rounded-sm p-4 no-underline"
							style="--rise-delay: {i * 50}ms"
						>
							<span class="flex size-10 shrink-0 items-center justify-center rounded-sm border {card.accent}">
								<card.icon class="size-5" />
							</span>
							<span class="min-w-0 flex-1">
								<span class="flex flex-wrap items-center gap-2">
									<span class="text-sm font-semibold text-heading group-hover:text-primary-hover">{card.title}</span>
									<Badge tone="neutral" size="xs">{card.meta}</Badge>
								</span>
								<span class="mt-1 block text-xs leading-relaxed text-fg-muted">{card.description}</span>
							</span>
							<FluentChevronRight20Filled class="mt-2 size-4 shrink-0 text-fg-faint group-hover:text-primary-hover" />
						</a>
					{/each}
				</div>
			</section>

			<section aria-labelledby="legal-heading">
				<h2 id="legal-heading" class="section-title">Legal & help</h2>
				<p class="mt-1 text-sm text-fg-muted">The rules, your data and a way to reach us.</p>
				<div class="mt-4 space-y-3">
					{#each legal as card, i (card.href)}
						<a
							href={card.href}
							class="panel-interactive soft-lift animate-rise-in group flex items-start gap-3 rounded-sm p-4 no-underline"
							style="--rise-delay: {i * 50}ms"
						>
							<span class="flex size-10 shrink-0 items-center justify-center rounded-sm border {card.accent}">
								<card.icon class="size-5" />
							</span>
							<span class="min-w-0 flex-1">
								<span class="block text-sm font-semibold text-heading group-hover:text-primary-hover">
									{card.title}
								</span>
								<span class="mt-1 block text-xs leading-relaxed text-fg-muted">{card.description}</span>
							</span>
							<FluentChevronRight20Filled class="mt-2 size-4 shrink-0 text-fg-faint group-hover:text-primary-hover" />
						</a>
					{/each}
				</div>
			</section>
		</div>

		<footer class="border-t border-line/20 pt-5 text-xs leading-relaxed text-fg-muted">
			PsyOps is an open project built with
			<a href="/about/licenses" class="text-primary-fg hover:text-primary-hover hover:underline">
				{data.licenses.length} open source packages
			</a>. Made for players who like their politics with a little intrigue.
		</footer>
	</div>
</PageContainer>

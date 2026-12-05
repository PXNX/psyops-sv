<script lang="ts">
	import { groupedDocs } from "#lib/docs/index.js";
	import { Badge } from "#lib/component/ui/index.js";
	import FluentRocket20Filled from "~icons/fluent/rocket-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import FluentBookOpen20Filled from "~icons/fluent/book-open-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import TutorialArt from "#lib/component/docs/TutorialArt.svelte";
	import DocArt from "#lib/component/docs/DocArt.svelte";
	import Seo from "#lib/component/Seo.svelte";
	import type { TutorialArtKind } from "#lib/component/docs/art.js";

	const { data } = $props();
	const groups = $derived(groupedDocs(data.docs));
	let query = $state("");
	let activeCategory = $state<string | "all">("all");

	const q = $derived(query.trim().toLowerCase());
	const categories = $derived(["all", ...groups.map((g) => g.category)]);
	const filteredGroups = $derived(
		groups
			.filter((g) => activeCategory === "all" || g.category === activeCategory)
			.map((g) => ({
				...g,
				items: g.items.filter((d) => !q || `${d.title} ${d.description ?? ""}`.toLowerCase().includes(q))
			}))
			.filter((g) => g.items.length > 0)
	);
	const matchCount = $derived(filteredGroups.reduce((s, g) => s + g.items.length, 0));

	const launches: { href: string; title: string; text: string; art: TutorialArtKind; tag: string }[] = [
		{ href: "/training?view=navy&tutorial=navy", title: "Flotten-Tutorial", text: "Hafen, Dock, Schiffe, Minen und Seeaufklärung interaktiv üben.", art: "naval", tag: "Navy" },
		{ href: "/training?view=aviation&tutorial=air", title: "Luftwaffen-Tutorial", text: "Geschwader auswählen und Einsätze beauftragen.", art: "squadron", tag: "Air" },
		{ href: "/map?tutorial=map", title: "Karten-Tutorial", text: "See-, Land- und Luftraum-Modus, Hex-Auswahl und Kartenhistorie.", art: "history", tag: "Map" }
	];

	const tile = (category: string) =>
		category.startsWith("Conflict") || category.startsWith("Konflikt")
			? "border-error/30 bg-error/18 text-error"
			: category.startsWith("Politics") || category.startsWith("Politik")
				? "border-politics/30 bg-politics-bg/15 text-politics-fg"
				: category.startsWith("Everyday") || category.startsWith("Wirtschaft")
					? "border-positive/30 bg-positive-bg/18 text-positive-fg"
					: category.startsWith("Getting")
						? "border-primary/30 bg-primary/12 text-primary-fg"
						: "border-friendly/30 bg-friendly-bg/18 text-friendly-fg";
</script>

<Seo
	title="Documentation · PsyOps"
	description="Guides, mechanics and interactive tutorials for PsyOps. Learn how to run a state, command the military, trade and shape public opinion."
/>

<div class="animate-soft-in space-y-8">
	<section class="not-prose overflow-hidden rounded-sm border border-line/20 bg-gradient-to-br from-surface-2/90 via-surface-1/80 to-primary/5 p-6 md:p-8">
		<div class="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
			<div>
				<div class="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-primary-fg">
					<FluentBookOpen20Filled class="size-4" /> PsyOps Knowledge Base
				</div>
				<h1 class="mt-4 font-serif text-3xl md:text-4xl text-heading leading-tight">Learn the game. Command with intent.</h1>
				<p class="mt-3 max-w-2xl text-sm md:text-base text-fg-soft leading-relaxed">
					Guides for every system — politics, economy, war, intel, and daily life. Use search to jump straight to a mechanic, or start an interactive tutorial.
				</p>
				<div class="mt-5 flex flex-wrap items-center gap-3">
					<a href="/docs/intro" class="inline-flex items-center gap-2 rounded-sm border border-primary/35 bg-primary/15 px-4 py-2 text-sm font-medium text-primary-fg hover:bg-primary/25 transition">
						Start with the intro <FluentArrowRight20Filled class="size-4" />
					</a>
					<div class="text-xs text-fg-muted">{data.docs.length} guides · {groups.length} categories</div>
				</div>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<label class="flex items-center gap-2 rounded-sm border border-line/20 bg-surface-2/70 px-3 py-2.5 text-sm focus-within:border-primary/40">
					<FluentSearch20Regular class="size-4 text-fg-muted shrink-0" />
					<input bind:value={query} type="search" placeholder="Search guides, e.g. supply, elections, navy..." class="w-full bg-transparent text-sm text-fg placeholder:text-fg-faint outline-none" />
				</label>
				<div class="mt-3 flex flex-wrap gap-1.5">
					{#each categories as cat (cat)}
						<button
							type="button"
							class="rounded-full border px-2.5 py-1 text-[11px] transition {activeCategory === cat ? 'border-primary/40 bg-primary/15 text-primary-fg' : 'border-line/20 bg-surface-3/40 text-fg-muted hover:text-fg hover:border-line/40'}"
							onclick={() => (activeCategory = cat)}
						>{cat === 'all' ? 'All' : cat}</button>
					{/each}
				</div>
			</div>
		</div>
	</section>

	<div class="not-prose">
		<DocArt
			kind="levers"
			label="The four levers of power"
			caption="Every guide below teaches one way to apply pressure. The interactive tours show where the controls are."
		/>
	</div>

	<section>
		<div class="flex items-center justify-between gap-3">
			<h2 class="section-title">Interaktive Tutorials</h2>
			<span class="text-xs text-fg-muted">Learn by doing</span>
		</div>
		<div class="not-prose mt-3 grid gap-3 sm:grid-cols-3">
			{#each launches as launch, i}
				<a
					href={launch.href}
					class="panel-interactive soft-lift animate-rise-in group block rounded-sm p-4 no-underline"
					style={`--rise-delay: ${i * 60}ms`}
				>
					<div class="flex items-center justify-between gap-2">
						<span class="flex size-9 items-center justify-center rounded-sm border border-warning/30 bg-warning/12">
							<FluentRocket20Filled class="size-4 text-warning" />
						</span>
						<Badge tone="neutral" size="xs">{launch.tag}</Badge>
					</div>
					<div class="mt-3 overflow-hidden rounded-sm border border-line/15 bg-surface-0/60">
						<TutorialArt kind={launch.art} />
					</div>
					<h3 class="mt-3 text-sm font-semibold text-heading group-hover:text-primary-hover">{launch.title}</h3>
					<p class="mt-1 text-xs text-fg-muted leading-relaxed">{launch.text}</p>
					<div class="mt-3 inline-flex items-center gap-1 text-[11px] text-primary-fg/80 group-hover:text-primary-fg">Open tutorial <FluentChevronRight20Filled class="size-3.5" /></div>
				</a>
			{/each}
		</div>
	</section>

	<section>
		<div class="flex items-center justify-between gap-3">
			<h2 class="section-title">Guides</h2>
			<span class="text-xs text-fg-muted">{matchCount} shown</span>
		</div>
		{#if filteredGroups.length === 0}
			<div class="panel-muted rounded-sm p-6 mt-3 text-sm text-fg-muted">No guides match “{query}”. Try a different keyword or clear the filter.</div>
		{/if}
		{#each filteredGroups as group (group.category)}
			<div class="mt-6">
				<div class="flex items-center gap-2">
					<h3 class="text-sm font-semibold text-heading">{group.category}</h3>
					<span class="text-[11px] text-fg-muted">{group.items.length}</span>
				</div>
				<div class="not-prose mt-3 grid gap-3 sm:grid-cols-2">
					{#each group.items as doc, i (doc.slug)}
						<a
							href={`/docs/${doc.slug}`}
							class="panel-interactive soft-lift animate-rise-in group flex items-start gap-3 rounded-sm p-4 no-underline"
							style={`--rise-delay: ${Math.min(i * 30, 240)}ms`}
						>
							<span class="flex size-9 shrink-0 items-center justify-center rounded-sm border {tile(group.category)}">
								<FluentDocument20Filled class="size-4" />
							</span>
							<span class="min-w-0 flex-1">
								<span class="flex flex-wrap items-center gap-2">
									<span class="text-sm font-semibold text-heading group-hover:text-primary-hover">{doc.title}</span>
								</span>
								{#if doc.description}
									<span class="mt-1 block text-xs text-fg-muted leading-relaxed">{doc.description}</span>
								{/if}
							</span>
							<FluentChevronRight20Filled class="mt-2 size-4 shrink-0 text-fg-faint group-hover:text-primary-hover" />
						</a>
					{/each}
				</div>
			</div>
		{/each}
	</section>
</div>

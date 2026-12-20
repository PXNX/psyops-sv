<script lang="ts">
	import { groupedDocs } from "#lib/docs/index.js";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import FluentRocket20Filled from "~icons/fluent/rocket-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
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
	const categories = $derived(["all", ...groups.map((group) => group.category)]);
	const filteredGroups = $derived(
		groups
			.filter((group) => activeCategory === "all" || group.category === activeCategory)
			.map((group) => ({
				...group,
				items: group.items.filter(
					(doc) => !q || `${doc.title} ${doc.description ?? ""} ${doc.headings.join(" ")}`.toLowerCase().includes(q)
				)
			}))
			.filter((group) => group.items.length > 0)
	);
	const matchCount = $derived(filteredGroups.reduce((sum, group) => sum + group.items.length, 0));
	const hasFilter = $derived(Boolean(q) || activeCategory !== "all");

	function categoryCount(category: string) {
		if (category === "all") return data.docs.length;
		return groups.find((group) => group.category === category)?.items.length ?? 0;
	}

	function reset() {
		query = "";
		activeCategory = "all";
	}

	const launches: { href: string; title: string; text: string; art: TutorialArtKind; tag: string }[] = [
		{
			href: "/training?view=navy&tutorial=navy",
			title: "Fleet tutorial",
			text: "Harbour, dock, ships, mines and naval reconnaissance, hands on.",
			art: "naval",
			tag: "Navy"
		},
		{
			href: "/training?view=aviation&tutorial=air",
			title: "Air force tutorial",
			text: "Pick squadrons and task sorties.",
			art: "squadron",
			tag: "Air"
		},
		{
			href: "/map?tutorial=map",
			title: "Map tutorial",
			text: "Sea, land and air modes, hex selection and map history.",
			art: "history",
			tag: "Map"
		}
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
	<section class="panel rounded-sm p-6 md:p-8">
		<div class="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
			<div>
				<div
					class="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-primary-fg"
				>
					<FluentBookOpen20Filled class="size-4" /> PsyOps Knowledge Base
				</div>
				<h1 class="mt-4 font-serif text-3xl leading-tight text-heading md:text-4xl">
					Learn the game. Command with intent.
				</h1>
				<p class="mt-3 max-w-2xl text-sm leading-relaxed text-fg-soft md:text-base">
					Guides for every system: politics, economy, war, intel and daily life. Search for a mechanic, or start an
					interactive tutorial.
				</p>
				<div class="mt-5 flex flex-wrap items-center gap-3">
					<Button href="/docs/intro" iconRight={FluentArrowRight20Filled}>Start with the intro</Button>
					<div class="text-xs text-fg-muted">{data.docs.length} guides · {groups.length} categories</div>
				</div>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<div
					class="flex items-center gap-2 rounded-sm border border-line/20 bg-surface-2/70 px-3 py-2.5 text-sm focus-within:border-primary/40"
				>
					<FluentSearch20Regular class="size-4 shrink-0 text-fg-muted" />
					<input
						bind:value={query}
						type="search"
						placeholder="Search guides, e.g. supply, elections, navy..."
						aria-label="Search guides"
						class="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-faint"
						onkeydown={(event) => {
							if (event.key === "Escape") query = "";
						}}
					/>
					{#if query}
						<button
							type="button"
							class="text-fg-muted hover:text-fg"
							onclick={() => (query = "")}
							aria-label="Clear search"
						>
							<FluentDismiss20Regular class="size-4" />
						</button>
					{/if}
				</div>
				<div class="mt-3 flex flex-wrap gap-1.5">
					{#each categories as cat (cat)}
						<button
							type="button"
							aria-pressed={activeCategory === cat}
							class="rounded-full border px-2.5 py-1 text-[11px] transition {activeCategory === cat
								? 'border-primary/40 bg-primary/15 text-primary-fg'
								: 'border-line/20 bg-surface-3/40 text-fg-muted hover:border-line/40 hover:text-fg'}"
							onclick={() => (activeCategory = cat)}
						>
							{cat === "all" ? "All" : cat}
							<span class="ml-1 tabular-nums opacity-60">{categoryCount(cat)}</span>
						</button>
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

	<section aria-labelledby="tutorials-heading">
		<div class="flex items-center justify-between gap-3">
			<h2 id="tutorials-heading" class="section-title">Interactive tutorials</h2>
			<span class="text-xs text-fg-muted">Learn by doing</span>
		</div>
		<div class="not-prose mt-3 grid gap-3 sm:grid-cols-3">
			{#each launches as launch, i (launch.href)}
				<a
					href={launch.href}
					class="panel-interactive soft-lift animate-rise-in group block rounded-sm p-4 no-underline"
					style="--rise-delay: {i * 60}ms"
				>
					<div class="flex items-center justify-between gap-2">
						<span class="flex size-9 items-center justify-center rounded-sm border border-primary/30 bg-primary/12">
							<FluentRocket20Filled class="size-4 text-primary-fg" />
						</span>
						<Badge tone="neutral" size="xs">{launch.tag}</Badge>
					</div>
					<div class="mt-3 overflow-hidden rounded-sm border border-line/15 bg-surface-0/60">
						<TutorialArt kind={launch.art} />
					</div>
					<h3 class="mt-3 text-sm font-semibold text-heading group-hover:text-primary-hover">{launch.title}</h3>
					<p class="mt-1 text-xs leading-relaxed text-fg-muted">{launch.text}</p>
					<div class="mt-3 inline-flex items-center gap-1 text-[11px] text-primary-fg/80 group-hover:text-primary-fg">
						Open tutorial <FluentChevronRight20Filled class="size-3.5" />
					</div>
				</a>
			{/each}
		</div>
	</section>

	<section aria-labelledby="guides-heading">
		<div class="flex items-center justify-between gap-3">
			<h2 id="guides-heading" class="section-title">Guides</h2>
			<div class="flex items-center gap-3">
				<span class="text-xs tabular-nums text-fg-muted">{matchCount} shown</span>
				{#if hasFilter}
					<button type="button" class="text-xs text-primary-fg hover:underline" onclick={reset}>Reset</button>
				{/if}
			</div>
		</div>
		{#if filteredGroups.length === 0}
			<div class="panel-muted mt-3 flex flex-col items-start gap-3 rounded-sm p-6 text-sm text-fg-muted">
				<p>No guides match “{query}”. Try a different keyword or clear the category filter.</p>
				<Button variant="secondary" size="sm" onclick={reset} icon={FluentDismiss20Regular}>Clear filters</Button>
			</div>
		{/if}
		{#each filteredGroups as group (group.category)}
			<div class="mt-6">
				<div class="flex items-center gap-2">
					<h3 class="text-sm font-semibold text-heading">{group.category}</h3>
					<span class="text-[11px] tabular-nums text-fg-muted">{group.items.length}</span>
				</div>
				<div class="not-prose mt-3 grid gap-3 sm:grid-cols-2">
					{#each group.items as doc, i (doc.slug)}
						<a
							href={`/docs/${doc.slug}`}
							class="panel-interactive soft-lift animate-rise-in group flex items-start gap-3 rounded-sm p-4 no-underline"
							style="--rise-delay: {Math.min(i * 30, 240)}ms"
						>
							<span class="flex size-9 shrink-0 items-center justify-center rounded-sm border {tile(group.category)}">
								<FluentDocument20Filled class="size-4" />
							</span>
							<span class="min-w-0 flex-1">
								<span class="flex flex-wrap items-center gap-2">
									<span class="text-sm font-semibold text-heading group-hover:text-primary-hover">{doc.title}</span>
								</span>
								{#if doc.description}
									<span class="mt-1 block text-xs leading-relaxed text-fg-muted">{doc.description}</span>
								{/if}
							</span>
							<FluentChevronRight20Filled class="mt-2 size-4 shrink-0 text-fg-faint group-hover:text-primary-hover" />
						</a>
					{/each}
				</div>
			</div>
		{/each}
	</section>

	<footer class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/20 pt-5 text-xs text-fg-muted">
		<span>Looking for release notes?</span>
		<a href="/changelog" class="text-primary-fg hover:text-primary-hover hover:underline">Changelog</a>
		<span aria-hidden="true" class="text-fg-faint">·</span>
		<span>Need a human?</span>
		<a href="/settings/support" class="text-primary-fg hover:text-primary-hover hover:underline">Support</a>
	</footer>
</div>

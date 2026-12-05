<script lang="ts">
	import { page } from "$app/state";
	import { groupedDocs } from "#lib/docs/index.js";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentChevronLeft20Filled from "~icons/fluent/chevron-left-20-filled";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
	import FluentNavigation20Regular from "~icons/fluent/navigation-20-regular";
	import FluentHome20Regular from "~icons/fluent/home-20-regular";
	import DocToc from "#lib/component/docs/DocToc.svelte";

	const { data, children } = $props();
	let query = $state("");
	let mobileNavOpen = $state(false);

	const q = $derived(query.trim().toLowerCase());
	const groups = $derived(groupedDocs(data.docs));
	const filteredGroups = $derived(
		q
			? groups
					.map((g) => ({
						...g,
						items: g.items.filter((d) => `${d.title} ${d.description ?? ""} ${d.category ?? ""}`.toLowerCase().includes(q))
					}))
					.filter((g) => g.items.length > 0)
			: groups
	);
	const flat = $derived(data.docs);
	const current = $derived(flat.find((d) => `/docs/${d.slug}` === page.url.pathname) ?? null);
	const currentIndex = $derived(current ? flat.findIndex((d) => d.slug === current.slug) : -1);
	const previous = $derived(currentIndex > 0 ? flat[currentIndex - 1] : null);
	const next = $derived(currentIndex >= 0 && currentIndex < flat.length - 1 ? flat[currentIndex + 1] : null);
	const progress = $derived(flat.length > 0 && currentIndex >= 0 ? Math.round(((currentIndex + 1) / flat.length) * 100) : 0);

	$effect(() => {
		page.url.pathname; // close mobile nav on navigation
		mobileNavOpen = false;
	});
</script>

<div class="docs-shell">
	<div class="docs-top panel-muted border-b border-line/15">
		<div class="mx-auto flex w-full max-w-[92rem] items-center gap-3 px-4 py-3">
			<button type="button" class="md:hidden inline-flex items-center justify-center rounded-sm border border-line/20 bg-surface-3/60 p-2 text-fg-muted hover:text-fg" onclick={() => (mobileNavOpen = !mobileNavOpen)} aria-label="Toggle docs navigation" aria-expanded={mobileNavOpen}>
				<FluentNavigation20Regular class="size-5" />
			</button>
			<a href="/docs" class="flex items-center gap-2 min-w-0">
				<span class="flex size-8 shrink-0 items-center justify-center rounded-sm border border-friendly/30 bg-friendly-bg/18">
					<FluentDocument20Filled class="size-4 text-friendly-fg" />
				</span>
				<span class="font-serif text-lg text-heading truncate">PsyOps Docs</span>
			</a>
			{#if current}
				<span class="text-fg-faint hidden sm:inline">/</span>
				<span class="text-sm text-fg-muted truncate hidden sm:inline">{current.category ?? "Docs"}</span>
				<span class="text-fg-faint hidden sm:inline">/</span>
				<span class="text-sm text-fg truncate hidden sm:inline">{current.title}</span>
			{/if}
			<div class="ml-auto flex items-center gap-2">
				<a href="/" class="hidden sm:inline-flex items-center gap-1.5 rounded-sm border border-line/20 bg-surface-3/40 px-2.5 py-1.5 text-xs text-fg-muted hover:text-fg hover:border-line/40 transition">
					<FluentHome20Regular class="size-4" /> Game
				</a>
				{#if current}
					<span class="text-[11px] text-fg-muted tabular-nums hidden sm:inline">{currentIndex + 1}/{flat.length}</span>
				{/if}
			</div>
		</div>
		{#if current}
			<div class="h-0.5 bg-surface-4/60">
				<div class="h-full bg-primary/70 transition-[width] duration-300" style:width={`${progress}%`}></div>
			</div>
		{/if}
	</div>

	<div class="mx-auto grid w-full max-w-[92rem] gap-6 px-4 py-6 md:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_14rem]">
		<aside class="{mobileNavOpen ? 'block' : 'hidden'} md:block md:sticky md:top-4 self-start">
			<div class="panel rounded-sm p-3">
				<label class="flex items-center gap-2 rounded-sm border border-line/20 bg-surface-2/60 px-2.5 py-2 text-sm focus-within:border-primary/40">
					<FluentSearch20Regular class="size-4 text-fg-muted shrink-0" />
					<input bind:value={query} type="search" placeholder="Search docs..." class="w-full bg-transparent text-sm text-fg placeholder:text-fg-faint outline-none" />
					{#if query}
						<button type="button" class="text-fg-muted hover:text-fg" onclick={() => (query = "")} aria-label="Clear search"><FluentDismiss20Regular class="size-4" /></button>
					{/if}
				</label>

				<nav class="mt-3 flex flex-col gap-3 max-h-[calc(100vh-10rem)] overflow-auto pr-1">
					<a href="/docs" class="rounded-sm border-l-2 px-3 py-2 text-sm transition-colors {page.url.pathname === '/docs' ? 'border-primary bg-primary/12 text-primary-fg' : 'border-transparent text-fg-dim hover:bg-surface-9 hover:text-fg'}">
						All guides
					</a>
					{#each filteredGroups as group (group.category)}
						<div>
							<div class="section-title mb-1 px-2 text-[10px] uppercase tracking-[0.16em]">{group.category}</div>
							<div class="flex flex-col gap-0.5">
								{#each group.items as doc (doc.slug)}
									{@const active = page.url.pathname === `/docs/${doc.slug}`}
									<a
										href={`/docs/${doc.slug}`}
										class="rounded-sm border-l-2 px-3 py-2 text-sm transition-colors {active
											? 'border-primary bg-primary/12 text-primary-fg'
											: 'border-transparent text-fg-dim hover:bg-surface-9 hover:text-fg'}"
										aria-current={active ? "page" : undefined}
									>
										<div class="truncate">{doc.title}</div>
										{#if q && doc.description}
											<div class="mt-0.5 text-[11px] text-fg-muted line-clamp-1">{doc.description}</div>
										{/if}
									</a>
								{/each}
							</div>
						</div>
					{/each}
					{#if q && filteredGroups.length === 0}
						<div class="px-2 py-3 text-sm text-fg-muted">No docs match “{query}”.</div>
					{/if}
				</nav>
			</div>
		</aside>

		<main class="min-w-0 space-y-5">
			{#if current}
				<article
					data-doc-content
					class="panel prose prose-invert max-w-none rounded-sm p-5 md:p-7 prose-headings:font-serif prose-headings:text-heading prose-p:text-fg-soft prose-a:text-primary-fg hover:prose-a:text-primary-hover prose-li:text-fg-soft prose-strong:text-fg"
				>
					{@render children()}
				</article>
			{:else}
				<div data-doc-content class="min-w-0">
					{@render children()}
				</div>
			{/if}

			{#if previous || next}
				<nav class="grid gap-3 sm:grid-cols-2" aria-label="More documentation">
					{#if previous}
						<a class="panel-interactive soft-lift flex items-center gap-3 rounded-sm p-4" href="/docs/{previous.slug}">
							<FluentChevronLeft20Filled class="size-5 shrink-0 text-fg-muted" />
							<span class="min-w-0"><span class="block text-[10px] uppercase tracking-wide text-fg-muted">Previous</span><span class="block truncate text-sm font-medium text-fg">{previous.title}</span></span>
						</a>
					{:else}
						<div class="hidden sm:block"></div>
					{/if}
					{#if next}
						<a class="panel-interactive soft-lift flex items-center justify-end gap-3 rounded-sm p-4 text-right" href="/docs/{next.slug}">
							<span class="min-w-0"><span class="block text-[10px] uppercase tracking-wide text-fg-muted">Next</span><span class="block truncate text-sm font-medium text-fg">{next.title}</span></span>
							<FluentChevronRight20Filled class="size-5 shrink-0 text-fg-muted" />
						</a>
					{/if}
				</nav>
			{/if}
		</main>

		<aside class="hidden xl:block sticky top-4 self-start">
			<div class="panel rounded-sm p-4 space-y-4">
				{#if current}
					<div>
						<div class="section-title mb-2 text-[10px] uppercase tracking-[0.16em]">Current guide</div>
						<div class="text-sm font-medium text-heading">{current.title}</div>
						{#if current.description}
							<p class="mt-1 text-xs text-fg-muted leading-relaxed">{current.description}</p>
						{/if}
					</div>
					<div class="border-t border-line/10 pt-4">
						<DocToc />
					</div>
				{:else}
					<div>
						<div class="section-title mb-2 text-[10px] uppercase tracking-[0.16em]">Documentation</div>
						<p class="text-xs text-fg-muted leading-relaxed">Pick a guide to see its sections here.</p>
					</div>
				{/if}
			</div>
		</aside>
	</div>
</div>

<style>
	article :global(h2) {
		font-family: var(--font-serif);
		border-bottom: 1px solid color-mix(in oklab, var(--color-line) 25%, transparent);
		padding-bottom: 0.35rem;
		margin-top: 2rem;
		scroll-margin-top: 5rem;
	}
	article :global(h3) {
		font-family: var(--font-serif);
		margin-top: 1.4rem;
		scroll-margin-top: 5rem;
	}
	article :global(p), article :global(li) { line-height: 1.75; }
	article :global(code) {
		font-family: var(--font-mono);
		border-radius: 0.25rem;
		background: var(--color-surface-2);
		padding: 0.1rem 0.35rem;
		font-size: 0.85em;
	}
	article :global(pre) {
		background: color-mix(in oklab, var(--color-surface-0) 80%, black);
		border: 1px solid color-mix(in oklab, var(--color-line) 18%, transparent);
		border-radius: 0.25rem;
	}
	article :global(table) {
		width: 100%;
		font-size: 0.85rem;
		display: block;
		overflow-x: auto;
	}
	article :global(th),
	article :global(td) {
		border: 1px solid color-mix(in oklab, var(--color-line) 25%, transparent);
		padding: 0.45rem 0.65rem;
	}
	article :global(th) {
		background: color-mix(in oklab, var(--color-surface-3) 70%, transparent);
		color: var(--color-fg);
		text-align: left;
	}
	article :global(blockquote) {
		border-left: 2px solid color-mix(in oklab, var(--color-primary) 45%, transparent);
		padding-left: 0.9rem;
		font-style: italic;
		color: var(--color-fg-muted);
	}
	article :global(ul) { list-style: disc; padding-left: 1.25rem; }
	article :global(ol) { list-style: decimal; padding-left: 1.25rem; }
	article :global(hr) { border-color: color-mix(in oklab, var(--color-line) 20%, transparent); margin: 1.5rem 0; }
</style>

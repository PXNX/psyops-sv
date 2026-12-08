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
	import { searchDocs } from "#lib/utils/docs-search.js";

	const { data, children } = $props();
	let query = $state("");
	let mobileNavOpen = $state(false);
	let searchInput: HTMLInputElement | undefined = $state();

	const q = $derived(query.trim().toLowerCase());
	const groups = $derived(groupedDocs(data.docs));
	const matches = $derived(searchDocs(data.docs, query));
	const matchBySlug = $derived(new Map(matches.map((match) => [match.doc.slug, match])));
	const filteredGroups = $derived(
		q
			? groups
					.map((group) => ({
						...group,
						items: group.items
							.filter((doc) => matchBySlug.has(doc.slug))
							.sort((a, b) => (matchBySlug.get(b.slug)?.score ?? 0) - (matchBySlug.get(a.slug)?.score ?? 0))
					}))
					.filter((group) => group.items.length > 0)
			: groups
	);
	const matchCount = $derived(matches.length);
	// Keep previous/next inside the grouped order the sidebar shows, so a guide
	// never jumps from one category to another.
	const flat = $derived(groups.flatMap((group) => group.items));
	const current = $derived(flat.find((doc) => `/docs/${doc.slug}` === page.url.pathname) ?? null);
	const currentIndex = $derived(current ? flat.findIndex((doc) => doc.slug === current.slug) : -1);
	const previous = $derived(currentIndex > 0 ? flat[currentIndex - 1] : null);
	const next = $derived(currentIndex >= 0 && currentIndex < flat.length - 1 ? flat[currentIndex + 1] : null);
	const progress = $derived(
		flat.length > 0 && currentIndex >= 0 ? Math.round(((currentIndex + 1) / flat.length) * 100) : 0
	);
	const related = $derived(
		current ? flat.filter((doc) => doc.category === current.category && doc.slug !== current.slug).slice(0, 3) : []
	);

	$effect(() => {
		page.url.pathname; // close mobile nav on navigation
		mobileNavOpen = false;
	});

	function onSearchKey(event: KeyboardEvent) {
		if (event.key === "Escape" && query) {
			event.preventDefault();
			query = "";
		}
	}

	// "/" jumps to the docs search from anywhere on the page.
	function onGlobalKey(event: KeyboardEvent) {
		const target = event.target;
		if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) return;
		if (event.key === "/") {
			event.preventDefault();
			mobileNavOpen = true;
			queueMicrotask(() => searchInput?.focus());
		}
	}
</script>

<svelte:window onkeydown={onGlobalKey} />

<a
	href="#doc-main"
	class="sr-only rounded-sm bg-surface-1 px-3 py-2 text-sm text-fg focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:border focus:border-primary/40"
>
	Skip to content
</a>

<div class="docs-shell">
	<div class="docs-top panel-muted border-b border-line/15">
		<div class="mx-auto flex w-full max-w-[92rem] items-center gap-2 px-4 py-3">
			<button
				type="button"
				class="tap-target inline-flex items-center justify-center rounded-sm border border-line/20 bg-surface-3/60 p-2 text-fg-muted hover:text-fg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none md:hidden"
				onclick={() => (mobileNavOpen = !mobileNavOpen)}
				aria-label="Toggle docs navigation"
				aria-controls="docs-nav"
				aria-expanded={mobileNavOpen}
			>
				<FluentNavigation20Regular class="size-5" />
			</button>
			<a href="/docs" class="flex min-w-0 items-center gap-2">
				<span
					class="flex size-8 shrink-0 items-center justify-center rounded-sm border border-friendly/30 bg-friendly-bg/18"
				>
					<FluentDocument20Filled class="size-4 text-friendly-fg" />
				</span>
				<span class="truncate font-serif text-lg text-heading">PsyOps Docs</span>
			</a>
			{#if current}
				<nav aria-label="Breadcrumb" class="hidden min-w-0 items-center gap-1.5 sm:flex">
					<span class="text-fg-faint" aria-hidden="true">/</span>
					<span class="truncate text-sm text-fg-muted">{current.category ?? "Docs"}</span>
					<span class="text-fg-faint" aria-hidden="true">/</span>
					<span class="truncate text-sm text-fg" aria-current="page">{current.title}</span>
				</nav>
			{/if}
			<div class="ml-auto flex items-center gap-2">
				<a
					href="/"
					class="tap-target hidden items-center gap-1.5 rounded-sm border border-line/20 bg-surface-3/40 px-2.5 py-1.5 text-xs text-fg-muted transition hover:border-line/40 hover:text-fg sm:inline-flex"
				>
					<FluentHome20Regular class="size-4" /> Game
				</a>
				{#if current}
					<span class="hidden text-[11px] tabular-nums text-fg-muted sm:inline">{currentIndex + 1}/{flat.length}</span>
				{/if}
			</div>
		</div>
		{#if current}
			<div
				class="h-0.5 bg-surface-4/60"
				role="progressbar"
				aria-label="Guide position"
				aria-valuemin="0"
				aria-valuemax="100"
				aria-valuenow={progress}
			>
				<div class="h-full bg-primary/70 transition-[width] duration-300" style:width={`${progress}%`}></div>
			</div>
		{/if}
	</div>

	<div
		class="mx-auto grid w-full max-w-[92rem] gap-6 px-4 py-6 md:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_14rem]"
	>
		<aside id="docs-nav" class="{mobileNavOpen ? 'block' : 'hidden'} self-start md:block md:sticky md:top-4">
			<div class="panel rounded-sm p-3">
				<div
					class="flex items-center gap-2 rounded-sm border border-line/20 bg-surface-2/60 px-2.5 py-2 text-sm focus-within:border-primary/40"
				>
					<FluentSearch20Regular class="size-4 shrink-0 text-fg-muted" />
					<input
						bind:this={searchInput}
						bind:value={query}
						onkeydown={onSearchKey}
						type="search"
						placeholder="Search docs..."
						aria-label="Search documentation"
						class="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-faint"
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
					{:else}
						<kbd class="hidden rounded border border-line/20 px-1 text-[10px] text-fg-faint sm:inline">/</kbd>
					{/if}
				</div>
				<p class="sr-only" aria-live="polite">{q ? `${matchCount} documents match` : ""}</p>
				{#if q}
					<p class="mt-1 px-1 text-[10px] tabular-nums text-fg-muted">{matchCount} of {flat.length} guides match</p>
				{/if}

				<nav class="mt-3 flex max-h-[calc(100vh-10rem)] flex-col gap-3 overflow-auto pr-1" aria-label="Documentation">
					<a
						href="/docs"
						aria-current={page.url.pathname === "/docs" ? "page" : undefined}
						class="flex items-center justify-between gap-2 rounded-sm border-l-2 px-3 py-2 text-sm transition-colors {page
							.url.pathname === '/docs'
							? 'border-primary bg-primary/12 text-primary-fg'
							: 'border-transparent text-fg-dim hover:bg-surface-9 hover:text-fg'}"
					>
						<span>All guides</span>
						<span class="text-[10px] tabular-nums text-fg-faint">{flat.length}</span>
					</a>
					{#each filteredGroups as group (group.category)}
						<div>
							<div class="mb-1 flex items-center justify-between gap-2 px-2">
								<span class="section-title text-[10px] uppercase tracking-[0.16em]">{group.category}</span>
								<span class="text-[10px] tabular-nums text-fg-faint">{group.items.length}</span>
							</div>
							<div class="flex flex-col gap-0.5">
								{#each group.items as doc (doc.slug)}
									{@const active = page.url.pathname === `/docs/${doc.slug}`}
									{@const hit = matchBySlug.get(doc.slug)}
									<a
										href={`/docs/${doc.slug}`}
										class="rounded-sm border-l-2 px-3 py-2 text-sm transition-colors {active
											? 'border-primary bg-primary/12 text-primary-fg'
											: 'border-transparent text-fg-dim hover:bg-surface-9 hover:text-fg'}"
										aria-current={active ? "page" : undefined}
									>
										<div class="truncate">{doc.title}</div>
										{#if q && hit?.heading}
											<div class="mt-0.5 line-clamp-1 text-[11px] text-fg-muted">§ {hit.heading}</div>
										{:else if q && doc.description}
											<div class="mt-0.5 line-clamp-1 text-[11px] text-fg-muted">{doc.description}</div>
										{/if}
									</a>
								{/each}
							</div>
						</div>
					{/each}
					{#if q && filteredGroups.length === 0}
						<div class="px-2 py-3 text-sm text-fg-muted">
							No docs match “{query}”.
							<button
								type="button"
								class="mt-1 block text-xs text-primary-fg hover:underline"
								onclick={() => (query = "")}
							>
								Clear search
							</button>
						</div>
					{/if}
				</nav>
			</div>
		</aside>

		<main id="doc-main" class="min-w-0 space-y-5">
			{#if current}
				<DocToc variant="inline" />
				<article
					data-doc-content
					class="panel prose max-w-none rounded-sm p-5 md:p-7 prose-headings:font-serif prose-headings:text-heading prose-p:text-fg-soft prose-a:text-primary-fg prose-li:text-fg-soft prose-strong:text-fg prose-code:text-fg prose-blockquote:text-fg-muted prose-th:text-fg prose-td:text-fg-soft hover:prose-a:text-primary-hover"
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
						<a
							class="panel-interactive soft-lift flex items-center gap-3 rounded-sm p-4"
							href="/docs/{previous.slug}"
							rel="prev"
							aria-label="Previous guide: {previous.title}"
						>
							<FluentChevronLeft20Filled class="size-5 shrink-0 text-fg-muted" />
							<span class="min-w-0">
								<span class="block text-[10px] uppercase tracking-wide text-fg-muted">Previous</span>
								<span class="block truncate text-sm font-medium text-fg">{previous.title}</span>
							</span>
						</a>
					{:else}
						<div class="hidden sm:block"></div>
					{/if}
					{#if next}
						<a
							class="panel-interactive soft-lift flex items-center justify-end gap-3 rounded-sm p-4 text-right"
							href="/docs/{next.slug}"
							rel="next"
							aria-label="Next guide: {next.title}"
						>
							<span class="min-w-0">
								<span class="block text-[10px] uppercase tracking-wide text-fg-muted">Next</span>
								<span class="block truncate text-sm font-medium text-fg">{next.title}</span>
							</span>
							<FluentChevronRight20Filled class="size-5 shrink-0 text-fg-muted" />
						</a>
					{/if}
				</nav>
			{/if}

			{#if related.length > 0}
				<section aria-labelledby="related-heading" class="pt-1">
					<h2 id="related-heading" class="section-title">More in {current?.category}</h2>
					<div class="mt-3 grid gap-2 sm:grid-cols-3">
						{#each related as doc (doc.slug)}
							<a href={`/docs/${doc.slug}`} class="panel-interactive soft-lift group rounded-sm p-3 no-underline">
								<span class="block text-sm font-medium text-fg group-hover:text-primary-hover">{doc.title}</span>
								{#if doc.description}
									<span class="mt-1 line-clamp-2 block text-xs text-fg-muted">{doc.description}</span>
								{/if}
							</a>
						{/each}
					</div>
				</section>
			{/if}
		</main>

		<aside class="hidden self-start xl:sticky xl:top-4 xl:block">
			<div class="panel space-y-4 rounded-sm p-4">
				{#if current}
					<div>
						<div class="section-title mb-2 text-[10px] uppercase tracking-[0.16em]">Current guide</div>
						<div class="text-sm font-medium text-heading">{current.title}</div>
						{#if current.description}
							<p class="mt-1 text-xs leading-relaxed text-fg-muted">{current.description}</p>
						{/if}
					</div>
					<div class="border-t border-line/10 pt-4">
						<DocToc />
					</div>
				{:else}
					<div>
						<div class="section-title mb-2 text-[10px] uppercase tracking-[0.16em]">Documentation</div>
						<p class="text-xs leading-relaxed text-fg-muted">Pick a guide to see its sections here.</p>
					</div>
				{/if}
			</div>
		</aside>
	</div>
</div>

<style>
	article {
		/* Keep the typography plugin on the app's semantic palette in both themes. */
		--tw-prose-body: var(--color-fg-soft);
		--tw-prose-headings: var(--color-heading);
		--tw-prose-lead: var(--color-fg-soft);
		--tw-prose-links: var(--color-primary-fg);
		--tw-prose-bold: var(--color-fg);
		--tw-prose-counters: var(--color-fg-muted);
		--tw-prose-bullets: var(--color-fg-muted);
		--tw-prose-hr: color-mix(in oklab, var(--color-line) 25%, transparent);
		--tw-prose-quotes: var(--color-fg-muted);
		--tw-prose-quote-borders: color-mix(in oklab, var(--color-primary) 45%, transparent);
		--tw-prose-captions: var(--color-fg-muted);
		--tw-prose-kbd: var(--color-fg);
		--tw-prose-code: var(--color-fg);
		--tw-prose-pre-code: var(--color-fg-soft);
		--tw-prose-pre-bg: var(--color-surface-0);
		--tw-prose-th-borders: color-mix(in oklab, var(--color-line) 25%, transparent);
		--tw-prose-td-borders: color-mix(in oklab, var(--color-line) 25%, transparent);
	}

	article :global(h1) {
		font-family: var(--font-serif);
		font-size: 1.75rem;
		margin-top: 1.5rem;
	}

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

	article :global(p),
	article :global(li) {
		line-height: 1.75;
	}

	article :global(a) {
		text-underline-offset: 2px;
	}

	article :global(a:hover) {
		text-decoration: underline;
	}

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
		overflow-x: auto;
	}

	article :global(pre code) {
		background: transparent;
		padding: 0;
		font-size: 0.85em;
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

	article :global(img) {
		max-width: 100%;
		border-radius: 0.25rem;
		border: 1px solid color-mix(in oklab, var(--color-line) 18%, transparent);
	}

	article :global(details) {
		border: 1px solid color-mix(in oklab, var(--color-line) 18%, transparent);
		border-radius: 0.25rem;
		padding: 0.6rem 0.8rem;
		background: var(--color-surface-2);
	}

	article :global(summary) {
		cursor: pointer;
		font-weight: 600;
		color: var(--color-fg);
	}

	article :global(summary:hover) {
		color: var(--color-primary-fg);
	}

	article :global(ul) {
		list-style: disc;
		padding-left: 1.25rem;
	}

	article :global(ol) {
		list-style: decimal;
		padding-left: 1.25rem;
	}

	article :global(hr) {
		border-color: color-mix(in oklab, var(--color-line) 20%, transparent);
		margin: 1.5rem 0;
	}

	article :global(svg) {
		max-width: 100%;
		height: auto;
	}
</style>

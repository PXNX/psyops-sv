<script lang="ts">
	import { page } from "$app/state";
	import { groupedDocs } from "#lib/docs/index.js";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentChevronLeft20Filled from "~icons/fluent/chevron-left-20-filled";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
	import FluentNavigation20Regular from "~icons/fluent/navigation-20-regular";
	import FluentHome20Regular from "~icons/fluent/home-20-regular";
	import FluentBookQuestion from "~icons/fluent/book-question-mark-24-regular";
	import DocToc from "#lib/component/docs/DocToc.svelte";
	import { Button, IconButton } from "#lib/component/ui/index.js";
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
	// Folio of every guide in reading order, so the index, the running head
	// and the page-turn links all cite the same page numbers.
	const folioOf = $derived(new Map(flat.map((doc, index) => [doc.slug, index + 1])));
	const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
	const isIndex = $derived(page.url.pathname === "/docs");

	$effect(() => {
		page.url.pathname; // close mobile nav on navigation
		mobileNavOpen = false;
	});

	function onSearchKey(event: KeyboardEvent) {
		if (event.key !== "Escape") return;
		if (query) {
			event.preventDefault();
			query = "";
		} else if (mobileNavOpen) {
			event.preventDefault();
			mobileNavOpen = false;
		}
	}

	// "/" jumps to the docs search from anywhere on the page.
	function onGlobalKey(event: KeyboardEvent) {
		if (isIndex) return;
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
			{#if !isIndex}
				<IconButton
					icon={FluentNavigation20Regular}
					label={mobileNavOpen ? "Close docs navigation" : "Open docs navigation"}
					variant="secondary"
					size="sm"
					class="md:hidden"
					onclick={() => (mobileNavOpen = !mobileNavOpen)}
					aria-controls="docs-nav"
					aria-expanded={mobileNavOpen}
				/>
			{/if}
			<a href="/docs" class="tap-target flex min-w-0 items-center gap-2.5">
				<span
					class="grid size-9 shrink-0 place-items-center rounded-sm border border-line/25 bg-surface-4 font-serif text-sm font-bold tracking-wide text-heading"
				>
					FM
				</span>
				<span class="min-w-0">
					<span class="block text-[9px] font-bold uppercase tracking-[0.24em] text-fg-faint">Field manual</span>
					<span class="block truncate font-serif text-lg leading-tight text-heading">PsyOps Docs</span>
				</span>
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
				<IconButton
					href="/"
					icon={FluentHome20Regular}
					label="Back to game"
					variant="secondary"
					size="sm"
					class="sm:hidden"
				/>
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
		<div
			class="mx-auto flex w-full max-w-[92rem] items-center gap-3 border-t border-line/10 px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-faint"
		>
			<span class="text-fg-muted">FM-01</span>
			<span class="h-2.5 w-px bg-line/25" aria-hidden="true"></span>
			<span>For all operators</span>
			<span class="hidden h-2.5 w-px bg-line/25 sm:inline" aria-hidden="true"></span>
			<span class="hidden sm:inline">{flat.length} guides on file</span>
			<span class="ml-auto">{current ? `Page ${currentIndex + 1} / ${flat.length}` : "Index"}</span>
		</div>
		{#if current}
			<progress class="progress progress-primary h-0.5" max={100} value={progress} aria-label="Guide position"
			></progress>
		{/if}
	</div>

	<div
		class="mx-auto grid w-full gap-6 px-4 py-6 {isIndex
			? 'max-w-6xl grid-cols-1'
			: 'max-w-[92rem] md:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_14rem]'}"
	>
		{#if !isIndex}
			<aside id="docs-nav" class="{mobileNavOpen ? 'block' : 'hidden'} min-w-0 self-start md:sticky md:top-4 md:block">
				<div class="panel rounded-sm p-3">
					<div class="mb-2 flex items-center justify-between gap-2 px-1">
						<span class="text-[10px] font-bold uppercase tracking-[0.24em] text-fg-faint">Index</span>
						<div class="flex items-center gap-1">
							<span class="font-mono text-[10px] tabular-nums text-fg-faint">{flat.length} entries</span>
							<IconButton
								icon={FluentDismiss20Regular}
								label="Close docs navigation"
								size="xs"
								class="md:hidden"
								onclick={() => (mobileNavOpen = false)}
							/>
						</div>
					</div>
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
							<IconButton icon={FluentDismiss20Regular} label="Clear search" size="xs" onclick={() => (query = "")} />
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
							onclick={() => (mobileNavOpen = false)}
							aria-current={page.url.pathname === "/docs" ? "page" : undefined}
							class="tap-target flex min-h-10 items-center justify-between gap-2 rounded-sm border-l-2 px-3 py-2 text-sm transition-colors {page
								.url.pathname === '/docs'
								? 'border-primary bg-primary/12 text-primary-fg'
								: 'border-transparent text-fg-dim hover:bg-surface-9 hover:text-fg'}"
						>
							<span>All guides</span>
							<span class="text-[10px] tabular-nums text-fg-faint">{flat.length}</span>
						</a>
						{#each filteredGroups as group, groupIndex (group.category)}
							<div>
								<div class="mb-1 flex items-baseline gap-2 px-2">
									<span class="font-mono text-[10px] text-fg-faint">{ROMAN[groupIndex] ?? groupIndex + 1}</span>
									<span class="section-title text-[10px] uppercase tracking-[0.16em]">{group.category}</span>
									<span class="ml-auto font-mono text-[10px] tabular-nums text-fg-faint">{group.items.length}</span>
								</div>
								<div class="flex flex-col gap-0.5">
									{#each group.items as doc (doc.slug)}
										{const active = $derived(page.url.pathname === `/docs/${doc.slug}`)}
										{const hit = $derived(matchBySlug.get(doc.slug))}
										<a
											href={`/docs/${doc.slug}`}
											onclick={() => (mobileNavOpen = false)}
											class="tap-target flex min-h-10 items-center gap-2 rounded-sm border-l-2 px-3 py-2 text-sm transition-colors {active
												? 'border-primary bg-primary/12 text-primary-fg'
												: 'border-transparent text-fg-dim hover:bg-surface-9 hover:text-fg'}"
											aria-current={active ? "page" : undefined}
										>
											<span class="min-w-0 flex-1">
												<span class="block break-words">{doc.title}</span>
												{#if q && hit?.heading}
													<span class="mt-0.5 block text-[11px] text-fg-muted break-words">§ {hit.heading}</span>
												{:else if q && doc.description}
													<span class="mt-0.5 block text-[11px] text-fg-muted break-words">{doc.description}</span>
												{/if}
											</span>
											<span class="shrink-0 font-mono text-[10px] tabular-nums text-fg-faint">
												{String(folioOf.get(doc.slug) ?? 0).padStart(2, "0")}
											</span>
										</a>
									{/each}
								</div>
							</div>
						{/each}
						{#if q && filteredGroups.length === 0}
							<div class="px-2 py-3 text-sm text-fg-muted">
								<p>No docs match “{query}”.</p>
								<Button type="button" variant="ghost" size="xs" class="mt-1" onclick={() => (query = "")}>
									Clear search
								</Button>
							</div>
						{/if}
						<!-- The glossary is reference material rather than a guide, so it
					     sits beside the docs nav instead of the dock. -->
						<div class="mt-2 border-t border-double border-line/30 pt-2">
							<a
								href="/glossary"
								onclick={() => (mobileNavOpen = false)}
								class="tap-target flex min-h-10 items-center gap-2 rounded-sm border-l-2 border-transparent px-3 py-2 text-sm text-fg-dim transition-colors hover:bg-surface-9 hover:text-fg"
							>
								<FluentBookQuestion class="size-4 shrink-0 self-center" />
								<span class="min-w-0 flex-1">Glossary</span>
								<span class="font-mono text-[10px] uppercase tracking-[0.14em] text-fg-faint">App.</span>
							</a>
						</div>
					</nav>
				</div>
			</aside>
		{/if}

		<main id="doc-main" class="min-w-0 space-y-5">
			{#if current}
				<article
					data-doc-content
					class="paper prose max-w-none rounded-sm px-5 py-5 md:px-9 md:py-7
						prose-headings:font-serif prose-headings:text-heading
						prose-h1:mt-6 prose-h1:text-[1.75rem]
						prose-h2:mt-8 prose-h2:border-b prose-h2:border-line/25 prose-h2:pb-[0.35rem] prose-h2:scroll-mt-20
						prose-h3:mt-[1.4rem] prose-h3:scroll-mt-20
						prose-p:text-fg-soft prose-p:leading-[1.75]
						prose-a:text-primary-fg prose-a:underline-offset-2 prose-a:hover:underline hover:prose-a:text-primary-hover
						prose-li:text-fg-soft prose-li:leading-[1.75]
						prose-strong:text-fg
						prose-code:text-fg prose-code:rounded prose-code:bg-surface-2 prose-code:px-[0.35rem] prose-code:py-[0.1rem] prose-code:font-mono prose-code:text-[0.85em]
						prose-pre:rounded prose-pre:border prose-pre:border-line/[0.18] prose-pre:overflow-x-auto
						prose-blockquote:text-fg-muted prose-blockquote:border-l-2 prose-blockquote:border-primary/45 prose-blockquote:pl-[0.9rem] prose-blockquote:italic
						prose-table:block prose-table:overflow-x-auto prose-table:text-[0.85rem]
						prose-th:text-fg prose-th:border prose-th:border-line/25 prose-th:bg-surface-3/70 prose-th:px-[0.65rem] prose-th:py-[0.45rem] prose-th:text-left
						prose-td:text-fg-soft prose-td:border prose-td:border-line/25 prose-td:px-[0.65rem] prose-td:py-[0.45rem]
						prose-img:max-w-full prose-img:rounded prose-img:border prose-img:border-line/[0.18]
						prose-ul:list-disc prose-ul:pl-5
						prose-ol:list-decimal prose-ol:pl-5
						prose-hr:my-6 prose-hr:border-line/20"
				>
					<header class="not-prose mb-5 flex items-baseline gap-3 border-b border-double border-line/40 pb-2">
						<span class="font-mono text-[10px] uppercase tracking-[0.2em] text-fg-muted">
							Ch. {current.category ?? "General"}
						</span>
						<span class="ml-auto font-mono text-[10px] tabular-nums text-fg-muted">
							Page {String(currentIndex + 1).padStart(2, "0")} / {flat.length}
						</span>
					</header>
					{@render children()}
					<footer
						class="not-prose mt-8 flex items-baseline justify-between gap-3 border-t border-line/30 pt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted"
					>
						<span>FM-01 · PsyOps Field Manual</span>
						<span class="tabular-nums">{currentIndex + 1}</span>
					</footer>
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
								<span class="block font-mono text-[10px] uppercase tracking-wide text-fg-muted">
									Previous · {String(folioOf.get(previous.slug) ?? 0).padStart(2, "0")}
								</span>
								<span class="block text-sm font-medium text-fg break-words">{previous.title}</span>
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
								<span class="block font-mono text-[10px] uppercase tracking-wide text-fg-muted">
									Next · {String(folioOf.get(next.slug) ?? 0).padStart(2, "0")}
								</span>
								<span class="block text-sm font-medium text-fg break-words">{next.title}</span>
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
									<span class="mt-1 block text-xs text-fg-muted break-words">{doc.description}</span>
								{/if}
							</a>
						{/each}
					</div>
				</section>
			{/if}
		</main>

		{#if !isIndex}
			<aside class="hidden self-start xl:sticky xl:top-4 xl:block">
				<div class="panel space-y-4 rounded-sm p-4">
					{#if current}
						<div>
							<div class="section-title mb-2 text-[10px] uppercase tracking-[0.16em]">Margin index</div>
							<div class="flex items-baseline gap-2">
								<span class="text-sm font-medium text-heading">{current.title}</span>
								<span class="ml-auto font-mono text-[10px] tabular-nums text-fg-faint">
									{String(currentIndex + 1).padStart(2, "0")}
								</span>
							</div>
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
		{/if}
	</div>

	<footer
		class="mx-auto w-full max-w-[92rem] px-4 pb-8 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-faint"
	>
		PsyOps Field Manual · FM-01 · {flat.length} guides · printed for the console
	</footer>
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

	/* A code block is tinted toward black, which no single palette utility
	   expresses; the inline code inside it drops its own chip styling. */
	article :global(pre) {
		background: color-mix(in oklab, var(--color-surface-0) 80%, black);
		max-width: 100%;
		overflow-x: auto;
	}

	/* Inline code is an ink chip on the sheet, not a dark console pill. */
	article :global(:not(pre) > code) {
		background: color-mix(in oklab, var(--color-ink) 8%, transparent);
		color: var(--color-ink);
		overflow-wrap: anywhere;
	}

	article :global(pre code) {
		background: transparent;
		padding: 0;
		font-size: 0.85em;
	}

	/* details/summary/svg have no prose-* element variants. */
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

	article :global(svg) {
		max-width: 100%;
		height: auto;
	}

	article :global(table) {
		display: block;
		width: max-content;
		max-width: 100%;
		overflow-x: auto;
	}

	article :global(a) {
		overflow-wrap: anywhere;
	}

	article :global(p),
	article :global(li),
	article :global(figcaption) {
		overflow-wrap: break-word;
	}
</style>

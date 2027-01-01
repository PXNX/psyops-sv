<!-- src/routes/(authenticated)/(dock)/user/[id]/articles/+page.svelte -->
<!-- Everything a player has written, newest or most liked first, with the
     author's all-time portfolio and the newspapers they publish in. -->
<script lang="ts">
	import type { PageData } from "./$types";
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentHeart20Filled from "~icons/fluent/heart-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentNews20Filled from "~icons/fluent/news-20-filled";
	import FluentArrowTrending20Filled from "~icons/fluent/arrow-trending-20-filled";
	import FluentArrowSortDown20Filled from "~icons/fluent/arrow-sort-down-20-filled";
	import FluentArrowSortUp20Filled from "~icons/fluent/arrow-sort-up-20-filled";
	import FluentChevronLeft20Filled from "~icons/fluent/chevron-left-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import UserLink from "#lib/component/UserLink.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import ArticleCard from "#lib/component/press/ArticleCard.svelte";
	import { Button, IconButton } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";

	let { data }: { data: PageData } = $props();

	let searchQuery = $state(page.url.searchParams.get("q") ?? "");
	let debounceTimer: ReturnType<typeof setTimeout>;

	/** Update the query string with a client-side navigation instead of a full reload. */
	function navigate(changes: Record<string, string | null>) {
		const url = new URL(page.url.href);
		for (const [key, value] of Object.entries(changes)) {
			if (value === null) url.searchParams.delete(key);
			else url.searchParams.set(key, value);
		}
		goto(url, { replace: true });
	}

	function updateSort(sort: "date" | "rating") {
		if (sort !== data.sortBy) navigate({ sort, page: null });
	}

	function handleSearch() {
		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => navigate({ q: searchQuery.trim() || null, page: null }), 350);
	}

	const totalPages = $derived(Math.max(1, Math.ceil(data.totalArticles / data.pageSize)));
	// Keep the controls while a search is active, even if it narrows things to one or none.
	const showControls = $derived(data.totalArticles > 1 || !!data.searchQuery);

	const portfolio = $derived(data.portfolio);
	const hasArticles = $derived(portfolio.total > 0);
	const averageUpvotes = $derived(hasArticles ? Math.round(portfolio.upvotes / portfolio.total) : 0);
	const publishedInNewspapers = $derived(portfolio.publications.reduce((sum, p) => sum + p.count, 0));
	const independentCount = $derived(Math.max(0, portfolio.total - publishedInNewspapers));
	const showingLatest = $derived(
		data.sortBy === "date" && data.sortOrder === "desc" && data.currentPage === 1 && !data.searchQuery
	);
</script>

<svelte:head>
	<title>{data.user.name || "User"} · Articles · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Articles"
		kicker="Press portfolio"
		subtitle="Everything this player has published, newest or most liked first."
		backHref="/user/{data.user.id}"
		backLabel="Personnel file"
		icon={FluentDocument20Filled}
		documentTitle={false}
	>
		{#snippet actions()}
			<UserLink id={data.user.id} name={data.user.name} avatar={data.user.logo} size="sm" class="min-w-0" />
			{#if data.isOwnProfile && hasArticles}
				<Button href="/posts/new" variant="primary" size="sm" icon={FluentDocument20Filled}>Write an article</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if hasArticles}
		<!-- Author portfolio: all-time figures plus the mastheads they write for. -->
		<section class="panel rounded-sm p-4 sm:p-5 space-y-4">
			<div class="flex items-center justify-between gap-2">
				<h2 class="section-title flex items-center gap-2">
					<FluentDocument20Filled class="size-4 text-primary-fg" /> Author portfolio
				</h2>
				<span class="text-[10px] uppercase tracking-wide text-fg-muted">All time</span>
			</div>

			<dl class="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line/20 bg-line/15 sm:grid-cols-4">
				<div class="bg-surface-2 p-3">
					<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
						<FluentDocument20Filled class="size-3.5" /> Articles
					</dt>
					<dd class="mt-1 font-mono text-xl font-bold text-fg">{portfolio.total.toLocaleString()}</dd>
				</div>
				<div class="bg-surface-2 p-3">
					<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
						<FluentNews20Filled class="size-3.5" /> Publications
					</dt>
					<dd class="mt-1 font-mono text-xl font-bold text-fg">{portfolio.publications.length}</dd>
				</div>
				<div class="bg-surface-2 p-3">
					<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
						<FluentHeart20Filled class="size-3.5" /> Upvotes
					</dt>
					<dd class="mt-1 font-mono text-xl font-bold text-fg">{portfolio.upvotes.toLocaleString()}</dd>
				</div>
				<div class="bg-surface-2 p-3">
					<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
						<FluentArrowTrending20Filled class="size-3.5" /> Avg upvotes
					</dt>
					<dd class="mt-1 font-mono text-xl font-bold text-fg">{averageUpvotes.toLocaleString()}</dd>
				</div>
			</dl>

			{#if portfolio.firstPublishedAt}
				<p class="text-xs text-fg-muted">Writing since {formatDate(portfolio.firstPublishedAt)}.</p>
			{/if}

			{#if portfolio.publications.length || independentCount > 0}
				<div>
					<p class="mb-2 text-[10px] uppercase tracking-wide text-fg-muted">Publications</p>
					<ul class="flex flex-wrap gap-2">
						{#each portfolio.publications as publication (publication.id)}
							<li>
								<a
									href="/newspaper/{publication.id}"
									class="panel-interactive flex items-center gap-2 rounded-sm px-2.5 py-2 no-underline"
								>
									<Logo
										src={publication.logo}
										alt=""
										class="size-6! rounded-[2px]!"
										placeholderIcon={FluentNews20Filled}
									/>
									<span class="min-w-0">
										<span class="block max-w-40 truncate text-sm font-medium text-fg">{publication.name}</span>
										<span class="block text-[10px] text-fg-muted">
											{publication.count}
											{publication.count === 1 ? "piece" : "pieces"}
										</span>
									</span>
								</a>
							</li>
						{/each}
						{#if independentCount > 0}
							<li
								class="flex items-center gap-2 rounded-sm border border-line/15 bg-surface-2 px-2.5 py-2 text-sm text-fg-soft"
							>
								<FluentDocument20Filled class="size-4 shrink-0 text-fg-muted" />
								<span class="min-w-0">
									<span class="block text-sm font-medium text-fg">Independent</span>
									<span class="block text-[10px] text-fg-muted">
										{independentCount}
										{independentCount === 1 ? "piece" : "pieces"}
									</span>
								</span>
							</li>
						{/if}
					</ul>
				</div>
			{/if}
		</section>
	{/if}

	{#if !hasArticles && !data.searchQuery}
		<EmptyState
			icon={FluentDocument20Filled}
			title="No articles yet"
			subtitle="Nothing has been published from this pen so far."
		>
			{#snippet actions()}
				{#if data.isOwnProfile}
					<Button href="/posts/new" variant="primary" icon={FluentDocument20Filled}>Write an article</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{:else}
		{#if showControls}
			<div class="flex flex-col sm:flex-row gap-2">
				<div class="relative flex-1">
					<FluentSearch20Filled
						class="absolute left-3.5 top-1/2 -translate-y-1/2 size-4.5 text-fg-muted pointer-events-none"
					/>
					<input
						class="field-control w-full rounded-sm pl-10 pr-4 py-2 text-sm"
						placeholder="Search headlines"
						type="search"
						aria-label="Search headlines"
						bind:value={searchQuery}
						oninput={handleSearch}
					/>
				</div>
				<div class="flex gap-2">
					<Button
						size="sm"
						variant={data.sortBy === "date" ? "soft-blue" : "secondary"}
						icon={FluentCalendar20Filled}
						onclick={() => updateSort("date")}
						aria-pressed={data.sortBy === "date"}
					>
						Date
					</Button>
					<Button
						size="sm"
						variant={data.sortBy === "rating" ? "soft-blue" : "secondary"}
						icon={FluentHeart20Filled}
						onclick={() => updateSort("rating")}
						aria-pressed={data.sortBy === "rating"}
					>
						Likes
					</Button>
					<IconButton
						icon={data.sortOrder === "asc" ? FluentArrowSortUp20Filled : FluentArrowSortDown20Filled}
						label={data.sortOrder === "asc" ? "Ascending" : "Descending"}
						variant="secondary"
						size="sm"
						onclick={() => navigate({ order: data.sortOrder === "asc" ? "desc" : "asc" })}
					/>
				</div>
			</div>
		{/if}

		{#if data.articles.length === 0}
			<EmptyState
				icon={FluentSearch20Filled}
				title={data.searchQuery ? `Nothing matches “${data.searchQuery}”` : "No pieces on this page"}
				subtitle={data.searchQuery
					? "Try a shorter headline fragment."
					: "This page is empty; jump back to the first one."}
			>
				{#snippet actions()}
					{#if !data.searchQuery && data.currentPage > 1}
						<Button variant="secondary" onclick={() => navigate({ page: null })}>First page</Button>
					{/if}
				{/snippet}
			</EmptyState>
		{:else}
			<section class="space-y-2">
				<div class="flex items-baseline justify-between gap-2">
					<h2 class="section-title">{showingLatest ? "Latest pieces" : "Pieces"}</h2>
					{#if data.searchQuery}
						<span class="text-xs text-fg-muted">
							{data.totalArticles}
							{data.totalArticles === 1 ? "match" : "matches"}
						</span>
					{/if}
				</div>
				<div class="flex flex-col gap-2">
					{#each data.articles as article (article.id)}
						<ArticleCard
							article={{
								...article,
								authorId: data.user.id,
								authorName: data.user.name,
								authorLogo: data.user.logo
							}}
						/>
					{/each}
				</div>
			</section>

			{#if totalPages > 1}
				<div class="flex items-center justify-center gap-3 pt-2">
					<IconButton
						icon={FluentChevronLeft20Filled}
						label="Previous page"
						variant="secondary"
						size="sm"
						disabled={data.currentPage <= 1}
						onclick={() => navigate({ page: String(data.currentPage - 1) })}
					/>
					<span class="text-sm font-mono text-fg-muted">{data.currentPage} / {totalPages}</span>
					<IconButton
						icon={FluentChevronRight20Filled}
						label="Next page"
						variant="secondary"
						size="sm"
						disabled={data.currentPage >= totalPages}
						onclick={() => navigate({ page: String(data.currentPage + 1) })}
					/>
				</div>
			{/if}
		{/if}
	{/if}
</PageContainer>

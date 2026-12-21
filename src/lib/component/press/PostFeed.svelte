<!-- src/lib/component/press/PostFeed.svelte -->
<!-- The reading feed behind /posts and /posts/subscribed: a front-page
     masthead, the edition finder, and the stories set as a lead plus ruled
     columns (later pages come from /posts/feed). -->
<script lang="ts">
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import MdiNewspaper from "~icons/mdi/newspaper";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button, IconButton } from "#lib/component/ui/index.js";
	import { dtgDate } from "#lib/utils/dtg.js";
	import ArticleCard, { type CardArticle } from "./ArticleCard.svelte";

	interface Props {
		data: {
			articles: CardArticle[];
			hasMore: boolean;
			nextCursor: string | null;
			userUpvotes: number[];
		};
		subscribed?: boolean;
	}

	let { data, subscribed = false }: Props = $props();

	let searchQuery = $state("");
	let more = $state<CardArticle[]>([]);
	// undefined until the first extra page is loaded; then the cursor from the API.
	let cursor = $state<string | null | undefined>(undefined);
	let isLoading = $state(false);
	let loadFailed = $state(false);

	const nextCursor = $derived(cursor === undefined ? data.nextCursor : cursor);
	const liked = $derived(new Set(data.userUpvotes));
	const allArticles = $derived.by(() => {
		// A post can't show twice, even if new posts shifted the pages meanwhile.
		const seen = new Set<number>();
		return [...data.articles, ...more].filter((a) => !seen.has(a.id) && !!seen.add(a.id));
	});

	const filteredArticles = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();
		if (!query) return allArticles;
		return allArticles.filter(
			(a) =>
				a.title.toLowerCase().includes(query) ||
				a.authorName?.toLowerCase().includes(query) ||
				a.newspaperName?.toLowerCase().includes(query)
		);
	});

	// The edition is dated by its newest dispatch (UTC), so server and browser
	// print the same date and it never goes stale while the page is open.
	const latestArticle = $derived(data.articles[0]);
	const editionDate = $derived(latestArticle ? dtgDate(latestArticle.createdAt) : null);
	const searching = $derived(!!searchQuery.trim());

	async function loadMore() {
		if (isLoading || !nextCursor) return;
		isLoading = true;
		loadFailed = false;
		try {
			const params = new URLSearchParams({ cursor: nextCursor });
			if (subscribed) params.set("subscribed", "1");
			const response = await fetch(`/posts/feed?${params}`);
			if (!response.ok) throw new Error(`Feed request failed: ${response.status}`);
			const result: { articles: CardArticle[]; nextCursor: string | null } = await response.json();
			more = [...more, ...result.articles];
			cursor = result.nextCursor;
		} catch (error) {
			console.error("Failed to load more articles:", error);
			loadFailed = true;
		} finally {
			isLoading = false;
		}
	}

	/** Load the next page once the sentinel scrolls into view. */
	function whenVisible(node: HTMLElement) {
		// Re-observe after every page, so a sentinel that stays on screen keeps loading.
		void more.length;
		const observer = new IntersectionObserver((entries) => {
			if (entries[0].isIntersecting) loadMore();
		});
		observer.observe(node);
		return () => observer.disconnect();
	}

	const tabs = $derived([
		{ href: "/posts", label: "All", active: !subscribed },
		{ href: "/posts/subscribed", label: "Subscribed", active: subscribed }
	]);

	const subtitle = $derived(
		`${allArticles.length} ${allArticles.length === 1 ? "dispatch" : "dispatches"}${
			subscribed ? " from papers you follow" : " from across the wire"
		}`
	);
</script>

<svelte:head>
	<title>{subscribed ? "Subscribed" : "Posts"} · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="3xl">
	<!-- Masthead -->
	<header class="animate-rise-in">
		<div
			class="flex items-center gap-3 border-b border-line/15 pb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-fg-muted"
		>
			<span class="shrink-0">PsyOps Press Bureau</span>
			<span class="mx-auto hidden truncate md:inline">All the dispatches fit to transmit</span>
			<span class="ml-auto shrink-0 md:ml-0">{editionDate ?? "Wire service"} · UTC</span>
		</div>

		<div class="py-4 text-center sm:py-5">
			<h1 class="font-serif text-[2.4rem] leading-none tracking-tight text-heading sm:text-6xl">The PsyOps Wire</h1>
			<p class="mt-2 font-mono text-[9px] uppercase tracking-[0.3em] text-fg-muted">
				{subscribed ? "Subscriber edition" : "Late edition"}{#if editionDate}
					· {editionDate}{/if}
				· English
			</p>
		</div>

		<div class="border-y-[3px] border-double border-line/25">
			<div class="flex flex-wrap items-center gap-x-4 gap-y-2 py-1.5">
				<nav class="flex items-center gap-4" aria-label="Feed">
					{#each tabs as tab (tab.href)}
						<a
							href={tab.href}
							aria-current={tab.active ? "page" : undefined}
							class="tap-target font-mono text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors {tab.active
								? 'text-fg underline decoration-2 underline-offset-4'
								: 'text-fg-muted hover:text-fg'}"
						>
							{tab.label}
						</a>
					{/each}
				</nav>
				<span class="hidden h-3 w-px bg-line/20 sm:block" aria-hidden="true"></span>
				<span class="hidden truncate font-mono text-[9px] uppercase tracking-[0.16em] text-fg-faint sm:inline">
					{subtitle}
				</span>
				<div class="ml-auto flex items-center gap-1.5">
					<IconButton href="/moderators" icon={FluentShield20Filled} label="Moderators" variant="secondary" size="sm" />
					<IconButton href="/newspaper" icon={MdiNewspaper} label="Newspapers" variant="secondary" size="sm" />
					<Button variant="primary" size="xs" href="/posts/new" icon={FluentAdd20Filled}>Write</Button>
				</div>
			</div>
		</div>

		<!-- In this edition: the feed's find field -->
		<div class="mt-3 flex items-center gap-2">
			<label for="edition-find" class="shrink-0 font-mono text-[9px] uppercase tracking-[0.22em] text-fg-muted">
				In this edition
			</label>
			<div class="relative min-w-0 flex-1 sm:max-w-xs">
				<FluentSearch20Filled
					class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-fg-muted"
				/>
				<input
					id="edition-find"
					class="field-control w-full rounded-sm py-1.5 pl-8 pr-3 text-xs"
					placeholder="Find a story, writer or paper"
					type="search"
					bind:value={searchQuery}
				/>
			</div>
		</div>
	</header>

	{#if filteredArticles.length === 0}
		{#if searching}
			<EmptyState icon={FluentSearch20Filled} title="Nothing matches “{searchQuery.trim()}”" />
		{:else if subscribed}
			<EmptyState icon={MdiNewspaper} title="No posts from your newspapers yet">
				{#snippet actions()}
					<Button variant="primary" href="/newspaper" icon={MdiNewspaper}>Find newspapers</Button>
				{/snippet}
			</EmptyState>
		{:else}
			<EmptyState icon={MdiNewspaper} title="No posts yet">
				{#snippet actions()}
					<Button variant="primary" href="/posts/new" icon={FluentAdd20Filled}>Write the first one</Button>
				{/snippet}
			</EmptyState>
		{/if}
	{:else if searching}
		<section class="space-y-3">
			<div class="flex items-center gap-3">
				<h2 class="font-mono text-[10px] uppercase tracking-[0.24em] text-fg-muted">Search results</h2>
				<span class="h-px flex-1 bg-line/15" aria-hidden="true"></span>
				<span class="font-mono text-[10px] text-fg-muted">{filteredArticles.length}</span>
			</div>
			<div class="edition-grid">
				{#each filteredArticles as article (article.id)}
					<ArticleCard {article} liked={liked.has(article.id)} variant="column" />
				{/each}
			</div>
		</section>
	{:else}
		<section>
			<div class="flex items-center gap-3">
				<h2 class="font-mono text-[10px] uppercase tracking-[0.24em] text-fg-muted">
					{subscribed ? "From papers you follow" : "Front page"}
				</h2>
				<span class="h-px flex-1 bg-line/15" aria-hidden="true"></span>
				<span class="font-mono text-[10px] text-fg-muted">{filteredArticles.length}</span>
			</div>

			<div class="mt-4">
				<ArticleCard article={filteredArticles[0]} liked={liked.has(filteredArticles[0].id)} variant="lead" />
			</div>

			{#if filteredArticles.length > 1}
				<div class="edition-grid mt-6">
					{#each filteredArticles.slice(1) as article (article.id)}
						<ArticleCard {article} liked={liked.has(article.id)} variant="column" />
					{/each}
				</div>
			{/if}
		</section>

		{#if nextCursor}
			<div {@attach whenVisible} class="flex justify-center py-6" aria-live="polite">
				{#if loadFailed}
					<Button variant="secondary" size="sm" onclick={loadMore}>Try again</Button>
				{:else if isLoading}
					<div
						class="size-5 animate-spin rounded-full border-2 border-line/20 border-t-friendly"
						role="status"
						aria-label="Loading"
					></div>
				{/if}
			</div>
		{/if}
	{/if}
</PageContainer>

<style>
	/* Two printed columns on wide screens, split by one vertical rule. */
	.edition-grid {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		column-gap: 2rem;
		row-gap: 1rem;
	}
	@media (min-width: 640px) {
		.edition-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.edition-grid::before {
			content: "";
			position: absolute;
			inset-block: 0;
			left: 50%;
			width: 1px;
			background: var(--color-line);
			opacity: 0.15;
			pointer-events: none;
		}
	}
</style>

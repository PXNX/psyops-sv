<!-- src/lib/component/press/PostFeed.svelte -->
<!-- The reading feed behind /posts and /posts/subscribed, set as a broadsheet
     front page: nameplate and edition line, the lead story across the page,
     secondary stories in ruled columns and a wire rail of briefs. Later pages
     come from /posts/feed. -->
<script lang="ts">
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import MdiNewspaper from "~icons/mdi/newspaper";
	import { DrillInvite } from "#lib/component/drill/index.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import { dtgDate } from "#lib/utils/dtg.js";
	import ArticleCard, { type CardArticle } from "./ArticleCard.svelte";
	import { stamp } from "./time";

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
	const editionNo = $derived(String(latestArticle?.id ?? 0).padStart(4, "0"));
	const searching = $derived(!!searchQuery.trim());

	// Front-page split: one lead, the next stories as ruled columns, the rest
	// as short wire briefs.
	const columnStories = $derived(filteredArticles.slice(1, 7));
	const wireStories = $derived(filteredArticles.slice(7));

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

<PageContainer maxWidth="5xl">
	<!-- Broadsheet head -->
	<header class="animate-rise-in">
		<div class="grid grid-cols-3 items-end gap-3 border-b border-line/15 pb-2">
			<p class="hidden font-mono text-[8px] uppercase leading-relaxed tracking-[0.18em] text-fg-muted sm:block">
				Late edition<br />Printed in UTC
			</p>
			<p class="col-span-3 text-center font-mono text-[9px] uppercase tracking-[0.28em] text-fg-muted sm:col-span-1">
				PsyOps Press Bureau
			</p>
			<p
				class="hidden text-right font-mono text-[8px] uppercase leading-relaxed tracking-[0.18em] text-fg-muted sm:block"
			>
				Price 10¢<br />Weather: overcast
			</p>
		</div>

		<h1 class="py-4 text-center font-serif text-[2.75rem] leading-none tracking-tight text-heading sm:py-5 sm:text-7xl">
			The PsyOps Wire
		</h1>

		<!-- Edition line -->
		<div
			class="flex flex-wrap items-center gap-x-3 gap-y-1 border-y-[3px] border-double border-line/25 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted"
		>
			<span>Vol. IV</span>
			<span aria-hidden="true">·</span>
			<span>No. {editionNo}</span>
			<span aria-hidden="true">·</span>
			<span>{editionDate ?? "Continuous dispatch"}</span>
			<span aria-hidden="true">·</span>
			<span>Price 10¢</span>
			<span class="ml-auto hidden md:inline">Weather: overcast · signal fair</span>
		</div>

		<!-- Page furniture: section nav and the edition finder -->
		<div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line/15 py-1.5">
			<nav
				class="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.16em]"
				aria-label="Sections"
			>
				{#each tabs as tab (tab.href)}
					<a
						href={tab.href}
						aria-current={tab.active ? "page" : undefined}
						class="transition-colors {tab.active
							? 'font-semibold text-fg underline decoration-2 underline-offset-4'
							: 'text-fg-muted hover:text-fg'}">{tab.label}</a
					>
				{/each}
				<span class="text-fg-faint" aria-hidden="true">·</span>
				<a href="/newspaper" class="text-fg-muted transition-colors hover:text-fg">Newspapers</a>
				<span class="text-fg-faint" aria-hidden="true">·</span>
				<a href="/moderators" class="text-fg-muted transition-colors hover:text-fg">Moderators</a>
				<span class="text-fg-faint" aria-hidden="true">·</span>
				<a href="/posts/new" class="font-semibold text-fg transition-colors hover:text-primary-fg">Write</a>
			</nav>

			<div class="relative ml-auto min-w-0 sm:w-56">
				<label for="edition-find" class="sr-only">In this edition</label>
				<FluentSearch20Filled
					class="pointer-events-none absolute left-0 top-1/2 size-3.5 -translate-y-1/2 text-fg-muted"
				/>
				<input
					id="edition-find"
					type="search"
					bind:value={searchQuery}
					placeholder="In this edition…"
					class="w-full border-0 border-b border-line/25 bg-transparent py-1 pr-1 pl-5 font-mono text-[11px] text-fg placeholder:uppercase placeholder:tracking-[0.14em] placeholder:text-fg-faint focus:border-fg focus:outline-none"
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
	{:else}
		<div class="broadsheet">
			<!-- Lead story, across the page -->
			<section class="lead-region" aria-label={searching ? "First match" : "Lead story"}>
				<div
					class="flex items-baseline gap-2 border-b border-line/15 pb-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted"
				>
					<span>{searching ? "Search results" : subscribed ? "From papers you follow" : "Front page"}</span>
					<span class="ml-auto truncate">{subtitle}</span>
				</div>
				<div class="mt-3">
					<ArticleCard article={filteredArticles[0]} liked={liked.has(filteredArticles[0].id)} variant="lead" />
				</div>
			</section>

			<!-- Secondary stories in ruled columns -->
			{#if columnStories.length}
				<div class="column-wrap">
					<div class="flex items-center gap-3 font-mono text-[9px] uppercase tracking-[0.24em] text-fg-muted">
						<span class="h-px flex-1 bg-line/15" aria-hidden="true"></span>
						<span>{searching ? "More matches" : "More from the edition"}</span>
						<span class="h-px flex-1 bg-line/15" aria-hidden="true"></span>
					</div>
					<div class="column-region mt-3">
						{#each columnStories as article (article.id)}
							<ArticleCard {article} liked={liked.has(article.id)} variant="column" />
						{/each}
					</div>
				</div>
			{/if}

			<!-- Wire rail: short briefs -->
			<aside class="wire-rail" aria-label={searching ? "More matches" : "The wire"}>
				<div class="flex items-baseline gap-2 border-y-[3px] border-double border-line/25 py-1">
					<h2 class="font-serif text-lg leading-none text-fg">{searching ? "Also found" : "The Wire"}</h2>
					<span class="ml-auto font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted"> Briefs </span>
				</div>
				{#if !searching}<DrillInvite drill="wire" class="mt-2" />{/if}
				{#if wireStories.length}
					<ul class="divide-y divide-line/10">
						{#each wireStories as article (article.id)}
							<li class="py-2.5">
								<div class="flex items-baseline gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
									<span class="truncate">{article.newspaperName ?? "The Wire"}</span>
									<time class="ml-auto shrink-0" datetime={new Date(article.createdAt).toISOString()}>
										{stamp(article.createdAt)}
									</time>
								</div>
								<h3 class="mt-1 font-serif text-[15px] leading-snug text-fg">
									<a href="/posts/{article.id}" class="transition-colors hover:text-friendly-fg">
										{article.title}
									</a>
								</h3>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="py-3 font-serif text-sm italic text-fg-muted">
						{searching ? "No further matches." : "No further traffic on the wire."}
					</p>
				{/if}
			</aside>
		</div>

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
	/* Broadsheet body: lead across the top, then ruled columns beside the wire. */
	.broadsheet {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		row-gap: 1.5rem;
	}
	@media (min-width: 1024px) {
		.broadsheet {
			grid-template-columns: minmax(0, 1fr) 15rem;
			column-gap: 2rem;
		}
		.lead-region {
			grid-column: 1 / -1;
		}
		.column-wrap {
			grid-column: 1;
		}
		.wire-rail {
			grid-column: 2;
			grid-row: 2;
			padding-left: 1.25rem;
			border-left: 1px solid color-mix(in oklab, var(--color-line) 15%, transparent);
		}
	}
	.wire-rail {
		min-width: 0;
	}

	/* Two printed columns, split by one vertical rule. */
	.column-region {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		column-gap: 1.75rem;
		row-gap: 1rem;
	}
	@media (min-width: 640px) {
		.column-region {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.column-region::before {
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

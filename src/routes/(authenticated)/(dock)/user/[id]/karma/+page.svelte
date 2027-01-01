<!-- src/routes/(authenticated)/(dock)/user/[id]/karma/+page.svelte -->
<!-- How a player's community karma was earned: every upvote on their articles
     and every vote on their comments is worth one point. -->
<script lang="ts">
	import type { PageData } from "./$types";
	import FluentStar20Filled from "~icons/fluent/star-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentComment20Filled from "~icons/fluent/comment-20-filled";
	import FluentMedal20Filled from "~icons/fluent/medal-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import UserLink from "#lib/component/UserLink.svelte";
	import ProfileComposition from "../ProfileComposition.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button, type BadgeTone } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";

	let { data }: { data: PageData } = $props();

	const counted = $derived(data.articleVotes + data.votesOnComments + data.medalPoints);

	// A purely presentational ladder: karma has no game rank, so this only
	// names the band a total falls in and how far the next one is.
	const MILESTONES: ReadonlyArray<{ min: number; label: string; tone: BadgeTone }> = [
		{ min: 0, label: "Newcomer", tone: "neutral" },
		{ min: 25, label: "Voice", tone: "blue" },
		{ min: 100, label: "Contributor", tone: "green" },
		{ min: 250, label: "Respected", tone: "cyan" },
		{ min: 500, label: "Influential", tone: "amber" },
		{ min: 1000, label: "Esteemed", tone: "purple" },
		{ min: 2500, label: "Legend", tone: "orange" }
	];

	const tierIndex = $derived(MILESTONES.reduce((best, milestone, i) => (data.karma >= milestone.min ? i : best), 0));
	const tier = $derived(MILESTONES[tierIndex]!);
	const nextTier = $derived(MILESTONES[tierIndex + 1] ?? null);
	const progress = $derived(
		nextTier ? Math.min(100, Math.max(0, ((data.karma - tier.min) / (nextTier.min - tier.min)) * 100)) : 100
	);

	const segments = $derived([
		{
			label: "Article upvotes",
			value: data.articleVotes,
			color: "bg-primary",
			display: data.articleVotes.toLocaleString("en-US")
		},
		{
			label: "Comment votes",
			value: data.votesOnComments,
			color: "bg-friendly",
			display: data.votesOnComments.toLocaleString("en-US")
		},
		{
			label: "Medals",
			value: data.medalPoints,
			color: "bg-warning",
			display: data.medalPoints.toLocaleString("en-US")
		},
		{
			label: "Earlier activity",
			value: Math.max(0, data.karma - data.articleVotes - data.votesOnComments - data.medalPoints),
			color: "bg-fg-faint",
			display: Math.max(0, data.karma - data.articleVotes - data.votesOnComments - data.medalPoints).toLocaleString(
				"en-US"
			)
		}
	]);

	const events = $derived(data.recent);

	let showAllArticles = $state(false);
	let showAllComments = $state(false);
	const visibleArticles = $derived(showAllArticles ? data.articles : data.articles.slice(0, 5));
	const visibleComments = $derived(showAllComments ? data.comments : data.comments.slice(0, 5));
</script>

<svelte:head>
	<title>{data.user.name || "User"} · Karma · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Karma"
		kicker="Personnel file"
		subtitle="How this player's community points were earned: article upvotes, comment votes and medals."
		backHref="/user/{data.user.id}"
		backLabel="Personnel file"
		icon={FluentStar20Filled}
		documentTitle={false}
	>
		{#snippet actions()}
			<UserLink id={data.user.id} name={data.user.name} avatar={data.user.logo} size="sm" class="min-w-0" />
		{/snippet}
	</PageHeader>

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<div class="min-w-0 space-y-4">
			<!-- Standing: where the total sits on the ladder and how far the next band is. -->
			<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
				<div class="flex items-center justify-between gap-2">
					<h2 class="section-title flex items-center gap-2">
						<FluentTrophy20Filled class="size-4 text-warning" /> Community standing
					</h2>
					<Badge tone={tier.tone} size="xs">{tier.label}</Badge>
				</div>
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<p class="font-mono text-3xl font-bold leading-none text-primary-fg">{data.karma.toLocaleString()}</p>
					<p class="text-[10px] tracking-[0.18em] text-fg-muted uppercase">Community karma</p>
				</div>
				<div
					class="h-2 overflow-hidden rounded-full bg-line/15"
					role="img"
					aria-label="Progress to the next karma band"
				>
					<div class="h-full rounded-full bg-primary transition-all duration-700" style="width: {progress}%"></div>
				</div>
				<div class="flex flex-wrap justify-between gap-1 text-[10px] uppercase tracking-wide text-fg-muted">
					<span class="font-mono">{data.karma.toLocaleString()} karma</span>
					{#if nextTier}
						<span>Next: {nextTier.label} at {nextTier.min.toLocaleString()}</span>
					{:else}
						<span>Top band reached</span>
					{/if}
				</div>
				<ol class="flex flex-wrap gap-1.5">
					{#each MILESTONES as milestone, i (milestone.label)}
						<li
							class="rounded-sm border px-2 py-0.5 text-[10px] uppercase tracking-wide {i <= tierIndex
								? 'border-primary/35 bg-primary/10 text-primary-fg'
								: 'border-line/15 text-fg-muted'}"
						>
							{milestone.label}
						</li>
					{/each}
				</ol>
			</section>

			<!-- Per-source split: the composition bar, then the same numbers as rows. -->
			<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
				<h2 class="section-title flex items-center gap-2">
					<FluentStar20Filled class="size-4 text-primary-fg" /> How it adds up
				</h2>

				<ProfileComposition {segments} total={data.karma} ariaLabel="Karma by source" />

				<div class="overflow-x-auto">
					<div class="rounded-sm border border-line/20 min-w-[18rem]">
						<div
							class="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 border-b border-line/20 bg-surface-2/50 px-3 py-2 text-[10px] uppercase tracking-wide text-fg-muted"
						>
							<span>Source</span><span class="text-right">Votes</span><span class="text-right">Karma</span>
						</div>
						<div class="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 border-b border-line/10 px-3 py-2 text-sm">
							<span class="flex items-center gap-2">
								<FluentDocument20Filled class="size-4 shrink-0 text-fg-muted" /> Upvotes on articles
							</span>
							<span class="text-right font-mono text-fg-soft">{data.articleVotes.toLocaleString()}</span>
							<span class="text-right font-mono text-fg">+{data.articleVotes.toLocaleString()}</span>
						</div>
						<div class="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 border-b border-line/10 px-3 py-2 text-sm">
							<span class="flex items-center gap-2">
								<FluentComment20Filled class="size-4 shrink-0 text-fg-muted" /> Votes on comments
							</span>
							<span class="text-right font-mono text-fg-soft">{data.votesOnComments.toLocaleString()}</span>
							<span class="text-right font-mono text-fg">+{data.votesOnComments.toLocaleString()}</span>
						</div>
						<div class="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 border-b border-line/10 px-3 py-2 text-sm">
							<span class="flex items-center gap-2">
								<FluentMedal20Filled class="size-4 shrink-0 text-warning" /> Medals
							</span>
							<span class="text-right font-mono text-fg-soft">{data.medalCount.toLocaleString()}</span>
							<span class="text-right font-mono text-fg">+{data.medalPoints.toLocaleString()}</span>
						</div>
						<div class="flex justify-between bg-primary/10 px-3 py-2 text-sm font-semibold text-fg">
							<span class="flex items-center gap-2"><FluentStar20Filled class="size-4" /> Total karma</span>
							<span class="font-mono">{data.karma.toLocaleString()}</span>
						</div>
					</div>
				</div>
				{#if counted !== data.karma}
					<p class="text-xs text-fg-muted">
						The vote rows currently add up to {counted.toLocaleString()}. The recorded total may include past votes on
						deleted items.
					</p>
				{/if}
			</section>
		</div>

		<aside class="min-w-0 space-y-4" aria-label="Recent karma activity">
			<!-- Recent events: articles and comments merged newest first. -->
			<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
				<h2 class="section-title flex items-center gap-2">
					<FluentHistory20Filled class="size-4 text-primary-fg" /> Recent events
				</h2>
				{#if events.length}
					<ul class="divide-y divide-line/10">
						{#each events as event (event.key)}
							<li class="flex items-start gap-3 py-2">
								<span
									class="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-sm border border-line/15 bg-surface-2"
								>
									{#if event.kind === "article"}
										<FluentDocument20Filled class="size-4 text-primary-fg" />
									{:else}
										<FluentComment20Filled class="size-4 text-friendly-fg" />
									{/if}
								</span>
								<span class="min-w-0 flex-1">
									<a href={event.href} class="tap-target block truncate text-sm text-fg hover:text-primary-hover">
										{event.title}
									</a>
									{#if event.excerpt}
										<span class="mt-0.5 line-clamp-1 block text-xs text-fg-muted">{event.excerpt}</span>
									{/if}
									<span class="mt-0.5 block text-[10px] uppercase tracking-wide text-fg-muted">
										{event.kind === "article" ? "Article" : "Comment"} · {formatDate(event.createdAt)}
									</span>
								</span>
								<span class="shrink-0 font-mono text-sm text-fg-soft">+{event.votes}</span>
							</li>
						{/each}
					</ul>
				{:else}
					<EmptyState
						title="No activity yet"
						subtitle="Articles and comments will appear here once this player writes."
						class="p-6"
					/>
				{/if}
			</section>
		</aside>
	</div>

	<div class="grid items-start gap-4 lg:grid-cols-2">
		<!-- Top articles -->
		<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
			<div class="flex items-center justify-between gap-2">
				<h2 class="section-title">Top articles</h2>
				{#if data.articles.length > 5}
					<Button variant="ghost" size="xs" onclick={() => (showAllArticles = !showAllArticles)}>
						{showAllArticles ? "Show top 5" : `Show all ${data.articles.length}`}
					</Button>
				{/if}
			</div>
			{#if visibleArticles.length}
				<ul class="divide-y divide-line/10">
					{#each visibleArticles as article (article.id)}
						<li class="flex items-center justify-between gap-3 py-2 text-sm">
							<a href="/posts/{article.id}" class="tap-target min-w-0 truncate text-fg hover:text-primary-hover">
								{article.title}
							</a>
							<span class="shrink-0 font-mono text-fg-soft">+{article.votes} · {formatDate(article.createdAt)}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<EmptyState title="No articles yet" subtitle="Articles that receive upvotes will appear here." class="p-6" />
			{/if}
		</section>

		<!-- Most-voted comments -->
		<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
			<div class="flex items-center justify-between gap-2">
				<h2 class="section-title">Most-voted comments</h2>
				{#if data.comments.length > 5}
					<Button variant="ghost" size="xs" onclick={() => (showAllComments = !showAllComments)}>
						{showAllComments ? "Show top 5" : `Show all ${data.comments.length}`}
					</Button>
				{/if}
			</div>
			{#if visibleComments.length}
				<ul class="divide-y divide-line/10">
					{#each visibleComments as comment (comment.id)}
						<li class="py-2 text-sm">
							<div class="flex items-center justify-between gap-3">
								<a
									href="/posts/{comment.articleId}"
									class="tap-target min-w-0 truncate text-fg hover:text-primary-hover"
								>
									{comment.articleTitle}
								</a>
								<span class="shrink-0 font-mono text-fg-soft">
									+{comment.votes} · {formatDate(comment.createdAt)}
								</span>
							</div>
							<p class="mt-0.5 line-clamp-2 text-xs text-fg-muted">{comment.content}</p>
						</li>
					{/each}
				</ul>
			{:else}
				<EmptyState
					title="No comment votes yet"
					subtitle="Comments other players vote on will appear here."
					class="p-6"
				/>
			{/if}
		</section>
	</div>
</PageContainer>

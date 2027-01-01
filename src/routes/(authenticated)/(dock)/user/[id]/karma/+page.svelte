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
	import UserLink from "#lib/component/UserLink.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { formatDate } from "#lib/utils/formatting.js";

	let { data }: { data: PageData } = $props();

	const counted = $derived(data.articleVotes + data.votesOnComments + data.medalPoints);
	const events = $derived(data.recent);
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
		<section class="panel min-w-0 space-y-3 rounded-sm p-4 sm:p-5">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="section-title flex items-center gap-2">
					<FluentStar20Filled class="size-4 text-primary-fg" /> Karma breakdown
				</h2>
				<p class="font-mono text-3xl leading-none font-bold text-primary-fg">{data.karma.toLocaleString()}</p>
			</div>

			<div class="overflow-x-auto">
				<div class="min-w-[18rem] rounded-sm border border-line/20">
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

		<aside class="min-w-0" aria-label="Recent karma activity">
			<section class="panel space-y-3 rounded-sm p-4 sm:p-5">
				<h2 class="section-title flex items-center gap-2">
					<FluentHistory20Filled class="size-4 text-primary-fg" /> Recent activity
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
						title="No vote activity yet"
						subtitle="Upvotes on articles and comments will appear here."
						class="p-6"
					/>
				{/if}
			</section>
		</aside>
	</div>
</PageContainer>

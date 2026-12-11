<!-- src/routes/(authenticated)/(dock)/newspaper/[id]/+page.svelte -->
<!-- A newspaper's front page: masthead, lead story, the rest of the edition
     and the newsroom. -->
<script lang="ts">
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentChartMultiple20Regular from "~icons/fluent/chart-multiple-20-regular";
	import FluentAlert20Filled from "~icons/fluent/alert-20-filled";
	import FluentAlertOff20Filled from "~icons/fluent/alert-off-20-filled";
	import FluentSettings20Filled from "~icons/fluent/settings-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import MdiNewspaper from "~icons/mdi/newspaper";
	import { enhance } from "$app/forms";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button, IconButton } from "#lib/component/ui/index.js";
	import ArticleCard from "#lib/component/press/ArticleCard.svelte";
	import { formatDate } from "#lib/utils/formatting.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import EditNewspaperSheet from "./EditNewspaperSheet.svelte";

	let { data } = $props();
	let isSubscribing = $state(false);
	let showEditNewspaperSheet = $state(false);
	let subscribeForm = $state<HTMLFormElement>();

	const description = $derived(
		data.newspaper.background || `Read the latest news from ${data.newspaper.name} on PsyOps.`
	);
	const canWrite = $derived(!!data.userRole);
	const canSeeStats = $derived(data.userRole === "owner" || data.userRole === "editor");
	const lead = $derived(data.articles[0]);
	const rest = $derived(data.articles.slice(1));
	const roleLabel = { owner: "Publisher", editor: "Editor", author: "Writer" } as const;
	const roleTone = { owner: "blue", editor: "purple", author: "neutral" } as const;
	const latestIssue = $derived(data.articles[0]?.createdAt ?? null);

	let showAllStaff = $state(false);
</script>

<svelte:head>
	<title>{data.newspaper.name} · PsyOps</title>
	<meta name="description" content={description} />

	<!-- Open Graph -->
	<meta property="og:type" content="website" />
	<meta property="og:title" content={data.newspaper.name} />
	<meta property="og:description" content={description} />
	{#if data.newspaper.logoUrl}
		<meta property="og:image" content={data.newspaper.logoUrl} />
	{/if}

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content={data.newspaper.name} />
	<meta name="twitter:description" content={description} />
	{#if data.newspaper.logoUrl}
		<meta name="twitter:image" content={data.newspaper.logoUrl} />
	{/if}
</svelte:head>

<PageContainer maxWidth="5xl">
	<!-- Masthead -->
	<header class="panel relative overflow-hidden rounded-sm">
		<div class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary/70 via-line/30 to-transparent"></div>

		{#if data.userRole === "owner"}
			<IconButton
				icon={FluentSettings20Filled}
				label="Edit newspaper"
				variant="secondary"
				size="sm"
				class="absolute top-3 right-3 z-10"
				onclick={() => (showEditNewspaperSheet = true)}
			/>
		{/if}

		<div class="px-4 pt-6 pb-4 text-center sm:px-8 sm:pt-8">
			<p class="mb-3 font-mono text-[9px] uppercase tracking-[0.3em] text-fg-muted">The PsyOps Press</p>

			<Logo
				src={data.newspaper.logoUrl}
				alt=""
				class="mx-auto size-14 rounded-sm border border-line/15 sm:size-16"
				placeholderIcon={MdiNewspaper}
				placeholderGradient="from-surface-6 to-surface-6"
			/>

			<h1
				class="mt-3 border-b-2 border-line/20 pb-3 font-serif text-[2.25rem] leading-[1.05] tracking-tight text-fg break-words sm:text-5xl"
			>
				{data.newspaper.name}
			</h1>

			<p
				class="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted"
			>
				<span>No. {String(data.newspaper.id).padStart(4, "0")}</span>
				<span aria-hidden="true">·</span>
				<span>Est. {formatDate(data.newspaper.createdAt)}</span>
				<span aria-hidden="true">·</span>
				<span>{data.subscriberCount} readers</span>
			</p>

			{#if data.newspaper.background}
				<p class="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-fg-soft sm:text-base">
					{data.newspaper.background}
				</p>
			{/if}

			<div class="mt-3 flex justify-center">
				<UserLink id={data.owner.id} name={data.owner.name} avatar={data.owner.logoUrl} subtitle="Publisher" />
			</div>
		</div>

		<dl
			class="grid grid-cols-2 divide-x divide-y divide-line/10 border-t border-line/10 text-left sm:grid-cols-4 sm:divide-y-0"
		>
			<div class="min-w-0 px-3 py-2.5">
				<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
					<FluentPeople20Filled class="size-3.5 shrink-0 text-friendly" />
					Readers
				</dt>
				<dd class="mt-0.5 font-mono text-base text-fg">{data.subscriberCount.toLocaleString()}</dd>
			</div>
			<div class="min-w-0 px-3 py-2.5">
				<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
					<FluentDocument20Filled class="size-3.5 shrink-0 text-positive" />
					Stories
				</dt>
				<dd class="mt-0.5 font-mono text-base text-fg">{data.articleCount.toLocaleString()}</dd>
			</div>
			<div class="min-w-0 px-3 py-2.5">
				<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
					<FluentPeople20Filled class="size-3.5 shrink-0 text-primary-fg" />
					Staff
				</dt>
				<dd class="mt-0.5 font-mono text-base text-fg">{data.staff.length}</dd>
			</div>
			<div class="min-w-0 px-3 py-2.5">
				<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
					<FluentCalendar20Filled class="size-3.5 shrink-0" />
					Founded
				</dt>
				<dd class="mt-0.5 truncate font-mono text-base text-fg">{formatDate(data.newspaper.createdAt)}</dd>
			</div>
		</dl>

		<div class="flex flex-wrap items-center justify-center gap-2 border-t border-line/10 px-4 py-3">
			{#if canWrite}
				<Button variant="primary" href="/posts/new?newspaper={data.newspaper.id}" icon={FluentEdit20Filled}>
					Write
				</Button>
			{/if}
			<form
				id="subscribe"
				bind:this={subscribeForm}
				method="POST"
				action="?/{data.isSubscribed ? 'unsubscribe' : 'subscribe'}"
				use:enhance={() => {
					isSubscribing = true;
					const subscribing = !data.isSubscribed;
					return async ({ update, result }) => {
						await update();
						isSubscribing = false;
						toastResult(result);
						if (result.type === "success" && subscribing) celebrate(subscribeForm);
					};
				}}
				class="scroll-mt-4 rounded-sm"
			>
				<Button
					type="submit"
					variant={data.isSubscribed ? "soft-emerald" : canWrite ? "soft-blue" : "primary"}
					loading={isSubscribing}
					icon={data.isSubscribed ? FluentAlertOff20Filled : FluentAlert20Filled}
				>
					{data.isSubscribed ? "Subscribed" : "Subscribe"}
				</Button>
			</form>
			{#if canSeeStats}
				<IconButton
					icon={FluentChartMultiple20Regular}
					label="Statistics"
					variant="secondary"
					href="/newspaper/{data.newspaper.id}/statistics"
				/>
			{/if}
			{#if data.userRole}
				<Badge tone={roleTone[data.userRole]} size="sm" class="ml-auto sm:ml-0">
					You: {roleLabel[data.userRole]}
				</Badge>
			{/if}
		</div>
	</header>

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
		<!-- The edition -->
		<section class="flex min-w-0 flex-col gap-2">
			<div class="flex items-center justify-between gap-2">
				<h2 class="section-title">Latest edition</h2>
				<span class="font-mono text-xs text-fg-muted">
					{#if data.articleCount > data.articles.length}
						Latest {data.articles.length} of {data.articleCount}
					{:else}
						{data.articleCount} {data.articleCount === 1 ? "story" : "stories"}
					{/if}
				</span>
			</div>

			{#if lead}
				<ArticleCard article={lead} lead showNewspaper={false} />
				{#if rest.length}
					<div class="grid gap-2 sm:grid-cols-2">
						{#each rest as article (article.id)}
							<ArticleCard {article} showNewspaper={false} />
						{/each}
					</div>
				{/if}
			{:else}
				<EmptyState icon={MdiNewspaper} title="No stories yet" subtitle="The presses are ready for a first edition.">
					{#snippet actions()}
						{#if canWrite}
							<Button variant="primary" href="/posts/new?newspaper={data.newspaper.id}" icon={FluentEdit20Filled}>
								Write the first story
							</Button>
						{/if}
					{/snippet}
				</EmptyState>
			{/if}
		</section>

		<aside class="flex min-w-0 flex-col gap-3 lg:sticky lg:top-6">
			<!-- Newsroom -->
			<section id="staff" class="panel scroll-mt-4 rounded-sm p-4">
				<div class="flex items-center justify-between gap-2">
					<h2 class="section-title">Newsroom</h2>
					<span class="font-mono text-xs text-friendly">{data.staff.length}</span>
				</div>
				<ul class="mt-3 space-y-3">
					{#each showAllStaff ? data.staff : data.staff.slice(0, 6) as member (member.id)}
						<li>
							<UserLink id={member.id} name={member.name} avatar={member.logo} subtitle={roleLabel[member.role]} />
						</li>
					{/each}
				</ul>
				{#if data.staff.length > 6}
					<button
						type="button"
						class="mt-3 text-xs text-friendly transition-colors hover:text-friendly-fg"
						onclick={() => (showAllStaff = !showAllStaff)}
					>
						{showAllStaff ? "Show fewer" : `Show all ${data.staff.length}`}
					</button>
				{/if}
			</section>

			<!-- Side facts -->
			<section class="panel rounded-sm p-4">
				<h2 class="section-title">The paper</h2>
				<dl class="mt-3 divide-y divide-line/10 text-sm">
					<div class="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
						<dt class="flex items-center gap-1.5 text-fg-muted">
							<FluentHistory20Filled class="size-3.5" />Founded
						</dt>
						<dd class="font-mono text-xs text-fg">{formatDate(data.newspaper.createdAt)}</dd>
					</div>
					<div class="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
						<dt class="flex items-center gap-1.5 text-fg-muted">
							<FluentDocument20Filled class="size-3.5" />Stories
						</dt>
						<dd class="font-mono text-xs text-fg">{data.articleCount}</dd>
					</div>
					<div class="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
						<dt class="flex items-center gap-1.5 text-fg-muted">
							<FluentPeople20Filled class="size-3.5" />Readers
						</dt>
						<dd class="font-mono text-xs text-fg">{data.subscriberCount}</dd>
					</div>
					<div class="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
						<dt class="flex items-center gap-1.5 text-fg-muted">
							<FluentCalendar20Filled class="size-3.5" />Latest issue
						</dt>
						<dd class="font-mono text-xs text-fg">
							{latestIssue ? formatDate(latestIssue) : "None yet"}
						</dd>
					</div>
				</dl>
			</section>

			<!-- Read state -->
			<section class="panel rounded-sm p-4">
				<h2 class="section-title">Your read</h2>
				{#if data.isSubscribed}
					<p class="mt-3 flex items-center gap-2 text-sm font-medium text-positive-fg">
						<FluentCheckmark20Filled class="size-4 shrink-0" />
						Subscribed
					</p>
					<p class="mt-1 text-xs text-fg-muted">
						{#if data.subscribedAt}
							Since {formatDate(data.subscribedAt)}. Every edition lands in your feed.
						{:else}
							Every edition lands in your feed.
						{/if}
					</p>
					<a
						href="#subscribe"
						class="mt-3 inline-flex items-center gap-1 text-xs text-fg-muted transition-colors hover:text-fg"
					>
						Manage subscription
					</a>
				{:else}
					<p class="mt-3 text-sm font-medium text-fg">Not subscribed</p>
					<p class="mt-1 text-xs text-fg-muted">
						{data.subscriberCount}
						{data.subscriberCount === 1 ? "reader follows" : "readers follow"} this paper. Subscribe to keep its editions
						in your feed.
					</p>
					<a
						href="#subscribe"
						class="mt-3 inline-flex items-center gap-1 text-xs text-friendly transition-colors hover:text-friendly-fg"
					>
						Subscribe above
					</a>
				{/if}
			</section>
		</aside>
	</div>
</PageContainer>

<!-- Edit Newspaper Bottom Sheet -->
{#if data.userRole === "owner" && data.editForm}
	<EditNewspaperSheet
		bind:open={showEditNewspaperSheet}
		editForm={data.editForm}
		newspaperName={data.newspaper.name}
		currentLogo={data.newspaper.logoUrl}
		editCost={data.editCost}
		userBalance={data.userBalance}
		canAfford={data.canAffordEdit}
	/>
{/if}

<!-- src/routes/(authenticated)/(dock)/newspaper/[id]/+page.svelte -->
<!-- A newspaper's front page: masthead, lead story, the rest of the edition
     and the newsroom. -->
<script lang="ts">
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentChartMultiple20Regular from "~icons/fluent/chart-multiple-20-regular";
	import FluentAlert20Filled from "~icons/fluent/alert-20-filled";
	import FluentAlertOff20Filled from "~icons/fluent/alert-off-20-filled";
	import FluentSettings20Filled from "~icons/fluent/settings-20-filled";
	import MdiNewspaper from "~icons/mdi/newspaper";
	import { enhance } from "$app/forms";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button, IconButton } from "#lib/component/ui/index.js";
	import ArticleCard from "#lib/component/press/ArticleCard.svelte";
	import { formatDate } from "#lib/utils/formatting.js";
	import { dtgDate } from "#lib/utils/dtg.js";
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
	// The edition is dated by its newest story, falling back to the founding day.
	const editionDate = $derived(data.articles[0]?.createdAt ?? data.newspaper.createdAt);
	const roleLabel = { owner: "Publisher", editor: "Editor", author: "Writer" } as const;
	const roleTone = { owner: "blue", editor: "purple", author: "neutral" } as const;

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
	<header class="paper relative overflow-hidden rounded-sm px-4 pt-4 pb-3 sm:px-8 sm:pt-5">
		<div
			class="flex items-center gap-2 border-b border-ink/20 pb-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted"
		>
			<span class="shrink-0">The PsyOps Press</span>
			<span class="mx-auto hidden truncate md:inline">All editions final · printed on the console</span>
			<span class="ml-auto shrink-0 md:ml-0">{dtgDate(editionDate)} · UTC</span>
		</div>

		<div class="pt-4 text-center">
			<Logo
				src={data.newspaper.logoUrl}
				alt=""
				class="mx-auto size-12 sm:size-14"
				placeholderIcon={MdiNewspaper}
				placeholderGradient="from-surface-6 to-surface-6"
			/>

			<h1 class="mt-2 font-serif text-[2.5rem] leading-[0.95] tracking-tight text-fg break-words sm:text-6xl">
				{data.newspaper.name}
			</h1>

			{#if data.newspaper.background}
				<p class="mx-auto mt-2 max-w-xl font-serif text-sm italic leading-snug text-fg-soft sm:text-base">
					{data.newspaper.background}
				</p>
			{/if}

			<div class="mt-2 flex justify-center">
				<UserLink id={data.owner.id} name={data.owner.name} avatar={data.owner.logoUrl} subtitle="Publisher" />
			</div>
		</div>

		<!-- Folio: volume, issue, edition date, price -->
		<div
			class="mt-3 border-y-[3px] border-double border-ink/35 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted"
		>
			<div class="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
				<span>Vol. I</span>
				<span aria-hidden="true">·</span>
				<span>No. {String(data.newspaper.id).padStart(4, "0")}</span>
				<span aria-hidden="true">·</span>
				<time datetime={new Date(editionDate).toISOString()}>{dtgDate(editionDate)}</time>
				<span aria-hidden="true">·</span>
				<span>Price: 10¢</span>
			</div>
		</div>

		<!-- Printed data line: the four figures, set as one line -->
		<dl
			class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted"
		>
			<div class="flex items-baseline gap-1">
				<dt>Readers</dt>
				<dd class="font-bold text-fg">{data.subscriberCount.toLocaleString()}</dd>
			</div>
			<span aria-hidden="true" class="text-fg-faint">·</span>
			<div class="flex items-baseline gap-1">
				<dt>Stories</dt>
				<dd class="font-bold text-fg">{data.articleCount.toLocaleString()}</dd>
			</div>
			<span aria-hidden="true" class="text-fg-faint">·</span>
			<div class="flex items-baseline gap-1">
				<dt>Staff</dt>
				<dd class="font-bold text-fg">{data.staff.length}</dd>
			</div>
			<span aria-hidden="true" class="text-fg-faint">·</span>
			<div class="flex items-baseline gap-1">
				<dt>Founded</dt>
				<dd class="font-bold text-fg">{formatDate(data.newspaper.createdAt)}</dd>
			</div>
		</dl>
	</header>

	<!-- Masthead actions -->
	<div class="flex flex-wrap items-center gap-2">
		{#if data.userRole === "owner"}
			<IconButton
				icon={FluentSettings20Filled}
				label="Edit newspaper"
				variant="secondary"
				size="sm"
				onclick={() => (showEditNewspaperSheet = true)}
			/>
		{/if}
		{#if canWrite}
			<Button variant="primary" href="/posts/new?newspaper={data.newspaper.id}" icon={FluentEdit20Filled}>Write</Button>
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
		{#if data.isSubscribed && data.subscribedAt}
			<span class="text-xs text-fg-muted">Subscribed since {formatDate(data.subscribedAt)}</span>
		{/if}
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

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
		<!-- The edition, set as a printed front page -->
		<section class="paper min-w-0 rounded-sm px-4 py-4 sm:px-6 sm:py-5">
			<div class="flex items-baseline justify-between gap-2 border-b-2 border-ink/30 pb-1">
				<h2 class="font-serif text-xl leading-none text-fg">Latest edition</h2>
				<span class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
					{#if data.articleCount > data.articles.length}
						Latest {data.articles.length} of {data.articleCount}
					{:else}
						{data.articleCount}
						{data.articleCount === 1 ? "story" : "stories"}
					{/if}
				</span>
			</div>

			{#if lead}
				<div class="mt-4">
					<ArticleCard article={lead} variant="lead" showNewspaper={false} />
				</div>
				{#if rest.length}
					<div class="edition-grid mt-5">
						{#each rest as article (article.id)}
							<ArticleCard {article} variant="column" showNewspaper={false} />
						{/each}
					</div>
				{/if}
			{:else}
				<div class="py-6">
					<EmptyState icon={MdiNewspaper} title="No stories yet" subtitle="The presses are ready for a first edition.">
						{#snippet actions()}
							{#if canWrite}
								<Button variant="primary" href="/posts/new?newspaper={data.newspaper.id}" icon={FluentEdit20Filled}>
									Write the first story
								</Button>
							{/if}
						{/snippet}
					</EmptyState>
				</div>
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

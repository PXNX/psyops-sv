<!-- src/routes/(authenticated)/(dock)/newspaper/[id]/+page.svelte -->
<!-- A newspaper's front page as one broadsheet sheet: nameplate and folio,
     the lead story, ruled columns, the newsroom standing box and the reader's
     service coupon. -->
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
	import { Button, IconButton } from "#lib/component/ui/index.js";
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
	const issueNo = $derived(String(data.newspaper.id).padStart(4, "0"));
	const roleLabel = { owner: "Publisher", editor: "Editor", author: "Writer" } as const;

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

<PageContainer maxWidth="6xl">
	<!-- One broadsheet sheet -->
	<article class="paper relative overflow-hidden rounded-sm px-4 pt-4 pb-3 sm:px-8 sm:pt-5">
		<!-- Running strip -->
		<div
			class="flex items-center gap-2 border-b border-ink/20 pb-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted"
		>
			<span class="shrink-0">The PsyOps Press</span>
			<span class="mx-auto hidden truncate md:inline">All editions final · printed on the console</span>
			<span class="ml-auto shrink-0 md:ml-0">{dtgDate(editionDate)} · UTC</span>
		</div>

		<!-- Nameplate with ear boxes -->
		<div class="grid grid-cols-3 items-end gap-3 pt-4 pb-3 text-center">
			<p class="hidden font-mono text-[8px] uppercase leading-relaxed tracking-[0.18em] text-fg-muted sm:block">
				Vol. I<br />No. {issueNo}
			</p>
			<div class="col-span-3 sm:col-span-1">
				<Logo
					src={data.newspaper.logoUrl}
					alt=""
					class="mx-auto size-10 sm:size-12"
					placeholderIcon={MdiNewspaper}
					placeholderGradient="from-surface-6 to-surface-6"
				/>
				<h1 class="mt-2 font-serif text-[2.5rem] leading-[0.95] tracking-tight text-fg break-words sm:text-6xl">
					{data.newspaper.name}
				</h1>
			</div>
			<p
				class="hidden text-right font-mono text-[8px] uppercase leading-relaxed tracking-[0.18em] text-fg-muted sm:block"
			>
				Price 10¢<br />Founded {formatDate(data.newspaper.createdAt)}
			</p>
		</div>

		{#if data.newspaper.background}
			<p class="mx-auto max-w-2xl text-center font-serif text-sm italic leading-snug text-fg-soft sm:text-base">
				{data.newspaper.background}
			</p>
		{/if}

		<div class="mt-2 flex justify-center">
			<UserLink id={data.owner.id} name={data.owner.name} avatar={data.owner.logoUrl} subtitle="Publisher" />
		</div>

		<!-- Folio -->
		<div
			class="mt-3 border-y-[3px] border-double border-ink/35 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted"
		>
			<div class="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
				<span>Vol. I</span>
				<span aria-hidden="true">·</span>
				<span>No. {issueNo}</span>
				<span aria-hidden="true">·</span>
				<time datetime={new Date(editionDate).toISOString()}>{dtgDate(editionDate)}</time>
				<span aria-hidden="true">·</span>
				<span>Price: 10¢</span>
				<span aria-hidden="true">·</span>
				<span>Final edition</span>
			</div>
		</div>

		<!-- Printed data line -->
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

		<!-- Edition running head -->
		<div class="mt-3 flex items-baseline gap-2 border-b-2 border-ink/30 pb-1">
			<h2 class="font-serif text-2xl leading-none text-fg">The Latest Edition</h2>
			<span class="ml-auto font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
				{#if data.articleCount > data.articles.length}
					Latest {data.articles.length} of {data.articleCount}
				{:else}
					{data.articleCount} {data.articleCount === 1 ? "story" : "stories"}
				{/if}
			</span>
		</div>

		{#if lead}
			<!-- Lead story across the sheet -->
			<div class="mt-4">
				<ArticleCard article={lead} variant="lead" showNewspaper={false} />
			</div>

			<!-- Lower deck: ruled columns and the newsroom standing box -->
			<div class="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_14rem]">
				{#if rest.length}
					<div class="edition-grid">
						{#each rest as article (article.id)}
							<ArticleCard {article} variant="column" showNewspaper={false} />
						{/each}
					</div>
				{:else}
					<p class="font-serif text-sm italic text-fg-muted">This edition has run its single story.</p>
				{/if}

				<aside id="staff" class="scroll-mt-4 border-t border-ink/30 pt-2 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
					<div class="flex items-baseline gap-2 border-b border-ink/20 pb-1">
						<h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-fg">Newsroom</h2>
						<span class="ml-auto font-mono text-[10px] text-fg-muted">{data.staff.length}</span>
					</div>
					<ul class="mt-2.5 space-y-2.5">
						{#each showAllStaff ? data.staff : data.staff.slice(0, 6) as member (member.id)}
							<li>
								<UserLink id={member.id} name={member.name} avatar={member.logo} subtitle={roleLabel[member.role]} />
							</li>
						{/each}
					</ul>
					{#if data.staff.length > 6}
						<button
							type="button"
							class="tap-target mt-2.5 inline-flex min-h-10 items-center font-mono text-[9px] uppercase tracking-[0.14em] text-ink-link transition-colors hover:text-fg"
							onclick={() => (showAllStaff = !showAllStaff)}
						>
							{showAllStaff ? "Show fewer" : `Show all ${data.staff.length}`}
						</button>
					{/if}
				</aside>
			</div>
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

		<!-- Reader's service coupon -->
		<div class="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-dashed border-ink/30 pt-3">
			<span class="font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted">Reader's service</span>

			{#if canWrite}
				<Button variant="secondary" size="sm" href="/posts/new?newspaper={data.newspaper.id}" icon={FluentEdit20Filled}>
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
					size="sm"
					variant={data.isSubscribed ? "secondary" : "primary"}
					loading={isSubscribing}
					icon={data.isSubscribed ? FluentAlertOff20Filled : FluentAlert20Filled}
				>
					{data.isSubscribed ? "Subscribed" : "Subscribe"}
				</Button>
			</form>

			{#if data.isSubscribed && data.subscribedAt}
				<span class="font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
					Since {formatDate(data.subscribedAt)}
				</span>
			{/if}

			{#if canSeeStats}
				<IconButton
					icon={FluentChartMultiple20Regular}
					label="Statistics"
					variant="secondary"
					size="sm"
					href="/newspaper/{data.newspaper.id}/statistics"
				/>
			{/if}

			{#if data.userRole === "owner"}
				<IconButton
					icon={FluentSettings20Filled}
					label="Edit newspaper"
					variant="secondary"
					size="sm"
					onclick={() => (showEditNewspaperSheet = true)}
				/>
			{/if}

			{#if data.userRole}
				<span
					class="ml-auto border border-ink/40 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted"
				>
					You: {roleLabel[data.userRole]}
				</span>
			{/if}
		</div>
	</article>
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

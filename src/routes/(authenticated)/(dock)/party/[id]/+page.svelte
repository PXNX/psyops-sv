<!-- src/routes/party/[id]/+page.svelte -->
<!-- A party as a rally poster: emblem, name, manifesto and leadership, with
     the roster kept on its own page. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentPersonAdd20Filled from "~icons/fluent/person-add-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentMail20Filled from "~icons/fluent/mail-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import PartyTag from "#lib/component/PartyTag.svelte";
	import { Badge, Button, IconButton } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import EditPartySheet from "./EditPartySheet.svelte";

	const { data, form } = $props();

	let showEditPartySheet = $state(false);
	let joining = $state(false);

	const leader = $derived(data.members.find((m) => m.role === "leader"));
	const tag = $derived({ abbreviation: data.party.abbreviation, color: data.party.color });
</script>

<svelte:head>
	<title>{data.party.name}</title>
	<meta
		name="description"
		content={data.party.description ||
			`${data.party.name} (${data.party.abbreviation || ""}) political party in ${data.party.state.name} on PsyOps.`}
	/>
	<meta property="og:type" content="website" />
	<meta property="og:title" content={data.party.name} />
	<meta
		property="og:description"
		content={data.party.description ||
			`${data.party.name} (${data.party.abbreviation || ""}) political party in ${data.party.state.name} on PsyOps.`}
	/>
	{#if data.party.logoUrl}
		<meta property="og:image" content={data.party.logoUrl} />
	{/if}
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content={data.party.name} />
	<meta
		name="twitter:description"
		content={data.party.description ||
			`${data.party.name} (${data.party.abbreviation || ""}) political party in ${data.party.state.name} on PsyOps.`}
	/>
	{#if data.party.logoUrl}
		<meta name="twitter:image" content={data.party.logoUrl} />
	{/if}
</svelte:head>

<PageContainer maxWidth="5xl">
	<!-- Rally poster: identity and the actions, no roster -->
	<article id="party-poster" class="panel relative overflow-hidden rounded-sm">
		<div class="h-1.5" style:background-color={data.party.color}></div>

		<div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
			<div
				class="mx-auto size-20 shrink-0 overflow-hidden rounded-full border-4 animate-pop-in sm:mx-0"
				style="background-color: {data.party.color}; border-color: {data.party.color}"
			>
				{#if data.party.logoUrl}
					<img decoding="async" src={data.party.logoUrl} alt={data.party.name} class="size-full object-cover" />
				{:else}
					<div class="flex size-full items-center justify-center">
						<FluentPeople20Filled class="size-9 text-fg" />
					</div>
				{/if}
			</div>

			<div class="min-w-0 flex-1">
				<div class="flex items-start justify-between gap-3">
					<div class="min-w-0">
						<h1
							class="break-words font-serif text-2xl font-black uppercase leading-none tracking-tight text-fg sm:text-4xl"
						>
							{data.party.name}
						</h1>
						<div class="mt-2 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
							<PartyTag abbreviation={data.party.abbreviation} color={data.party.color} />
							{#if data.party.ideology}<Badge tone="purple" size="xs">{data.party.ideology}</Badge>{/if}
							<a href="/state/{data.party.state.id}" class="flex items-center gap-1 hover:text-primary-hover">
								{#if data.party.state.logo}
									<img decoding="async" src={data.party.state.logo} alt="" class="size-4 rounded-sm" />
								{:else}
									<FluentBuildingGovernment20Filled class="size-3.5" />
								{/if}
								{data.party.state.name}
							</a>
							<span>· Est. {formatDate(data.party.foundedAt)}</span>
						</div>
					</div>
					{#if data.isLeader}
						<IconButton
							icon={FluentEdit20Filled}
							label="Edit Party"
							variant="secondary"
							size="sm"
							onclick={() => (showEditPartySheet = true)}
						/>
					{/if}
				</div>

				<!-- What you can do here -->
				<div class="mt-4 flex flex-wrap items-center gap-2">
					{#if !data.isMember && data.canJoin}
						<form
							method="POST"
							action="?/join"
							use:enhance={() => {
								joining = true;
								return async ({ result, update }) => {
									await update();
									joining = false;
									if (result.type === "success") celebrate(document.getElementById("party-poster"));
								};
							}}
						>
							<Button type="submit" variant="primary" icon={FluentPersonAdd20Filled} loading={joining}>
								{data.party.autoAcceptMembers ? "Join the party" : "Apply to join"}
							</Button>
						</form>
					{:else if data.hasApplied}
						<Badge tone="amber" size="md">Application pending</Badge>
					{/if}
					{#if data.isMember}
						<Button href="/chat?type=party" variant="soft-emerald" size="sm" icon={FluentChat20Filled}>
							Party chat
						</Button>
					{/if}
					{#if data.isLeader}
						<Button href="/inbox" variant="soft-blue" size="sm" icon={FluentMail20Filled}>Broadcast</Button>
					{/if}
					<Button href="/party/{data.party.id}/history" variant="ghost" size="sm" iconRight={FluentArrowRight20Filled}>
						History
					</Button>
				</div>
			</div>
		</div>
	</article>

	<!-- Feedback -->
	{#if form?.error}
		<div
			class="mt-4 bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4 flex items-center gap-3 text-sm"
		>
			{form.error}
		</div>
	{/if}
	{#if form?.success}
		<div
			class="mt-4 bg-positive-bg/18 border border-positive/30 text-positive-fg rounded-sm p-4 flex items-center gap-3 text-sm animate-rise-in"
		>
			{form.success}
		</div>
	{/if}

	<div class="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<div class="min-w-0 space-y-4">
			<!-- Manifesto -->
			<section class="panel rounded-sm p-5">
				<h2 class="section-title">Manifesto</h2>
				{#if data.party.description}
					<blockquote
						class="mt-3 whitespace-pre-line border-l-2 pl-4 font-serif text-base italic leading-relaxed text-fg-body"
						style="border-color: {data.party.color}66"
					>
						{data.party.description}
					</blockquote>
				{:else}
					<p class="mt-2 text-sm text-fg-muted">The party has not written a manifesto yet.</p>
				{/if}
			</section>

			<!-- Leadership: one card, the roster lives elsewhere -->
			<section class="panel rounded-sm p-5 space-y-3">
				<h2 class="section-title">Leadership</h2>
				{#if leader}
					<div class="panel-muted rounded-sm p-3 flex items-center gap-3" style="border-color: {data.party.color}66">
						<UserLink
							size="md"
							id={leader.userId}
							name={leader.user.profile?.name}
							avatar={leader.user.profile?.logo}
							party={tag}
							subtitle="Party leader"
							class="flex-1"
						/>
					</div>
				{:else}
					<p class="text-sm text-fg-muted">No leader yet.</p>
				{/if}
			</section>
		</div>

		<aside class="min-w-0 space-y-4">
			<!-- At a glance: every number links out exactly once -->
			<section class="panel rounded-sm p-4">
				<h2 class="section-title">At a glance</h2>
				<dl class="mt-2 divide-y divide-line/10 text-sm">
					<div class="flex items-center justify-between gap-3 py-2">
						<dt class="text-fg-muted">Members</dt>
						<dd>
							<a
								href="/party/{data.party.id}/member"
								class="inline-flex items-center gap-1 font-semibold text-fg hover:text-primary-hover"
							>
								{data.party.memberCount}
								<FluentArrowRight20Filled class="size-3" />
							</a>
						</dd>
					</div>
					<div class="flex items-center justify-between gap-3 py-2">
						<dt class="text-fg-muted">Seats</dt>
						<dd>
							<a
								href="/state/{data.party.state.id}/parliament"
								class="inline-flex items-center gap-1 font-semibold text-fg hover:text-primary-hover"
							>
								{data.parliamentSeats || 0}
								<FluentArrowRight20Filled class="size-3" />
							</a>
						</dd>
					</div>
					<div class="flex items-center justify-between gap-3 py-2">
						<dt class="text-fg-muted">Rank</dt>
						<dd class="font-mono font-semibold text-fg">#{data.partyRank || "—"}</dd>
					</div>
					<div class="flex items-center justify-between gap-3 py-2">
						<dt class="text-fg-muted">Founded</dt>
						<dd class="text-fg">{formatDate(data.party.foundedAt)}</dd>
					</div>
					<div class="flex items-center justify-between gap-3 py-2">
						<dt class="text-fg-muted">Membership</dt>
						<dd class="text-fg">{data.party.autoAcceptMembers ? "Open" : "Approval"}</dd>
					</div>
				</dl>
			</section>

			<!-- Your membership -->
			{#if data.isMember}
				<section class="panel rounded-sm p-4 space-y-3">
					<h2 class="section-title">Your membership</h2>
					<p class="text-xs text-fg-muted">Member since {formatDate(data.memberSince!)}.</p>
					{#if !data.isLeader}
						<form method="POST" action="?/leave" use:enhance>
							<Button type="submit" variant="soft-red" size="xs" icon={FluentDismiss20Filled}>Leave party</Button>
						</form>
					{/if}
				</section>
			{/if}
		</aside>
	</div>
</PageContainer>

<!-- Edit Party Bottom Sheet -->
{#if data.isLeader && data.editForm}
	<EditPartySheet
		bind:open={showEditPartySheet}
		editForm={data.editForm}
		currentLogo={data.party.logoUrl}
		editCost={data.partyEditCost}
		userBalance={data.partyEditUserBalance}
		canAfford={data.canAffordPartyEdit}
		isOnCooldown={data.isPartyEditOnCooldown}
		cooldownEndsAt={data.partyEditCooldownEndsAt}
		cooldownHours={data.partyEditCooldownHours}
	/>
{/if}

<!-- src/routes/party/[id]/+page.svelte -->
<!-- A party as a rally poster: emblem, name, manifesto and leadership, with
     the roster kept on its own page. -->
<script lang="ts">
	import Muster from "#lib/component/live/Muster.svelte";
	import { enhance } from "$app/forms";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentPersonAdd20Filled from "~icons/fluent/person-add-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentMail20Filled from "~icons/fluent/mail-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentCrown20Filled from "~icons/fluent/crown-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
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
	const deputies = $derived(data.members.filter((m) => m.role === "deputy"));
	const officers = $derived(data.members.filter((m) => m.role === "leader" || m.role === "deputy"));
	const tag = $derived({ abbreviation: data.party.abbreviation, color: data.party.color });

	const roleRank = (role: string) => (role === "leader" ? 0 : role === "deputy" ? 1 : 2);
	const roleLabel = (role: string) =>
		role === "leader" ? "Party leader" : role === "deputy" ? "Deputy leader" : "Member";
	// The six most senior members, for the preview under the manifesto.
	const rosterPreview = $derived(
		data.members
			.toSorted((a, b) => roleRank(a.role) - roleRank(b.role) || a.joinedAt.localeCompare(b.joinedAt))
			.slice(0, 6)
	);
</script>

<svelte:head>
	<title>{data.party.name} · PsyOps</title>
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
	<article id="party-poster" class="paper relative overflow-hidden rounded-sm">
		<div class="h-3" style:background-color={data.party.color}></div>

		<div class="relative px-5 py-6 sm:px-8 sm:py-7">
			<!-- Poster kicker -->
			<div class="flex items-start justify-between gap-3">
				<p class="font-mono text-[9px] uppercase tracking-[0.3em] text-fg-muted">
					Rally · {data.party.state.name}
				</p>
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

			<div class="mt-4 flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
				<div
					class="size-24 shrink-0 overflow-hidden rounded-full border-4 animate-pop-in"
					style="background-color: {data.party.color}; border-color: {data.party.color}"
				>
					{#if data.party.logoUrl}
						<img decoding="async" src={data.party.logoUrl} alt={data.party.name} class="size-full object-cover" />
					{:else}
						<div class="flex size-full items-center justify-center">
							<FluentPeople20Filled class="size-10 text-fg" />
						</div>
					{/if}
				</div>

				<div class="min-w-0 flex-1">
					<p class="font-mono text-[10px] uppercase tracking-[0.3em] text-fg-muted">
						{data.party.abbreviation || "Party"}
					</p>
					<h1
						class="mt-1 break-words font-serif text-4xl font-black uppercase leading-[0.95] tracking-tight text-fg sm:text-5xl"
					>
						{data.party.name}
					</h1>
					{#if data.party.ideology}
						<p class="mt-2 font-serif text-lg italic text-fg-soft">{data.party.ideology}</p>
					{/if}
					<div class="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-fg-muted sm:justify-start">
						<PartyTag abbreviation={data.party.abbreviation} color={data.party.color} />
						<a
							href="/state/{data.party.state.id}"
							class="flex items-center gap-1 hover:text-primary-fg hover:underline"
						>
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
			</div>

			<!-- The numbers that define the party, as a line on the poster -->
			<div
				class="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-y border-line/30 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted sm:justify-start"
			>
				<span
					><b class="text-base text-fg">{data.party.memberCount}</b> member{data.party.memberCount === 1
						? ""
						: "s"}</span
				>
				<span><b class="text-base text-fg">{officers.length}</b> officer{officers.length === 1 ? "" : "s"}</span>
				<span><b class="text-base text-fg">{data.parliamentSeats || 0}</b> seats</span>
				{#if data.partyRank}
					<span><b class="text-base text-fg">#{data.partyRank}</b> rank</span>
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
					<span class="stamp" style="--stamp-tilt: 3deg">Application pending</span>
				{/if}
				{#if data.isMember}
					<Button href="/chat?type=party" variant="secondary" size="sm" icon={FluentChat20Filled}>Party chat</Button>
				{/if}
				{#if data.isLeader}
					<Button href="/inbox" variant="secondary" size="sm" icon={FluentMail20Filled}>Broadcast</Button>
				{/if}
				<Button
					href="/party/{data.party.id}/member"
					variant="ghost"
					size="sm"
					icon={FluentPeople20Filled}
					iconRight={FluentArrowRight20Filled}
				>
					Roster
				</Button>
				<Button
					href="/party/{data.party.id}/history"
					variant="ghost"
					size="sm"
					icon={FluentHistory20Filled}
					iconRight={FluentArrowRight20Filled}
				>
					History
				</Button>
			</div>
		</div>
	</article>

	<!-- Today's roll call -->
	<Muster kind="party" id={data.party.id} class="mt-4" />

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
			<!-- Manifesto leaflet -->
			<section class="paper relative overflow-hidden rounded-sm px-5 py-5 sm:px-8">
				<header
					class="flex flex-wrap items-baseline justify-between gap-2 border-b-[3px] border-double border-line/50 pb-2"
				>
					<h2 class="font-serif text-lg font-black uppercase tracking-[0.18em]">Manifesto</h2>
					<p class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
						{data.party.abbreviation || data.party.name} · {data.party.state.name}
					</p>
				</header>
				{#if data.party.description}
					<div class="drop-cap mt-3">
						<p class="whitespace-pre-line font-serif text-[15px] leading-relaxed text-fg-body">
							{data.party.description}
						</p>
					</div>
				{:else}
					<p class="mt-2 text-sm text-fg-muted">The party has not written a manifesto yet.</p>
				{/if}
				<footer
					class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/25 pt-2 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted"
				>
					<span>Printed by the {data.party.name}</span>
					<span>{formatDate(data.party.foundedAt)}</span>
				</footer>
			</section>

			<!-- Leadership: the leader, then any deputies -->
			<section class="panel rounded-sm p-5 space-y-3">
				<div class="flex items-center gap-2">
					<h2 class="section-title">Leadership</h2>
					<span class="h-px flex-1 bg-line/15"></span>
					<Badge tone="neutral" size="xs">{officers.length}</Badge>
				</div>
				{#if leader}
					<div class="panel-muted rounded-sm p-3" style="border-color: {data.party.color}66">
						<div class="flex items-center gap-2">
							<FluentCrown20Filled class="size-4 text-primary" />
							<span class="text-[10px] tracking-[0.14em] text-fg-muted uppercase">Party leader</span>
						</div>
						<UserLink
							size="md"
							id={leader.userId}
							name={leader.user.profile?.name}
							avatar={leader.user.profile?.logo}
							party={tag}
							subtitle="Heads the party"
							class="mt-2 flex-1"
						/>
					</div>
				{:else}
					<p class="text-sm text-fg-muted">No leader yet.</p>
				{/if}
				{#if deputies.length}
					<ul class="space-y-2">
						{#each deputies as deputy (deputy.userId)}
							<li class="panel-muted rounded-sm p-3">
								<div class="flex items-center gap-2">
									<FluentShield20Filled class="size-4 text-friendly-fg" />
									<span class="text-[10px] tracking-[0.14em] text-fg-muted uppercase">Deputy leader</span>
								</div>
								<UserLink
									size="md"
									id={deputy.userId}
									name={deputy.user.profile?.name}
									avatar={deputy.user.profile?.logo}
									party={tag}
									subtitle="Runs the party day to day"
									class="mt-2 flex-1"
								/>
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<!-- Who is in the party: a short preview, the roster lives on its own page -->
			<section class="panel rounded-sm p-5">
				<div class="flex items-center justify-between gap-2">
					<h2 class="section-title">Members</h2>
					<Button href="/party/{data.party.id}/member" size="xs" variant="ghost" iconRight={FluentArrowRight20Filled}>
						Full roster
					</Button>
				</div>
				{#if rosterPreview.length}
					<ul class="mt-3 grid gap-2 sm:grid-cols-2">
						{#each rosterPreview as member (member.userId)}
							<li class="panel-muted min-w-0 rounded-sm p-2.5">
								<UserLink
									size="sm"
									id={member.userId}
									name={member.user.profile?.name}
									avatar={member.user.profile?.logo}
									subtitle={roleLabel(member.role)}
								/>
							</li>
						{/each}
					</ul>
					{#if data.members.length > rosterPreview.length}
						<p class="mt-2 text-xs text-fg-muted">
							and {data.members.length - rosterPreview.length} more in the roster.
						</p>
					{/if}
				{:else}
					<p class="mt-2 text-sm text-fg-muted">Nobody has joined yet. Be the first.</p>
				{/if}
			</section>
		</div>

		<aside class="min-w-0 space-y-4">
			<!-- Your membership -->
			{#if data.isMember}
				<section class="panel rounded-sm p-4 space-y-3">
					<h2 class="section-title">Your membership</h2>
					<div class="flex flex-wrap items-center gap-2">
						{#if data.membershipRole === "leader"}
							<Badge tone="amber" size="xs" icon={FluentCrown20Filled}>Leader</Badge>
						{:else if data.membershipRole === "deputy"}
							<Badge tone="blue" size="xs" icon={FluentShield20Filled}>Deputy leader</Badge>
						{:else}
							<Badge tone="neutral" size="xs" icon={FluentPeople20Filled}>Member</Badge>
						{/if}
						<p class="text-xs text-fg-muted">Since {formatDate(data.memberSince!)}.</p>
					</div>
					{#if !data.isLeader}
						<form method="POST" action="?/leave" use:enhance>
							<Button type="submit" variant="soft-red" size="xs" icon={FluentDismiss20Filled}>Leave party</Button>
						</form>
					{/if}
				</section>
			{/if}

			<!-- The party at a glance -->
			<section class="panel rounded-sm p-4">
				<h2 class="section-title">At a glance</h2>
				<dl
					class="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line/15 bg-line/15 text-center"
				>
					<div class="bg-surface-1 px-2 py-2.5">
						<dd class="data text-base text-fg">{data.party.memberCount}</dd>
						<dt class="text-[10px] tracking-wide text-fg-muted uppercase">Members</dt>
					</div>
					<div class="bg-surface-1 px-2 py-2.5">
						<dd class="data text-base text-fg">{officers.length}</dd>
						<dt class="text-[10px] tracking-wide text-fg-muted uppercase">Officers</dt>
					</div>
					<div class="bg-surface-1 px-2 py-2.5">
						<dd class="data text-base text-fg">{data.parliamentSeats || 0}</dd>
						<dt class="text-[10px] tracking-wide text-fg-muted uppercase">Seats</dt>
					</div>
					<div class="bg-surface-1 px-2 py-2.5">
						<dd class="data text-base text-fg">{data.partyRank ? `#${data.partyRank}` : "–"}</dd>
						<dt class="text-[10px] tracking-wide text-fg-muted uppercase">Rank</dt>
					</div>
				</dl>
				<p class="mt-3 text-xs text-fg-muted">
					Founded {formatDate(data.party.foundedAt)} in {data.party.state.name}.
				</p>
			</section>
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

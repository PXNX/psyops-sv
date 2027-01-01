<!-- src/routes/(authenticated)/(dock)/state/[id]/election/[electionId]/+page.svelte -->
<!-- A ballot paper: one box per party to mark, a "VOTED" stamp once cast,
     ballot furniture (serial, perforated stub, fold line, returning officer's
     initials) and, after the polls close, the return of the count printed on
     the same sheet under a COUNTED stamp. -->
<script lang="ts">
	import { invalidateAll } from "$app/navigation";
	import CallIt from "#lib/component/live/CallIt.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import FluentVote20Filled from "~icons/fluent/vote-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import { enhance } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { onMount } from "svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import ElectionForecast from "#lib/component/civic/ElectionForecast.svelte";
	import { formatWhen } from "#lib/utils/game-time.js";
	import { settings } from "#lib/settings.svelte.js";

	const { data } = $props();

	let currentTime = $state(new Date());
	let isSubmittingVote = $state(false);
	let ballotEl = $state<HTMLElement | null>(null);
	// Pending selection before the voter confirms — once `data.userVote` is set
	// server-side, the vote is final and this no longer changes.
	let selectedPartyId = $state<number | null>(null);

	onMount(() => {
		const interval = setInterval(() => (currentTime = new Date()), 1000);
		return () => clearInterval(interval);
	});

	const isActive = $derived(
		currentTime >= new Date(data.election.startDate) && currentTime <= new Date(data.election.endDate)
	);
	const hasEnded = $derived(currentTime > new Date(data.election.endDate));
	const hasStarted = $derived(currentTime >= new Date(data.election.startDate));
	const canVote = $derived(data.voterEligible && isActive);

	const countdown = $derived.by(() => {
		const target = !hasStarted ? new Date(data.election.startDate) : !hasEnded ? new Date(data.election.endDate) : null;
		if (!target) return null;
		const diff = target.getTime() - currentTime.getTime();
		if (diff <= 0) return null;
		const pad = (n: number) => String(n).padStart(2, "0");
		const days = Math.floor(diff / 86_400_000);
		const hms = `${pad(Math.floor((diff % 86_400_000) / 3_600_000))}:${pad(Math.floor((diff % 3_600_000) / 60_000))}:${pad(Math.floor((diff % 60_000) / 1000))}`;
		return days > 0 ? `${days}d ${hms}` : hms;
	});

	const votesByParty = $derived(data.votesByParty as Record<number, number>);
	const votesFor = (partyId: number) => votesByParty[partyId] || 0;
	const percentOf = (partyId: number) =>
		data.resultsVisible && data.totalVotes ? (votesFor(partyId) / data.totalVotes) * 100 : 0;

	// Ranked by votes once results are out; alphabetical before, so the order
	// itself doesn't give the standings away.
	const sortedParties = $derived(
		data.parties.toSorted((a, b) =>
			data.resultsVisible ? votesFor(b.id) - votesFor(a.id) : a.name.localeCompare(b.name)
		)
	);

	const selectedParty = $derived(data.parties.find((p) => p.id === selectedPartyId));

	// Printed on the stub: state and election, padded like a real ballot serial.
	const serial = $derived(`${String(data.state.id).padStart(3, "0")}-${String(data.election.id).padStart(6, "0")}`);

	// When the countdown runs out, fetch the results without a manual reload.
	$effect(() => {
		if (hasEnded && !data.resultsVisible) invalidateAll();
	});
</script>

<svelte:head>
	<title>{`Election · ${data.state.name} · PsyOps`}</title>
</svelte:head>

<PageContainer maxWidth="3xl">
	<article bind:this={ballotEl} class="paper relative overflow-hidden rounded-sm">
		{#if data.userVote}
			<span
				class="stamp animate-stamp absolute top-4 right-4 z-10"
				style="--stamp-tilt: 9deg; --color-stamp: var(--color-positive-deep)"
			>
				Voted
			</span>
		{/if}

		<!-- Ballot heading -->
		<header class="px-5 pt-6 pb-4 text-center border-b-[3px] border-double border-line/40 sm:px-8">
			<a href="/state/{data.state.id}" class="inline-block">
				<Logo
					src={data.state.logo}
					alt={data.state.name}
					class="size-12 rounded-sm mx-auto"
					placeholderIcon={FluentBuildingGovernment20Filled}
				/>
			</a>
			<p class="mt-2 font-mono text-[10px] uppercase tracking-[0.3em] text-fg-muted">Official Ballot</p>
			<h1 class="mt-1 break-words font-serif text-2xl sm:text-3xl font-black leading-tight text-fg">
				{data.election.isInaugural ? "Founding" : "General"} Election
			</h1>
			<p class="mt-1 text-sm text-fg-soft">
				Parliament of <a href="/state/{data.state.id}" class="hover:text-primary-fg hover:underline"
					>{data.state.name}</a
				>
				· {data.election.totalSeats} seats
			</p>
			<p
				class="mt-3 flex items-center justify-center gap-x-2 gap-y-1 flex-wrap font-mono text-[10px] uppercase tracking-[0.14em] text-fg-muted"
			>
				{#if hasEnded}
					<span class="font-bold text-fg">Polls closed</span>
					<span>{data.totalVotes.toLocaleString()} ballots counted</span>
				{:else if countdown}
					<span class="font-bold text-fg">{hasStarted ? "Polls open" : "Opens soon"}</span>
					<span>{hasStarted ? "closes in" : "opens in"}</span>
					<span class="data text-sm text-fg tabular-nums">{countdown}</span>
				{/if}
			</p>
			<p class="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-fg-muted">
				{formatWhen(data.election.startDate, settings.timeFormat)} – {formatWhen(
					data.election.endDate,
					settings.timeFormat
				)}
			</p>
			{#if hasEnded}
				<a
					href="/state/{data.state.id}/history"
					class="mt-2 inline-block font-mono text-[10px] uppercase tracking-[0.14em] text-fg-muted hover:text-primary-fg hover:underline"
				>
					State timeline →
				</a>
			{/if}
		</header>

		{#if data.parties.length === 0}
			<div class="p-5">
				<EmptyState icon={FluentFlag20Filled} title="No parties on the ballot" />
			</div>
		{:else}
			<!-- Instruction line, as printed on real ballots (the stamp already says a ballot was cast) -->
			{#if data.resultsVisible || !data.userVote}
				<p
					class="px-5 py-2 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-fg-muted bg-surface-4/60 border-b border-line/25"
				>
					{#if data.resultsVisible}
						Return of the count
					{:else if data.voterIssue}
						<span class="text-[var(--color-stamp)] normal-case tracking-normal text-xs">{data.voterIssue}</span>
					{:else}
						Mark one box only
					{/if}
				</p>
			{/if}

			<div
				role={data.resultsVisible ? undefined : "radiogroup"}
				aria-label={data.resultsVisible ? undefined : "Ballot"}
			>
				{#each sortedParties as party, index (party.id)}
					{const isUserVote = $derived(data.userVote === party.id)}
					{const isSelected = $derived(selectedPartyId === party.id)}
					{const hasEnoughMembers = $derived(party.memberCount >= 3)}
					{const selectable = $derived(canVote && hasEnoughMembers && !data.userVote)}
					{const marked = $derived(isUserVote || isSelected)}
					<div
						class="relative border-b border-dashed border-line/20 px-4 py-4 transition-colors last:border-0 sm:px-6 {marked
							? 'bg-surface-2/70'
							: selectable
								? 'cursor-pointer hover:bg-surface-2/50'
								: ''} {!hasEnoughMembers
							? 'opacity-60'
							: ''} has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/60 has-[:focus-visible]:ring-inset"
					>
						{#if !data.resultsVisible}
							<!-- The whole row is the hit area for the native radio; links sit above it. -->
							<label class="absolute inset-0 z-0 {selectable ? 'cursor-pointer' : 'cursor-default'}">
								<input
									type="radio"
									name="ballot-party"
									value={party.id}
									checked={marked}
									disabled={!selectable}
									onchange={() => {
										if (selectable) selectedPartyId = party.id;
									}}
									class="sr-only"
								/>
								<span class="sr-only">
									Vote for {party.name}{#if !hasEnoughMembers}
										— needs at least 3 members{/if}
								</span>
							</label>
						{/if}

						<div class="pointer-events-none relative z-10 flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
							<span class="w-5 shrink-0 text-center font-serif text-sm font-bold text-fg-muted">{index + 1}</span>

							<div class="shrink-0">
								{#if party.logo}
									<Logo
										src={party.logo}
										alt=""
										class="size-11 sm:size-12 rounded-sm"
										placeholderIcon={FluentFlag20Filled}
									/>
								{:else}
									<span
										class="size-11 sm:size-12 rounded-sm flex items-center justify-center text-sm font-bold text-fg"
										style="background-color: {party.color}"
									>
										{party.abbreviation || party.name.substring(0, 2)}
									</span>
								{/if}
							</div>

							<div class="flex-1 min-w-0 space-y-1">
								<a
									href="/party/{party.id}"
									class="pointer-events-auto block break-words font-serif text-base sm:text-lg font-black text-fg hover:text-primary-fg hover:underline transition-colors"
								>
									{party.name}
								</a>
								{#if data.resultsVisible}
									<a
										href="/party/{party.id}/history"
										class="pointer-events-auto font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted hover:text-primary-fg hover:underline"
									>
										Party timeline →
									</a>
								{/if}
								<div class="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-fg-muted">
									{#if party.leader?.accountId}
										<span class="pointer-events-auto inline-flex min-w-0">
											<UserLink
												id={party.leader.accountId}
												name={party.leader.name}
												avatar={party.leader.logo}
												size="xs"
											/>
										</span>
									{/if}
									<span class="inline-flex items-center gap-1 {hasEnoughMembers ? '' : 'text-[var(--color-stamp)]'}">
										<FluentPeople20Filled class="size-3.5" />
										{party.memberCount}{#if !hasEnoughMembers}&nbsp;· needs 3{/if}
									</span>
									{#if party.ideology}
										<span class="truncate" style="color: {party.color}">{party.ideology}</span>
									{/if}
								</div>
							</div>

							<!-- The box to mark -->
							{#if !data.resultsVisible || isUserVote}
								<span
									class="shrink-0 size-9 rounded-[2px] border-2 flex items-center justify-center {marked
										? 'border-line/70'
										: 'border-line/40'}"
									aria-hidden="true"
								>
									{#if marked}
										<span
											class="animate-stamp font-serif text-2xl font-black leading-none text-[var(--color-stamp)] {isSelected &&
											!isUserVote
												? 'opacity-70'
												: ''}"
											style="--stamp-tilt: -6deg; --rise-delay: 0ms"
										>
											✕
										</span>
									{/if}
								</span>
							{/if}
						</div>
					</div>
				{/each}
			</div>

			<!-- The count, printed on the same sheet once the polls close -->
			{#if data.resultsVisible}
				<section class="relative border-t-2 border-double border-line/50 px-4 py-4 sm:px-6">
					<span
						class="stamp animate-stamp absolute top-3 right-3"
						style="--stamp-tilt: -6deg; --color-stamp: var(--color-positive-deep); --rise-delay: 200ms"
					>
						Counted
					</span>
					<h2 class="font-serif text-sm font-black uppercase tracking-[0.2em] text-fg">Return of the Count</h2>
					<p class="mt-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
						{data.state.name} · {data.election.totalSeats} seats · {data.totalVotes.toLocaleString()} ballots
					</p>
					<div class="overflow-x-auto">
						<table class="mt-3 w-full min-w-[20rem] text-sm">
							<thead>
								<tr class="border-b border-line/40 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
									<th class="py-1 pr-2 text-left font-medium">Party</th>
									<th class="py-1 px-2 text-right font-medium">Votes</th>
									<th class="py-1 pl-2 text-right font-medium">Share</th>
								</tr>
							</thead>
							<tbody>
								{#each sortedParties as party (party.id)}
									<tr class="border-b border-line/20 last:border-0">
										<td class="py-1.5 pr-2">
											<span
												class="inline-block size-2.5 rounded-[1px] align-middle"
												style="background-color: {party.color}"
											></span>
											<span class="ml-1.5 align-middle">{party.name}</span>
										</td>
										<td class="data py-1.5 px-2 text-right">{votesFor(party.id)}</td>
										<td class="data py-1.5 pl-2 text-right">{percentOf(party.id).toFixed(1)}%</td>
									</tr>
								{/each}
							</tbody>
							<tfoot>
								<tr class="border-t-2 border-double border-line/50 font-bold">
									<td class="py-1.5 pr-2 uppercase tracking-[0.1em]">Total ballots</td>
									<td class="data py-1.5 px-2 text-right">{data.totalVotes}</td>
									<td class="data py-1.5 pl-2 text-right">100%</td>
								</tr>
							</tfoot>
						</table>
					</div>
					<p class="mt-2 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
						Certified by the returning officer · {formatWhen(data.election.endDate, settings.timeFormat)}
					</p>
				</section>
			{/if}
		{/if}

		<!-- Fold line -->
		<div class="fold-line" aria-hidden="true"><span>fold</span></div>

		<!-- Perforated stub: serial bottom-left, returning officer's initials box -->
		<footer class="relative px-4 pt-4 pb-3 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted sm:px-6">
			<div class="perforation absolute inset-x-0 top-0" aria-hidden="true"></div>
			<div class="flex items-end justify-between gap-3">
				<div class="space-y-0.5">
					<p>Serial No. {serial}</p>
					<p>{data.state.name} · Polling day {formatWhen(data.election.endDate, settings.timeFormat)}</p>
				</div>
				<div class="flex items-end gap-1.5">
					<span>R.O.</span>
					<span class="block h-7 w-14 border border-line/50" aria-hidden="true"></span>
				</div>
			</div>
		</footer>
	</article>

	<!-- Cast -->
	{#if data.userResidence && !data.userVote && data.parties.length > 0}
		<form
			method="POST"
			action="?/vote"
			use:enhance={() => {
				isSubmittingVote = true;
				return async ({ update, result }) => {
					isSubmittingVote = false;
					await update();
					toastResult(result);
					if (result.type === "success") celebrate(ballotEl);
				};
			}}
			class="sticky bottom-4 z-10"
		>
			<input type="hidden" name="partyId" value={selectedPartyId ?? ""} />
			<Button
				type="submit"
				variant="primary"
				size="lg"
				block
				icon={FluentVote20Filled}
				disabled={!canVote || !selectedPartyId || isSubmittingVote}
				loading={isSubmittingVote}
				loadingText="Casting..."
			>
				{#if !canVote && !hasStarted}
					Polls not open yet
				{:else if !canVote && hasEnded}
					Polls closed
				{:else if selectedParty}
					Cast ballot for {selectedParty.name}
				{:else}
					Mark a box
				{/if}
			</Button>
			{#if selectedParty}
				<p class="mt-1.5 text-center text-[10px] text-fg-muted">Final once cast</p>
			{/if}
		</form>
	{/if}

	{#if data.call && data.parties.length > 1}
		<section class="panel rounded-sm p-4">
			<CallIt
				view={data.call}
				question="Who comes out on top?"
				options={data.parties.map((party) => ({ id: String(party.id), label: party.name, color: party.color }))}
			/>
		</section>
	{/if}

	{#if data.outlook}
		<ElectionForecast outlook={data.outlook} />
	{/if}
</PageContainer>

<style>
	/* Fold line: dashed rule either side of a small printed label. */
	.fold-line {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0.9rem 1rem 0;
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.25em;
		text-transform: uppercase;
		color: color-mix(in oklab, var(--color-ink) 45%, transparent);
	}
	.fold-line::before,
	.fold-line::after {
		content: "";
		flex: 1;
		border-top: 1px dashed color-mix(in oklab, var(--color-ink) 30%, transparent);
	}
	/* Tear-off perforation above the stub. */
	.perforation {
		border-top: 2px dotted color-mix(in oklab, var(--color-ink) 30%, transparent);
	}
</style>

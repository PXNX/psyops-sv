<!-- src/routes/(authenticated)/(dock)/state/[id]/parliament/+page.svelte -->
<!-- The chamber: a hemicycle of seats coloured by party, the members, and the
     bills on the order paper with their live tally. -->
<script lang="ts">
	import CallIt from "#lib/component/live/CallIt.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentVote20Filled from "~icons/fluent/vote-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentCheckmarkCircle20Filled from "~icons/fluent/checkmark-circle-20-filled";
	import { enhance } from "$app/forms";
	import type { SubmitFunction } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import ParliamentArt from "./ParliamentArt.svelte";
	import Hemicycle from "./Hemicycle.svelte";
	import { Button, Badge } from "#lib/component/ui/index.js";
	import { formalStateName, formatDate, formatDateTime, regionCoatUrl } from "#lib/utils/formatting.js";

	const { data } = $props();

	let selectedParty = $state<string | null>(null);
	const billEls: Record<number, HTMLElement> = {};

	/** Toast the result; on success give the bill a small celebration. */
	const onBill =
		(proposalId: number): SubmitFunction =>
		() =>
		async ({ result, update }) => {
			await update();
			toastResult(result);
			if (result.type === "success") celebrate(billEls[proposalId]);
		};

	let orderPaperEl = $state<HTMLElement | null>(null);
	const onEnact: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			toastResult(result);
			if (result.type === "success") celebrate(orderPaperEl);
		};

	const withToast: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			toastResult(result);
		};

	const billKinds: Record<string, { label: string; tone: "amber" | "green" | "blue" | "red" | "purple" | "neutral" }> =
		{
			tax: { label: "Taxation", tone: "amber" },
			budget: { label: "Budget", tone: "green" },
			infrastructure: { label: "Infrastructure", tone: "blue" },
			hospital: { label: "Health", tone: "red" },
			school: { label: "Education", tone: "purple" },
			power_plant: { label: "Energy", tone: "amber" },
			fortifications: { label: "Defence", tone: "red" },
			border_control: { label: "Borders", tone: "green" },
			exploitation: { label: "Resources", tone: "amber" },
			declare_war: { label: "War", tone: "red" },
			salary: { label: "Salaries", tone: "green" },
			martial_law: { label: "Martial law", tone: "red" }
		};

	function getTimeRemaining(endDate: string | Date) {
		const diff = new Date(endDate).getTime() - Date.now();
		if (diff <= 0) return "closed";
		const days = Math.floor(diff / 86_400_000);
		const hours = Math.floor((diff % 86_400_000) / 3_600_000);
		const minutes = Math.floor((diff % 3_600_000) / 60_000);
		if (days > 0) return `${days}d ${hours}h`;
		if (hours > 0) return `${hours}h ${minutes}m`;
		return `${minutes}m`;
	}

	/** Ayes and Noes as shares of the decided vote, for the division bar. */
	const divisionShares = (p: { voteCounts: { for: number; against: number } }) => {
		const decided = p.voteCounts.for + p.voteCounts.against;
		return {
			for: decided ? (p.voteCounts.for / decided) * 100 : 0,
			against: decided ? (p.voteCounts.against / decided) * 100 : 0
		};
	};

	const partyKeyOf = (m: { partyId: number | null }) => (m.partyId ? String(m.partyId) : "independent");
	const partyOf = (key: string) =>
		key === "independent" ? null : (data.parties?.find((p) => String(p.id) === key) ?? null);
	const colorOf = (key: string) => data.partyColors[key] || "var(--color-fg-muted)";

	// Parties largest first: the order of the seats in the chamber and legend.
	const partyOrder = $derived(
		Object.entries(data.partyDistribution as Record<string, number>).sort((a, b) => b[1] - a[1])
	);

	const majority = $derived(Math.floor(data.totalSeats / 2) + 1);
	const groups = $derived(
		partyOrder.map(([key, seats]) => {
			const party = partyOf(key);
			return { key, seats, color: colorOf(key), label: party?.name ?? "Independent" };
		})
	);

	const roleRank = (role: string | null) => (role === "leader" ? 0 : role === "deputy" ? 1 : 2);
	const members = $derived(
		data.parliamentMembers
			.filter((m) => !selectedParty || partyKeyOf(m) === selectedParty)
			.toSorted(
				(a, b) =>
					roleRank(a.partyRole) - roleRank(b.partyRole) ||
					new Date(a.electedAt).getTime() - new Date(b.electedAt).getTime()
			)
	);

	const canDraft = $derived(data.totalSeats > 0 && (data.isParliamentMember || data.canAutoAccept));

	const electionPhase = $derived.by(() => {
		if (!data.nextElection) return null;
		const now = new Date();
		if (now < new Date(data.nextElection.startDate)) return "scheduled";
		if (now <= new Date(data.nextElection.endDate)) return "active";
		return null;
	});
</script>

<PageContainer maxWidth="6xl">
	<div class="panel relative overflow-hidden rounded-sm">
		<ParliamentArt class="pointer-events-none absolute inset-x-0 top-0 h-full w-full opacity-85" />
		<div class="relative">
			<PageHeader
				title="Parliament"
				subtitle={data.totalSeats > 0 ? `${data.totalSeats} seats · ${partyOrder.length} groups` : undefined}
				icon={FluentPeople20Filled}
				backHref="/state/{data.state.id}"
				backLabel={data.state.name}
			>
				{#snippet actions()}
					<Button href="/state/{data.state.id}/proposal" variant="secondary" size="sm" icon={FluentHistory20Filled}>
						Archive
					</Button>
					{#if canDraft}
						<Button href="/state/{data.state.id}/proposal/create" variant="primary" size="sm" icon={FluentAdd20Filled}>
							Draft Bill
						</Button>
					{/if}
				{/snippet}
			</PageHeader>
		</div>
	</div>

	<!-- Election notice -->
	{#if data.nextElection && electionPhase}
		{const isActive = $derived(electionPhase === "active")}
		<a
			href="/state/{data.state.id}/election/{data.nextElection.id}"
			class="group flex items-center gap-3 rounded-sm p-3 sm:p-4 border transition-colors {isActive
				? 'bg-primary/12 border-primary/35 hover:border-primary/60'
				: 'panel-interactive'}"
		>
			<FluentVote20Filled class="size-5 shrink-0 {isActive ? 'text-primary-fg' : 'text-friendly'}" />
			<div class="flex-1 min-w-0">
				<p class="text-sm font-bold text-fg flex items-center gap-2 flex-wrap">
					{data.nextElection.isInaugural ? "Founding election" : "General election"}
					{#if isActive}<Badge tone="amber" size="xs">Polls open</Badge>{/if}
				</p>
				<p class="text-xs text-fg-muted truncate">
					{data.nextElection.totalSeats} seats ·
					{isActive
						? `closes in ${getTimeRemaining(data.nextElection.endDate)}`
						: `opens in ${getTimeRemaining(data.nextElection.startDate)}`}
				</p>
			</div>
			<span class="shrink-0 text-xs font-semibold text-primary-fg group-hover:text-primary-hover">
				{isActive ? "Vote →" : "Ballot →"}
			</span>
		</a>
	{/if}

	{#if data.totalSeats > 0}
		<div class="space-y-6">
			<!-- The chamber: the hemicycle is the centrepiece -->
			<section class="panel rounded-sm p-4 sm:p-6 space-y-4">
				<div class="flex flex-wrap items-center justify-between gap-3">
					<h2 class="section-title">The Chamber</h2>
					<div class="flex flex-wrap items-center gap-2">
						{#if data.isParliamentMember}
							<Badge tone="blue" size="xs" icon={FluentCheckmark20Filled}>You hold a seat</Badge>
						{:else if data.canAutoAccept}
							<Badge tone="amber" size="xs">Government</Badge>
						{/if}
						<span class="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
							{data.totalSeats} seats · {majority} to govern
						</span>
					</div>
				</div>

				<div class="mx-auto w-full max-w-2xl">
					<Hemicycle {groups} selected={selectedParty} />
				</div>

				<!-- Coalition bar: every group's seats, with the majority line -->
				<div>
					<div
						class="flex items-baseline justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted"
					>
						<span>Coalition</span>
						<span>{partyOrder.length} group{partyOrder.length === 1 ? "" : "s"}</span>
					</div>
					<div class="relative mt-1 flex h-3 overflow-hidden rounded-full bg-surface-0" aria-hidden="true">
						{#each groups as group (group.key)}
							<div
								class="h-full"
								style="width: {(group.seats / data.totalSeats) * 100}%; background-color: {group.color}"
								title="{group.label} · {group.seats}"
							></div>
						{/each}
						<span class="absolute inset-y-0 w-0.5 bg-fg" style="left: {(majority / data.totalSeats) * 100}%"></span>
					</div>
					<ul class="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-fg-muted">
						{#each groups as group (group.key)}
							<li class="flex items-center gap-1">
								<span class="size-2 rounded-sm" style="background-color: {group.color}" aria-hidden="true"></span>
								<span class="max-w-40 truncate">{group.label}</span>
								<span class="text-fg">{group.seats}</span>
							</li>
						{/each}
					</ul>
				</div>

				<div class="grid gap-x-6 gap-y-4 lg:grid-cols-2">
					<!-- Seats per group; a row filters the chart and the member list. -->
					<ul class="divide-y divide-line/10 border-y border-line/10">
						{#each partyOrder as [key, count] (key)}
							{const party = $derived(partyOf(key))}
							{const active = $derived(selectedParty === key)}
							<li>
								<button
									type="button"
									onclick={() => (selectedParty = active ? null : key)}
									aria-pressed={active}
									class="tap-target flex w-full items-center gap-3 px-2 py-2 text-left transition-colors {active
										? 'bg-primary/10'
										: 'hover:bg-surface-4/60'}"
								>
									<span class="size-3 shrink-0 rounded-sm" style="background-color: {colorOf(key)}"></span>
									<span class="min-w-0 flex-1 break-words text-sm text-fg">
										{party?.name ?? "Independent"}
										{#if party?.abbreviation}<span class="text-xs text-fg-muted">{party.abbreviation}</span>{/if}
									</span>
									{#if count >= majority}<Badge tone="green" size="xs">Majority</Badge>{/if}
									<span class="w-8 text-right font-mono text-sm font-semibold tabular-nums text-fg">{count}</span>
									<span class="w-10 text-right font-mono text-xs tabular-nums text-fg-muted">
										{Math.round((count / data.totalSeats) * 100)}%
									</span>
								</button>
							</li>
						{/each}
					</ul>

					<!-- Members -->
					<div class="min-w-0">
						<p class="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-fg-muted">
							Members{selectedParty ? " · filtered" : ""}
						</p>
						<ul class="grid grid-cols-1 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
							{#each members as member (member.userId)}
								{const key = $derived(partyKeyOf(member))}
								{const party = $derived(partyOf(key))}
								<li class="flex items-center gap-2 min-w-0">
									<span
										class="w-1 self-stretch rounded-full shrink-0"
										style="background-color: {colorOf(key)}"
										aria-hidden="true"
									></span>
									<UserLink
										id={member.userId}
										name={member.name}
										avatar={member.logo}
										party={party ? { abbreviation: party.abbreviation, color: party.color } : null}
										subtitle={member.partyRole === "leader"
											? "Party leader"
											: member.partyRole === "deputy"
												? "Deputy leader"
												: null}
									/>
								</li>
							{/each}
						</ul>
					</div>
				</div>

				<!-- Selected party card -->
				{#if selectedParty && selectedParty !== "independent"}
					{const party = $derived(partyOf(selectedParty))}
					{#if party}
						<a
							href="/party/{selectedParty}"
							class="group panel-interactive rounded-sm p-3 flex items-center gap-3 animate-rise-in"
						>
							<Logo
								src={party.logo}
								alt=""
								class="size-10 rounded-sm shrink-0"
								placeholderGradient="from-surface-13 to-surface-6"
							/>
							<div class="flex-1 min-w-0">
								<p class="break-words font-bold text-fg group-hover:text-primary-hover transition-colors">
									{party.name}
								</p>
								{#if party.ideology}
									<p class="text-xs text-fg-muted truncate">{party.ideology}</p>
								{/if}
							</div>
							<FluentChevronRight20Filled class="size-4 shrink-0 text-fg-muted group-hover:text-primary-hover" />
						</a>
					{/if}
				{/if}
			</section>

			<!-- Order paper: bills before the house, printed as a stack of sheets -->
			<section bind:this={orderPaperEl} class="space-y-4 rounded-sm">
				{#if data.proposals.length === 0}
					<h2 class="section-title">
						<FluentDocument20Filled class="size-5 text-politics" />
						Order Paper
					</h2>
					<EmptyState icon={FluentDocument20Filled} title="No bills before the house" />
				{:else}
					{const sitting = $derived(data.proposals[0].createdAt)}
					<!-- Masthead sheet -->
					<header class="paper rounded-sm px-4 pt-4 pb-3 sm:px-6">
						<div class="border-b-[3px] border-double border-line/50 pb-2.5 text-center">
							<p class="font-serif text-lg leading-tight font-black uppercase tracking-[0.24em]">Order Paper</p>
							<p class="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-muted">
								Parliament of {data.state.name}
							</p>
							<p class="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-soft">
								No. {String(data.proposals.length).padStart(2, "0")} · Session {new Date(sitting).getUTCFullYear()} · Sitting
								of {formatDate(sitting)}
							</p>
						</div>
						<div
							class="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-fg-muted"
						>
							<span>{data.proposals.length} bill{data.proposals.length === 1 ? "" : "s"} before the house</span>
							<span>Majority · {majority} of {data.totalSeats}</span>
						</div>
					</header>

					{#each data.proposals as proposal, index (proposal.id)}
						{const kind = $derived(
							billKinds[proposal.proposalType] ?? {
								label: proposal.proposalType.replace(/_/g, " "),
								tone: "neutral"
							}
						)}
						{const required = $derived(proposal.requiredMajority ?? 50)}
						{const shares = $derived(divisionShares(proposal))}
						<article
							bind:this={billEls[proposal.id]}
							class="paper relative overflow-hidden rounded-sm px-4 pt-3 pb-4 sm:px-6 sm:pt-4 sm:pb-5"
						>
							<!-- Running head -->
							<div
								class="flex min-h-6 items-start justify-between gap-3 font-mono text-[9px] uppercase tracking-[0.2em] text-fg-faint"
							>
								<span>Item {index + 1} · {kind.label}</span>
								<span
									class="inline-flex items-center gap-1 text-fg-muted"
									title="Voting ends {formatDateTime(proposal.votingEndsAt)}"
								>
									<FluentClock20Filled class="size-3" />
									{getTimeRemaining(proposal.votingEndsAt)}
								</span>
							</div>

							<!-- Bill masthead -->
							<div class="mt-1 border-b-[3px] border-double border-line/50 pb-2.5 text-center">
								<p class="font-serif text-[11px] leading-tight uppercase tracking-[0.24em]">
									{formalStateName(data.state.name)}
								</p>
								<p class="mt-0.5 font-serif text-[10px] leading-tight uppercase tracking-[0.3em] text-fg-muted">
									Legislative Assembly
								</p>
								<p class="mt-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-fg-soft">
									Bill No. {proposal.id}
								</p>
							</div>

							<h3 class="mt-2.5 font-serif text-lg leading-snug font-black break-words text-fg sm:text-xl">
								{proposal.changeTitle}
							</h3>
							<div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
								<span>Sponsored by</span>
								<UserLink
									id={proposal.proposedBy.id}
									name={proposal.proposedBy.name}
									avatar={proposal.proposedBy.logo}
									party={proposal.proposedBy.party}
									size="xs"
								/>
							</div>

							<!-- Clause -->
							<p class="mt-2 text-sm leading-relaxed text-fg-soft">
								<span class="mr-1 font-serif font-bold text-fg">§ 1.</span
								>{proposal.changeDescription}{#if proposal.region}<span>
										in
										<a
											href="/region/{proposal.region.id}"
											class="inline-flex items-center gap-1 align-middle text-primary-fg hover:underline"
										>
											<Logo
												src={regionCoatUrl(proposal.region.id, 32)}
												alt=""
												class="size-4 rounded-sm"
												placeholderIcon={FluentShield20Filled}
											/>{proposal.region.name}
										</a>
									</span>{/if}.
							</p>

							<!-- Division: Ayes against Noes, with the majority threshold on the bar -->
							<div class="mt-3">
								<div
									class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 font-mono text-[10px] uppercase tracking-[0.16em]"
								>
									<span class="text-fg">Ayes <strong class="ml-1 text-sm">{proposal.voteCounts.for}</strong></span>
									<span class="text-fg-muted">{proposal.totalVotes} of {data.totalSeats} voted</span>
									<span class="text-fg">Noes <strong class="ml-1 text-sm">{proposal.voteCounts.against}</strong></span>
								</div>
								<div class="relative mt-1 h-3 border border-line/50 bg-surface-2" aria-hidden="true">
									<div class="absolute inset-y-0 left-0 bg-fg/70" style="width: {shares.for}%"></div>
									<div class="absolute inset-y-0 right-0 bg-fg/15" style="width: {shares.against}%"></div>
									<span
										class="absolute -top-1 -bottom-1 w-[2px] bg-[var(--color-stamp)]"
										style="left: {required}%"
										title="{required}% needed"
									></span>
								</div>
								<div
									class="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 font-mono text-[9px] uppercase tracking-[0.12em] text-fg-muted"
								>
									<span>Majority at {required}%</span>
									<span>{proposal.percentageFor.toFixed(0)}% aye of {proposal.totalVotes} decided</span>
								</div>
							</div>

							{#if data.calls[`bill:${proposal.id}`]}
								<CallIt
									class="mt-3 border-t border-line/25 pt-3"
									view={data.calls[`bill:${proposal.id}`]!}
									question="Will it pass?"
									options={[
										{ id: "pass", label: "It passes" },
										{ id: "fail", label: "It falls" }
									]}
								/>
							{/if}

							<!-- Division vote -->
							{#if data.isParliamentMember || data.canAutoAccept}
								<div class="mt-3 space-y-2 border-t border-line/25 pt-3">
									{#if data.isParliamentMember}
										<form
											method="POST"
											action="?/vote"
											use:enhance={onBill(proposal.id)}
											class="flex flex-wrap items-center gap-2"
										>
											<input type="hidden" name="proposalId" value={proposal.id} />
											<Button
												type="submit"
												name="voteType"
												value="for"
												variant={proposal.userVote === "for" ? "success" : "secondary"}
												size="sm"
												grow
												icon={FluentCheckmark20Filled}
											>
												Aye
											</Button>
											<Button
												type="submit"
												name="voteType"
												value="against"
												variant={proposal.userVote === "against" ? "danger" : "secondary"}
												size="sm"
												grow
												icon={FluentDismiss20Filled}
											>
												No
											</Button>
											{#if proposal.userVote}
												{#key proposal.userVote}
													<span
														class="stamp animate-stamp shrink-0"
														style="--stamp-tilt: {proposal.userVote === 'for'
															? '-8deg'
															: '7deg'}; --color-stamp: {proposal.userVote === 'for'
															? 'var(--color-positive-deep)'
															: 'var(--color-stamp)'}; --rise-delay: 0ms"
													>
														{proposal.userVote === "for" ? "Aye" : "No"}
													</span>
												{/key}
											{/if}
										</form>
									{/if}

									{#if data.canAutoAccept}
										<div class="flex flex-wrap items-center gap-2">
											<form
												method="POST"
												action="?/acceptProposal"
												class="flex-1"
												use:confirmSubmit={{
													title: "Enact this bill now?",
													body: "It passes immediately, without waiting for the vote.",
													confirmLabel: "Enact"
												}}
												use:enhance={onEnact}
											>
												<input type="hidden" name="proposalId" value={proposal.id} />
												<Button type="submit" variant="soft-amber" size="sm" block icon={FluentCheckmarkCircle20Filled}>
													Enact now
												</Button>
											</form>
											<form
												method="POST"
												action="?/rejectProposal"
												class="flex-1"
												use:confirmSubmit={{
													title: "Strike down this bill?",
													body: "Voting ends and the bill is rejected.",
													confirmLabel: "Reject",
													danger: true
												}}
												use:enhance={withToast}
											>
												<input type="hidden" name="proposalId" value={proposal.id} />
												<Button type="submit" variant="danger" size="sm" block icon={FluentDismiss20Filled}>
													Strike down
												</Button>
											</form>
										</div>
									{/if}
								</div>
							{/if}
						</article>
					{/each}
				{/if}
			</section>

			{#if data.proposals.length > 0}
				<!-- Division record: the tally of every bill before the house -->
				<section class="paper rounded-sm px-4 py-4 sm:px-6">
					<header class="border-b-[3px] border-double border-line/50 pb-2 text-center">
						<h2 class="font-serif text-base leading-tight font-black uppercase tracking-[0.22em]">Division Record</h2>
						<p class="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-muted">
							House of {data.state.name} · Sitting of {data.proposals[0]
								? formatDate(data.proposals[0].createdAt)
								: "—"}
						</p>
					</header>
					<div class="overflow-x-auto">
						<table class="mt-2 w-full min-w-[32rem] text-sm">
							<thead>
								<tr class="border-b border-line/50 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
									<th class="py-1 pr-2 text-left font-medium">Bill</th>
									<th class="px-2 py-1 text-right font-medium">Ayes</th>
									<th class="px-2 py-1 text-right font-medium">Noes</th>
									<th class="px-2 py-1 text-right font-medium">Aye %</th>
									<th class="px-2 py-1 text-right font-medium">Needed</th>
									<th class="py-1 pl-2 text-right font-medium">Standing</th>
								</tr>
							</thead>
							<tbody>
								{#each data.proposals as proposal (proposal.id)}
									{const required = $derived(proposal.requiredMajority ?? 50)}
									{const carried = $derived(proposal.percentageFor >= required)}
									<tr class="border-b border-line/20 last:border-0">
										<td class="min-w-0 py-1.5 pr-2">
											<span class="font-mono text-[9px] uppercase tracking-[0.1em] text-fg-muted"
												>No. {proposal.id}</span
											>
											<span class="block break-words">{proposal.changeTitle}</span>
										</td>
										<td class="data px-2 py-1.5 text-right">{proposal.voteCounts.for}</td>
										<td class="data px-2 py-1.5 text-right">{proposal.voteCounts.against}</td>
										<td class="data px-2 py-1.5 text-right">{proposal.percentageFor.toFixed(0)}%</td>
										<td class="data px-2 py-1.5 text-right">{required}%</td>
										<td class="py-1.5 pl-2 text-right">
											<span
												class="font-mono text-[9px] uppercase tracking-[0.1em] {carried
													? 'text-positive-fg'
													: 'text-[var(--color-stamp)]'}"
											>
												{carried ? "Carried" : "Negatived"}
											</span>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<p class="mt-2 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
						Clerk of the House · {data.proposals.length} division{data.proposals.length === 1 ? "" : "s"} recorded
					</p>
				</section>
			{/if}
		</div>
	{:else}
		<EmptyState
			icon={FluentPeople20Filled}
			title="The chamber is empty"
			subtitle={data.nextElection ? "Seats are filled when the election closes." : undefined}
		>
			{#snippet actions()}
				{#if data.nextElection?.isInaugural}
					<Button href="/party/create" variant="secondary" size="sm">Found a Party</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{/if}
</PageContainer>

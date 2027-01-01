<!-- src/routes/(authenticated)/(dock)/state/[id]/proposal/+page.svelte -->
<!-- The legislative archive: a docket rail of every bill (filters, search and
     the bill list) beside the selected bill printed in full - number, title,
     enacting clause, division tally, rubber stamp and signature lines. -->
<script lang="ts">
	import { untrack } from "svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import ReactionBar from "#lib/component/live/ReactionBar.svelte";
	import { liveTopic } from "#lib/config/index.js";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentClock20Regular from "~icons/fluent/clock-20-regular";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import FluentDismissCircle20Filled from "~icons/fluent/dismiss-circle-20-filled";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import { formalStateName, formatDate, regionCoatUrl } from "#lib/utils/formatting.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button } from "#lib/component/ui/index.js";

	const { data } = $props();

	type Tab = "open" | "passed" | "rejected" | "all";
	let selectedTab = $state<Tab>(untrack(() => (data.activeProposals.length ? "open" : "all")));
	let search = $state("");
	/** The bill open in the viewer; null means the first of the current list. */
	let pickedId = $state<number | null>(null);

	type TabDef = { key: Tab; label: string; count: number };
	const tabs: TabDef[] = $derived([
		{ key: "open", label: "On the floor", count: data.activeProposals.length },
		{ key: "passed", label: "Passed", count: data.passedProposals.length },
		{ key: "rejected", label: "Rejected", count: data.rejectedProposals.length },
		{ key: "all", label: "Archive", count: data.allProposals.length }
	]);

	const source = $derived(
		selectedTab === "open"
			? data.activeProposals
			: selectedTab === "passed"
				? data.passedProposals
				: selectedTab === "rejected"
					? data.rejectedProposals
					: data.allProposals
	);

	const query = $derived(search.trim().toLowerCase());
	const displayed = $derived(
		source.filter(
			(p) =>
				!query ||
				p.changeTitle.toLowerCase().includes(query) ||
				(p.proposedBy.name ?? "").toLowerCase().includes(query) ||
				p.proposalType.replace(/_/g, " ").includes(query)
		)
	);
	const selected = $derived(displayed.find((p) => p.id === pickedId) ?? displayed[0] ?? null);

	type Outcome = "passed" | "rejected" | "failed";
	function outcomeOf(p: { status: string; votingEnded: boolean; didPass: boolean }): Outcome {
		if (p.status === "failed") return "failed";
		if (p.status === "passed") return "passed";
		if (p.status === "rejected") return "rejected";
		return p.votingEnded && p.didPass ? "passed" : "rejected";
	}

	// Ink for the rubber stamp on each sheet. Passed is green ink, rejected the
	// pad's red, a bill that carried but could not be executed a dry ochre.
	const stamps: Record<Outcome, { label: string; ink: string; tilt: string }> = {
		passed: { label: "Passed", ink: "var(--color-positive-deep)", tilt: "-8deg" },
		rejected: { label: "Rejected", ink: "var(--color-stamp)", tilt: "6deg" },
		failed: { label: "Failed", ink: "var(--color-warning)", tilt: "-4deg" }
	};
	const votingStamp = { label: "On the floor", ink: "var(--color-ink-link)", tilt: "-3deg" };

	const TYPE_LABELS: Record<string, string> = {
		tax: "Taxation",
		hospital: "Hospital",
		school: "School",
		power_plant: "Power plant",
		infrastructure: "Infrastructure",
		fortifications: "Fortifications",
		radar: "Air-defence radar",
		airbase: "Airbase",
		border_control: "Border control",
		exploitation: "Resource law",
		declare_war: "Declaration of war",
		salary: "Official salaries",
		martial_law: "Martial law",
		budget: "State budget"
	};
	const typeLabel = (type: string) => TYPE_LABELS[type] ?? type.replace(/_/g, " ");

	const VOTE_LABELS: Record<string, string> = { for: "Aye", against: "No", abstain: "Abstain" };

	const remaining = (p: { votingEndsAt: Date | string }) => new Date(p.votingEndsAt).getTime() - data.now;
	function countdown(ms: number): string {
		if (ms <= 0) return "Voting closed";
		const minutes = Math.floor(ms / 60_000);
		const days = Math.floor(minutes / 1440);
		const hours = Math.floor((minutes % 1440) / 60);
		if (days > 0) return `${days}d ${hours}h left`;
		if (hours > 0) return `${hours}h ${minutes % 60}m left`;
		return `${minutes}m left`;
	}

	/** Share of the decided (yes/no) vote, for the division bar. */
	const decidedShares = (p: { voteCounts: { for: number; against: number } }) => {
		const decided = p.voteCounts.for + p.voteCounts.against;
		return {
			for: decided ? (p.voteCounts.for / decided) * 100 : 0,
			against: decided ? (p.voteCounts.against / decided) * 100 : 0
		};
	};
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Legislative Docket"
		subtitle={data.state.name}
		icon={FluentHistory20Filled}
		backHref="/state/{data.state.id}/parliament"
		backLabel="Parliament"
	/>

	<div class="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
		<!-- Docket rail: filters, search and the bill list -->
		<aside class="min-w-0 space-y-3 lg:sticky lg:top-4" aria-label="Docket">
			<div class="folder-tabs flex gap-1 overflow-x-auto" role="group" aria-label="Docket filter">
				{#each tabs as tab (tab.key)}
					<button
						type="button"
						aria-pressed={selectedTab === tab.key}
						onclick={() => {
							selectedTab = tab.key;
							pickedId = null;
						}}
						class="folder-tab tap-target flex-1 whitespace-nowrap sm:flex-none"
					>
						{tab.label}
						<span class="folder-tab-count">{tab.count}</span>
					</button>
				{/each}
			</div>

			<div class="relative">
				<FluentSearch20Regular
					class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
				/>
				<input
					type="search"
					bind:value={search}
					placeholder="Search title, sponsor, subject…"
					aria-label="Search proposals"
					class="field-control w-full rounded-sm py-2 pr-9 pl-9 text-sm"
				/>
				{#if search}
					<button
						type="button"
						class="tap-target absolute top-1/2 right-2 -translate-y-1/2 rounded-full text-fg-muted transition-colors hover:text-fg"
						onclick={() => (search = "")}
						aria-label="Clear search"
					>
						<FluentDismissCircle20Filled class="size-5" />
					</button>
				{/if}
			</div>

			{#if displayed.length === 0}
				<EmptyState
					icon={selectedTab === "open" ? FluentMegaphone20Filled : FluentDocument20Filled}
					title={query
						? `Nothing matches “${search.trim()}”`
						: selectedTab === "open"
							? "Nothing is on the floor"
							: "Nothing filed here yet"}
					subtitle={query
						? "Try a shorter search, or clear it."
						: selectedTab === "open"
							? "Bills tabled by parliament wait here until the vote closes."
							: "Decided bills land here with their final tally and stamp."}
				>
					{#snippet actions()}
						{#if query}
							<Button variant="ghost" size="sm" onclick={() => (search = "")}>Clear the search</Button>
						{/if}
					{/snippet}
				</EmptyState>
			{:else}
				<ul class="space-y-1.5 lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto lg:pr-1">
					{#each displayed as proposal, i (proposal.id)}
						{const active = $derived(selected?.id === proposal.id)}
						{const shares = $derived(decidedShares(proposal))}
						<li>
							<button
								type="button"
								onclick={() => (pickedId = proposal.id)}
								aria-current={active ? "true" : undefined}
								class="w-full rounded-sm border px-3 py-2 text-left transition-colors {active
									? 'border-primary/50 bg-surface-2'
									: 'border-line/15 bg-surface-1/40 hover:border-line/40 hover:bg-surface-2/50'}"
							>
								<span
									class="flex items-baseline justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.14em]"
								>
									<span class="text-fg-muted">Bill No. {proposal.id}</span>
									<span class="truncate text-fg-faint">{typeLabel(proposal.proposalType)}</span>
								</span>
								<span class="mt-0.5 block break-words font-serif text-sm font-bold text-fg">{proposal.changeTitle}</span
								>
								<span class="mt-1 flex items-center gap-2">
									<span class="flex h-1 flex-1 overflow-hidden bg-surface-0" aria-hidden="true">
										<span class="h-full bg-positive" style="width: {shares.for}%"></span>
										<span class="ml-auto h-full bg-red-500" style="width: {shares.against}%"></span>
									</span>
									<span class="shrink-0 font-mono text-[9px] text-fg-muted">
										{proposal.voteCounts.for}–{proposal.voteCounts.against}
									</span>
								</span>
								<span class="mt-1 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em]">
									{#if proposal.isActive}
										<FluentClock20Regular class="size-3 text-fg-muted" />
										<span class="text-fg-muted">{countdown(remaining(proposal))}</span>
									{:else}
										<span class="text-fg-muted">{stamps[outcomeOf(proposal)].label}</span>
									{/if}
									<span class="ml-auto text-fg-faint">#{i + 1} of {displayed.length}</span>
								</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</aside>

		<!-- Bill viewer -->
		<div class="min-w-0">
			{#if selected}
				{const outcome = $derived(outcomeOf(selected))}
				{const stamp = $derived(selected.isActive ? votingStamp : stamps[outcome])}
				{const shares = $derived(decidedShares(selected))}
				{const msLeft = $derived(remaining(selected))}
				{const required = $derived(selected.requiredMajority ?? 50)}
				<article class="paper relative overflow-hidden rounded-sm px-4 pt-3 pb-4 sm:px-8 sm:pt-5 sm:pb-6">
					<!-- Stamp row: subject on the left, the rubber stamp on the right -->
					<div class="flex min-h-7 items-start justify-between gap-4">
						<span class="pt-1 font-mono text-[9px] uppercase tracking-[0.22em] text-fg-faint">
							{typeLabel(selected.proposalType)}
						</span>
						<span
							class="stamp animate-stamp mr-1 shrink-0"
							style="--stamp-tilt: {stamp.tilt}; --color-stamp: {stamp.ink}; --rise-delay: 80ms"
						>
							{stamp.label}
						</span>
					</div>

					<!-- Bill header -->
					<header class="border-b-[3px] border-double border-line/50 pb-2.5 text-center">
						<p class="font-serif text-[11px] leading-tight uppercase tracking-[0.24em]">
							{formalStateName(data.state.name)}
						</p>
						<p class="mt-0.5 font-serif text-[10px] leading-tight uppercase tracking-[0.3em] text-fg-muted">
							Legislative Assembly
						</p>
						<p class="mt-2 font-mono text-[10px] leading-none uppercase tracking-[0.2em] text-fg-soft">
							Bill No. {selected.id}
						</p>
					</header>

					<!-- Tabled / deadline -->
					<div
						class="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-fg-muted"
					>
						<span>Tabled {formatDate(selected.createdAt)}</span>
						{#if selected.isActive}
							<span class="inline-flex items-center gap-1 text-fg-soft">
								<FluentClock20Regular class="size-3" />
								{countdown(msLeft)}
							</span>
						{:else}
							<span>Closed {formatDate(selected.votingEndsAt)}</span>
						{/if}
					</div>

					<!-- Long title -->
					<p class="mt-3 font-mono text-[9px] uppercase tracking-[0.24em] text-fg-muted">A Bill for an Act</p>
					<h2 class="mt-0.5 font-serif text-xl leading-snug font-black break-words text-fg sm:text-2xl">
						{selected.changeTitle}
					</h2>

					<!-- Enacting clause and clause 1 -->
					<p class="mt-3 font-serif text-sm italic text-fg-soft">
						Be it enacted by the Legislative Assembly of the {formalStateName(data.state.name)} as follows:
					</p>
					<p class="mt-1.5 text-sm leading-relaxed text-fg-soft">
						<span class="mr-1 font-serif font-bold text-fg">§ 1.</span>{selected.changeDescription}{#if selected.region}
							in
							<a
								href="/region/{selected.region.id}"
								class="inline-flex items-center gap-1 align-middle text-primary-fg hover:underline"
							>
								<Logo
									src={regionCoatUrl(selected.region.id, 32)}
									alt=""
									class="size-4 rounded-sm"
									placeholderIcon={FluentShield20Filled}
								/>{selected.region.name}
							</a>{/if}.
					</p>

					<!-- Sponsor -->
					<div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
						<span>Sponsored by</span>
						<UserLink
							id={selected.proposedBy.id}
							name={selected.proposedBy.name}
							avatar={selected.proposedBy.logo}
							party={selected.proposedBy.party}
							size="xs"
						/>
					</div>

					<!-- Division tally -->
					<div class="mt-4">
						<div class="flex items-baseline justify-between gap-2">
							<p class="font-mono text-[10px] uppercase tracking-[0.22em] text-fg-muted">Division</p>
							<p class="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
								{selected.votesCast}
								{selected.votesCast === 1 ? "ballot" : "ballots"} · {selected.totalVotes} decided
							</p>
						</div>
						<div class="overflow-x-auto">
							<table class="mt-1 w-full min-w-[16rem] border-y-2 border-double border-line/50">
								<thead>
									<tr class="font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted">
										<th class="py-1 pr-3 text-left font-medium">Ayes</th>
										<th class="px-3 py-1 text-right font-medium">Noes</th>
										<th class="py-1 pl-3 text-right font-medium">Abstain</th>
									</tr>
								</thead>
								<tbody>
									<tr class="border-t border-line/30">
										<td class="data py-1 pr-3 text-3xl leading-none font-bold">{selected.voteCounts.for}</td>
										<td class="data px-3 py-1 text-right text-3xl leading-none font-bold">
											{selected.voteCounts.against}
										</td>
										<td class="data py-1 pl-3 text-right text-3xl leading-none">{selected.voteCounts.abstain}</td>
									</tr>
								</tbody>
							</table>
						</div>
						<div class="relative mt-2 h-2 border border-line/40" aria-hidden="true">
							<div class="absolute inset-y-0 left-0 bg-fg/70" style="width: {shares.for}%"></div>
							<div class="absolute inset-y-0 right-0 bg-fg/15" style="width: {shares.against}%"></div>
							<span
								class="absolute -top-1 -bottom-1 w-[2px] bg-[var(--color-stamp)]"
								style="left: {required}%"
								title="{required}% needed"
							></span>
						</div>
						<div
							class="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted"
						>
							<span>Majority required · {required}%</span>
							<span>{selected.percentageFor.toFixed(0)}% aye of {selected.totalVotes} decided</span>
						</div>
						{#if selected.userVote}
							<p class="mt-1.5 font-serif text-xs italic text-fg-soft">
								Recorded: you voted <span class="font-bold not-italic">
									{VOTE_LABELS[selected.userVote] ?? selected.userVote}
								</span>.
							</p>
						{/if}
						{#if outcome === "failed"}
							<p class="mt-1 text-xs text-[var(--color-stamp)]">Passed the vote, but could not be carried out.</p>
						{/if}
					</div>

					<!-- The gallery: anyone may make themselves heard -->
					<div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
						<span class="font-mono text-[10px] uppercase tracking-[0.22em] text-fg-muted">From the gallery</span>
						<ReactionBar
							subject="proposal:{selected.id}"
							tally={data.reactions[`proposal:${selected.id}`]}
							topic={liveTopic.state(data.state.id)}
						/>
					</div>

					<!-- Signature lines -->
					<footer class="mt-5 grid gap-x-8 gap-y-5 border-t border-line/25 pt-4 sm:grid-cols-2">
						<div>
							<div class="h-8" aria-hidden="true"></div>
							<p class="border-t border-line/50 pt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted">
								Speaker of the Assembly
							</p>
						</div>
						<div>
							<div class="h-8" aria-hidden="true"></div>
							<p class="border-t border-line/50 pt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted">
								President of the Republic
							</p>
						</div>
					</footer>

					<p class="mt-4 text-center font-mono text-[9px] uppercase tracking-[0.22em] text-fg-faint">
						Filed at {data.state.name} · Bill No. {selected.id}
					</p>
				</article>
			{:else}
				<div class="paper flex min-h-64 items-center justify-center rounded-sm p-6">
					<p class="text-center font-serif text-lg italic text-fg-muted">Select a bill from the docket.</p>
				</div>
			{/if}
		</div>
	</div>
</PageContainer>

<style>
	/* Manila folder tabs sitting on top of the docket rail. */
	.folder-tab {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid color-mix(in oklab, var(--color-line) 28%, transparent);
		border-bottom: 0;
		border-radius: 0.25rem 0.25rem 0 0;
		background: color-mix(in oklab, var(--color-paper) 28%, transparent);
		padding: 0.5rem 0.9rem;
		font-family: var(--font-mono);
		font-size: 0.6875rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--color-fg-muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.folder-tab:hover {
		color: var(--color-fg);
	}
	.folder-tab[aria-pressed="true"] {
		background: var(--color-paper);
		border-color: color-mix(in oklab, var(--color-ink) 35%, transparent);
		color: var(--color-ink);
		margin-bottom: -1px;
		padding-bottom: calc(0.5rem + 1px);
	}
	.folder-tab-count {
		font-size: 0.625rem;
		opacity: 0.7;
	}
</style>

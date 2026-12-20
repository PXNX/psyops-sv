<!-- src/routes/(authenticated)/(dock)/state/[id]/proposal/+page.svelte -->
<!-- The legislative docket: bills still on the floor (with their deadline and
     running tally) and the archive of every decided bill with its final tally
     and the rubber stamp it got. -->
<script lang="ts">
	import { untrack } from "svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentClock20Regular from "~icons/fluent/clock-20-regular";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import FluentDismissCircle20Filled from "~icons/fluent/dismiss-circle-20-filled";
	import FluentCheckmarkCircle20Filled from "~icons/fluent/checkmark-circle-20-filled";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import { formatDate, regionCoatUrl } from "#lib/utils/formatting.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button } from "#lib/component/ui/index.js";

	const { data } = $props();

	type Tab = "open" | "passed" | "rejected" | "all";
	let selectedTab = $state<Tab>(untrack(() => (data.activeProposals.length ? "open" : "all")));
	let search = $state("");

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

	type Outcome = "passed" | "rejected" | "failed";
	function outcomeOf(p: { status: string; votingEnded: boolean; didPass: boolean }): Outcome {
		if (p.status === "failed") return "failed";
		if (p.status === "passed") return "passed";
		if (p.status === "rejected") return "rejected";
		return p.votingEnded && p.didPass ? "passed" : "rejected";
	}

	const stamps: Record<Outcome, { label: string; cls: string; tilt: string }> = {
		passed: { label: "Passed", cls: "border-positive/75 text-positive-fg", tilt: "-9deg" },
		rejected: { label: "Rejected", cls: "border-red-500/75 text-red-300", tilt: "7deg" },
		failed: { label: "Failed", cls: "border-primary/75 text-primary-fg", tilt: "-5deg" }
	};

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

	/** Share of the decided (yes/no) vote, for the decision bar. */
	const decidedShares = (p: { voteCounts: { for: number; against: number } }) => {
		const decided = p.voteCounts.for + p.voteCounts.against;
		return {
			for: decided ? (p.voteCounts.for / decided) * 100 : 0,
			against: decided ? (p.voteCounts.against / decided) * 100 : 0
		};
	};
	/** Share of every ballot cast, for the abstention strip. */
	const abstainShare = (p: { votesCast: number; voteCounts: { abstain: number } }) =>
		p.votesCast ? (p.voteCounts.abstain / p.votesCast) * 100 : 0;
</script>

<PageContainer maxWidth="4xl">
	<PageHeader
		title="Legislative Docket"
		subtitle={data.state.name}
		icon={FluentHistory20Filled}
		backHref="/state/{data.state.id}/parliament"
		backLabel="Parliament"
	/>

	<!-- Drawer tabs -->
	<div class="flex gap-1 overflow-x-auto border-b border-line/20" role="tablist">
		{#each tabs as tab (tab.key)}
			<button
				type="button"
				role="tab"
				aria-selected={selectedTab === tab.key}
				onclick={() => (selectedTab = tab.key)}
				class="tap-target -mb-px flex-1 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors sm:flex-none {selectedTab ===
				tab.key
					? 'text-fg border-primary'
					: 'text-fg-muted border-transparent hover:text-fg'}"
			>
				{tab.label}
				<span class="font-mono text-xs text-fg-muted">{tab.count}</span>
			</button>
		{/each}
	</div>

	<!-- Search -->
	<div class="relative mt-4">
		<FluentSearch20Regular class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted" />
		<input
			type="search"
			bind:value={search}
			placeholder="Search by title, sponsor or subject…"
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
			class="mt-4"
			icon={selectedTab === "open" ? FluentMegaphone20Filled : FluentDocument20Filled}
			title={query
				? `Nothing matches “${search.trim()}”`
				: selectedTab === "open"
					? "Nothing is on the floor"
					: "Nothing filed here yet"}
			subtitle={query
				? "Try a shorter search, or clear it to see the whole docket."
				: selectedTab === "open"
					? "Bills tabled by parliament appear here until the voting day is over."
					: "Decided bills land here with their final tally and stamp."}
		>
			{#snippet actions()}
				{#if query}
					<Button variant="ghost" size="sm" onclick={() => (search = "")}>Clear the search</Button>
				{/if}
				<Button href="/state/{data.state.id}/parliament" variant="secondary" size="sm">Back to Parliament</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<ol class="mt-4 space-y-3">
			{#each displayed as proposal, i (proposal.id)}
				{const outcome = $derived(outcomeOf(proposal))}
				{const stamp = $derived(stamps[outcome])}
				{const shares = $derived(decidedShares(proposal))}
				{const msLeft = $derived(remaining(proposal))}
				<li class="panel relative overflow-hidden rounded-sm p-4 sm:p-5">
					<!-- Status line: what kind of bill and how it stands -->
					<div class="flex flex-wrap items-center gap-2 pr-24 sm:pr-32">
						{#if proposal.isActive}
							<span
								class="inline-flex items-center gap-1 rounded-sm border border-positive/35 bg-positive-bg/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-positive-fg uppercase"
							>
								<FluentClock20Regular class="size-3.5" />
								Voting
							</span>
						{:else}
							<span
								class="inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase {stamp.cls}"
							>
								{#if outcome === "passed"}
									<FluentCheckmarkCircle20Filled class="size-3.5" />
								{:else if outcome === "failed"}
									<FluentShield20Filled class="size-3.5" />
								{:else}
									<FluentDismissCircle20Filled class="size-3.5" />
								{/if}
								{stamp.label}
							</span>
						{/if}
						<span class="text-[10px] font-medium tracking-wide text-fg-muted uppercase">
							{typeLabel(proposal.proposalType)}
						</span>
					</div>

					<!-- Rubber stamp on decided bills -->
					{#if !proposal.isActive}
						<span
							class="animate-stamp pointer-events-none absolute top-4 right-3 rounded-sm border-[3px] px-2 py-0.5 font-serif text-sm font-black tracking-[0.2em] uppercase opacity-90 sm:right-5 sm:text-base {stamp.cls}"
							style="--stamp-tilt: {stamp.tilt}; --rise-delay: {Math.min(120 + i * 60, 600)}ms"
						>
							{stamp.label}
						</span>
					{/if}

					<p class="mt-2 pr-28 font-serif text-[10px] tracking-[0.2em] text-fg-muted uppercase">
						Bill No. {proposal.id} · {formatDate(proposal.createdAt)}
					</p>
					<h3 class="mt-1 pr-24 font-serif text-lg leading-snug font-black break-words text-fg sm:pr-32">
						{proposal.changeTitle}
					</h3>
					<p class="mt-1 text-sm text-fg-soft">
						<span class="mr-1 font-serif font-bold text-fg-muted">
							§ 1
						</span>{proposal.changeDescription}{#if proposal.region}
							in
							<a
								href="/region/{proposal.region.id}"
								class="inline-flex items-center gap-1 align-middle text-friendly-fg hover:text-friendly-hi"
							>
								<Logo
									src={regionCoatUrl(proposal.region.id, 32)}
									alt=""
									class="size-4 rounded-sm"
									placeholderIcon={FluentShield20Filled}
								/>{proposal.region.name}
							</a>{/if}.
					</p>

					<div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-fg-muted">
						<span>Sponsored by</span>
						<UserLink
							id={proposal.proposedBy.id}
							name={proposal.proposedBy.name}
							avatar={proposal.proposedBy.logo}
							party={proposal.proposedBy.party}
							size="xs"
						/>
						{#if proposal.isActive}
							<span
								class="ml-auto inline-flex items-center gap-1 font-mono {msLeft <= 0
									? 'text-fg-muted'
									: 'text-primary-fg'}"
							>
								<FluentClock20Regular class="size-3.5" />
								{countdown(msLeft)}
							</span>
						{/if}
					</div>

					<!-- Tally: the decision bar, then abstentions and the counts -->
					<div class="mt-3 space-y-1.5 border-t border-dashed border-line/15 pt-3">
						<div class="relative flex h-2 overflow-hidden rounded-full bg-surface-0">
							<div class="h-full bg-positive" style="width: {shares.for}%"></div>
							<div class="ml-auto h-full bg-red-500" style="width: {shares.against}%"></div>
							<span
								class="absolute inset-y-0 w-0.5 bg-fg/80"
								style="left: {proposal.requiredMajority ?? 50}%"
								title="{proposal.requiredMajority ?? 50}% needed"
							></span>
						</div>
						{#if proposal.voteCounts.abstain > 0}
							<div class="flex h-1 overflow-hidden rounded-full bg-surface-4" title="Abstentions">
								<div class="h-full bg-fg/30" style="width: {abstainShare(proposal)}%"></div>
							</div>
						{/if}
						<p class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-mono text-xs">
							<span class="text-positive-fg">Ayes {proposal.voteCounts.for}</span>
							<span class="text-red-300">Noes {proposal.voteCounts.against}</span>
							<span class="text-fg-muted">Abstain {proposal.voteCounts.abstain}</span>
							<span class="text-fg-muted">
								{proposal.percentageFor.toFixed(0)}% · {proposal.requiredMajority ?? 50}% needed
							</span>
						</p>
						{#if proposal.userVote}
							<p class="text-[11px] text-fg-muted">
								You voted <span class="font-semibold text-fg">
									{VOTE_LABELS[proposal.userVote] ?? proposal.userVote}
								</span>
							</p>
						{/if}
						{#if outcome === "failed"}
							<p class="text-xs text-primary-fg">Passed the vote, but couldn't be carried out.</p>
						{/if}
					</div>
				</li>
			{/each}
		</ol>
	{/if}
</PageContainer>

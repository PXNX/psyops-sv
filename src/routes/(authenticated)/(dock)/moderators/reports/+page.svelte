<!-- src/routes/moderators/reports/+page.svelte -->
<script lang="ts">
	import UserLink from "#lib/component/UserLink.svelte";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentOrganization20Filled from "~icons/fluent/organization-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentFilter20Filled from "~icons/fluent/filter-20-filled";
	import Logo from "#lib/component/Logo.svelte";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import { VIOLATION_LABELS, REPORT_ACTION_LABELS, humanize } from "#lib/utils/moderation.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button, Badge } from "#lib/component/ui/index.js";

	const { data } = $props();

	type Tone = "red" | "amber" | "green" | "purple" | "neutral" | "blue" | "orange";

	// Mirrors the server load's ReportTarget union.
	type ReportTarget =
		| { kind: "account"; id: string; name: string; role: string; logoUrl: string | null }
		| { kind: "party"; id: number; name: string; color: string | null; logoUrl: string | null }
		| {
				kind: "message";
				id: number;
				content: string;
				isDeleted: boolean;
				sender: { id: string; name: string } | null;
		  };

	interface ReportRow {
		id: number;
		targetType: string;
		target: ReportTarget | null;
		reason: string;
		violationType: string | null;
		status: string;
		actionTaken: string | null;
		reviewNote: string | null;
		reviewer: { id: string; name: string; logoUrl: string | null } | null;
		reportedAt: Date | string;
		reviewedAt: Date | string | null;
	}

	const reports = $derived(data.reports as ReportRow[]);

	let statusFilter = $state("all");
	let search = $state("");

	function getStatusIcon(status: string) {
		switch (status) {
			case "pending":
				return FluentClock20Filled;
			case "resolved":
				return FluentCheckmark20Filled;
			case "dismissed":
				return FluentDismiss20Filled;
			default:
				return FluentDocument20Filled;
		}
	}

	function getStatusTone(status: string): Tone {
		switch (status) {
			case "pending":
				return "amber";
			case "resolved":
				return "green";
			case "dismissed":
				return "neutral";
			default:
				return "neutral";
		}
	}

	function getStatusLabel(status: string) {
		switch (status) {
			case "pending":
				return "Pending review";
			case "resolved":
				return "Resolved";
			case "dismissed":
				return "Dismissed";
			default:
				return humanize(status);
		}
	}

	function getViolationLabel(violation: string | null) {
		if (!violation) return "General";
		return VIOLATION_LABELS[violation] ?? humanize(violation);
	}

	function getViolationTone(violation: string | null): Tone {
		switch (violation) {
			case "hate_speech":
			case "graphic_violence":
			case "pornography":
				return "red";
			case "privacy_violation":
			case "insult":
				return "orange";
			case "spam":
				return "amber";
			default:
				return "neutral";
		}
	}

	function getTargetIcon(targetType: string) {
		switch (targetType) {
			case "message":
				return FluentChat20Filled;
			case "account":
				return FluentPerson20Filled;
			case "party":
				return FluentOrganization20Filled;
			default:
				return FluentFlag20Filled;
		}
	}

	const filteredReports = $derived.by(() => {
		const term = search.trim().toLowerCase();
		return reports.filter((report) => {
			if (statusFilter !== "all" && report.status !== statusFilter) return false;
			if (!term) return true;
			const haystack = [
				report.reason,
				getViolationLabel(report.violationType),
				report.target?.kind === "message" ? report.target.content : report.target?.name,
				report.target?.kind === "message" ? report.target.sender?.name : undefined,
				report.reviewer?.name,
				report.actionTaken ? (REPORT_ACTION_LABELS[report.actionTaken] ?? report.actionTaken) : null
			]
				.filter(Boolean)
				.join(" ")
				.toLowerCase();
			return haystack.includes(term);
		});
	});

	const STATUS_ORDER = ["pending", "resolved", "dismissed"] as const;

	const groups = $derived.by(() => {
		const order = statusFilter === "all" ? [...STATUS_ORDER] : [statusFilter];
		return order
			.map((status) => ({
				status,
				label: getStatusLabel(status),
				icon: getStatusIcon(status),
				tone: getStatusTone(status),
				items: filteredReports.filter((report) => report.status === status)
			}))
			.filter((group) => group.items.length > 0);
	});

	const outcomeCounts = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const report of reports) {
			if (report.actionTaken) counts.set(report.actionTaken, (counts.get(report.actionTaken) ?? 0) + 1);
		}
		return [...counts.entries()].sort((a, b) => b[1] - a[1]);
	});

	const filters = $derived([
		{ value: "all", label: "All", count: reports.length },
		{ value: "pending", label: "Pending", count: data.stats.pending },
		{ value: "resolved", label: "Resolved", count: data.stats.resolved },
		{ value: "dismissed", label: "Dismissed", count: data.stats.dismissed }
	]);

	const hasFilters = $derived(!!(search.trim() || statusFilter !== "all"));

	function clearFilters() {
		search = "";
		statusFilter = "all";
	}
</script>

<svelte:head>
	<title>My reports · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="6xl">
	<PageHeader
		documentTitle={false}
		title="My reports"
		subtitle="Everything you reported, grouped by where it stands and what came of it."
		icon={FluentDocument20Filled}
	>
		{#snippet actions()}
			<Button href="/moderators" size="sm" variant="ghost" icon={FluentShield20Filled}>Moderators</Button>
			<Button href="/moderators/actions" size="sm" variant="ghost" icon={FluentFlag20Filled}>All actions</Button>
		{/snippet}
	</PageHeader>

	<!-- Stats -->
	<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
		<div class="panel-muted rounded-sm p-3 flex items-center gap-3">
			<FluentDocument20Filled class="size-5 text-friendly shrink-0" />
			<div class="min-w-0">
				<p class="text-[10px] text-fg-muted uppercase tracking-wide">Total reports</p>
				<p class="text-2xl font-bold text-fg leading-none mt-1">{data.stats.total}</p>
			</div>
		</div>

		<div class="panel-muted rounded-sm p-3 flex items-center gap-3">
			<FluentClock20Filled class="size-5 text-primary-fg shrink-0" />
			<div class="min-w-0">
				<p class="text-[10px] text-fg-muted uppercase tracking-wide">Pending</p>
				<p class="text-2xl font-bold text-fg leading-none mt-1">{data.stats.pending}</p>
			</div>
		</div>

		<div class="panel-muted rounded-sm p-3 flex items-center gap-3">
			<FluentCheckmark20Filled class="size-5 text-positive-fg shrink-0" />
			<div class="min-w-0">
				<p class="text-[10px] text-fg-muted uppercase tracking-wide">Resolved</p>
				<p class="text-2xl font-bold text-fg leading-none mt-1">{data.stats.resolved}</p>
			</div>
		</div>

		<div class="panel-muted rounded-sm p-3 flex items-center gap-3">
			<FluentDismiss20Filled class="size-5 text-fg-muted shrink-0" />
			<div class="min-w-0">
				<p class="text-[10px] text-fg-muted uppercase tracking-wide">Dismissed</p>
				<p class="text-2xl font-bold text-fg leading-none mt-1">{data.stats.dismissed}</p>
			</div>
		</div>
	</div>

	<!-- Outcome mix -->
	{#if outcomeCounts.length > 0}
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide mb-2">Outcomes recorded</p>
			<div class="flex flex-wrap gap-2">
				{#each outcomeCounts as [outcome, count] (outcome)}
					<Badge tone="green" size="xs">
						{REPORT_ACTION_LABELS[outcome] ?? humanize(outcome)} · {count}
					</Badge>
				{/each}
			</div>
		</div>
	{/if}

	<!-- Filters -->
	<div class="space-y-2">
		<div class="flex flex-wrap items-center gap-2">
			{#each filters as filter}
				<Button
					size="sm"
					variant={statusFilter === filter.value ? "soft-amber" : "subtle"}
					onclick={() => (statusFilter = filter.value)}
					aria-pressed={statusFilter === filter.value}
				>
					{filter.label} <span class="opacity-60">({filter.count})</span>
				</Button>
			{/each}
			{#if hasFilters}
				<Button size="sm" variant="ghost" icon={FluentFilter20Filled} onclick={clearFilters}>Clear</Button>
			{/if}
			<div class="relative ml-auto w-full sm:w-64">
				<FluentSearch20Filled class="size-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
				<input
					type="search"
					bind:value={search}
					placeholder="Search reason, target, reviewer…"
					aria-label="Search reports"
					class="field-control rounded-sm pl-9 pr-3 py-2 w-full text-sm"
				/>
			</div>
		</div>
		<p class="text-xs text-fg-muted">
			Showing <span class="text-fg font-medium">{filteredReports.length}</span> of
			<span class="text-fg font-medium">{reports.length}</span> reports
		</p>
	</div>

	<!-- Grouped reports -->
	<div class="space-y-6">
		{#each groups as group (group.status)}
			<section class="space-y-2">
				<div class="flex items-center gap-2">
					<Badge tone={group.tone} icon={group.icon}>{group.label}</Badge>
					<span class="text-[11px] text-fg-faint">{group.items.length}</span>
					<div class="h-px flex-1 bg-line/10"></div>
				</div>

				<div class="space-y-3">
					{#each group.items as report (report.id)}
						{const TargetIcon = $derived(getTargetIcon(report.targetType))}
						<article class="panel rounded-sm p-4 sm:p-5">
							<div class="flex items-start gap-3">
								<div class="shrink-0">
									<div class="size-11 rounded-sm flex items-center justify-center panel-muted">
										<TargetIcon class="size-5 text-friendly" />
									</div>
								</div>

								<div class="flex-1 min-w-0">
									<div class="flex items-center gap-2 flex-wrap">
										<Badge tone={getStatusTone(report.status)} icon={getStatusIcon(report.status)}>
											{getStatusLabel(report.status)}
										</Badge>
										<Badge tone={getViolationTone(report.violationType)}>
											{getViolationLabel(report.violationType)}
										</Badge>
										<span class="inline-flex items-center gap-1 text-xs text-fg-muted ml-auto">
											<FluentCalendar20Filled class="size-3" />
											{formatDateTime(report.reportedAt)}
										</span>
									</div>

									<!-- Target -->
									<div class="panel-muted rounded-sm p-3 mt-3">
										<p class="text-[10px] text-fg-muted uppercase tracking-wide mb-2">
											Reported {report.targetType}
										</p>

										{#if report.target?.kind === "account"}
											<UserLink
												id={String(report.target.id)}
												name={report.target.name}
												avatar={report.target.logoUrl}
											/>
										{:else if report.target?.kind === "party"}
											<a href="/party/{report.target.id}" class="flex items-center gap-3 group">
												<div class="size-9 rounded-sm overflow-hidden">
													<Logo
														src={report.target.logoUrl}
														alt={report.target.name}
														class="size-full"
														placeholderIcon={FluentShield20Filled}
														placeholderGradient="from-surface-13 to-surface-6"
													/>
												</div>
												<div class="min-w-0">
													<span class="text-sm text-fg group-hover:text-primary-hover transition-colors block truncate">
														{report.target.name}
													</span>
													<span class="text-xs text-fg-muted">Political party</span>
												</div>
											</a>
										{:else if report.target?.kind === "message"}
											<div class="space-y-2">
												{#if report.target.sender}
													<div class="flex items-center gap-2">
														<span class="text-xs text-fg-muted">From</span>
														<UserLink id={report.target.sender.id} name={report.target.sender.name} size="xs" plain />
													</div>
												{/if}
												<div class="bg-surface-0 rounded-sm p-3 border border-line/10">
													<p
														class={[
															"text-sm text-fg-soft break-words whitespace-pre-wrap",
															{ italic: report.target.isDeleted }
														]}
													>
														{report.target.content}
													</p>
													{#if report.target.isDeleted}
														<span class="text-xs text-hostile-fg mt-1 block">This message has been deleted</span>
													{/if}
												</div>
											</div>
										{:else}
											<p class="text-sm text-fg-soft">Target no longer available.</p>
										{/if}
									</div>

									<!-- Reason -->
									<div class="mt-3">
										<p class="text-[10px] text-fg-muted uppercase tracking-wide mb-1">Your report</p>
										<p class="text-sm text-fg-soft break-words whitespace-pre-wrap">{report.reason}</p>
									</div>

									<!-- Review -->
									{#if report.status !== "pending"}
										<div class="border-t border-line/15 pt-3 mt-3">
											<div class="flex flex-wrap items-center gap-2 mb-2">
												{#if report.actionTaken}
													<Badge tone="green" icon={FluentCheckmark20Filled}>
														{REPORT_ACTION_LABELS[report.actionTaken] ?? humanize(report.actionTaken)}
													</Badge>
												{:else}
													<Badge tone="neutral">No action recorded</Badge>
												{/if}
												{#if report.reviewedAt}
													<span class="inline-flex items-center gap-1 text-xs text-fg-muted">
														<FluentCalendar20Filled class="size-3" />
														Reviewed {formatDateTime(report.reviewedAt)}
													</span>
												{/if}
											</div>

											{#if report.reviewer}
												<UserLink
													id={report.reviewer.id}
													name={report.reviewer.name}
													avatar={report.reviewer.logoUrl}
													subtitle="Reviewed by"
													size="xs"
												/>
											{/if}

											{#if report.reviewNote}
												<div class="mt-2">
													<span class="text-xs text-fg-muted">Moderator note</span>
													<p class="text-sm text-fg-soft mt-1 break-words whitespace-pre-wrap">{report.reviewNote}</p>
												</div>
											{/if}
										</div>
									{:else}
										<div
											class="mt-3 rounded-sm border border-primary/30 bg-primary/10 px-3 py-2 flex items-center gap-2 text-sm text-primary-fg"
										>
											<FluentClock20Filled class="size-4 shrink-0" />
											Waiting for a moderator to review.
										</div>
									{/if}

									<div class="flex items-center justify-between gap-2 mt-3">
										<span class="text-[11px] text-fg-faint">Report #{report.id}</span>
										<a
											href="/moderators/reports/{report.id}"
											class="tap-target inline-flex min-h-10 items-center gap-1 rounded-sm px-2 text-xs font-medium text-primary-fg hover:bg-surface-5 hover:text-primary-hover"
										>
											Open report
											<FluentChevronRight20Filled class="size-3.5" />
										</a>
									</div>
								</div>
							</div>
						</article>
					{/each}
				</div>
			</section>
		{/each}
	</div>

	{#if filteredReports.length === 0}
		<EmptyState
			icon={hasFilters ? FluentSearch20Filled : FluentDocument20Filled}
			title={hasFilters ? "No matching reports" : "No reports filed"}
			subtitle={hasFilters
				? "Try another status filter or clear your search."
				: "You haven't filed any reports yet. If you encounter rule violations, you can report them to the moderation team."}
		>
			{#snippet actions()}
				{#if hasFilters}
					<Button size="sm" variant="secondary" onclick={clearFilters}>Clear filters</Button>
				{:else}
					<Button href="/chat" size="sm" variant="secondary" icon={FluentPeople20Filled}>Back to chat</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{/if}
</PageContainer>

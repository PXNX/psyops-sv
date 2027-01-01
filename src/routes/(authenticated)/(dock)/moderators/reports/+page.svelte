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
						<article class="panel rounded-sm p-4">
							<div class="flex items-start gap-3">
								<div class="size-9 shrink-0 rounded-sm panel-muted flex items-center justify-center">
									<TargetIcon class="size-4 text-friendly" />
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
									<div class="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
										<span class="text-[10px] uppercase tracking-wide text-fg-muted">
											Reported {report.targetType}
										</span>
										{#if report.target?.kind === "account"}
											<UserLink
												id={String(report.target.id)}
												name={report.target.name}
												avatar={report.target.logoUrl}
												size="xs"
											/>
										{:else if report.target?.kind === "party"}
											<a href="/party/{report.target.id}" class="group inline-flex min-w-0 items-center gap-2">
												<Logo
													src={report.target.logoUrl}
													alt=""
													class="size-5 shrink-0 rounded-sm"
													placeholderIcon={FluentShield20Filled}
													placeholderGradient="from-surface-13 to-surface-6"
												/>
												<span class="truncate text-sm text-fg group-hover:text-primary-hover">
													{report.target.name}
												</span>
											</a>
										{:else if report.target?.kind === "message"}
											{#if report.target.sender}
												<UserLink id={report.target.sender.id} name={report.target.sender.name} size="xs" plain />
											{/if}
											<span class="min-w-0 flex-1 truncate text-xs text-fg-muted">
												“{report.target.content}”
											</span>
										{:else}
											<span class="text-sm text-fg-soft">Target no longer available.</span>
										{/if}
									</div>

									<!-- Reason -->
									<p class="mt-1.5 line-clamp-2 text-sm text-fg-soft break-words">{report.reason}</p>

									<!-- Review -->
									{#if report.status === "pending"}
										<p class="mt-2 inline-flex items-center gap-1 text-xs text-primary-fg">
											<FluentClock20Filled class="size-3.5" /> Waiting for moderation review
										</p>
									{:else}
										<div class="mt-2 flex flex-wrap items-center gap-2">
											{#if report.actionTaken}
												<Badge tone="green" icon={FluentCheckmark20Filled}>
													{REPORT_ACTION_LABELS[report.actionTaken] ?? humanize(report.actionTaken)}
												</Badge>
											{:else}
												<Badge tone="neutral">No action recorded</Badge>
											{/if}
											{#if report.reviewedAt}
												<span class="text-xs text-fg-muted">Reviewed {formatDateTime(report.reviewedAt)}</span>
											{/if}
										</div>
									{/if}

									<div class="mt-2 flex items-center justify-between gap-2">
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

<!-- src/routes/moderators/reports/[id]/+page.svelte -->
<script lang="ts">
	import UserLink from "#lib/component/UserLink.svelte";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentOrganization20Filled from "~icons/fluent/organization-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import Logo from "#lib/component/Logo.svelte";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import { VIOLATION_LABELS, REPORT_ACTION_LABELS, humanize } from "#lib/utils/moderation.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Badge } from "#lib/component/ui/index.js";

	const { data } = $props();

	type Tone = "red" | "amber" | "green" | "purple" | "neutral" | "blue" | "orange";

	interface UserActor {
		kind: "account";
		id: string;
		name: string;
		role: string;
		logoUrl: string | null;
	}

	interface PartyTarget {
		kind: "party";
		id: number;
		name: string;
		color: string | null;
		logoUrl: string | null;
	}

	interface MessageTarget {
		kind: "message";
		id: number;
		content: string;
		isDeleted: boolean;
		messageType: string | null;
		sentAt: Date | string | null;
		sender: UserActor | null;
	}

	type Target = UserActor | PartyTarget | MessageTarget;

	interface ReportView {
		id: number;
		targetType: string;
		target: Target | null;
		reason: string;
		violationType: string | null;
		status: string;
		actionTaken: string | null;
		reviewNote: string | null;
		reporter: UserActor | null;
		reviewer: UserActor | null;
		reportedAt: Date | string;
		reviewedAt: Date | string | null;
	}

	interface RelatedReport {
		id: number;
		status: string;
		violationType: string | null;
		actionTaken: string | null;
		reportedAt: Date | string;
		reviewedAt: Date | string | null;
	}

	interface RelatedAction {
		id: number;
		type: string;
		reason: string | null;
		note: string | null;
		timestamp: Date | string;
	}

	const report = $derived(data.report as ReportView);
	const relatedReports = $derived(data.relatedReports as RelatedReport[]);
	const relatedActions = $derived(data.relatedActions as RelatedAction[]);
	const isStaff = $derived(Boolean(data.isStaff));
	const hasRelated = $derived(relatedReports.length > 0 || relatedActions.length > 0);

	function getStatusColor(status: string) {
		switch (status) {
			case "pending":
				return "bg-primary/12 border-primary/35 text-primary-fg";
			case "resolved":
				return "bg-positive-bg/18 border-positive/30 text-positive-fg";
			case "dismissed":
				return "bg-surface-4/70 border-line/15 text-fg-soft";
			default:
				return "bg-surface-4/70 border-line/15 text-fg-soft";
		}
	}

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

	function getStatusTitle(status: string) {
		switch (status) {
			case "pending":
				return "Report pending review";
			case "resolved":
				return "Report resolved";
			case "dismissed":
				return "Report dismissed";
			default:
				return "Report";
		}
	}

	function getStatusLabel(status: string) {
		switch (status) {
			case "pending":
				return "Pending";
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

	function getActionLabel(action: string | null) {
		if (!action) return null;
		return REPORT_ACTION_LABELS[action] ?? humanize(action);
	}

	function formatStamp(value: Date | string | null | undefined) {
		return value ? formatDateTime(value) : "Unknown";
	}

	function targetLabel(targetType: string) {
		switch (targetType) {
			case "account":
				return "User";
			case "party":
				return "Party";
			case "message":
				return "Message";
			default:
				return "Target";
		}
	}

	const StatusIcon = $derived(getStatusIcon(report.status));
	const TargetIcon = $derived(getTargetIcon(report.targetType));
</script>

<svelte:head>
	<title>Report #{report.id} · My reports · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		documentTitle={false}
		title="Report #{report.id}"
		subtitle="What you reported, how it was handled and what else is attached to this case."
		backHref="/moderators/reports"
		backLabel="My reports"
	/>

	<!-- Status hero -->
	<div class="panel rounded-sm p-4 sm:p-5">
		<div class="flex items-start gap-4">
			<div
				class="size-14 sm:size-16 rounded-sm border flex items-center justify-center shrink-0 {getStatusColor(
					report.status
				)}"
			>
				<StatusIcon class="size-7 sm:size-8" />
			</div>
			<div class="flex-1 min-w-0">
				<div class="flex items-center gap-2 flex-wrap">
					<h2 class="text-xl sm:text-2xl font-bold text-fg">{getStatusTitle(report.status)}</h2>
					<Badge tone={getStatusTone(report.status)}>{getStatusLabel(report.status)}</Badge>
					<Badge tone={getViolationTone(report.violationType)}>{getViolationLabel(report.violationType)}</Badge>
				</div>
				<p class="text-sm text-fg-muted mt-1">Filed {formatStamp(report.reportedAt)}</p>
			</div>
		</div>
	</div>

	<!-- Summary -->
	<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Report</p>
			<p class="text-sm font-semibold text-fg mt-1">#{report.id}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Target</p>
			<p class="text-sm font-semibold text-fg mt-1 truncate">{targetLabel(report.targetType)}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Status</p>
			<p class="text-sm font-semibold text-fg mt-1 truncate">{getStatusLabel(report.status)}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Action taken</p>
			<p class="text-sm font-semibold text-fg mt-1 truncate">{getActionLabel(report.actionTaken) ?? "None recorded"}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Reviewed</p>
			<p class="text-sm font-semibold text-fg mt-1 truncate">{formatStamp(report.reviewedAt)}</p>
		</div>
	</div>

	<div class={hasRelated ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]" : "space-y-4"}>
		<div class="min-w-0 space-y-4">
			<!-- Timeline -->
			<div class="panel rounded-sm p-4 sm:p-5">
				<h2 class="section-title mb-4">
					<FluentClock20Filled class="size-4 text-primary-fg" />
					Handling history
				</h2>

				<ol class="space-y-4">
					<li class="flex gap-3">
						<span class="size-3.5 rounded-full bg-friendly mt-1 shrink-0 ring-4 ring-surface-4"></span>
						<div class="min-w-0 flex-1">
							<div class="flex items-center gap-2 flex-wrap">
								<span class="font-semibold text-fg">Report filed</span>
								<span class="text-xs text-fg-muted">{formatStamp(report.reportedAt)}</span>
							</div>
							<p class="text-sm text-fg-soft mt-0.5">
								{#if report.reporter}
									Submitted by {report.reporter.name}.
								{:else}
									Submitted to the moderation team.
								{/if}
							</p>
						</div>
					</li>

					{#if report.reviewedAt}
						<li class="flex gap-3">
							<span
								class="size-3.5 rounded-full mt-1 shrink-0 ring-4 ring-surface-4 {report.status === 'resolved'
									? 'bg-positive'
									: 'bg-surface-8'}"
							></span>
							<div class="min-w-0 flex-1">
								<div class="flex items-center gap-2 flex-wrap">
									<span class="font-semibold text-fg">
										{report.status === "resolved" ? "Resolved" : "Reviewed and dismissed"}
									</span>
									<span class="text-xs text-fg-muted">{formatStamp(report.reviewedAt)}</span>
								</div>
								<p class="text-sm text-fg-soft mt-0.5">
									{#if report.reviewer}
										Handled by {report.reviewer.name}.
									{:else}
										Handled by the moderation team.
									{/if}
									{#if report.actionTaken}
										Action: {getActionLabel(report.actionTaken)}.
									{/if}
								</p>
							</div>
						</li>
					{:else}
						<li class="flex gap-3">
							<span
								class="size-3.5 rounded-full bg-primary mt-1 shrink-0 ring-4 ring-surface-4 motion-safe:animate-pulse motion-reduce:animate-none"
							></span>
							<div class="min-w-0 flex-1">
								<span class="font-semibold text-primary-fg">Awaiting review</span>
								<p class="text-sm text-fg-soft mt-0.5">A moderator will pick this up. The outcome appears here.</p>
							</div>
						</li>
					{/if}
				</ol>
			</div>

			<!-- Target -->
			<div class="panel rounded-sm p-4 sm:p-5">
				<h2 class="section-title mb-4">
					<TargetIcon class="size-4 text-friendly" />
					Reported {targetLabel(report.targetType)}
				</h2>

				{#if report.target}
					<div class="panel-muted rounded-sm p-3">
						{#if report.target.kind === "account"}
							<UserLink id={report.target.id} name={report.target.name} avatar={report.target.logoUrl} size="md" />
						{:else if report.target.kind === "party"}
							<a href="/party/{report.target.id}" class="flex items-center gap-3 group">
								<div class="size-14 rounded-sm overflow-hidden">
									<Logo
										src={report.target.logoUrl}
										alt={report.target.name}
										class="size-full"
										placeholderIcon={FluentShield20Filled}
										placeholderGradient="from-surface-13 to-surface-6"
									/>
								</div>
								<div class="flex-1 min-w-0">
									<p class="font-semibold text-fg group-hover:text-primary-hover transition-colors truncate">
										{report.target.name}
									</p>
									<p class="text-sm text-fg-muted">Political party</p>
								</div>
							</a>
						{:else if report.target.kind === "message"}
							<div class="space-y-3">
								{#if report.target.sender}
									<div class="flex items-center gap-2 flex-wrap">
										<span class="text-sm text-fg-muted">From</span>
										<UserLink
											id={report.target.sender.id}
											name={report.target.sender.name}
											avatar={report.target.sender.logoUrl}
											size="xs"
										/>
									</div>
								{/if}
								{#if report.target.sentAt}
									<div class="flex items-center gap-2 text-sm text-fg-muted">
										<FluentCalendar20Filled class="size-4" />
										<span>Sent {formatStamp(report.target.sentAt)}</span>
									</div>
								{/if}
								<blockquote class="bg-surface-0 rounded-sm p-4 border border-line/10 border-l-2 border-l-friendly/50">
									<p class={["text-fg-soft whitespace-pre-wrap break-words", { italic: report.target.isDeleted }]}>
										{report.target.content}
									</p>
									{#if report.target.isDeleted}
										<div class="flex items-center gap-2 mt-2">
											<FluentWarning20Filled class="size-4 text-hostile-fg" />
											<span class="text-sm text-hostile-fg">This message has been deleted</span>
										</div>
									{/if}
								</blockquote>
							</div>
						{/if}
					</div>
				{:else}
					<div class="bg-primary/12 border border-primary/35 text-primary-fg rounded-sm p-4 flex items-center gap-3">
						<FluentWarning20Filled class="size-5 shrink-0" />
						<span>Target information is no longer available.</span>
					</div>
				{/if}
			</div>

			<!-- Report body -->
			<div class="panel rounded-sm p-4 sm:p-5">
				<h2 class="section-title mb-4">
					<FluentInfo20Filled class="size-4 text-primary-fg" />
					Report details
				</h2>

				<div class="space-y-4">
					<div class="flex flex-wrap items-center gap-2">
						<span class="text-sm text-fg-muted">Violation type</span>
						<Badge tone={getViolationTone(report.violationType)}>{getViolationLabel(report.violationType)}</Badge>
					</div>

					<div>
						<p class="text-[10px] text-fg-muted uppercase tracking-wide mb-1">Your report</p>
						<div class="panel-muted rounded-sm p-4">
							<p class="text-fg-soft whitespace-pre-wrap break-words">{report.reason}</p>
						</div>
					</div>

					{#if report.reporter}
						<div class="flex items-center gap-2">
							<span class="text-sm text-fg-muted">Filed by</span>
							<UserLink
								id={report.reporter.id}
								name={report.reporter.name}
								avatar={report.reporter.logoUrl}
								size="xs"
							/>
						</div>
					{/if}
				</div>
			</div>

			<!-- Moderator review -->
			<div class="panel rounded-sm p-4 sm:p-5">
				<h2 class="section-title mb-4">
					<FluentShield20Filled class="size-4 text-politics" />
					Moderator review
				</h2>

				{#if report.status !== "pending"}
					<div class="space-y-4">
						{#if report.reviewer}
							<UserLink
								id={report.reviewer.id}
								name={report.reviewer.name}
								avatar={report.reviewer.logoUrl}
								size="md"
								subtitle="Reviewed by"
							/>
						{/if}

						<div class="flex flex-wrap items-center gap-2">
							<span class="text-sm text-fg-muted">Action taken</span>
							{#if report.actionTaken}
								<Badge tone="green" icon={FluentCheckmark20Filled}>{getActionLabel(report.actionTaken)}</Badge>
							{:else}
								<Badge tone="neutral">No action recorded</Badge>
							{/if}
							{#if report.reviewedAt}
								<span class="inline-flex items-center gap-1 text-xs text-fg-muted">
									<FluentCalendar20Filled class="size-3" />
									{formatStamp(report.reviewedAt)}
								</span>
							{/if}
						</div>

						{#if report.reviewNote}
							<div>
								<p class="text-[10px] text-fg-muted uppercase tracking-wide mb-1">Moderator's note</p>
								<div class="panel-muted rounded-sm p-4">
									<p class="text-fg-soft whitespace-pre-wrap break-words">{report.reviewNote}</p>
								</div>
							</div>
						{/if}
					</div>
				{:else}
					<div class="bg-primary/12 border border-primary/35 text-primary-fg rounded-sm p-4 flex items-start gap-3">
						<FluentClock20Filled class="size-5 shrink-0 mt-0.5" />
						<div>
							<h3 class="font-bold">Pending review</h3>
							<p class="text-sm text-fg-soft">
								A moderator will review your report soon. You'll be able to see the outcome here.
							</p>
						</div>
					</div>
				{/if}
			</div>
		</div>

		{#if hasRelated}
			<aside class="min-w-0 space-y-4" aria-label="Related records">
				<!-- Related reports -->
				{#if relatedReports.length > 0}
					<div class="panel rounded-sm p-4 sm:p-5">
						<div class="flex items-center justify-between gap-3 mb-3">
							<h2 class="section-title">
								<FluentDocument20Filled class="size-4 text-friendly" />
								Related reports
							</h2>
							<Badge tone="neutral" size="xs">{relatedReports.length}</Badge>
						</div>
						<p class="text-xs text-fg-muted mb-3">Other reports about the same target.</p>

						<div class="divide-y divide-line/10">
							{#each relatedReports as related (related.id)}
								<div class="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
									<span class="size-9 rounded-sm panel-muted flex items-center justify-center shrink-0">
										<FluentDocument20Filled class="size-4 text-friendly" />
									</span>
									<div class="min-w-0 flex-1">
										<div class="flex items-center gap-2 flex-wrap">
											<Badge tone={getStatusTone(related.status)} size="xs">{getStatusLabel(related.status)}</Badge>
											{#if related.violationType}
												<Badge tone={getViolationTone(related.violationType)} size="xs">
													{getViolationLabel(related.violationType)}
												</Badge>
											{/if}
											{#if related.actionTaken}
												<Badge tone="green" size="xs">{getActionLabel(related.actionTaken)}</Badge>
											{/if}
										</div>
										<p class="text-xs text-fg-muted mt-1">
											Report #{related.id} · {formatStamp(related.reportedAt)}
											{#if related.reviewedAt}· reviewed {formatStamp(related.reviewedAt)}{/if}
										</p>
									</div>
									{#if isStaff}
										<a
											href="/moderators/reports/{related.id}"
											class="tap-target grid size-10 shrink-0 place-items-center rounded-sm text-primary-fg transition-colors hover:bg-surface-5 hover:text-primary-hover"
											aria-label="Open report #{related.id}"
										>
											<FluentChevronRight20Filled class="size-5" />
										</a>
									{/if}
								</div>
							{/each}
						</div>
					</div>
				{/if}

				<!-- Related moderation actions -->
				{#if relatedActions.length > 0}
					<div class="panel rounded-sm p-4 sm:p-5">
						<div class="flex items-center justify-between gap-3 mb-3">
							<h2 class="section-title">
								<FluentShield20Filled class="size-4 text-politics" />
								Moderation record of this target
							</h2>
							<Badge tone="neutral" size="xs">{relatedActions.length}</Badge>
						</div>

						<div class="divide-y divide-line/10">
							{#each relatedActions as action (action.type + action.id)}
								<a
									href="/moderators/actions/{action.id}?type={action.type}"
									class="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3 group"
								>
									<span class="size-9 rounded-sm panel-muted flex items-center justify-center shrink-0">
										<FluentShield20Filled class="size-4 text-primary-fg" />
									</span>
									<div class="min-w-0 flex-1">
										<p class="text-sm text-fg group-hover:text-primary-hover transition-colors truncate">
											{humanize(action.type)}
											{#if action.reason}<span class="text-fg-muted">· {action.reason}</span>{/if}
										</p>
										<p class="text-xs text-fg-muted mt-0.5">{formatStamp(action.timestamp)}</p>
									</div>
									<FluentChevronRight20Filled class="size-4 text-fg-muted shrink-0" />
								</a>
							{/each}
						</div>
					</div>
				{/if}
			</aside>
		{/if}
	</div>
</PageContainer>

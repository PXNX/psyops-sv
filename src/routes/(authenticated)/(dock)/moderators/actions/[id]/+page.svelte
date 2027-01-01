<!-- src/routes/moderators/actions/[id]/+page.svelte -->
<script lang="ts">
	import UserLink from "#lib/component/UserLink.svelte";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentDismissCircle20Filled from "~icons/fluent/dismiss-circle-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentTarget20Filled from "~icons/fluent/target-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import { VIOLATION_LABELS, REPORT_ACTION_LABELS, humanize } from "#lib/utils/moderation.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";

	const { data } = $props();

	type Tone = "red" | "amber" | "green" | "purple" | "neutral" | "blue";

	interface ActionActor {
		kind: "account" | "party";
		id: string;
		name: string;
		role: string;
		logoUrl: string | null;
	}

	interface ActionResult {
		id: number;
		type: string;
		target?: ActionActor | null;
		moderator?: ActionActor | null;
		reporter?: ActionActor | null;
		targetType?: string;
		targetId?: string;
		reason?: string | null;
		note?: string | null;
		messageContent?: string;
		messageType?: string;
		deletionReason?: string | null;
		deletionNote?: string | null;
		description?: string;
		issuedAt?: Date | string;
		sentAt?: Date | string;
		deletedAt?: Date | string;
		isPermanent?: boolean;
		expiresAt?: Date | string | null;
		restrictedAt?: Date | string;
		reportReason?: string | null;
		violationType?: string | null;
		status?: string;
		actionTaken?: string | null;
		reviewNote?: string | null;
		reportedAt?: Date | string;
		reviewedAt?: Date | string | null;
		flagType?: string;
		isResolved?: boolean;
		flaggedAt?: Date | string;
		resolvedAt?: Date | string | null;
	}

	interface RelatedReport {
		id: number;
		status: string;
		violationType: string | null;
		actionTaken: string | null;
		reportedAt: Date | string;
		reviewedAt: Date | string | null;
	}

	const action = $derived(data.action as ActionResult);
	const relatedReports = $derived(data.relatedReports as RelatedReport[]);

	function getActionIcon(type: string) {
		switch (type) {
			case "message_delete":
				return FluentDelete20Filled;
			case "warning":
				return FluentWarning20Filled;
			case "restriction":
				return FluentDismissCircle20Filled;
			case "report_action":
				return FluentDocument20Filled;
			case "content_flag":
				return FluentFlag20Filled;
			default:
				return FluentShield20Filled;
		}
	}

	function getActionTitle(type: string) {
		switch (type) {
			case "message_delete":
				return "Message deletion";
			case "warning":
				return "User warning";
			case "restriction":
				return "Chat restriction";
			case "report_action":
				return "Report resolution";
			case "content_flag":
				return "Content flag";
			default:
				return "Moderation action";
		}
	}

	function getActionTone(type: string): Tone {
		switch (type) {
			case "message_delete":
			case "restriction":
				return "red";
			case "warning":
				return "amber";
			case "report_action":
				return "green";
			case "content_flag":
				return "purple";
			default:
				return "neutral";
		}
	}

	function getIconBox(type: string) {
		switch (type) {
			case "message_delete":
			case "restriction":
				return "bg-hostile/10 border-hostile/30 text-hostile-fg";
			case "warning":
				return "bg-primary/12 border-primary/35 text-primary-fg";
			case "report_action":
				return "bg-positive-bg/18 border-positive/30 text-positive-fg";
			case "content_flag":
				return "bg-politics-bg/15 border-politics/30 text-politics-fg";
			default:
				return "bg-surface-4 border-line/15 text-fg-soft";
		}
	}

	function statusTone(status: string | undefined): Tone {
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

	function statusLabel(status: string | undefined) {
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

	function formatStamp(value: Date | string | null | undefined) {
		return value ? formatDateTime(value) : "Unknown";
	}

	const recordedAt = $derived.by((): Date | string | null => {
		switch (action.type) {
			case "message_delete":
				return action.deletedAt ?? null;
			case "warning":
				return action.issuedAt ?? null;
			case "restriction":
				return action.restrictedAt ?? null;
			case "report_action":
				return action.reviewedAt ?? action.reportedAt ?? null;
			case "content_flag":
				return action.resolvedAt ?? action.flaggedAt ?? null;
			default:
				return null;
		}
	});

	const ActionIcon = $derived(getActionIcon(action.type));
	const outcomeLabel = $derived.by(() => {
		if (action.type === "report_action") return statusLabel(action.status);
		if (action.type === "content_flag") return action.isResolved ? "Resolved" : "Active";
		if (action.type === "restriction") return action.isPermanent ? "Permanent" : "Temporary";
		return "On record";
	});
	const outcomeTone = $derived.by((): Tone => {
		if (action.type === "report_action") return statusTone(action.status);
		if (action.type === "content_flag") return action.isResolved ? "green" : "amber";
		if (action.type === "restriction") return "red";
		return "neutral";
	});
</script>

<svelte:head>
	<title>Case #{action.id} · Moderation activity · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		documentTitle={false}
		title="Case #{action.id}"
		subtitle="The full moderation record: who acted, who was affected, why, and what else is attached to this case."
		backHref="/moderators/actions"
		backLabel="Moderation activity"
	/>

	<!-- Hero -->
	<div class="panel rounded-sm p-4 sm:p-5">
		<div class="flex items-start gap-4">
			<div
				class="size-14 sm:size-16 rounded-sm border flex items-center justify-center shrink-0 {getIconBox(action.type)}"
			>
				<ActionIcon class="size-7 sm:size-8" />
			</div>
			<div class="flex-1 min-w-0">
				<div class="flex items-center gap-2 flex-wrap">
					<h2 class="text-xl sm:text-2xl font-bold text-fg">{getActionTitle(action.type)}</h2>
					<Badge tone={getActionTone(action.type)}>{humanize(action.type)}</Badge>
					<Badge tone={outcomeTone}>{outcomeLabel}</Badge>
				</div>
				<p class="text-sm text-fg-muted mt-1">Recorded {formatStamp(recordedAt)}</p>
			</div>
		</div>
	</div>

	<!-- Summary -->
	<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Case</p>
			<p class="text-sm font-semibold text-fg mt-1">#{action.id}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Recorded</p>
			<p class="text-sm font-semibold text-fg mt-1">{formatStamp(recordedAt)}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Target</p>
			<p class="text-sm font-semibold text-fg mt-1 truncate">{action.target?.name ?? "Unavailable"}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Handled by</p>
			<p class="text-sm font-semibold text-fg mt-1 truncate">{action.moderator?.name ?? "Unknown"}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Outcome</p>
			<p class="text-sm font-semibold text-fg mt-1 truncate">{outcomeLabel}</p>
		</div>
	</div>

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
		<div class="min-w-0 space-y-4">
			<!-- Case details -->
			<div class="panel rounded-sm p-4 sm:p-5">
				<h2 class="section-title mb-4">
					<FluentInfo20Filled class="size-5 text-primary-fg" />
					Case details
				</h2>

				<div class="space-y-4">
					{#if action.type === "message_delete"}
						<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
							<div class="flex items-center gap-2 text-sm">
								<FluentCalendar20Filled class="size-4 text-fg-muted" />
								<span class="text-fg-muted">Sent</span>
								<span class="text-fg">{formatStamp(action.sentAt)}</span>
							</div>
							<div class="flex items-center gap-2 text-sm">
								<FluentCalendar20Filled class="size-4 text-hostile-fg" />
								<span class="text-fg-muted">Deleted</span>
								<span class="text-fg">{formatStamp(action.deletedAt)}</span>
							</div>
						</div>

						<div>
							<p class="text-sm text-fg-muted mb-2">Evidence · message content</p>
							<blockquote class="panel-muted rounded-sm p-4 border-l-2 border-l-hostile/50">
								<p class="text-fg-soft whitespace-pre-wrap break-words">{action.messageContent}</p>
							</blockquote>
							{#if action.messageType}
								<p class="text-xs text-fg-muted mt-2 inline-flex items-center gap-1">
									<FluentChat20Filled class="size-3" />
									{humanize(action.messageType)}
								</p>
							{/if}
						</div>

						{#if action.deletionReason}
							<div>
								<p class="text-sm text-fg-muted mb-2">Deletion reason</p>
								<Badge tone="red">{VIOLATION_LABELS[action.deletionReason] ?? humanize(action.deletionReason)}</Badge>
							</div>
						{/if}
						{#if action.deletionNote}
							<div>
								<p class="text-sm text-fg-muted mb-2">Moderator note</p>
								<div class="panel-muted rounded-sm p-4">
									<p class="text-fg-soft whitespace-pre-wrap break-words">{action.deletionNote}</p>
								</div>
							</div>
						{/if}
					{/if}

					{#if action.type === "warning"}
						<div class="flex items-center gap-2 text-sm">
							<FluentCalendar20Filled class="size-4 text-primary-fg" />
							<span class="text-fg-muted">Issued</span>
							<span class="text-fg">{formatStamp(action.issuedAt)}</span>
						</div>
						{#if action.reason}
							<div>
								<p class="text-sm text-fg-muted mb-2">Violation type</p>
								<Badge tone="amber">{VIOLATION_LABELS[action.reason] ?? humanize(action.reason)}</Badge>
							</div>
						{/if}
						{#if action.description}
							<div>
								<p class="text-sm text-fg-muted mb-2">Description</p>
								<div class="panel-muted rounded-sm p-4">
									<p class="text-fg-soft whitespace-pre-wrap break-words">{action.description}</p>
								</div>
							</div>
						{/if}
					{/if}

					{#if action.type === "restriction"}
						<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
							<div class="flex items-center gap-2 text-sm">
								<FluentCalendar20Filled class="size-4 text-hostile-fg" />
								<span class="text-fg-muted">Restricted</span>
								<span class="text-fg">{formatStamp(action.restrictedAt)}</span>
							</div>
							<div class="flex items-center gap-2 text-sm">
								<FluentClock20Filled class="size-4 text-hostile-fg" />
								<span class="text-fg-muted">Duration</span>
								{#if action.isPermanent}
									<Badge tone="red" icon={FluentWarning20Filled}>Permanent</Badge>
								{:else if action.expiresAt}
									<Badge tone="amber" icon={FluentClock20Filled}>Until {formatStamp(action.expiresAt)}</Badge>
								{:else}
									<span class="text-fg">Unspecified</span>
								{/if}
							</div>
						</div>
						{#if action.reason}
							<div>
								<p class="text-sm text-fg-muted mb-2">Reason</p>
								<div class="panel-muted rounded-sm p-4">
									<p class="text-fg-soft whitespace-pre-wrap break-words">{action.reason}</p>
								</div>
							</div>
						{/if}
					{/if}

					{#if action.type === "report_action"}
						<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
							<div class="flex items-center gap-2 text-sm">
								<FluentCalendar20Filled class="size-4 text-friendly" />
								<span class="text-fg-muted">Reported</span>
								<span class="text-fg">{formatStamp(action.reportedAt)}</span>
							</div>
							<div class="flex items-center gap-2 text-sm">
								<FluentCalendar20Filled class="size-4 text-positive-fg" />
								<span class="text-fg-muted">Reviewed</span>
								<span class="text-fg">{formatStamp(action.reviewedAt)}</span>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-2">
							<span class="text-sm text-fg-muted">Status</span>
							<Badge tone={statusTone(action.status)}>{statusLabel(action.status)}</Badge>
							{#if action.violationType}
								<Badge tone="red">{VIOLATION_LABELS[action.violationType] ?? humanize(action.violationType)}</Badge>
							{/if}
						</div>

						{#if action.reportReason}
							<div>
								<p class="text-sm text-fg-muted mb-2">Report reason</p>
								<div class="panel-muted rounded-sm p-4">
									<p class="text-fg-soft whitespace-pre-wrap break-words">{action.reportReason}</p>
								</div>
							</div>
						{/if}
						{#if action.actionTaken}
							<div>
								<p class="text-sm text-fg-muted mb-2">Action taken</p>
								<Badge tone="green" icon={FluentCheckmark20Filled}>
									{REPORT_ACTION_LABELS[action.actionTaken] ?? humanize(action.actionTaken)}
								</Badge>
							</div>
						{/if}
						{#if action.reviewNote}
							<div>
								<p class="text-sm text-fg-muted mb-2">Review note</p>
								<div class="panel-muted rounded-sm p-4">
									<p class="text-fg-soft whitespace-pre-wrap break-words">{action.reviewNote}</p>
								</div>
							</div>
						{/if}
					{/if}

					{#if action.type === "content_flag"}
						<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
							<div class="flex items-center gap-2 text-sm">
								<FluentCalendar20Filled class="size-4 text-primary-fg" />
								<span class="text-fg-muted">Flagged</span>
								<span class="text-fg">{formatStamp(action.flaggedAt)}</span>
							</div>
							{#if action.resolvedAt}
								<div class="flex items-center gap-2 text-sm">
									<FluentCalendar20Filled class="size-4 text-positive-fg" />
									<span class="text-fg-muted">Resolved</span>
									<span class="text-fg">{formatStamp(action.resolvedAt)}</span>
								</div>
							{/if}
						</div>
						<div class="flex flex-wrap items-center gap-2">
							<span class="text-sm text-fg-muted">Flag</span>
							<Badge tone="amber">{humanize(action.flagType)}</Badge>
							<span class="text-sm text-fg-muted">on</span>
							<Badge tone="neutral">{humanize(action.targetType)}</Badge>
							{#if action.isResolved}
								<Badge tone="green" icon={FluentCheckmark20Filled}>Resolved</Badge>
							{:else}
								<Badge tone="amber">Active</Badge>
							{/if}
						</div>
						{#if action.reason}
							<div>
								<p class="text-sm text-fg-muted mb-2">Reason</p>
								<div class="panel-muted rounded-sm p-4">
									<p class="text-fg-soft whitespace-pre-wrap break-words">{action.reason}</p>
								</div>
							</div>
						{/if}
					{/if}
				</div>
			</div>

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
					<p class="text-xs text-fg-muted mb-3">Other reports filed against the same target.</p>

					<div class="divide-y divide-line/10">
						{#each relatedReports as report (report.id)}
							<div class="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
								<span class="size-9 rounded-sm panel-muted flex items-center justify-center shrink-0">
									<FluentDocument20Filled class="size-4 text-friendly" />
								</span>
								<div class="min-w-0 flex-1">
									<div class="flex items-center gap-2 flex-wrap">
										<Badge tone={statusTone(report.status)} size="xs">{statusLabel(report.status)}</Badge>
										{#if report.violationType}
											<Badge tone="red" size="xs">
												{VIOLATION_LABELS[report.violationType] ?? humanize(report.violationType)}
											</Badge>
										{/if}
										{#if report.actionTaken}
											<Badge tone="green" size="xs">
												{REPORT_ACTION_LABELS[report.actionTaken] ?? humanize(report.actionTaken)}
											</Badge>
										{/if}
									</div>
									<p class="text-xs text-fg-muted mt-1">
										Report #{report.id} · {formatStamp(report.reportedAt)}
										{#if report.reviewedAt}· reviewed {formatStamp(report.reviewedAt)}{/if}
									</p>
								</div>
								{#if data.canViewReportDetails}
									<a
										href="/moderators/reports/{report.id}"
										class="tap-target grid size-10 shrink-0 place-items-center rounded-sm text-primary-fg transition-colors hover:bg-surface-5 hover:text-primary-hover"
										aria-label="Open report #{report.id}"
									>
										<FluentChevronRight20Filled class="size-5" />
									</a>
								{/if}
							</div>
						{/each}
					</div>
				</div>
			{/if}

			{#if action.type === "report_action" && data.canViewReportDetails}
				<div class="flex justify-end">
					<Button
						href="/moderators/reports/{action.id}"
						variant="secondary"
						size="sm"
						iconRight={FluentChevronRight20Filled}
					>
						Open full report record
					</Button>
				</div>
			{/if}
		</div>

		<aside class="min-w-0 space-y-4" aria-label="Participants">
			<div class="panel rounded-sm p-4">
				<h2 class="section-title mb-3">
					<FluentTarget20Filled class="size-4 text-friendly" />
					Target
				</h2>
				{#if action.target}
					{#if action.target.kind === "party"}
						<a
							href="/party/{action.target.id}"
							class="tap-target inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-fg hover:text-primary-hover transition-colors"
						>
							<FluentFlag20Filled class="size-4 text-politics" />
							{action.target.name}
						</a>
					{:else}
						<UserLink id={action.target.id} name={action.target.name} avatar={action.target.logoUrl} size="md" />
					{/if}
					{#if action.target.role === "admin" || action.target.role === "moderator"}
						<Badge tone={action.target.role === "admin" ? "red" : "purple"} size="xs" class="mt-2">
							{action.target.role === "admin" ? "Admin" : "Moderator"}
						</Badge>
					{/if}
				{:else}
					<p class="text-sm text-fg-soft">Deleted content or unavailable account.</p>
				{/if}
			</div>

			<div class="panel rounded-sm p-4">
				<h2 class="section-title mb-3">
					<FluentShield20Filled class="size-4 text-politics" />
					{action.type === "report_action" ? "Reviewed by" : "Handled by"}
				</h2>
				{#if action.moderator}
					<UserLink id={action.moderator.id} name={action.moderator.name} avatar={action.moderator.logoUrl} size="md" />
					{#if action.moderator.role === "admin"}
						<Badge tone="red" size="xs" class="mt-2">Admin</Badge>
					{:else if action.moderator.role === "moderator"}
						<Badge tone="purple" size="xs" class="mt-2">Moderator</Badge>
					{/if}
				{:else}
					<p class="text-sm text-fg-soft">Not shown or unavailable.</p>
				{/if}
			</div>

			{#if action.type === "report_action" && action.reporter}
				<div class="panel rounded-sm p-4">
					<h2 class="section-title mb-3">
						<FluentPerson20Filled class="size-4 text-friendly" />
						Reported by
					</h2>
					<UserLink id={action.reporter.id} name={action.reporter.name} avatar={action.reporter.logoUrl} size="sm" />
				</div>
			{/if}
		</aside>
	</div>

	<div class="flex items-start gap-2 text-xs text-fg-muted">
		<FluentInfo20Filled class="size-4 shrink-0 mt-0.5" />
		<p>
			Moderation records are public by design. Personal details and reporter identity are only shown to staff or the
			person who filed the report.
		</p>
	</div>
</PageContainer>

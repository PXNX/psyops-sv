<script lang="ts">
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentEye20Filled from "~icons/fluent/eye-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentDismissCircle20Filled from "~icons/fluent/dismiss-circle-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import UserLink from "#lib/component/UserLink.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { formatDate, formatDateTime } from "#lib/utils/formatting.js";
	import { ACTION_LABELS, ACTION_TONES, VIOLATION_LABELS, humanize } from "#lib/utils/moderation.js";
	import { Button, Badge } from "#lib/component/ui/index.js";

	const { data } = $props();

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

	const statusSummary = $derived([
		{
			label: "Pending",
			count: data.reportsByStatus.pending,
			icon: FluentClock20Filled,
			bar: "bg-primary",
			tone: "text-primary-fg",
			href: "/moderation"
		},
		{
			label: "Resolved",
			count: data.reportsByStatus.resolved,
			icon: FluentCheckmark20Filled,
			bar: "bg-positive",
			tone: "text-positive-fg",
			href: "/moderators/actions?type=report_action"
		},
		{
			label: "Dismissed",
			count: data.reportsByStatus.dismissed,
			icon: FluentDismiss20Filled,
			bar: "bg-surface-8",
			tone: "text-fg-muted",
			href: "/moderators/actions?type=report_action"
		}
	]);

	const totalReports = $derived(
		data.reportsByStatus.pending + data.reportsByStatus.resolved + data.reportsByStatus.dismissed
	);

	function share(count: number): number {
		if (!totalReports) return 0;
		return Math.round((count / totalReports) * 100);
	}

	const desks = $derived([
		{
			href: "/moderators/actions",
			icon: FluentEye20Filled,
			title: "Activity log",
			description: "A public, searchable record of every moderation action.",
			badge: data.stats.actions,
			tone: "neutral" as const
		},
		{
			href: "/moderators/reports",
			icon: FluentDocument20Filled,
			title: "My reports",
			description: "Track the reports you filed and see their outcomes.",
			badge: data.stats.myReports,
			tone: "green" as const
		},
		{
			href: "/my-moderation",
			icon: FluentHistory20Filled,
			title: "My record",
			description: "Every moderation action taken against your account.",
			badge: 0,
			tone: "neutral" as const
		}
	]);

	const actionMix = $derived(
		[
			{ type: "message_delete", label: ACTION_LABELS.message_delete, count: data.actionCounts.message_delete },
			{ type: "warning", label: ACTION_LABELS.warning, count: data.actionCounts.warning },
			{ type: "restriction", label: ACTION_LABELS.restriction, count: data.actionCounts.restriction },
			{ type: "report_action", label: ACTION_LABELS.report_action, count: data.actionCounts.report_action },
			{ type: "content_flag", label: ACTION_LABELS.content_flag, count: data.actionCounts.content_flag }
		].sort((a, b) => b.count - a.count)
	);

	const flagTargets = $derived([
		{ label: "Accounts", count: data.openFlagsByTarget.account, icon: FluentPeople20Filled },
		{ label: "Parties", count: data.openFlagsByTarget.party, icon: FluentFlag20Filled },
		{ label: "Other targets", count: data.openFlagsByTarget.other, icon: FluentInfo20Filled }
	]);
</script>

<svelte:head><title>Moderators · PsyOps</title></svelte:head>

<PageContainer maxWidth="6xl">
	<PageHeader
		documentTitle={false}
		title="Moderator area"
		subtitle="Command centre for reports, flags and the public action record."
		icon={FluentShield20Filled}
	>
		{#snippet actions()}
			<Button href="/chat" variant="secondary" size="sm" icon={FluentShield20Filled}>Back to chat</Button>
		{/snippet}
	</PageHeader>

	<!-- Triage summary -->
	<div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
		<div class="panel rounded-sm p-4 lg:col-span-2">
			<div class="flex items-center justify-between gap-3 mb-4">
				<h2 class="section-title">
					<FluentDocument20Filled class="size-4 text-primary-fg" />
					Report triage
				</h2>
				<Button href="/moderation" size="xs" variant="ghost" iconRight={FluentChevronRight20Filled}>Open queue</Button>
			</div>

			<div class="space-y-3">
				{#each statusSummary as row}
					<a
						href={row.href}
						class="group flex min-h-10 flex-col justify-center gap-1.5 rounded-sm px-1 -mx-1 transition-colors hover:bg-surface-5 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none"
					>
						<div class="flex items-center gap-2">
							<row.icon class="size-4 {row.tone}" />
							<span class="text-sm text-fg-soft flex-1 group-hover:text-fg transition-colors">{row.label}</span>
							<span class="text-sm font-semibold text-fg">{row.count}</span>
							<span class="text-xs text-fg-muted w-10 text-right">{share(row.count)}%</span>
						</div>
						<div class="h-1.5 rounded-full bg-surface-6 overflow-hidden">
							<div class="{row.bar} h-full rounded-full transition-all" style="width: {share(row.count)}%"></div>
						</div>
					</a>
				{/each}
			</div>

			<div class="border-t border-line/15 mt-4 pt-4">
				<p class="text-[10px] text-fg-muted uppercase tracking-wide mb-2">Pending by violation</p>
				{#if data.pendingByViolation.length > 0}
					<div class="flex flex-wrap gap-2">
						{#each data.pendingByViolation as row}
							<span
								class="inline-flex items-center gap-1.5 rounded-sm border border-line/15 bg-surface-2 px-2 py-1 text-xs text-fg-soft"
							>
								{VIOLATION_LABELS[row.violation] ?? humanize(row.violation)}
								<span class="font-semibold text-fg">{row.count}</span>
							</span>
						{/each}
					</div>
				{:else}
					<p class="text-sm text-fg-muted flex items-center gap-2">
						<FluentCheckmark20Filled class="size-4 text-positive-fg" />
						No pending reports right now.
					</p>
				{/if}
			</div>
		</div>

		<div class="panel rounded-sm p-4">
			<div class="flex items-center justify-between gap-3 mb-4">
				<h2 class="section-title">
					<FluentFlag20Filled class="size-4 text-hostile-fg" />
					Open flags
				</h2>
				<Badge tone={data.stats.pendingFlags > 0 ? "red" : "green"} size="xs">{data.stats.pendingFlags}</Badge>
			</div>

			<div class="space-y-2">
				{#each flagTargets as row}
					<div class="flex items-center gap-2 rounded-sm bg-surface-2 border border-line/10 px-2.5 py-2">
						<row.icon class="size-4 text-fg-muted shrink-0" />
						<span class="text-sm text-fg-soft flex-1">{row.label}</span>
						<span class="text-sm font-semibold text-fg">{row.count}</span>
					</div>
				{/each}
			</div>

			{#if data.stats.pendingFlags === 0}
				<p class="text-sm text-fg-muted mt-4 flex items-center gap-2">
					<FluentCheckmark20Filled class="size-4 text-positive-fg" />
					Nothing waiting on flag review.
				</p>
			{:else}
				<p class="text-xs text-fg-muted mt-4">Flags cover display names and logos that need a moderator decision.</p>
			{/if}
		</div>
	</div>

	<!-- Desks -->
	<div>
		<h2 class="section-title mb-3">
			<FluentShield20Filled class="size-4 text-primary" />
			Desks
		</h2>
		<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
			{#each desks as desk}
				<a href={desk.href} class="panel-interactive rounded-sm p-4 group block">
					<div class="flex items-start gap-3">
						<div class="size-10 rounded-sm panel-muted flex items-center justify-center shrink-0">
							<desk.icon class="size-5 text-primary-fg" />
						</div>
						<div class="flex-1 min-w-0">
							<div class="flex items-center gap-2 flex-wrap">
								<h3 class="font-semibold text-fg group-hover:text-primary-fg transition-colors">{desk.title}</h3>
								{#if desk.badge > 0}
									<Badge tone={desk.tone} size="xs">{desk.badge}</Badge>
								{/if}
							</div>
							<p class="text-sm text-fg-muted mt-1">{desk.description}</p>
						</div>
						<FluentChevronRight20Filled class="size-5 text-fg-muted shrink-0 mt-2" />
					</div>
				</a>
			{/each}
		</div>
	</div>

	<!-- Recent activity + mix -->
	<div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
		<div class="panel rounded-sm p-4 lg:col-span-2">
			<div class="flex items-center justify-between gap-3 mb-3">
				<h2 class="section-title">
					<FluentEye20Filled class="size-4 text-primary-fg" />
					Recent activity
				</h2>
				<Button href="/moderators/actions" size="xs" variant="ghost" iconRight={FluentChevronRight20Filled}>
					Full log
				</Button>
			</div>

			{#if data.recentActions.length > 0}
				<div class="divide-y divide-line/10">
					{#each data.recentActions as action (action.type + action.id)}
						{const ActionIcon = $derived(getActionIcon(action.type))}
						<a
							href="/moderators/actions/{action.id}?type={action.type}"
							class="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 group"
						>
							<span class="size-9 rounded-sm panel-muted flex items-center justify-center shrink-0">
								<ActionIcon class="size-4 text-primary-fg" />
							</span>
							<span class="min-w-0 flex-1">
								<span class="flex items-center gap-2 flex-wrap">
									<Badge tone={ACTION_TONES[action.type] ?? "neutral"} size="xs">
										{ACTION_LABELS[action.type] ?? "Action"}
									</Badge>
									<span class="text-[11px] text-fg-muted">{formatDateTime(action.timestamp)}</span>
								</span>
								<span class="block text-sm text-fg-soft truncate mt-0.5 group-hover:text-fg transition-colors">
									{action.target?.name ?? "Deleted content"}
									<span class="text-fg-muted">· handled by</span>
									{action.moderator?.name ?? "unknown"}
								</span>
							</span>
							<FluentChevronRight20Filled class="size-4 text-fg-muted shrink-0" />
						</a>
					{/each}
				</div>
			{:else}
				<p class="text-sm text-fg-muted py-4">No moderation actions have been recorded yet.</p>
			{/if}
		</div>

		<div class="panel rounded-sm p-4">
			<h2 class="section-title mb-4">
				<FluentWarning20Filled class="size-4 text-primary-fg" />
				Action mix
			</h2>
			<div class="space-y-3">
				{#each actionMix as row}
					{const rowShare = $derived(data.stats.actions ? Math.round((row.count / data.stats.actions) * 100) : 0)}
					<div>
						<div class="flex items-center justify-between gap-2 mb-1">
							<span class="text-xs text-fg-soft truncate">{row.label}</span>
							<span class="text-xs font-semibold text-fg">{row.count}</span>
						</div>
						<div class="h-1 rounded-full bg-surface-6 overflow-hidden">
							<div class="h-full rounded-full bg-primary/70" style="width: {rowShare}%"></div>
						</div>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<!-- Team -->
	<div id="moderation-team" class="scroll-mt-6">
		<h2 class="section-title mb-3">
			<FluentPeople20Filled class="size-4 text-politics" />
			Moderation team
		</h2>
		<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
			{#each data.moderators as moderator}
				<div class="panel rounded-sm p-4">
					<UserLink id={moderator.id} name={moderator.name} avatar={moderator.logoUrl} size="md" />
					<div class="mt-2 flex items-center gap-2 flex-wrap">
						{#if moderator.role === "admin"}
							<Badge tone="red" icon={FluentShield20Filled}>Administrator</Badge>
						{:else}
							<Badge tone="purple" icon={FluentShield20Filled}>Moderator</Badge>
						{/if}
						<span class="text-[11px] text-fg-muted inline-flex items-center gap-1">
							<FluentCalendar20Filled class="size-3" />
							Since {formatDate(moderator.memberSince)}
						</span>
					</div>
					<a
						href="/moderators/actions?userId={moderator.id}"
						class="tap-target mt-2 inline-flex min-h-10 items-center gap-1 text-xs text-primary-fg hover:underline"
					>
						<FluentFlag20Filled class="size-3" /> View their actions
					</a>
				</div>
			{/each}
		</div>

		{#if data.moderators.length === 0}
			<EmptyState
				icon={FluentShield20Filled}
				title="No moderators yet"
				subtitle="There are currently no moderators assigned to the platform."
			/>
		{/if}
	</div>
</PageContainer>

<script lang="ts">
	import UserLink from "#lib/component/UserLink.svelte";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentDismissCircle20Filled from "~icons/fluent/dismiss-circle-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentCheckmarkCircle20Filled from "~icons/fluent/checkmark-circle-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import { ACTION_LABELS, ACTION_TONES } from "#lib/utils/moderation.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button, Badge } from "#lib/component/ui/index.js";

	const { data } = $props();

	interface Actor {
		id: string;
		name: string;
		logoUrl: string | null;
		role: string;
	}

	interface ActionView {
		id: number;
		type: string;
		target: Actor | null;
		moderator: Actor | null;
		reason: string | null;
		note: string | null;
		timestamp: Date | string;
	}

	const actions = $derived(data.actions as ActionView[]);

	let activeType = $state<string>("all");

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

	function getDotClass(type: string) {
		switch (ACTION_TONES[type]) {
			case "red":
				return "bg-hostile text-white";
			case "amber":
				return "bg-primary text-white";
			case "green":
				return "bg-positive text-white";
			case "purple":
				return "bg-politics text-white";
			case "blue":
				return "bg-friendly text-white";
			default:
				return "bg-surface-8 text-fg-soft";
		}
	}

	const filters = $derived([
		{ value: "all", label: "All activity", count: data.total ?? actions.length },
		{ value: "message_delete", label: "Removed messages", count: data.counts.message_delete },
		{ value: "warning", label: "Warnings", count: data.counts.warning },
		{ value: "restriction", label: "Restrictions", count: data.counts.restriction },
		{ value: "report_action", label: "Report outcomes", count: data.counts.report_action },
		{ value: "content_flag", label: "Content flags", count: data.counts.content_flag }
	]);

	const visibleActions = $derived(
		activeType === "all" ? actions : actions.filter((action) => action.type === activeType)
	);

	const standing = $derived.by(() => {
		if (data.restriction?.active) {
			return {
				title: "Chat restricted",
				detail: data.restriction.isPermanent
					? "A permanent chat restriction is active."
					: "Your chat access is limited until the restriction ends.",
				icon: FluentDismissCircle20Filled,
				box: "bg-hostile/10 border-hostile/30 text-hostile-fg",
				tone: "red" as const
			};
		}
		if (data.warningCount > 0) {
			return {
				title: "Warnings on record",
				detail: `${data.warningCount} warning${data.warningCount === 1 ? "" : "s"} issued, no active chat restriction.`,
				icon: FluentWarning20Filled,
				box: "bg-primary/12 border-primary/35 text-primary-fg",
				tone: "amber" as const
			};
		}
		return {
			title: "In good standing",
			detail: "No warnings or active restrictions on your account.",
			icon: FluentCheckmarkCircle20Filled,
			box: "bg-positive-bg/18 border-positive/30 text-positive-fg",
			tone: "green" as const
		};
	});

	const totalForBars = $derived((data.total ?? actions.length) || 1);
</script>

<svelte:head><title>My Moderation Record - PsyOps</title></svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		documentTitle={false}
		title="My moderation record"
		subtitle="Every moderation action taken on your account, with the reason and moderator responsible."
		icon={FluentShield20Filled}
	>
		{#snippet actions()}
			<Button
				href="/moderators/actions?userId={data.currentUserId}"
				size="sm"
				variant="secondary"
				icon={FluentShield20Filled}
			>
				Public log
			</Button>
			<Button href="/moderators/reports" size="sm" variant="ghost" icon={FluentDocument20Filled}>My reports</Button>
		{/snippet}
	</PageHeader>

	<!-- Standing -->
	<div class="panel rounded-sm p-4 sm:p-5">
		<div class="flex items-start gap-4">
			<div class="size-12 sm:size-14 rounded-sm border flex items-center justify-center shrink-0 {standing.box}">
				<standing.icon class="size-6 sm:size-7" />
			</div>
			<div class="min-w-0 flex-1">
				<div class="flex items-center gap-2 flex-wrap">
					<h2 class="text-lg sm:text-xl font-bold text-fg">{standing.title}</h2>
					<Badge tone={standing.tone}>
						{data.restriction?.active ? "Restricted" : data.warningCount > 0 ? "Watch" : "Clear"}
					</Badge>
				</div>
				<p class="text-sm text-fg-muted mt-1">{standing.detail}</p>
			</div>
		</div>
	</div>

	<div class="bg-friendly-bg/18 border border-friendly/30 text-friendly-fg rounded-sm p-4 flex items-start gap-3">
		<FluentInfo20Filled class="size-5 text-friendly shrink-0 mt-0.5" />
		<p class="text-sm">
			Moderation is open by design. Each action below shows who took it, why, and any note the moderator left. You also
			receive an inbox message whenever action is taken on your account.
		</p>
	</div>

	<!-- Counters -->
	<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Warnings</p>
			<p class="text-2xl font-bold text-fg mt-1">{data.warningCount}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Chat status</p>
			<p class="mt-1">
				{#if data.restriction?.active}
					<Badge tone="red" icon={FluentDismissCircle20Filled}>Restricted</Badge>
				{:else}
					<Badge tone="green" icon={FluentCheckmark20Filled}>Good standing</Badge>
				{/if}
			</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Actions on record</p>
			<p class="text-2xl font-bold text-fg mt-1">{data.total ?? actions.length}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] text-fg-muted uppercase tracking-wide">Reports filed</p>
			<p class="text-2xl font-bold text-fg mt-1">{data.reportsFiled}</p>
		</div>
	</div>

	<!-- Restriction -->
	{#if data.restriction}
		<div
			class="rounded-sm p-4 flex items-start gap-3 border {data.restriction.active
				? 'bg-hostile/10 border-hostile/30'
				: 'panel-muted'}"
		>
			<FluentClock20Filled
				class="size-5 shrink-0 mt-0.5 {data.restriction.active ? 'text-hostile-fg' : 'text-fg-muted'}"
			/>
			<div class="min-w-0">
				<p class="font-semibold {data.restriction.active ? 'text-hostile-fg' : 'text-fg'}">
					{data.restriction.active ? "Active chat restriction" : "Past chat restriction"}
				</p>
				<p class="text-sm text-fg-soft mt-1">{data.restriction.reason}</p>
				<p class="text-xs text-fg-muted mt-1">
					Started {formatDateTime(data.restriction.restrictedAt)}
					{#if data.restriction.isPermanent}
						· permanent
					{:else if data.restriction.expiresAt}
						· ends {formatDateTime(data.restriction.expiresAt)}
					{/if}
				</p>
			</div>
		</div>
	{/if}

	<!-- Record breakdown -->
	<div>
		<div class="flex items-center justify-between gap-3 mb-3">
			<h2 class="section-title">
				<FluentDocument20Filled class="size-4 text-primary-fg" />
				Record breakdown
			</h2>
			{#if activeType !== "all"}
				<Button size="xs" variant="ghost" onclick={() => (activeType = "all")}>Show all</Button>
			{/if}
		</div>

		<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
			{#each filters as filter}
				{@const FilterIcon = filter.value === "all" ? FluentShield20Filled : getActionIcon(filter.value)}
				<button
					type="button"
					onclick={() => (activeType = filter.value)}
					class="panel-muted rounded-sm p-2.5 text-left transition-colors hover:border-primary/35 {activeType ===
					filter.value
						? 'border-primary/45'
						: ''}"
				>
					<div class="flex items-center gap-2">
						<FilterIcon class="size-4 text-fg-muted shrink-0" />
						<span class="text-sm text-fg-soft flex-1 truncate">{filter.label}</span>
						<span class="text-sm font-semibold text-fg">{filter.count ?? 0}</span>
					</div>
					<div class="h-1 rounded-full bg-surface-6 overflow-hidden mt-2">
						<div
							class="h-full rounded-full bg-primary/70"
							style="width: {Math.round(((filter.count ?? 0) / totalForBars) * 100)}%"
						></div>
					</div>
				</button>
			{/each}
		</div>
	</div>

	<!-- Timeline -->
	<div>
		<div class="flex items-center justify-between gap-3 mb-3">
			<h2 class="section-title">
				<FluentClock20Filled class="size-4 text-primary-fg" />
				Timeline
			</h2>
			<span class="text-xs text-fg-muted">{visibleActions.length} entries</span>
		</div>

		{#if visibleActions.length > 0}
			<ol
				class="relative space-y-3 before:absolute before:left-[15px] before:top-4 before:bottom-4 before:w-px before:bg-line/15"
			>
				{#each visibleActions as action (action.type + action.id)}
					{@const ActionIcon = getActionIcon(action.type)}
					<li class="relative pl-10">
						<span
							class="absolute left-0 top-3.5 size-8 rounded-full flex items-center justify-center border border-line/15 {getDotClass(
								action.type
							)}"
						>
							<ActionIcon class="size-4" />
						</span>

						<div class="panel rounded-sm p-4">
							<div class="flex items-center gap-2 flex-wrap">
								<Badge tone={ACTION_TONES[action.type] ?? "neutral"}>
									{ACTION_LABELS[action.type] ?? "Action"}
								</Badge>
								<span class="text-xs text-fg-muted">{formatDateTime(action.timestamp)}</span>
							</div>

							{#if action.moderator}
								<div class="flex items-center gap-2 mt-2 flex-wrap">
									<span class="text-xs text-fg-muted">Handled by</span>
									<UserLink
										id={action.moderator.id}
										name={action.moderator.name}
										avatar={action.moderator.logoUrl}
										size="xs"
									/>
									{#if action.moderator.role === "admin"}
										<Badge tone="red" size="xs">Admin</Badge>
									{:else if action.moderator.role === "moderator"}
										<Badge tone="purple" size="xs">Mod</Badge>
									{/if}
								</div>
							{/if}

							{#if action.reason || action.note}
								<div class="panel-muted rounded-sm p-3 mt-2 space-y-1.5">
									{#if action.reason}
										<p class="text-sm text-fg-soft">
											<span class="text-[11px] text-fg-muted uppercase tracking-wide mr-1">Reason</span>
											{action.reason}
										</p>
									{/if}
									{#if action.note}
										<p class="text-sm text-fg-soft whitespace-pre-wrap">
											<span class="text-[11px] text-fg-muted uppercase tracking-wide mr-1">Note</span>
											{action.note}
										</p>
									{/if}
								</div>
							{/if}

							<a
								href="/moderators/actions/{action.id}?type={action.type}"
								class="inline-flex items-center gap-1 text-xs text-primary-fg hover:underline mt-2"
							>
								View full details
								<FluentChevronRight20Filled class="size-3.5" />
							</a>
						</div>
					</li>
				{/each}
			</ol>
		{:else}
			<EmptyState
				icon={activeType === "all" ? FluentCheckmarkCircle20Filled : FluentShield20Filled}
				title={activeType === "all" ? "Your record is clean" : "Nothing of this type"}
				subtitle={activeType === "all"
					? "No moderation actions have been taken against your account. Keep it that way."
					: "No moderation actions of this type have been taken against your account."}
			>
				{#snippet actions()}
					{#if activeType !== "all"}
						<Button size="sm" variant="secondary" onclick={() => (activeType = "all")}>Show all activity</Button>
					{:else}
						<Button href="/moderators/actions" size="sm" variant="secondary" icon={FluentDocument20Filled}>
							Browse the public log
						</Button>
					{/if}
				{/snippet}
			</EmptyState>
		{/if}
	</div>
</PageContainer>

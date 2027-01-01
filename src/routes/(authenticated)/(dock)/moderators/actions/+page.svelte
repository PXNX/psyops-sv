<script lang="ts">
	import UserLink from "#lib/component/UserLink.svelte";
	import { goto } from "$app/navigation";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentFilter20Filled from "~icons/fluent/filter-20-filled";
	import FluentDismissCircle20Filled from "~icons/fluent/dismiss-circle-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import { formatDateTime, formatDate } from "#lib/utils/formatting.js";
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
		targetId: string;
		targetType: string;
		target: Actor | null;
		moderatorId: string;
		moderator: Actor | null;
		reason: string | null;
		note: string | null;
		timestamp: Date | string;
	}

	const actions = $derived(data.actions as ActionView[]);

	let search = $state("");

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

	function getActionIconColor(type: string) {
		switch (ACTION_TONES[type]) {
			case "red":
				return "text-hostile-fg";
			case "green":
				return "text-positive-fg";
			case "amber":
				return "text-primary-fg";
			case "purple":
				return "text-politics-fg";
			case "blue":
				return "text-friendly-fg";
			default:
				return "text-fg-muted";
		}
	}

	function getConsequence(type: string) {
		switch (type) {
			case "message_delete":
				return "Message removed from chat";
			case "warning":
				return "Warning on the user's record";
			case "restriction":
				return "Chat access restricted";
			case "report_action":
				return "Report reviewed and closed";
			case "content_flag":
				return "Display name or logo flagged";
			default:
				return "Moderation outcome recorded";
		}
	}

	function toggleUserFilter() {
		const target = isFilteringCurrentUser ? null : data.currentUserId;
		updateQuery({ userId: target });
	}

	function updateQuery(changes: { userId?: string | null; type?: string | null }) {
		const params = new URLSearchParams();
		const userId = "userId" in changes ? changes.userId : data.filterUserId;
		const type = "type" in changes ? changes.type : data.filterType;
		if (userId) params.set("userId", userId);
		if (type) params.set("type", type);
		const query = params.toString();
		goto(`/moderators/actions${query ? `?${query}` : ""}`);
	}

	function clearFilters() {
		search = "";
		goto("/moderators/actions");
	}

	const isFilteringCurrentUser = $derived(!!data.currentUserId && data.filterUserId === data.currentUserId);
	const hasFilters = $derived(!!(search.trim() || data.filterType || data.filterUserId));

	const types = $derived([
		{ value: null, label: "All types", count: data.total },
		{ value: "message_delete", label: "Message removals", count: data.counts.message_delete },
		{ value: "warning", label: "Warnings", count: data.counts.warning },
		{ value: "restriction", label: "Restrictions", count: data.counts.restriction },
		{ value: "report_action", label: "Report resolutions", count: data.counts.report_action },
		{ value: "content_flag", label: "Content flags", count: data.counts.content_flag }
	]);

	const filteredActions = $derived.by(() => {
		const term = search.trim().toLowerCase();
		if (!term) return actions;
		return actions.filter((action) =>
			[action.target?.name, action.moderator?.name, action.reason, action.note, ACTION_LABELS[action.type]]
				.filter(Boolean)
				.join(" ")
				.toLowerCase()
				.includes(term)
		);
	});

	function dayKey(date: Date) {
		return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
	}

	function dayLabel(date: Date) {
		const now = new Date();
		const today = dayKey(now);
		const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
		const key = dayKey(date);
		if (key === today) return "Today";
		if (key === yesterday) return "Yesterday";
		return formatDate(date);
	}

	const groupedActions = $derived.by(() => {
		const groups: { key: string; label: string; items: ActionView[] }[] = [];
		for (const action of filteredActions) {
			const date = action.timestamp instanceof Date ? action.timestamp : new Date(action.timestamp);
			const key = dayKey(date);
			let group = groups.find((entry) => entry.key === key);
			if (!group) {
				group = { key, label: dayLabel(date), items: [] };
				groups.push(group);
			}
			group.items.push(action);
		}
		return groups;
	});
</script>

<svelte:head><title>Moderation activity · PsyOps</title></svelte:head>

<PageContainer maxWidth="6xl">
	<PageHeader
		documentTitle={false}
		title="Moderation activity"
		subtitle="A public, searchable record of every moderation action — who acted, who was affected and why."
		icon={FluentShield20Filled}
	>
		{#snippet actions()}
			{#if data.currentUserId}
				<Button
					size="sm"
					variant={isFilteringCurrentUser ? "primary" : "ghost"}
					icon={FluentFilter20Filled}
					onclick={toggleUserFilter}
				>
					{isFilteringCurrentUser ? "Show all users" : "Against me"}
				</Button>
			{/if}
			<Button href="/my-moderation" size="sm" variant="secondary" icon={FluentDocument20Filled}>My record</Button>
			<Button href="/moderators" size="sm" variant="ghost" icon={FluentPeople20Filled}>Moderators</Button>
		{/snippet}
	</PageHeader>

	{#if data.filterUserId}
		<div
			class="bg-friendly-bg/18 border border-friendly/30 text-friendly-fg rounded-sm p-4 flex flex-wrap items-center gap-3"
		>
			<FluentFilter20Filled class="size-5 text-friendly shrink-0" />
			<div class="flex-1 min-w-0">
				<p class="font-semibold">Filtered view</p>
				<p class="text-sm">
					{isFilteringCurrentUser ? "Showing actions against your account only" : "Showing actions for one user only"}
				</p>
			</div>
			<Button
				size="sm"
				variant="ghost"
				icon={FluentDismissCircle20Filled}
				onclick={() => updateQuery({ userId: null })}
			>
				Clear filter
			</Button>
		</div>
	{/if}

	<!-- At-a-glance totals -->
	<div class="grid grid-cols-2 md:grid-cols-5 gap-3">
		{#each types.slice(1) as item}
			<button
				type="button"
				onclick={() => updateQuery({ type: item.value })}
				aria-pressed={data.filterType === item.value}
				class="panel-muted rounded-sm p-3 text-left transition-colors hover:border-primary/35 {data.filterType ===
				item.value
					? 'border-primary/45'
					: ''}"
			>
				<p class="text-[10px] text-fg-muted uppercase tracking-wide">{item.label}</p>
				<p class="text-2xl font-bold text-fg mt-1">{item.count ?? 0}</p>
			</button>
		{/each}
	</div>

	<!-- Filters -->
	<div class="space-y-2">
		<div class="flex flex-wrap items-center gap-2">
			{#each types as item}
				<Button
					size="sm"
					variant={data.filterType === item.value ? "soft-amber" : "subtle"}
					onclick={() => updateQuery({ type: item.value })}
					aria-pressed={data.filterType === item.value}
				>
					{item.label} <span class="opacity-60">({item.count ?? 0})</span>
				</Button>
			{/each}
			{#if hasFilters}
				<Button size="sm" variant="ghost" icon={FluentDismissCircle20Filled} onclick={clearFilters}>Clear all</Button>
			{/if}
			<div class="relative ml-auto w-full sm:w-64">
				<FluentSearch20Filled class="size-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
				<input
					type="search"
					bind:value={search}
					placeholder="Search name, reason, note…"
					aria-label="Search moderator actions"
					class="field-control rounded-sm pl-9 pr-3 py-2 w-full text-sm"
				/>
			</div>
		</div>
		<p class="text-xs text-fg-muted">
			Showing <span class="text-fg font-medium">{filteredActions.length}</span> of
			<span class="text-fg font-medium">{data.total}</span> recorded actions
		</p>
	</div>

	<!-- Grouped actions -->
	<div class="space-y-6">
		{#each groupedActions as group (group.key)}
			<section class="space-y-2">
				<div class="flex items-center gap-2">
					<span class="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">{group.label}</span>
					<span class="text-[11px] text-fg-faint">{group.items.length}</span>
					<div class="h-px flex-1 bg-line/10"></div>
				</div>

				<div class="space-y-2">
					{#each group.items as action (action.type + action.id)}
						{const ActionIcon = $derived(getActionIcon(action.type))}
						<article class="panel rounded-sm p-4 hover:border-primary/30 transition-colors">
							<div class="flex items-start gap-3">
								<div class="shrink-0 size-11 rounded-sm flex items-center justify-center panel-muted">
									<ActionIcon class="size-5 {getActionIconColor(action.type)}" />
								</div>

								<div class="flex-1 min-w-0">
									<div class="flex items-center gap-2 flex-wrap">
										<Badge tone={ACTION_TONES[action.type] ?? "neutral"}>
											{ACTION_LABELS[action.type] ?? "Action"}
										</Badge>
										<span class="inline-flex items-center gap-1 text-xs text-fg-muted">
											<FluentClock20Filled class="size-3" />
											{formatDateTime(action.timestamp)}
										</span>
									</div>

									<p class="text-sm text-fg-soft mt-2">{getConsequence(action.type)}</p>

									<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
										<div class="flex items-center gap-2 min-w-0">
											<span class="text-[11px] text-fg-muted uppercase tracking-wide shrink-0">Target</span>
											{#if action.target}
												<UserLink
													id={action.target.id}
													name={action.target.name}
													avatar={action.target.logoUrl}
													size="xs"
												/>
											{:else}
												<span class="text-sm text-fg-soft truncate">Deleted content / unavailable account</span>
											{/if}
										</div>
										<div class="flex items-center gap-2 min-w-0">
											<span class="text-[11px] text-fg-muted uppercase tracking-wide shrink-0">By</span>
											{#if action.moderator}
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
											{:else}
												<span class="text-sm text-fg-soft">Unknown</span>
											{/if}
										</div>
									</div>

									{#if action.reason || action.note}
										<div class="panel-muted rounded-sm p-3 mt-2 space-y-1.5">
											{#if action.reason}
												<p class="text-sm text-fg-soft break-words">
													<span class="text-[11px] text-fg-muted uppercase tracking-wide mr-1">Reason</span>
													{action.reason}
												</p>
											{/if}
											{#if action.note}
												<p class="text-sm text-fg-soft whitespace-pre-wrap break-words">
													<span class="text-[11px] text-fg-muted uppercase tracking-wide mr-1">Details</span>
													{action.note}
												</p>
											{/if}
										</div>
									{/if}

									<div class="mt-2 flex justify-end">
										<a
											href="/moderators/actions/{action.id}?type={action.type}"
											class="tap-target inline-flex min-h-10 items-center gap-1 rounded-sm px-2 text-xs font-medium text-primary-fg hover:bg-surface-5 hover:text-primary-hover"
										>
											View case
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

	{#if filteredActions.length === 0}
		<EmptyState
			icon={hasFilters ? FluentSearch20Filled : FluentShield20Filled}
			title="No actions found"
			subtitle={hasFilters
				? "Try a different filter or clear your search."
				: "No moderation actions have been recorded yet."}
		>
			{#snippet actions()}
				{#if hasFilters}
					<Button size="sm" variant="secondary" onclick={clearFilters}>Clear filters</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{/if}

	<div class="flex items-center gap-2 text-xs text-fg-muted">
		<FluentCalendar20Filled class="size-3.5" />
		<span>Entries are grouped by the day the action was recorded.</span>
	</div>
</PageContainer>

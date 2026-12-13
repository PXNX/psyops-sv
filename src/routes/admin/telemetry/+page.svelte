<script lang="ts">
	import FluentDataUsage24Regular from "~icons/fluent/data-usage-24-regular";
	import FluentClock24Regular from "~icons/fluent/clock-24-regular";
	import FluentPeople24Regular from "~icons/fluent/people-24-regular";
	import FluentArrowTrending24Regular from "~icons/fluent/arrow-trending-24-regular";
	import FluentChevronDown20Regular from "~icons/fluent/chevron-down-20-regular";
	import FluentChevronRight20Regular from "~icons/fluent/chevron-right-20-regular";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Badge } from "#lib/component/ui/index.js";

	const { data } = $props();
	let openUser = $state<string | null>(null);

	function fmtDuration(totalSeconds: number): string {
		const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
		if (s < 60) return `${s}s`;
		const m = Math.floor(s / 60);
		if (m < 60) return `${m}m ${s % 60}s`;
		const h = Math.floor(m / 60);
		if (h < 24) return `${h}h ${m % 60}m`;
		const d = Math.floor(h / 24);
		return `${d}d ${h % 24}h`;
	}

	const maxSeconds = $derived(Math.max(1, ...data.totals.map((t: any) => Number(t.seconds) || 0)));
	const maxDaySeconds = $derived(Math.max(1, ...data.last7.map((d: any) => Number(d.seconds) || 0)));
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Player Telemetry"
		subtitle="How much time players spend in each game area, with daily activity and per-user breakdown."
		icon={FluentDataUsage24Regular}
	>
		{#snippet actions()}
			<Badge tone="neutral">Admin only</Badge>
		{/snippet}
	</PageHeader>

	<div class="grid grid-cols-2 md:grid-cols-4 gap-3">
		<div class="panel-muted rounded-sm p-4">
			<div class="flex items-center gap-2 text-fg-muted text-xs uppercase tracking-wide">
				<FluentClock24Regular class="size-4" />Total time tracked
			</div>
			<div class="mt-2 text-2xl font-bold text-fg">{fmtDuration(data.summary.totalSeconds)}</div>
			<div class="text-xs text-fg-muted mt-1">All users, all time</div>
		</div>
		<div class="panel-muted rounded-sm p-4">
			<div class="flex items-center gap-2 text-fg-muted text-xs uppercase tracking-wide">
				<FluentArrowTrending24Regular class="size-4" />Page visits
			</div>
			<div class="mt-2 text-2xl font-bold text-fg">{Number(data.summary.totalHits).toLocaleString()}</div>
			<div class="text-xs text-fg-muted mt-1">Tracked area transitions</div>
		</div>
		<div class="panel-muted rounded-sm p-4">
			<div class="flex items-center gap-2 text-fg-muted text-xs uppercase tracking-wide">
				<FluentPeople24Regular class="size-4" />Active today
			</div>
			<div class="mt-2 text-2xl font-bold text-fg">{data.summary.activeToday}</div>
			<div class="text-xs text-fg-muted mt-1">{fmtDuration(data.summary.secondsToday)} today</div>
		</div>
		<div class="panel-muted rounded-sm p-4">
			<div class="flex items-center gap-2 text-fg-muted text-xs uppercase tracking-wide">
				<FluentClock24Regular class="size-4" />Avg / visit
			</div>
			<div class="mt-2 text-2xl font-bold text-fg">
				{fmtDuration(data.summary.totalHits > 0 ? Math.round(data.summary.totalSeconds / data.summary.totalHits) : 0)}
			</div>
			<div class="text-xs text-fg-muted mt-1">Across all game areas</div>
		</div>
	</div>

	<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
		<div class="panel rounded-sm p-5">
			<h2 class="section-title mb-1">Time by game area</h2>
			<p class="text-xs text-fg-muted mb-4">
				Where players spend time (includes overview, map, ops, supply, market, chat, etc.).
			</p>
			{#if data.totals.length === 0}
				<p class="text-sm text-fg-muted">No activity data yet. Data appears as users browse the game.</p>
			{:else}
				<div class="space-y-3">
					{#each data.totals as row (row.pageKey)}
						<div>
							<div class="flex items-center justify-between gap-3 text-sm">
								<div class="min-w-0">
									<span class="text-fg-soft font-medium">{row.label}</span>
									<span class="text-fg-muted text-xs ml-2">
										{row.users} users · {row.hits} visits · avg {fmtDuration(row.avgSecondsPerHit)}/visit
									</span>
								</div>
								<div class="text-fg font-semibold shrink-0">{fmtDuration(row.seconds)}</div>
							</div>
							<div class="mt-1 h-2 rounded-full bg-surface-3 overflow-hidden">
								<div
									class="h-full rounded-full bg-primary/80 transition-[width] duration-500"
									style:width={`${Math.max(2, (row.seconds / maxSeconds) * 100)}%`}
								></div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="panel rounded-sm p-5">
			<h2 class="section-title mb-1">Last 7 days</h2>
			<p class="text-xs text-fg-muted mb-4">Daily tracked time and active users.</p>
			{#if data.last7.length === 0}
				<p class="text-sm text-fg-muted">No recent activity.</p>
			{:else}
				<div class="space-y-2">
					{#each data.last7 as day (day.day)}
						<div class="flex items-center gap-3 text-sm">
							<div class="w-24 shrink-0 text-fg-muted text-xs font-mono">{day.day}</div>
							<div class="flex-1 h-2 rounded-full bg-surface-3 overflow-hidden">
								<div
									class="h-full rounded-full bg-emerald-500/70"
									style:width={`${Math.max(2, (day.seconds / maxDaySeconds) * 100)}%`}
								></div>
							</div>
							<div class="w-28 shrink-0 text-right text-fg-soft">{fmtDuration(day.seconds)}</div>
							<div class="w-20 shrink-0 text-right text-xs text-fg-muted">{day.users} users</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>

	<div class="panel rounded-sm p-5">
		<h2 class="section-title mb-1">Top users (last 30 days)</h2>
		<p class="text-xs text-fg-muted mb-4">Click a user to see which game areas they use most.</p>
		{#if data.topUsers.length === 0}
			<p class="text-sm text-fg-muted">No user activity tracked yet.</p>
		{:else}
			<div class="overflow-x-auto">
				<table class="w-full text-sm">
					<thead>
						<tr class="text-left text-xs uppercase tracking-wide text-fg-muted border-b border-line/15">
							<th class="py-2 pr-3">User</th>
							<th class="py-2 pr-3">Time</th>
							<th class="py-2 pr-3">Visits</th>
							<th class="py-2 pr-3">Avg / visit</th>
						</tr>
					</thead>
					<tbody>
						{#each data.topUsers as u (u.userId)}
							<tr class="border-b border-line/10 last:border-0 hover:bg-surface-2/40">
								<td class="py-2 pr-3">
									<button
										type="button"
										class="flex items-center gap-2 text-left"
										aria-expanded={openUser === u.userId}
										onclick={() => (openUser = openUser === u.userId ? null : u.userId)}
									>
										{#if openUser === u.userId}
											<FluentChevronDown20Regular class="size-4 text-fg-muted shrink-0" />
										{:else}
											<FluentChevronRight20Regular class="size-4 text-fg-muted shrink-0" />
										{/if}
										<div>
											<div class="text-fg-soft font-medium">{u.name ?? u.userId}</div>
											<div class="text-xs text-fg-muted">{u.email ?? u.userId}</div>
										</div>
									</button>
								</td>
								<td class="py-2 pr-3 text-fg font-semibold">{fmtDuration(u.seconds)}</td>
								<td class="py-2 pr-3 text-fg-muted">{u.hits}</td>
								<td class="py-2 pr-3 text-fg-muted">{fmtDuration(u.avgSecondsPerHit)}</td>
							</tr>
							{#if openUser === u.userId && (u.breakdown ?? []).length > 0}
								<tr class="border-b border-line/10">
									<td colspan="4" class="py-3 px-3 bg-surface-2/30">
										<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
											{#each u.breakdown as b (b.pageKey)}
												<div class="flex items-center justify-between gap-2 rounded bg-surface-3/40 px-3 py-2 text-xs">
													<span class="text-fg-soft">{b.label}</span>
													<span class="text-fg-muted">{fmtDuration(b.seconds)} · {b.hits} visits</span>
												</div>
											{/each}
										</div>
									</td>
								</tr>
							{/if}
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</div>
</PageContainer>

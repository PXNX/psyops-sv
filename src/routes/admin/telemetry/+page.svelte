<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import FluentDataUsage24Regular from "~icons/fluent/data-usage-24-regular";
	import FluentClock24Regular from "~icons/fluent/clock-24-regular";
	import FluentPeople24Regular from "~icons/fluent/people-24-regular";
	import FluentArrowTrending24Regular from "~icons/fluent/arrow-trending-24-regular";
	import FluentArrowClockwise20Filled from "~icons/fluent/arrow-clockwise-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentTimer20Filled from "~icons/fluent/timer-20-filled";
	import FluentFlash20Filled from "~icons/fluent/flash-20-filled";
	import FluentServer20Filled from "~icons/fluent/server-20-filled";
	import FluentChevronDown20Regular from "~icons/fluent/chevron-down-20-regular";
	import FluentChevronRight20Regular from "~icons/fluent/chevron-right-20-regular";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import { formatDateTime } from "#lib/utils/formatting.js";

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

	function fmtMs(ms: number): string {
		const value = Number(ms) || 0;
		if (value < 1000) return `${Math.round(value)} ms`;
		return `${(value / 1000).toFixed(2)} s`;
	}

	function fmtPercent(ratio: number): string {
		return `${((Number(ratio) || 0) * 100).toFixed(1)}%`;
	}

	function statusTone(status: number): "red" | "amber" | "green" | "neutral" {
		if (status >= 500) return "red";
		if (status >= 400) return "amber";
		if (status >= 200) return "green";
		return "neutral";
	}

	const maxSeconds = $derived(Math.max(1, ...data.totals.map((t: any) => Number(t.seconds) || 0)));
	const maxDaySeconds = $derived(Math.max(1, ...data.last7.map((d: any) => Number(d.seconds) || 0)));
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Telemetry"
		subtitle="Player activity per game area, plus live request, latency and error health of this server instance."
		icon={FluentDataUsage24Regular}
	>
		{#snippet actions()}
			<Badge tone="neutral">Admin only</Badge>
			<Button size="sm" variant="secondary" icon={FluentArrowClockwise20Filled} onclick={() => refreshAll()}>
				Refresh
			</Button>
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

	<div class="border-t border-line/15 pt-6">
		<div class="flex flex-wrap items-center justify-between gap-3 mb-3">
			<h2 class="section-title">Server runtime</h2>
			<p class="text-xs text-fg-muted">
				In-process registry · up {fmtDuration(data.runtime.uptimeMs / 1000)} · started {formatDateTime(
					data.runtime.startedAt
				)}
			</p>
		</div>

		<div class="grid grid-cols-2 md:grid-cols-4 gap-3">
			<div class="panel-muted rounded-sm p-4">
				<div class="flex items-center gap-2 text-fg-muted text-xs uppercase tracking-wide">
					<FluentServer20Filled class="size-4" />Requests
				</div>
				<div class="mt-2 text-2xl font-bold text-fg">{data.runtime.totals.requests.toLocaleString()}</div>
				<div class="text-xs text-fg-muted mt-1">
					{data.runtime.totals.routes} route{data.runtime.totals.routes === 1 ? "" : "s"} tracked
				</div>
			</div>
			<div class="panel-muted rounded-sm p-4">
				<div class="flex items-center gap-2 text-fg-muted text-xs uppercase tracking-wide">
					<FluentWarning20Filled class="size-4" />Error rate
				</div>
				<div class="mt-2 text-2xl font-bold {data.runtime.totals.errorRate > 0.05 ? 'text-red-300' : 'text-fg'}">
					{fmtPercent(data.runtime.totals.errorRate)}
				</div>
				<div class="text-xs text-fg-muted mt-1">
					{data.runtime.totals.errors} 5xx · {data.runtime.totals.clientErrors} 4xx
				</div>
			</div>
			<div class="panel-muted rounded-sm p-4">
				<div class="flex items-center gap-2 text-fg-muted text-xs uppercase tracking-wide">
					<FluentTimer20Filled class="size-4" />p95 latency
				</div>
				<div class="mt-2 text-2xl font-bold text-fg">{fmtMs(data.runtime.totals.p95Ms)}</div>
				<div class="text-xs text-fg-muted mt-1">
					p50 {fmtMs(data.runtime.totals.p50Ms)} · avg {fmtMs(data.runtime.totals.avgMs)}
				</div>
			</div>
			<div class="panel-muted rounded-sm p-4">
				<div class="flex items-center gap-2 text-fg-muted text-xs uppercase tracking-wide">
					<FluentFlash20Filled class="size-4" />Rate limited
				</div>
				<div class="mt-2 text-2xl font-bold text-fg">{data.runtime.rateLimit.total.toLocaleString()}</div>
				<div class="text-xs text-fg-muted mt-1 truncate">
					{data.runtime.rateLimit.routes[0]?.route ?? "no rejections"}
				</div>
			</div>
		</div>

		<div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
			<div class="panel rounded-sm p-5">
				<h2 class="section-title mb-1">Slowest routes</h2>
				<p class="text-xs text-fg-muted mb-4">
					Sorted by p95. Error counts are 5xx responses; 4xx are tracked alongside.
				</p>
				{#if data.runtime.routes.length === 0}
					<p class="text-sm text-fg-muted">No requests recorded since this server started.</p>
				{:else}
					<div class="overflow-x-auto">
						<table class="w-full text-sm">
							<thead>
								<tr class="text-left text-xs uppercase tracking-wide text-fg-muted border-b border-line/15">
									<th class="py-2 pr-3">Route</th>
									<th class="py-2 pr-2 text-right">Req</th>
									<th class="py-2 pr-2 text-right">Err</th>
									<th class="py-2 pr-2 text-right">p50</th>
									<th class="py-2 pr-2 text-right">p95</th>
									<th class="py-2 pr-2 text-right">Max</th>
									<th class="py-2 text-right">Last</th>
								</tr>
							</thead>
							<tbody>
								{#each data.runtime.routes as route (route.route)}
									<tr class="border-b border-line/10 last:border-0">
										<td class="py-2 pr-3 font-mono text-xs text-fg-soft max-w-[18rem] truncate" title={route.route}>
											{route.route}
										</td>
										<td class="py-2 pr-2 text-right text-fg-muted">{route.requests}</td>
										<td class="py-2 pr-2 text-right">
											<span class={route.errors > 0 ? "text-red-300" : "text-fg-muted"}>{route.errors}</span>
											{#if route.clientErrors > 0}
												<span class="text-fg-muted text-xs">+{route.clientErrors}</span>
											{/if}
										</td>
										<td class="py-2 pr-2 text-right text-fg-muted">{fmtMs(route.p50Ms)}</td>
										<td class="py-2 pr-2 text-right text-fg-soft">{fmtMs(route.p95Ms)}</td>
										<td class="py-2 pr-2 text-right text-fg-muted">{fmtMs(route.maxMs)}</td>
										<td class="py-2 text-right">
											<Badge tone={statusTone(route.lastStatus)} size="xs">{route.lastStatus}</Badge>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>

			<div class="panel rounded-sm p-5">
				<h2 class="section-title mb-1">Cron health</h2>
				<p class="text-xs text-fg-muted mb-4">Last outcome and duration per scheduled job on this instance.</p>
				{#if data.runtime.cron.length === 0}
					<p class="text-sm text-fg-muted">No cron runs recorded since this server started.</p>
				{:else}
					<div class="space-y-2">
						{#each data.runtime.cron as job (job.job)}
							<div class="flex items-center justify-between gap-3 rounded bg-surface-3/40 px-3 py-2">
								<div class="flex items-center gap-2 min-w-0">
									<Badge tone={job.lastOutcome === "ok" ? "green" : "red"} size="xs">
										{job.lastOutcome === "ok" ? "OK" : "Failed"}
									</Badge>
									<span class="text-sm text-fg-soft font-medium truncate">{job.job}</span>
								</div>
								<div class="text-right shrink-0">
									<div class="text-xs text-fg-soft">{fmtMs(job.lastDurationMs)}</div>
									<div class="text-xs text-fg-muted">
										{job.runs} runs · {job.failures} failed · {formatDateTime(job.lastRunAt)}
									</div>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
			<div class="panel rounded-sm p-5">
				<h2 class="section-title mb-1">Auth outcomes</h2>
				<p class="text-xs text-fg-muted mb-4">
					{data.runtime.authTotals.success} successes · {data.runtime.authTotals.failure} failures since start.
				</p>
				{#if data.runtime.auth.length === 0}
					<p class="text-sm text-fg-muted">No login attempts recorded yet.</p>
				{:else}
					<div class="space-y-2">
						{#each data.runtime.auth as entry (entry.provider)}
							<div class="rounded bg-surface-3/40 px-3 py-2">
								<div class="flex items-center justify-between gap-3">
									<span class="text-sm text-fg-soft font-medium">{entry.provider}</span>
									<div class="flex items-center gap-2">
										<Badge tone="green" size="xs">{entry.success} ok</Badge>
										<Badge tone={entry.failure > 0 ? "red" : "neutral"} size="xs">
											{entry.failure} failed
										</Badge>
									</div>
								</div>
								{#if entry.lastReason}
									<p class="text-xs text-fg-muted mt-1">
										Last failure: {entry.lastReason} · {formatDateTime(entry.lastFailureAt)}
									</p>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</div>

			<div class="panel rounded-sm p-5">
				<h2 class="section-title mb-1">Rate limiting</h2>
				<p class="text-xs text-fg-muted mb-4">
					Rejected requests per route. A blank list means the limiter has not fired.
				</p>
				{#if data.runtime.rateLimit.routes.length === 0}
					<p class="text-sm text-fg-muted">No rate-limit rejections recorded.</p>
				{:else}
					<div class="space-y-2">
						{#each data.runtime.rateLimit.routes as entry (entry.route)}
							<div class="flex items-center justify-between gap-3 rounded bg-surface-3/40 px-3 py-2 text-sm">
								<span class="font-mono text-xs text-fg-soft truncate">{entry.route}</span>
								<span class="text-red-300 font-semibold shrink-0">{entry.rejections}</span>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
			<div class="panel rounded-sm p-5">
				<h2 class="section-title mb-1">Recent slow requests</h2>
				<p class="text-xs text-fg-muted mb-4">Requests over {data.runtime.limits.slowRequestMs} ms, newest first.</p>
				{#if data.runtime.slowRequests.length === 0}
					<p class="text-sm text-fg-muted">Nothing slow recorded.</p>
				{:else}
					<div class="space-y-1.5">
						{#each data.runtime.slowRequests as request}
							<div class="flex items-center justify-between gap-3 text-xs">
								<div class="flex items-center gap-2 min-w-0">
									<Badge tone={statusTone(request.status)} size="xs">{request.status}</Badge>
									<span class="font-mono text-fg-soft min-w-0 line-clamp-2 break-all"
										>{request.method} {request.route}</span
									>
								</div>
								<span class="text-fg-muted shrink-0">
									{fmtMs(request.durationMs)} · {formatDateTime(request.at)}
								</span>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			<div class="panel rounded-sm p-5">
				<h2 class="section-title mb-1">Recent errors</h2>
				<p class="text-xs text-fg-muted mb-4">5xx responses and unhandled exceptions, newest first.</p>
				{#if data.runtime.recentErrors.length === 0}
					<p class="text-sm text-fg-muted">No errors recorded.</p>
				{:else}
					<div class="space-y-1.5">
						{#each data.runtime.recentErrors as error}
							<div class="flex items-center justify-between gap-3 text-xs">
								<div class="flex items-center gap-2 min-w-0">
									{#if error.status === null}
										<Badge tone="amber" size="xs">{error.kind ?? "error"}</Badge>
									{:else}
										<Badge tone={statusTone(error.status)} size="xs">{error.status}</Badge>
									{/if}
									<span class="font-mono text-fg-soft min-w-0 line-clamp-2 break-all">{error.method} {error.route}</span
									>
								</div>
								<span class="text-fg-muted shrink-0">
									{#if error.durationMs !== null}{fmtMs(error.durationMs)} ·
									{/if}{formatDateTime(error.at)}
								</span>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<p class="text-xs text-fg-muted mt-4">
			Per server instance only: counters reset on restart and are not shared between instances. Bounded at
			{data.runtime.limits.routes} routes, {data.runtime.limits.cronJobs} cron jobs, {data.runtime.limits.authProviders}
			auth providers, {data.runtime.limits.rateLimitRoutes} rate-limited routes and {data.runtime.limits.recentEntries} entries
			per recent ring; {data.runtime.evictedKeys} keys evicted since start.
		</p>
	</div>
</PageContainer>

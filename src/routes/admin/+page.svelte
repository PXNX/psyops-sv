<script lang="ts">
	import FluentShieldLock20Filled from "~icons/fluent/shield-lock-20-filled";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import FluentGift20Filled from "~icons/fluent/gift-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentSend20Filled from "~icons/fluent/send-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentDataUsage20Filled from "~icons/fluent/data-usage-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button, Badge } from "#lib/component/ui/index.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import { ACTION_LABELS, ACTION_TONES } from "#lib/utils/moderation.js";

	const { data } = $props();

	const sections = $derived([
		{
			href: "/admin/users",
			icon: FluentPeople20Filled,
			title: "Users & roles",
			description: "Find a player, change their role, issue warnings or restrictions, reset flagged content.",
			badge: 0
		},
		{
			href: "/admin/telemetry",
			icon: FluentDataUsage20Filled,
			title: "Player telemetry",
			description: "See how much time players spend in each game area, daily activity and top users.",
			badge: 0
		},
		{
			href: "/admin/flags",
			icon: FluentFlag20Filled,
			title: "Content flags",
			description: "Review and resolve pending name and logo reports from the moderation team.",
			badge: data.stats.pendingFlags
		},
		{
			href: "/moderation",
			icon: FluentShield20Filled,
			title: "Report queue",
			description: "Review incoming reports, remove content and close cases.",
			badge: data.stats.pendingReports
		},
		{
			href: "/admin/broadcast",
			icon: FluentMegaphone20Filled,
			title: "Broadcasts",
			description: "Publish or revoke a message shown across the platform.",
			badge: 0
		},
		{
			href: "/admin/giftcode",
			icon: FluentGift20Filled,
			title: "Gift codes",
			description: "Create and manage promotional codes and their rewards.",
			badge: 0
		}
	]);

	const cronJobs = [
		{ href: "/api/cron/battles", label: "Battles", icon: FluentBuildingGovernment20Filled },
		{ href: "/api/cron/travels", label: "Travels", icon: FluentSend20Filled },
		{ href: "/api/cron/proposals", label: "Proposals", icon: FluentPeople20Filled },
		{ href: "/api/cron/elections", label: "Elections", icon: FluentShield20Filled }
	];

	let runningJob = $state<string | null>(null);

	// The cron endpoints are GET handlers that return JSON; trigger them in the
	// background so the admin stays on this page instead of navigating away.
	async function runCron(job: { href: string; label: string }) {
		if (runningJob) return;
		runningJob = job.href;
		try {
			const response = await fetch(job.href);
			if (!response.ok) throw new Error(`Request failed (${response.status})`);
			toast.success(`${job.label} job finished.`);
		} catch {
			toast.error(`${job.label} job failed. Check the server logs.`);
		} finally {
			runningJob = null;
		}
	}

	const stats = $derived([
		{ label: "Players", value: data.stats.users, tone: "text-fg" },
		{ label: "Moderators", value: data.stats.moderators, tone: "text-politics-fg" },
		{ label: "Gift codes", value: data.stats.giftCodes, tone: "text-fg" },
		{ label: "Moderation actions", value: data.stats.moderationActions, tone: "text-fg" }
	]);
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Admin panel"
		subtitle="Overview, moderation tools and platform controls."
		icon={FluentShieldLock20Filled}
	>
		{#snippet actions()}
			<Badge tone="red" icon={FluentShieldLock20Filled}>Administrator</Badge>
			<Button href="/moderators" size="sm" variant="secondary" icon={FluentShield20Filled}>Moderator area</Button>
		{/snippet}
	</PageHeader>

	<div class="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
		{#each stats as stat}
			<div class="panel-muted min-w-0 rounded-sm p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">{stat.label}</p>
				<p class="data mt-1 text-xl font-bold break-words sm:text-2xl {stat.tone}">{stat.value}</p>
			</div>
		{/each}
	</div>

	<div>
		<h2 class="section-title mb-3">Manage</h2>
		<div class="grid grid-cols-1 gap-3 md:grid-cols-2">
			{#each sections as section}
				<a href={section.href} class="panel-interactive group rounded-sm p-5">
					<div class="flex items-start gap-4">
						<div class="panel-muted grid size-11 shrink-0 place-items-center rounded-sm">
							<section.icon class="size-5 text-primary-fg" />
						</div>
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-2">
								<h3 class="font-semibold text-fg transition-colors break-words group-hover:text-primary-fg">
									{section.title}
								</h3>
								{#if section.badge}
									<Badge tone="red" size="xs">{section.badge} pending</Badge>
								{/if}
							</div>
							<p class="mt-1 text-sm text-fg-muted break-words">{section.description}</p>
						</div>
						<FluentChevronRight20Filled class="mt-2 size-5 shrink-0 text-fg-muted" />
					</div>
				</a>
			{/each}
		</div>
	</div>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
		<div class="panel min-w-0 rounded-sm p-5">
			<h2 class="section-title mb-4">Recent moderation activity</h2>
			{#if data.recentActions.length}
				<div class="space-y-2">
					{#each data.recentActions as action (action.type + action.id)}
						<a
							href="/moderators/actions/{action.id}?type={action.type}"
							class="panel-interactive flex items-start gap-3 rounded-sm p-3"
						>
							<Badge tone={ACTION_TONES[action.type] ?? "neutral"} size="xs" class="shrink-0">
								{ACTION_LABELS[action.type] ?? "Action"}
							</Badge>
							<div class="min-w-0 flex-1">
								<p class="text-sm text-fg-soft break-words">
									{action.target?.name ?? "Deleted content"}
									<span class="text-fg-muted"> · {action.reason ?? "No reason recorded"}</span>
								</p>
								<p class="mt-0.5 text-xs text-fg-muted">{formatDateTime(action.timestamp)}</p>
							</div>
							<FluentChevronRight20Filled class="mt-0.5 size-4 shrink-0 text-fg-faint" />
						</a>
					{/each}
				</div>
			{:else}
				<p class="text-sm text-fg-muted">No moderation actions recorded yet.</p>
			{/if}
			<Button href="/moderators/actions" size="sm" variant="ghost" iconRight={FluentChevronRight20Filled} class="mt-4">
				View full activity log
			</Button>
		</div>

		<div class="panel min-w-0 rounded-sm p-5">
			<h2 class="section-title mb-4">Scheduled jobs</h2>
			<p class="mb-4 text-sm text-fg-muted">
				Manually trigger a game tick when needed. Jobs also run on their normal schedule.
			</p>
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
				{#each cronJobs as job}
					<Button
						type="button"
						variant="secondary"
						size="sm"
						icon={job.icon}
						class="justify-start"
						onclick={() => runCron(job)}
						disabled={runningJob !== null}
						loading={runningJob === job.href}
					>
						{job.label}
					</Button>
				{/each}
			</div>
			<div class="my-5 border-t border-line/15"></div>
			<h3 class="mb-2 text-sm font-semibold text-fg-soft">Broadcast status</h3>
			{#if data.stats.activeBroadcasts > 0}
				<p class="text-sm text-primary-fg">A system broadcast is currently active.</p>
			{:else}
				<p class="text-sm text-fg-muted">No active system broadcast.</p>
			{/if}
			<Button href="/admin/broadcast" size="sm" variant="ghost" iconRight={FluentChevronRight20Filled} class="mt-3">
				Manage broadcasts
			</Button>
		</div>
	</div>
</PageContainer>

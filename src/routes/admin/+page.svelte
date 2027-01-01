<script lang="ts">
	import FluentShieldLock20Filled from "~icons/fluent/shield-lock-20-filled";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentSend20Filled from "~icons/fluent/send-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button, Badge } from "#lib/component/ui/index.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import { ACTION_LABELS, ACTION_TONES } from "#lib/utils/moderation.js";

	const { data } = $props();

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
	/>

	<div class="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
		{#each stats as stat}
			<div class="panel-muted min-w-0 rounded-sm p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">{stat.label}</p>
				<p class="data mt-1 text-xl font-bold break-words sm:text-2xl {stat.tone}">{stat.value}</p>
			</div>
		{/each}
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
		</div>
	</div>

	<div class="panel flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-sm p-4">
		<div class="flex min-w-0 items-center gap-2 text-sm">
			<FluentMegaphone20Filled class="size-4 shrink-0 text-primary-fg" />
			<span class="font-medium text-fg-soft">System broadcast</span>
			{#if data.stats.activeBroadcasts > 0}
				<Badge tone="green" size="xs">Active</Badge>
			{:else}
				<Badge tone="neutral" size="xs">None active</Badge>
			{/if}
		</div>
		<Button href="/admin/broadcast" size="sm" variant="ghost" iconRight={FluentChevronRight20Filled}>
			Manage broadcasts
		</Button>
	</div>
</PageContainer>

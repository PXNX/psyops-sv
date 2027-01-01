<script lang="ts">
	import { enhance } from "$app/forms";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentOrganization20Filled from "~icons/fluent/organization-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button, Badge } from "#lib/component/ui/index.js";
	import { formatDateTime } from "#lib/utils/formatting.js";

	let { data, form } = $props();

	const tabs = $derived([
		{ value: "pending", label: "Pending", count: data.pendingCount },
		{ value: "resolved", label: "Resolved", count: data.resolvedCount },
		{ value: "all", label: "All", count: data.pendingCount + data.resolvedCount }
	]);
</script>

<svelte:head><title>Content flags · Admin · PsyOps</title></svelte:head>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Content flags"
		subtitle="Resolve name and logo reports submitted by the moderation team."
		icon={FluentFlag20Filled}
		documentTitle={false}
	/>

	{#if form?.error}
		<div class="flex items-start gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-4 text-red-300" role="alert">
			<FluentWarning20Filled class="mt-0.5 size-5 shrink-0" />
			<p class="min-w-0 break-words">{form.error}</p>
		</div>
	{/if}
	{#if form?.success}
		<div
			class="flex items-start gap-3 rounded-sm border border-positive/30 bg-positive-bg/18 p-4 text-positive-fg"
			role="status"
		>
			<FluentCheckmark20Filled class="mt-0.5 size-5 shrink-0" />
			<p class="min-w-0 break-words">{form.message || "Flag updated."}</p>
		</div>
	{/if}

	<div class="flex flex-wrap gap-2" role="group" aria-label="Filter flags by status">
		{#each tabs as tab}
			<Button
				href={`/admin/flags?status=${tab.value}`}
				size="sm"
				variant={data.status === tab.value ? "soft-amber" : "subtle"}
			>
				{tab.label} ({tab.count})
			</Button>
		{/each}
	</div>

	<div class="space-y-3">
		{#each data.flags as flag (flag.id)}
			<div class="panel rounded-sm p-5">
				<div class="flex items-start gap-3 sm:gap-4">
					<div class="panel-muted grid size-11 shrink-0 place-items-center rounded-sm">
						{#if flag.targetType === "party"}
							<FluentOrganization20Filled class="size-5 text-primary-fg" />
						{:else}
							<FluentPerson20Filled class="size-5 text-primary-fg" />
						{/if}
					</div>
					<div class="min-w-0 flex-1">
						<div class="mb-2 flex flex-wrap items-center gap-2">
							<Badge tone="red">{flag.flagType === "logo" ? "Logo" : "Name"} flagged</Badge>
							{#if flag.isResolved}
								<Badge tone="green" icon={FluentCheckmark20Filled}>Resolved</Badge>
							{:else}
								<Badge tone="amber">Pending</Badge>
							{/if}
							<span class="flex items-center gap-1 text-xs text-fg-muted">
								<FluentCalendar20Filled class="size-3 shrink-0" />
								{formatDateTime(flag.flaggedAt)}
							</span>
						</div>

						<p class="mb-2 text-sm text-fg-soft break-words">
							Target:
							{#if flag.target}
								<span class="font-semibold">{flag.target.name}</span>
							{:else}
								<span class="text-fg-muted">Unavailable</span>
							{/if}
						</p>

						<div class="panel-muted rounded-sm p-3">
							<p class="text-sm whitespace-pre-wrap text-fg-soft break-words">{flag.reason}</p>
						</div>
						<p class="mt-2 text-xs text-fg-muted break-words">Flagged by {flag.flaggerName}</p>

						<div class="mt-4 flex flex-wrap gap-2">
							{#if !flag.isResolved}
								<form
									method="POST"
									action="?/resolve"
									use:enhance
									use:confirmSubmit={{
										title: "Resolve this flag?",
										body:
											flag.targetType === "account"
												? "The user will be notified that their content was reviewed."
												: "The party flag will be marked as resolved."
									}}
								>
									<input type="hidden" name="flagId" value={flag.id} />
									<Button type="submit" size="sm" variant="primary" icon={FluentCheckmark20Filled}>Resolve flag</Button>
								</form>
							{:else}
								<form method="POST" action="?/reopen" use:enhance>
									<input type="hidden" name="flagId" value={flag.id} />
									<Button type="submit" size="sm" variant="secondary" icon={FluentDismiss20Filled}>Reopen</Button>
								</form>
							{/if}
							{#if flag.targetType === "account"}
								<Button href="/admin/users?id={flag.targetId}" size="sm" variant="ghost" icon={FluentEdit20Filled}>
									Open user tools
								</Button>
							{/if}
						</div>
					</div>
				</div>
			</div>
		{:else}
			<EmptyState
				icon={FluentCheckmark20Filled}
				title={data.status === "pending" ? "No pending flags" : "No flags to show"}
				subtitle={data.status === "pending"
					? "All reported names and logos have been reviewed."
					: "Try a different status filter."}
			/>
		{/each}
	</div>
</PageContainer>

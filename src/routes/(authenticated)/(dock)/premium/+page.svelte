<!-- src/routes/(authenticated)/(dock)/premium/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import FluentStar20Filled from "~icons/fluent/star-20-filled";
	import FluentBot20Filled from "~icons/fluent/bot-20-filled";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { formatDateTime } from "#lib/utils/formatting.js";

	let { data } = $props();

	let automation = $state(untrack(() => data.status.automation));

	function formatDate(value: string | Date | null): string {
		if (!value) return "";
		return formatDateTime(value);
	}
</script>

<PageContainer maxWidth="3xl">
	<!-- Header -->
	<PageHeader
		title="Premium membership"
		subtitle="Automate production, military training and factory work"
		icon={FluentStar20Filled}
	/>

	<!-- Membership status -->
	<div class="panel rounded-sm p-5 space-y-4">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div class="min-w-0">
				<h2 class="section-title">Membership status</h2>
				<p class="mt-1 text-sm text-fg-muted">
					{data.status.active
						? "Automation is available on your account."
						: "Automation is available with an active premium membership."}
				</p>
			</div>
			<Badge tone={data.status.active ? "green" : "neutral"}>{data.status.active ? "Active" : "Inactive"}</Badge>
		</div>

		<dl class="grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em] sm:grid-cols-3">
			<div>
				<dt class="text-fg-muted">Standing</dt>
				<dd class="mt-0.5 font-bold text-fg">{data.status.active ? "Privileged" : "Standard"}</dd>
			</div>
			<div>
				<dt class="text-fg-muted">Automation</dt>
				<dd class="mt-0.5 font-bold text-fg">
					{data.status.active ? (automation ? "Engaged" : "Manual") : "Not issued"}
				</dd>
			</div>
			<div class="col-span-2 sm:col-span-1">
				<dt class="text-fg-muted">Valid until</dt>
				<dd class="mt-0.5 font-bold text-fg">
					{data.status.active ? formatDate(data.status.premiumUntil) : "Not yet issued"}
				</dd>
			</div>
		</dl>

		{#if data.status.active}
			<form
				method="POST"
				action="?/toggleAutomation"
				use:enhance={() => {
					return async ({ update }) => await update({ reset: false });
				}}
				class="border-t border-line/25 pt-3"
			>
				<input type="hidden" name="enabled" value={(!automation).toString()} />
				<label class="flex cursor-pointer items-center justify-between gap-3 group">
					<span class="min-w-0">
						<span class="block text-sm font-semibold text-fg">Run automation</span>
						<span class="block text-xs text-fg-muted">
							Collects factory wages and starts new shifts, batches and training in the background.
						</span>
					</span>
					<input
						type="checkbox"
						class="toggle border-line/30 checked:border-primary/60 checked:bg-primary checked:text-primary-content"
						bind:checked={automation}
						onchange={(e) => e.currentTarget.form?.requestSubmit()}
					/>
				</label>
			</form>
		{/if}
	</div>

	<!-- Issue desk: plans as a tariff -->
	<div class="panel rounded-sm p-5 space-y-3">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="section-title">
				<FluentBot20Filled class="size-5 text-friendly" />
				Issue desk · via Telegram
			</h2>
			<span class="font-mono text-[10px] uppercase tracking-[0.14em] text-fg-faint">Free · mock checkout</span>
		</div>
		<ul class="divide-y divide-line/15 rounded-sm border border-line/15 bg-surface-2/40">
			{#each data.plans as plan}
				<li
					class="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2.5 {plan.id === 'starter'
						? 'bg-primary/8'
						: ''}"
				>
					<span class="font-semibold text-fg">{plan.label}</span>
					{#if plan.id === "starter"}
						<Badge tone="amber" size="xs" class="font-mono uppercase tracking-[0.12em]">Start here</Badge>
					{/if}
					<span class="ml-auto font-mono text-[11px] tabular-nums text-fg-muted">{plan.days}d · free</span>
					<code class="w-full rounded-sm bg-surface-6 px-1.5 py-0.5 font-mono text-[11px] text-fg-soft sm:w-auto"
						>/premium {plan.id}</code
					>
					{#if plan.blurb}
						<span class="w-full text-xs text-fg-muted">{plan.blurb}</span>
					{/if}
				</li>
			{/each}
		</ul>
		{#if !data.telegramLinked}
			<p class="text-sm text-fg-muted">
				Connect your Telegram account in <a
					href="/settings"
					class="text-primary-fg underline transition-colors hover:text-primary-hover"
				>
					Settings
				</a> first, then request premium directly in the bot.
			</p>
		{:else}
			<p class="text-sm text-fg-muted">Open the bot and pick a plan to activate premium for free.</p>
		{/if}
		{#if data.botUsername}
			<Button
				href={`https://t.me/${data.botUsername}?start=premium`}
				target="_blank"
				rel="noopener noreferrer"
				variant="primary"
				size="sm"
				block
				icon={FluentBot20Filled}
			>
				Open Telegram Bot
			</Button>
		{/if}
	</div>
</PageContainer>

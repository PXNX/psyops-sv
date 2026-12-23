<!-- src/routes/(authenticated)/(dock)/premium/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import FluentStar20Filled from "~icons/fluent/star-20-filled";
	import FluentBot20Filled from "~icons/fluent/bot-20-filled";
	import FluentCheckmarkCircle20Filled from "~icons/fluent/checkmark-circle-20-filled";
	import { Button } from "#lib/component/ui/index.js";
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
		title="Premium Membership"
		subtitle="Automate production, military training and factory work"
		icon={FluentStar20Filled}
	/>

	<!-- The warrant: a document, not a status card -->
	<div class="paper relative overflow-hidden rounded-sm px-5 py-5 sm:px-7">
		<div class="flex items-start gap-4 border-b-[3px] border-double border-line/40 pb-3">
			<div class="min-w-0 flex-1">
				<p class="font-mono text-[10px] uppercase tracking-[0.24em] text-fg-muted">
					Automation warrant · PsyOps Command
				</p>
				<h2 class="mt-0.5 font-serif text-2xl font-black uppercase tracking-[0.06em] text-fg">Premium Membership</h2>
			</div>
			<span
				class="stamp animate-stamp shrink-0"
				style="--stamp-tilt: 7deg; --color-stamp: {data.status.active
					? 'var(--color-positive)'
					: 'var(--color-fg-muted)'}"
			>
				{data.status.active ? "Active" : "Inactive"}
			</span>
		</div>

		<dl class="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em] sm:grid-cols-3">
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
				class="mt-4 border-t border-line/25 pt-3"
			>
				<input type="hidden" name="enabled" value={(!automation).toString()} />
				<label class="flex cursor-pointer items-center justify-between gap-3 group">
					<span class="min-w-0">
						<span class="block text-sm font-semibold text-fg">Run automation</span>
						<span class="block text-xs text-fg-muted">
							Collects wages and starts new shifts, batches and training in the background.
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

	<!-- Entitlements, printed as clauses -->
	<div class="panel rounded-sm p-5">
		<h2 class="section-title mb-3">The bearer is entitled to</h2>
		<ol class="space-y-2.5">
			{#each ["Collects factory wages and starts new shifts", "Collects finished production and starts new affordable batches", "Completes finished military training and trains new affordable units"] as feature, index}
				<li class="flex items-start gap-3 text-sm text-fg-soft">
					<span class="mt-px shrink-0 font-mono text-[11px] tabular-nums text-fg-faint">§ {index + 1}</span>
					<FluentCheckmarkCircle20Filled class="size-4 shrink-0 text-positive" />
					<span>{feature}</span>
				</li>
			{/each}
		</ol>
	</div>

	<!-- Issue desk: plans as a tariff -->
	<div class="panel rounded-sm p-5 space-y-3">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="section-title">
				<FluentBot20Filled class="size-5 text-friendly" />
				Issue desk · via Telegram
			</h2>
			<span class="font-mono text-[10px] uppercase tracking-[0.14em] text-fg-faint">Payments mocked · free</span>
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
						<span
							class="badge badge-xs border border-primary/35 bg-primary/15 font-mono uppercase tracking-[0.12em] text-primary-fg"
						>
							Start here
						</span>
					{/if}
					<span class="ml-auto font-mono text-[11px] tabular-nums text-fg-muted">
						{plan.days}d · ⭐ {plan.telegramStars}
					</span>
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

	<p class="text-center text-xs text-fg-muted">
		Want to gift premium to someone? Open their profile and use the "Gift Premium" action.
	</p>
</PageContainer>

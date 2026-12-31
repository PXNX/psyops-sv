<!-- src/routes/(authenticated)/(dock)/giftcode/+page.svelte -->
<script lang="ts">
	import { goodLabel } from "#lib/config/index.js";
	import FluentGift20Filled from "~icons/fluent/gift-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import ResourceIcon from "#lib/component/ResourceIcon.svelte";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import { enhance } from "$app/forms";
	import Button from "#lib/component/ui/Button.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";

	let { data, form } = $props();

	let giftCode = $state("");
	let submitting = $state(false);

	function formatDate(date: Date | string) {
		return formatDateTime(String(date));
	}

	function formatNumber(num: number) {
		return new Intl.NumberFormat().format(num);
	}
</script>

<PageContainer maxWidth="4xl">
	<!-- Header -->
	<PageHeader title="Gift Codes" subtitle="Redeem codes for exclusive rewards" icon={FluentGift20Filled} />

	<!-- The voucher: a redeemable certificate with a punched counterfoil -->
	<div class="relative overflow-hidden rounded-sm border border-politics/30 bg-surface-4">
		<div class="flex flex-wrap items-center gap-2 border-b border-dashed border-line/30 px-5 py-3">
			<FluentGift20Filled class="size-5 text-politics" />
			<h2 class="section-title">Gift voucher</h2>
			<span class="ml-auto font-mono text-[10px] uppercase tracking-[0.16em] text-fg-faint">
				Redeem at the counter
			</span>
		</div>

		<form
			method="POST"
			action="?/redeem"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update();
					submitting = false;
					giftCode = "";
				};
			}}
			class="space-y-4 px-5 py-4"
		>
			{#if form?.success}
				<div
					role="status"
					class="bg-positive-bg/18 border border-positive/30 text-positive-fg rounded-sm p-4 space-y-3"
				>
					<div class="flex items-center gap-2">
						<FluentCheckmark20Filled class="size-5 shrink-0" />
						<p class="font-medium">Gift code redeemed successfully!</p>
					</div>
					{#if form.rewards && (form.rewards.currency > 0 || form.rewards.premiumDays > 0 || form.rewards.resources.length > 0)}
						<div class="space-y-2">
							<h3 class="text-xs font-medium text-fg-muted uppercase tracking-wide">Rewards received</h3>
							<div class="panel-muted rounded-sm p-2.5 space-y-1.5">
								{#if form.rewards.currency > 0}
									<div class="flex justify-between text-xs items-center">
										<span class="text-fg-muted flex items-center gap-1.5">
											<FluentMoney20Filled class="size-3.5 text-positive" />
											<span class="capitalize">currency</span>
										</span>
										<span class="font-mono text-xs text-positive-fg">
											+{formatNumber(form.rewards.currency)}
										</span>
									</div>
								{/if}
								{#if form.rewards.premiumDays > 0}
									<div class="flex justify-between text-xs items-center">
										<span class="text-fg-muted flex items-center gap-1.5">
											<span class="text-primary-fg">⭐</span>
											<span>premium</span>
										</span>
										<span class="font-mono text-xs text-primary-fg">
											+{formatNumber(form.rewards.premiumDays)} days
										</span>
									</div>
								{/if}
								{#each form.rewards.resources as resource}
									<div class="flex justify-between text-xs items-center">
										<span class="text-fg-muted flex items-center gap-1.5">
											{#if resource.type === "currency"}
												<FluentMoney20Filled class="size-3.5 text-positive" />
											{:else}
												<ResourceIcon name={resource.type} class="size-3.5" />
											{/if}
											<span>{goodLabel(resource.type)}</span>
										</span>
										<span class="font-mono text-xs text-positive-fg">
											+{formatNumber(resource.quantity)}
										</span>
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if form?.error}
				<div role="alert" class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4">
					<div class="flex items-start gap-3">
						<FluentDismiss20Filled class="size-5 mt-0.5 shrink-0" />
						<p class="text-sm">{form.error}</p>
					</div>
				</div>
			{/if}

			<div class="block">
				<label for="gift-code" class="field-label">Code</label>
				<div class="mt-1 flex gap-3">
					<input
						id="gift-code"
						type="text"
						name="code"
						bind:value={giftCode}
						placeholder="XXXX-XXXX-XXXX"
						disabled={submitting}
						class={[
							"field-control rounded-sm px-3 py-2.5 flex-1 min-w-0 uppercase font-mono tracking-[0.18em]",
							{ "border-red-500": form?.error }
						]}
					/>
					<Button
						type="submit"
						variant="soft-purple"
						disabled={!giftCode.trim()}
						loading={submitting}
						loadingText="Redeeming..."
						icon={FluentGift20Filled}
						class="min-w-[120px]"
					>
						Redeem
					</Button>
				</div>
			</div>
		</form>

		<!-- Perforation: the counterfoil tears off -->
		<div class="relative h-px border-t border-dashed border-line/30" aria-hidden="true">
			<span class="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-surface-1"></span>
			<span class="absolute -top-2.5 -right-2.5 size-5 rounded-full bg-surface-1"></span>
		</div>
		<p class="px-5 py-2.5 text-center font-mono text-[10px] uppercase tracking-[0.22em] text-fg-faint">
			Non-transferable · one redemption · keep the stub
		</p>
	</div>

	<!-- Redemption register: ruled entries, not cards -->
	<div class="panel rounded-sm p-5 space-y-4">
		<div class="flex items-center gap-2">
			<FluentClock20Filled class="size-5 text-politics" />
			<h2 class="section-title">Redemption register</h2>
			{#if data.redemptions && data.redemptions.length > 0}
				<span class="ml-auto font-mono text-[10px] tabular-nums text-fg-faint">
					{data.redemptions.length} entries
				</span>
			{/if}
		</div>

		{#if data.redemptions && data.redemptions.length > 0}
			<ol class="divide-y divide-line/15 rounded-sm border border-line/15">
				{#each data.redemptions as redemption}
					<li class="px-4 py-3">
						<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
							<code class="text-politics-fg font-mono text-xs font-semibold">{redemption.code}</code>
							{#if redemption.description}
								<span class="text-xs text-fg-muted">{redemption.description}</span>
							{/if}
							<span class="ml-auto font-mono text-[11px] tabular-nums text-fg-muted">
								{formatDate(redemption.redeemedAt)}
							</span>
						</div>
						<div class="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-positive-fg">
							{#if redemption.currencyReceived > 0}
								<span class="inline-flex items-center gap-1">
									<FluentMoney20Filled class="size-3" />+{formatNumber(redemption.currencyReceived)}
								</span>
							{/if}
							{#if redemption.premiumDaysReceived > 0}
								<span class="inline-flex items-center gap-1">
									<span class="text-primary-fg">⭐</span>+{formatNumber(redemption.premiumDaysReceived)} days
								</span>
							{/if}
							{#each redemption.resources as resource}
								<span class="inline-flex items-center gap-1">
									{#if resource.type === "currency"}
										<FluentMoney20Filled class="size-3" />
									{:else}
										<ResourceIcon name={resource.type} class="size-3" />
									{/if}
									+{formatNumber(resource.quantity)}
									{goodLabel(resource.type)}
								</span>
							{/each}
						</div>
					</li>
				{/each}
			</ol>
		{:else}
			<EmptyState title="No codes redeemed yet" subtitle="Redeemed codes and their rewards appear here." />
		{/if}
	</div>

	<!-- Telegram Channel Button -->
	<Button
		href="https://t.me/pentexnyx"
		target="_blank"
		rel="noopener noreferrer"
		variant="soft-blue"
		size="lg"
		block
		class="gap-3"
	>
		<svg class="size-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
			<path
				d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295-.042 0-.084 0-.126-.01l.21-3.051 5.56-5.023c.242-.213-.054-.328-.373-.115L6.765 13.08l-2.994-.924c-.651-.204-.666-.651.136-.968l11.708-4.514c.54-.203 1.01.122.84.953z"
			/>
		</svg>
		<span class="font-semibold">Get Gift Codes on Telegram</span>
	</Button>
</PageContainer>

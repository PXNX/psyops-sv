<!-- src/routes/(authenticated)/(dock)/bonds/+page.svelte -->
<!-- The lending desk: treasury bonds as certificates, with their coupons,
     next payment date and the running interest already earned. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import { dtgDate } from "#lib/utils/dtg.js";
	import FluentReceiptMoney20Filled from "~icons/fluent/receipt-money-20-filled";
	import FluentArrowTrendingLines20Filled from "~icons/fluent/arrow-trending-lines-20-filled";
	import FluentCalendarClock20Filled from "~icons/fluent/calendar-clock-20-filled";
	import FluentShieldCheckmark20Filled from "~icons/fluent/shield-checkmark-20-filled";

	let { data, form } = $props();
	const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
	let buying = $state(false);

	const now = $derived(data.now);
	const dayMs = (value: Date | string) => new Date(value).getTime();

	const active = $derived(data.bonds.filter((b) => b.status === "active"));
	const matured = $derived(data.bonds.filter((b) => b.status !== "active"));
	const nextCoupon = $derived(
		active
			.filter((b) => b.nextCouponAt)
			.sort((a, b) => dayMs(a.nextCouponAt!) - dayMs(b.nextCouponAt!))
			.at(0) ?? null
	);
	const weightedRate = $derived.by(() => {
		const total = active.reduce((sum, b) => sum + b.principal, 0);
		if (total <= 0) return 0;
		return active.reduce((sum, b) => sum + b.principal * b.couponRatePercent, 0) / total;
	});
	const expectedRemaining = $derived(
		active.reduce(
			(sum, b) =>
				sum + b.principal * (b.couponRatePercent / 100) * Math.max(0, (dayMs(b.maturesAt) - now) / (365 * 86_400_000)),
			0
		)
	);

	function maturityProgress(bond: (typeof data.bonds)[number]): number {
		const start = dayMs(bond.purchasedAt);
		const end = dayMs(bond.maturesAt);
		if (end <= start) return 100;
		return Math.max(0, Math.min(100, ((now - start) / (end - start)) * 100));
	}

	const statusTone = { active: "green", matured: "blue", redeemed: "neutral" } as const;
	const gradeTone = (grade: string) =>
		["AAA", "AA", "A"].includes(grade) ? "green" : grade.startsWith("B") ? "red" : "amber";
</script>

<svelte:head>
	<title>State Bonds · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader title="State bonds" subtitle="Lend to a treasury. Earn a coupon every two weeks.">
		{#snippet actions()}
			<span class="panel-muted rounded-sm px-3 py-2 font-mono text-xs text-fg-soft">
				Wallet <span class="text-positive-fg">{money(data.walletBalance)}</span>
			</span>
		{/snippet}
	</PageHeader>

	<!-- Portfolio at a glance -->
	<section class="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Bond portfolio">
		<div class="panel animate-rise-in rounded-sm p-3">
			<p class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
				<FluentReceiptMoney20Filled class="size-3.5" /> Outstanding
			</p>
			<p class="mt-1 font-mono text-lg font-bold text-fg">{money(data.invested)}</p>
			<p class="text-[11px] text-fg-faint">{active.length} active certificate{active.length === 1 ? "" : "s"}</p>
		</div>
		<div class="panel animate-rise-in rounded-sm p-3" style="--rise-delay: 40ms">
			<p class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
				<FluentArrowTrendingLines20Filled class="size-3.5" /> Interest earned
			</p>
			<p class="mt-1 font-mono text-lg font-bold text-positive-fg">{money(data.interest)}</p>
			<p class="text-[11px] text-fg-faint">{matured.length} finished</p>
		</div>
		<div class="panel animate-rise-in rounded-sm p-3" style="--rise-delay: 80ms">
			<p class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
				<FluentCalendarClock20Filled class="size-3.5" /> Next coupon
			</p>
			<p class="mt-1 font-mono text-lg font-bold text-fg">
				{nextCoupon?.nextCouponAt ? dtgDate(nextCoupon.nextCouponAt) : "—"}
			</p>
			<p class="text-[11px] text-fg-faint">
				{nextCoupon ? `${money(nextCoupon.nextCoupon)} on ${money(nextCoupon.principal)}` : "no active bonds"}
			</p>
		</div>
		<div class="panel animate-rise-in rounded-sm p-3" style="--rise-delay: 120ms">
			<p class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
				<FluentShieldCheckmark20Filled class="size-3.5" /> Average coupon
			</p>
			<p class="mt-1 font-mono text-lg font-bold text-fg">{weightedRate.toFixed(1)}%</p>
			<p class="text-[11px] text-fg-faint">{data.riskRange.min}–{data.riskRange.max}% on offer</p>
		</div>
	</section>

	<!-- Primary market -->
	<section class="panel mt-3 rounded-sm p-4">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="section-title">Primary market</h2>
			<span class="text-xs text-fg-muted">
				{data.offerings.length} offering{data.offerings.length === 1 ? "" : "s"} open
			</span>
		</div>
		<p class="mt-1 mb-3 text-xs text-fg-muted">
			States borrow only when their president or economy minister opens an offering. The coupon is priced from that
			state's debt, treasury, wars and stability — risky borrowers pay more.
		</p>
		{#if form?.error}
			<p class="field-error mb-3">{form.error}</p>
		{/if}

		{#if data.offerings.length === 0}
			<EmptyState
				title="No offerings open"
				subtitle="No state's president or economy minister has opened a bond offering yet."
			/>
		{:else}
			<form
				method="POST"
				action="?/buy"
				use:enhance={() => {
					buying = true;
					return async ({ update, result }) => {
						await update();
						buying = false;
						toastResult(result);
					};
				}}
			>
				<div class="grid gap-2 sm:grid-cols-2">
					{#each data.offerings as offering, i (offering.id)}
						<label
							class="panel-muted group relative block cursor-pointer rounded-sm p-3 transition-colors has-[:checked]:border has-[:checked]:border-primary/45 has-[:checked]:bg-primary/8 hover:border-line/40"
						>
							<input type="radio" name="offeringId" value={offering.id} checked={i === 0} class="sr-only" />
							<div class="flex items-start justify-between gap-2">
								<div class="min-w-0">
									<p class="truncate text-sm font-semibold text-fg">{offering.stateName}</p>
									<p class="text-[11px] text-fg-muted">
										{offering.issuerName ? `handed out by ${offering.issuerName}` : "official offering"}
									</p>
								</div>
								<div class="text-right">
									<p class="font-mono text-lg font-bold text-primary-fg">{offering.risk.ratePercent}%</p>
									<Badge tone={gradeTone(offering.risk.grade)} size="xs">{offering.risk.grade}</Badge>
								</div>
							</div>
							<div class="mt-2 h-1 overflow-hidden rounded-full bg-line/20" aria-hidden="true">
								<div
									class="h-full rounded-full bg-primary/60"
									style="width: {Math.max(2, (offering.remaining / Math.max(1, offering.principal)) * 100)}%"
								></div>
							</div>
							<div class="mt-1 flex items-center justify-between font-mono text-[11px] text-fg-muted">
								<span>{money(offering.remaining)} left of {money(offering.principal)}</span>
								<span>risk {offering.risk.score}/100</span>
							</div>
							<details class="mt-2 text-[11px] text-fg-muted">
								<summary class="cursor-pointer select-none hover:text-fg">Why this rate?</summary>
								<ul class="mt-1.5 space-y-0.5">
									{#each offering.risk.components as component (component.key)}
										<li class="flex items-baseline justify-between gap-2">
											<span class="min-w-0 truncate">{component.label}</span>
											<span class="shrink-0 font-mono {component.points >= 0 ? 'text-hostile-fg' : 'text-positive-fg'}">
												{component.points >= 0 ? "+" : ""}{component.points}
											</span>
										</li>
									{/each}
								</ul>
							</details>
						</label>
					{/each}
				</div>

				<div class="mt-3 flex flex-wrap items-end gap-2">
					<label class="block min-w-40 flex-1">
						<span class="field-label">Principal</span>
						<input
							type="number"
							name="principal"
							class="field-control rounded-sm px-3 py-2.5 w-full"
							min={data.config.BOND_MIN_PRINCIPAL}
							step="100"
							value={data.config.BOND_MIN_PRINCIPAL}
							required
						/>
					</label>
					<Button type="submit" variant="primary" loading={buying} loadingText="Buying…">Buy bond</Button>
				</div>
				<p class="field-hint">
					Minimum {money(data.config.BOND_MIN_PRINCIPAL)} · {data.config.BOND_TERM_DAYS}-day term ·
					{data.config.COUPON_PERIOD_DAYS}-day coupons · principal repaid at maturity.
				</p>
			</form>
		{/if}
	</section>

	<!-- Certificates -->
	<section class="mt-4">
		<div class="mb-2 flex flex-wrap items-baseline justify-between gap-2 px-1">
			<h2 class="section-title">Your certificates ({data.bonds.length})</h2>
			{#if active.length > 0}
				<span class="font-mono text-[11px] text-fg-muted">
					≈ {money(expectedRemaining)} still to earn
				</span>
			{/if}
		</div>
		{#if !data.bonds.length}
			<EmptyState title="No bonds yet" subtitle="Buy a bond above to start earning coupons." />
		{:else}
			<ul class="space-y-2">
				{#each data.bonds as bond (bond.id)}
					{@const stateName = data.stateNames[bond.stateId]}
					{@const progress = maturityProgress(bond)}
					<li class="paper animate-soft-in relative overflow-hidden rounded-sm p-4">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div class="min-w-0">
								<p class="font-mono text-[10px] tracking-[0.2em] uppercase">
									State bond no. {String(bond.id).padStart(5, "0")}
								</p>
								<p class="mt-1 flex flex-wrap items-center gap-2 text-lg font-semibold">
									<a href="/state/{bond.stateId}" class="truncate hover:underline">
										{stateName ?? "Loan to the state"}
									</a>
									<Badge tone={statusTone[bond.status as keyof typeof statusTone] ?? "neutral"} size="xs">
										{bond.status}
									</Badge>
								</p>
								<p class="text-xs opacity-70">
									Issued {dtgDate(bond.purchasedAt)} · matures {dtgDate(bond.maturesAt)}
								</p>
							</div>
							<div class="text-right">
								<p class="font-mono text-xl font-bold">{money(bond.principal)}</p>
								<p class="font-mono text-xs">{bond.couponRatePercent}% annual coupon</p>
							</div>
						</div>

						<div class="mt-3">
							<div class="flex items-center justify-between font-mono text-[10px] uppercase opacity-60">
								<span>Term</span>
								<span>{Math.round(progress)}%</span>
							</div>
							<div class="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/15" aria-hidden="true">
								<div class="h-full rounded-full bg-ink/50" style="width: {progress}%"></div>
							</div>
						</div>

						<div class="mt-3 grid gap-2 border-t border-ink/20 pt-3 text-xs sm:grid-cols-4">
							<p>
								Interest earned
								<span class="block font-mono font-bold">{money(bond.earned)}</span>
							</p>
							<p>
								Next coupon
								<span class="block font-mono">{bond.nextCouponAt ? dtgDate(bond.nextCouponAt) : "—"}</span>
							</p>
							<p>
								Next amount
								<span class="block font-mono">{bond.nextCoupon ? money(bond.nextCoupon) : "—"}</span>
							</p>
							<div class="sm:text-right">
								{#if bond.status === "active"}
									<form
										method="POST"
										action="?/redeem"
										use:confirmSubmit={{
											title: "Cash in this bond?",
											body: "Early redemption returns the principal but forfeits future coupons."
										}}
									>
										<input type="hidden" name="bondId" value={bond.id} />
										<Button type="submit" variant="secondary" size="sm">Redeem early</Button>
									</form>
								{:else}
									<span class="font-mono tracking-wide uppercase">{bond.status}</span>
								{/if}
							</div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</PageContainer>

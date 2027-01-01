<!-- src/routes/(authenticated)/(dock)/bonds/+page.svelte -->
<!-- The treasury desk: your certificates as bearer sheets with coupon stubs,
     the portfolio on a blotter strip and the primary market as prospectuses. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button } from "#lib/component/ui/index.js";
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
	let certFilter = $state<"all" | "active" | "matured">("all");
	const visibleBonds = $derived(certFilter === "all" ? data.bonds : certFilter === "active" ? active : matured);
	const filterTabs = $derived([
		{ id: "all" as const, label: "All", count: data.bonds.length },
		{ id: "active" as const, label: "Active", count: active.length },
		{ id: "matured" as const, label: "Closed", count: matured.length }
	]);
	const nextCoupon = $derived(
		active
			.filter((b) => b.nextCouponAt)
			.sort((a, b) => dayMs(a.nextCouponAt!) - dayMs(b.nextCouponAt!))
			.at(0) ?? null
	);
	const couponRange = $derived.by(() => {
		if (!active.length) return "—";
		const rates = active.map((b) => b.couponRatePercent);
		const min = Math.min(...rates);
		const max = Math.max(...rates);
		return min === max ? `${min}%` : `${min}–${max}%`;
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

	/** The next three coupon stubs of an active certificate, dated forward from nextCouponAt. */
	function couponStubs(bond: (typeof data.bonds)[number]): { at: number; amount: number }[] {
		if (bond.status !== "active" || !bond.nextCouponAt) return [];
		const period = data.config.COUPON_PERIOD_DAYS * 86_400_000;
		const end = dayMs(bond.maturesAt);
		const stubs: { at: number; amount: number }[] = [];
		let at = dayMs(bond.nextCouponAt);
		for (let i = 0; i < 3 && at <= end; i++, at += period) stubs.push({ at, amount: bond.nextCoupon });
		return stubs;
	}

	const gradeInk = (grade: string) =>
		["AAA", "AA", "A"].includes(grade)
			? "text-positive-fg"
			: grade.startsWith("B")
				? "text-hostile-fg"
				: "text-primary-fg";
	const stampInk = (status: string) => {
		if (status === "active") return "var(--color-positive-bg)";
		if (status === "matured") return "var(--color-friendly-bg)";
		return "color-mix(in oklab, var(--color-ink) 55%, transparent)";
	};
	const certNo = (id: number) => String(id).padStart(5, "0");
</script>

<svelte:head>
	<title>State bonds · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="State bonds"
		kicker="Commerce · Treasury"
		subtitle="Lend to a treasury and earn a coupon every two weeks."
		documentTitle={false}
		icon={FluentReceiptMoney20Filled}
	>
		{#snippet actions()}
			<div class="panel-muted rounded-sm px-3 py-2 text-right">
				<p class="text-[10px] uppercase tracking-[0.2em] text-fg-muted">Treasury desk</p>
				<p class="data text-xs text-fg-soft">
					Wallet <span class="text-positive-fg">{money(data.walletBalance)}</span>
				</p>
			</div>
		{/snippet}
	</PageHeader>

	<!-- Blotter strip: the whole portfolio on one ruled line -->
	<section class="panel animate-rise-in overflow-hidden rounded-sm" aria-label="Bond portfolio">
		<div class="grid grid-cols-2 divide-x divide-y divide-line/10 sm:grid-cols-4 sm:divide-y-0">
			<div class="p-3">
				<p class="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-fg-faint">
					<FluentReceiptMoney20Filled class="size-3.5" /> Outstanding
				</p>
				<p class="data mt-1 text-lg font-bold leading-none text-fg">{money(data.invested)}</p>
				<p class="mt-1 text-[10px] text-fg-muted">{active.length} active certificate{active.length === 1 ? "" : "s"}</p>
			</div>
			<div class="p-3">
				<p class="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-fg-faint">
					<FluentArrowTrendingLines20Filled class="size-3.5" /> Interest earned
				</p>
				<p class="data mt-1 text-lg font-bold leading-none text-positive-fg">{money(data.interest)}</p>
				<p class="mt-1 text-[10px] text-fg-muted">{matured.length} finished</p>
			</div>
			<div class="p-3">
				<p class="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-fg-faint">
					<FluentCalendarClock20Filled class="size-3.5" /> Next coupon
				</p>
				<p class="data mt-1 text-lg font-bold leading-none text-fg">
					{nextCoupon?.nextCouponAt ? dtgDate(nextCoupon.nextCouponAt) : "—"}
				</p>
				<p class="mt-1 text-[10px] text-fg-muted">
					{nextCoupon ? `${money(nextCoupon.nextCoupon)} on ${money(nextCoupon.principal)}` : "no active bonds"}
				</p>
			</div>
			<div class="p-3">
				<p class="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-fg-faint">
					<FluentShieldCheckmark20Filled class="size-3.5" /> Coupon range
				</p>
				<p class="data mt-1 text-lg font-bold leading-none text-fg">{couponRange}</p>
				<p class="mt-1 text-[10px] text-fg-muted">{data.riskRange.min}–{data.riskRange.max}% on offer</p>
			</div>
		</div>
	</section>

	<div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
		<!-- Primary market: the prospectus rail (second column on wide screens) -->
		<div class="min-w-0 xl:order-2">
			<section class="panel rounded-sm p-4">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h2 class="section-title">Primary market</h2>
					<span class="data text-[10px] text-fg-muted">
						{data.offerings.length} OPEN
					</span>
				</div>
				<p class="mt-1 mb-3 text-[11px] text-fg-muted">
					Coupons are priced from the borrowing state's debt, treasury, wars and stability.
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
						<div class="grid gap-2">
							{#each data.offerings as offering, i (offering.id)}
								<label
									class="panel-muted group relative block cursor-pointer rounded-sm p-3 transition-colors has-[:checked]:border has-[:checked]:border-primary/45 has-[:checked]:bg-primary/8 hover:border-line/40"
								>
									<input type="radio" name="offeringId" value={offering.id} checked={i === 0} class="sr-only" />

									<!-- Prospectus head -->
									<div class="flex items-start justify-between gap-2">
										<div class="min-w-0">
											<p class="font-serif text-base font-semibold break-words text-fg">{offering.stateName}</p>
											<p class="text-[9px] uppercase tracking-wide text-fg-muted">
												{offering.issuerName ? `Issuer · ${offering.issuerName}` : "Official offering"}
											</p>
										</div>
										<span
											class="stamp shrink-0 text-[8px]"
											style="--stamp-tilt: -6deg; --color-stamp: var(--color-primary-fg); mix-blend-mode: normal"
										>
											Subscription open
										</span>
									</div>

									<!-- Headline terms -->
									<div class="mt-2 flex items-end justify-between gap-2 border-y border-dashed border-line/20 py-1.5">
										<div>
											<p class="text-[8px] uppercase tracking-[0.18em] text-fg-muted">Coupon p.a.</p>
											<p class="data text-xl font-bold leading-none text-primary-fg">
												{offering.risk.ratePercent}%
											</p>
										</div>
										<div class="text-right">
											<p class="text-[8px] uppercase tracking-[0.18em] text-fg-muted">Rating</p>
											<p class="font-serif text-2xl font-bold leading-none {gradeInk(offering.risk.grade)}">
												{offering.risk.grade}
											</p>
										</div>
									</div>

									<div class="mt-2 h-1 overflow-hidden rounded-full bg-line/20" aria-hidden="true">
										<div
											class="h-full rounded-full bg-primary/60"
											style="width: {Math.max(2, (offering.remaining / Math.max(1, offering.principal)) * 100)}%"
										></div>
									</div>
									<div class="mt-1 flex items-center justify-between font-mono text-[9px] text-fg-muted">
										<span>{money(offering.remaining)} / {money(offering.principal)}</span>
										<span>risk {offering.risk.score}/100</span>
									</div>
									<details class="mt-1.5 text-[10px] text-fg-muted">
										<summary class="cursor-pointer select-none hover:text-fg">Why this rate?</summary>
										<ul class="mt-1.5 space-y-0.5">
											{#each offering.risk.components as component (component.key)}
												<li class="flex items-baseline justify-between gap-2">
													<span class="min-w-0 truncate">{component.label}</span>
													<span
														class="shrink-0 font-mono {component.points >= 0 ? 'text-hostile-fg' : 'text-positive-fg'}"
													>
														{component.points >= 0 ? "+" : ""}{component.points}
													</span>
												</li>
											{/each}
										</ul>
									</details>
								</label>
							{/each}
						</div>

						<div class="mt-3 space-y-2">
							<label class="block">
								<span class="field-label">Principal</span>
								<input
									type="number"
									name="principal"
									class="field-control w-full min-h-10 rounded-sm px-3 py-2.5"
									min={data.config.BOND_MIN_PRINCIPAL}
									step="100"
									value={data.config.BOND_MIN_PRINCIPAL}
									required
								/>
							</label>
							<Button type="submit" variant="primary" block loading={buying} loadingText="Buying…">Buy bond</Button>
						</div>
						<p class="field-hint">
							Min {money(data.config.BOND_MIN_PRINCIPAL)} · {data.config.BOND_TERM_DAYS}-day term ·
							{data.config.COUPON_PERIOD_DAYS}-day coupons · principal at maturity.
						</p>
					</form>
				{/if}
			</section>
		</div>

		<!-- Certificates: the desk's main ledger (first column on wide screens) -->
		<section class="min-w-0 xl:order-1">
			<div class="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1">
				<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
					<h2 class="section-title">Your certificates ({data.bonds.length})</h2>
					{#if active.length > 0}
						<span class="font-mono text-[11px] text-fg-muted">≈ {money(expectedRemaining)} still to earn</span>
					{/if}
				</div>
				{#if data.bonds.length > 0}
					<div
						class="flex rounded-sm border border-line/15 bg-surface-2 p-0.5"
						role="group"
						aria-label="Filter certificates"
					>
						{#each filterTabs as tab (tab.id)}
							<button
								type="button"
								aria-pressed={certFilter === tab.id}
								class="tap-target press-spring rounded-xs px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase transition-colors {certFilter ===
								tab.id
									? 'bg-primary text-primary-content'
									: 'text-fg-muted hover:text-fg'}"
								onclick={() => (certFilter = tab.id)}
							>
								{tab.label} <span class="opacity-70">{tab.count}</span>
							</button>
						{/each}
					</div>
				{/if}
			</div>
			{#if !data.bonds.length}
				<EmptyState title="No bonds yet" subtitle="Buy a bond to start earning coupons." />
			{:else if !visibleBonds.length}
				<div class="panel-muted rounded-sm px-4 py-8 text-center">
					<p class="text-sm text-fg-muted">
						{certFilter === "active" ? "No active certificates." : "No closed certificates yet."}
					</p>
					<Button variant="secondary" size="sm" class="mt-3" onclick={() => (certFilter = "all")}>
						Show all certificates
					</Button>
				</div>
			{:else}
				<ul class="space-y-3">
					{#each visibleBonds as bond (bond.id)}
						{const stateName = $derived(data.stateNames[bond.stateId])}
						{const progress = $derived(maturityProgress(bond))}
						{const stubs = $derived(couponStubs(bond))}
						<li class="paper animate-soft-in relative overflow-hidden rounded-sm">
							<!-- Certificate frame -->
							<div class="m-2 border border-ink/30 p-4 pb-3">
								<div class="flex flex-wrap items-start justify-between gap-3">
									<div class="min-w-0">
										<p class="font-serif text-xl font-bold leading-none">State Bond</p>
										<p class="mt-1 font-mono text-[10px] uppercase tracking-[0.24em] opacity-70">
											Certificate no. {certNo(bond.id)}
										</p>
										<p class="mt-1.5 text-sm font-semibold">
											<a href="/state/{bond.stateId}" class="tap-target break-words hover:underline">
												{stateName ?? "Loan to the state"}
											</a>
										</p>
										<p class="text-[10px] uppercase tracking-wide opacity-60">Bearer certificate · payable to holder</p>
									</div>
									<div class="flex flex-col items-end gap-1.5">
										<span
											class="stamp animate-stamp"
											style="--stamp-tilt: -7deg; --color-stamp: {stampInk(bond.status)}"
										>
											{bond.status}
										</span>
										<div class="text-right">
											<p class="font-mono text-xl font-bold">{money(bond.principal)}</p>
											<p class="font-mono text-[10px] opacity-70">{bond.couponRatePercent}% annual coupon</p>
										</div>
									</div>
								</div>

								<!-- Coupon stub strip: perforated edge, next three coupons -->
								<div class="mt-3 flex items-stretch border-t border-dashed border-ink/35">
									{#if stubs.length}
										{#each stubs as stub, i (stub.at)}
											<div class="flex-1 border-r border-dashed border-ink/35 px-2 py-1.5 last:border-r-0">
												<p class="text-[8px] uppercase tracking-[0.16em] opacity-55">Coupon {i + 1}</p>
												<p class="font-mono text-xs font-bold">{money(stub.amount)}</p>
												<p class="font-mono text-[10px] opacity-70">{dtgDate(stub.at)}</p>
											</div>
										{/each}
									{:else}
										<div class="flex-1 px-2 py-1.5">
											<p class="text-[8px] uppercase tracking-[0.16em] opacity-55">Coupon stubs</p>
											<p class="font-mono text-xs">Settled · {money(bond.earned)} paid</p>
										</div>
									{/if}
								</div>

								<!-- Term progress -->
								<div class="mt-3">
									<div class="flex items-center justify-between font-mono text-[10px] uppercase opacity-60">
										<span>Term · issued {dtgDate(bond.purchasedAt)}</span>
										<span>{Math.round(progress)}% · matures {dtgDate(bond.maturesAt)}</span>
									</div>
									<div class="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/15" aria-hidden="true">
										<div class="h-full rounded-full bg-ink/50" style="width: {progress}%"></div>
									</div>
								</div>

								<!-- Registrar line -->
								<div class="mt-4 flex items-end justify-between gap-3">
									<div class="min-w-0 flex-1 border-t border-ink/50 pt-1">
										<p class="font-serif text-[11px] italic opacity-70">Treasury Registrar</p>
									</div>
									<div class="shrink-0 text-right font-mono text-[10px] opacity-60">
										<p>Interest earned</p>
										<p class="font-bold">{money(bond.earned)}</p>
									</div>
								</div>

								<div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink/20 pt-2">
									<p class="font-mono text-[10px] uppercase tracking-wide opacity-60">
										{#if bond.status === "active"}Redeemable early at face value · future coupons forfeited
										{:else}Certificate closed{/if}
									</p>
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
										<span class="font-mono text-[10px] tracking-wide uppercase opacity-70">{bond.status}</span>
									{/if}
								</div>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>
</PageContainer>

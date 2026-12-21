<!-- src/routes/(authenticated)/(dock)/transactions/+page.svelte -->
<!-- The wallet as a bank statement: masthead, entries with debit/credit and
     running balance, then the totals footer. -->
<script lang="ts">
	import type { PageData } from "./$types";
	import FluentArrowTrendingLines20Filled from "~icons/fluent/arrow-trending-lines-20-filled";
	import FluentChevronLeft20Filled from "~icons/fluent/chevron-left-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentFilterDismiss20Filled from "~icons/fluent/filter-dismiss-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button, buttonClass } from "#lib/component/ui/index.js";
	import { dtgDate, dtgDayKey, dtgTime } from "#lib/utils/dtg.js";

	let { data }: { data: PageData } = $props();

	let activeFilter = $state<string | null>(null);

	let incomeCategories = $derived(
		data.analytics.categoryBreakdown.filter((cat) => cat.income > 0).sort((a, b) => b.income - a.income)
	);

	let expenseCategories = $derived(
		data.analytics.categoryBreakdown.filter((cat) => cat.expenses > 0).sort((a, b) => b.expenses - a.expenses)
	);

	function toggleFilter(type: string) {
		activeFilter = activeFilter === type ? null : type;
	}

	function formatCurrency(amount: number): string {
		return new Intl.NumberFormat("en-US", {
			style: "currency",
			currency: "USD",
			minimumFractionDigits: 2
		}).format(amount);
	}

	function formatTime(date: Date | string): string {
		return dtgTime(date);
	}

	const typeLabels: Record<string, string> = {
		market_purchase: "Market Purchase",
		market_sale: "Market Sale",
		gift_code_redemption: "Gift Code",
		factory_wage: "Factory Wage",
		company_deposit: "Company Deposit",
		company_withdrawal: "Company Withdrawal",
		visa_purchase: "Visa Purchase",
		factory_edit: "Factory Edit",
		company_edit: "Company Edit",
		newspaper_edit: "Newspaper Edit",
		settings_name_change: "Name Change",
		settings_logo_change: "Logo Change",
		tax_payment: "Tax Payment",
		state_resource_purchase: "State Purchase",
		state_resource_sale: "State Sale",
		state_construction: "State Construction",
		premium_purchase: "Premium",
		share_purchase: "Share Purchase",
		share_sale: "Share Sale",
		dividend_payout: "Dividend",
		recon_mission: "Recon Mission"
	};

	function getDayKey(date: Date | string): string {
		return dtgDayKey(date);
	}

	function formatDayHeader(dayKey: string): string {
		const today = getDayKey(new Date());
		const yesterday = getDayKey(new Date(Date.now() - 86_400_000));
		if (dayKey === today) return "Today";
		if (dayKey === yesterday) return "Yesterday";
		return dtgDate(dayKey + "T12:00:00Z");
	}

	let filteredTransactions = $derived(
		activeFilter ? data.transactions.filter((tx) => tx.type === activeFilter) : data.transactions
	);

	let groupedTransactions = $derived.by(() => {
		const groups: { day: string; label: string; transactions: typeof data.transactions }[] = [];
		let currentDay = "";
		for (const tx of filteredTransactions) {
			const day = getDayKey(tx.createdAt);
			if (day !== currentDay) {
				currentDay = day;
				groups.push({ day, label: formatDayHeader(day), transactions: [] });
			}
			groups[groups.length - 1].transactions.push(tx);
		}
		return groups;
	});

	// The statement runs newest first, so the page's oldest entry carries the
	// opening balance and its newest entry is the closing balance.
	const openingBalance = $derived.by(() => {
		const oldest = filteredTransactions.at(-1);
		return oldest ? oldest.balanceAfter - oldest.amount : data.analytics.currentBalance;
	});
	const closingBalance = $derived(filteredTransactions[0]?.balanceAfter ?? data.analytics.currentBalance);
	const pageCredits = $derived(
		filteredTransactions.filter((tx) => tx.amount > 0).reduce((sum, tx) => sum + tx.amount, 0)
	);
	const pageDebits = $derived(
		filteredTransactions.filter((tx) => tx.amount < 0).reduce((sum, tx) => sum + Math.abs(tx.amount), 0)
	);

	const accountNo = $derived(String(data.account?.id ?? "unknown").toUpperCase());
	const accountNoShort = $derived(accountNo.length > 10 ? accountNo.slice(-10) : accountNo);
	const holderName = $derived(data.profile?.name ?? "Account holder");
	const periodEnd = $derived(new Date());
	const periodStart = $derived(new Date(periodEnd.getTime() - 30 * 86_400_000));
</script>

<PageContainer maxWidth="4xl">
	<PageHeader title="Statement of Account" icon={FluentArrowTrendingLines20Filled} />

	<!-- Statement: the entries as a printed bank statement. -->
	<section class="paper statement rounded-sm p-4 sm:p-5">
		<!-- Masthead -->
		<header class="flex flex-wrap items-start justify-between gap-3 border-b-2 border-ink/70 pb-3">
			<div class="min-w-0">
				<p class="font-serif text-2xl font-bold leading-none">Statement of Account</p>
				<p class="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] opacity-60">
					PsyOps Treasury · Current Account
				</p>
			</div>
			<div class="font-mono text-[10px] uppercase leading-relaxed tracking-wide opacity-80">
				<p class="opacity-60">Statement period</p>
				<p class="font-bold">{dtgDate(periodStart)} – {dtgDate(periodEnd)}</p>
				<p class="opacity-60">
					Page {data.pagination.currentPage} of {Math.max(1, data.pagination.totalPages)}
				</p>
			</div>
		</header>

		<dl class="mt-3 grid gap-x-4 gap-y-2 text-[11px] sm:grid-cols-3">
			<div class="min-w-0">
				<dt class="uppercase tracking-wide opacity-55">Account holder</dt>
				<dd class="mt-0.5">
					<UserLink id={data.account?.id} name={holderName} size="xs" />
				</dd>
			</div>
			<div class="min-w-0">
				<dt class="uppercase tracking-wide opacity-55">Account no.</dt>
				<dd class="data mt-0.5 truncate font-bold" title={accountNo}>ACCT {accountNoShort}</dd>
			</div>
			<div class="min-w-0">
				<dt class="uppercase tracking-wide opacity-55">Statement date</dt>
				<dd class="data mt-0.5 font-bold">{dtgDate(periodEnd)}</dd>
			</div>
		</dl>

		<!-- Balance brought forward -->
		<div class="mt-4 flex items-baseline justify-between gap-3 border-y border-ink/25 py-1.5 font-mono text-xs">
			<span class="uppercase tracking-wide opacity-60">Balance brought forward</span>
			<span class="font-bold tabular-nums">{formatCurrency(openingBalance)}</span>
		</div>

		{#if groupedTransactions.length === 0}
			<div class="py-10 text-center">
				<p class="font-mono text-sm opacity-60">— no entries —</p>
				{#if activeFilter}
					<Button type="button" variant="secondary" size="sm" class="mt-3" onclick={() => (activeFilter = null)}>
						Clear filter
					</Button>
				{/if}
			</div>
		{:else}
			<!-- Column heads (wider screens) -->
			<div
				class="hidden sm:grid grid-cols-[3.5rem_1fr_7.5rem_7.5rem] gap-3 border-b border-ink/25 px-1 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] opacity-55"
			>
				<span>Time</span>
				<span>Particulars</span>
				<span class="text-right">Amount</span>
				<span class="text-right">Balance</span>
			</div>
			{#each groupedTransactions as group (group.day)}
				<div
					class="flex items-baseline justify-between gap-2 border-b border-ink/30 px-1 pb-1 pt-3 font-serif text-sm font-bold"
				>
					<span>{group.label}</span>
					<span class="font-mono text-[9px] font-normal uppercase tracking-[0.16em] opacity-50">
						{group.transactions.length} entr{group.transactions.length === 1 ? "y" : "ies"}
					</span>
				</div>
				{#each group.transactions as tx (tx.id)}
					<div
						class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 border-b border-ink/10 px-1 py-2 items-center transition-colors hover:bg-ink/5 sm:grid-cols-[3.5rem_1fr_7.5rem_7.5rem]"
					>
						<span class="data hidden text-[10px] opacity-55 sm:block">{formatTime(tx.createdAt)}</span>
						<div class="min-w-0">
							<p class="truncate text-sm">{typeLabels[tx.type] || tx.type}</p>
							<div class="flex min-w-0 items-center gap-1.5 text-[11px] opacity-65">
								<span class="data shrink-0 sm:hidden">{formatTime(tx.createdAt)}</span>
								{#if tx.relatedUser && tx.entity.href?.startsWith("/user/")}
									<UserLink id={tx.relatedUser.id} name={tx.relatedUser.name} avatar={tx.entity.avatarUrl} size="xs" />
								{:else if tx.entity.name}
									{#if tx.entity.href}
										<a href={tx.entity.href} class="truncate transition-colors hover:underline">
											{tx.entity.name}
										</a>
									{:else}
										<span class="truncate">{tx.entity.name}</span>
									{/if}
								{/if}
							</div>
						</div>
						<p class="data text-right text-sm font-bold whitespace-nowrap {tx.isIncome ? 'credit' : 'debit'}">
							{tx.isIncome ? "+" : ""}{formatCurrency(tx.amount)}
						</p>
						<p
							class="data col-span-2 -mt-0.5 text-right text-[10px] opacity-60 whitespace-nowrap sm:col-span-1 sm:mt-0"
						>
							{formatCurrency(tx.balanceAfter)}
						</p>
					</div>
				{/each}
			{/each}
		{/if}

		<!-- Totals, closed with a double rule -->
		<footer class="mt-4 flex justify-end">
			<div class="w-full max-w-sm space-y-1 font-mono text-xs">
				<div class="flex justify-between gap-4">
					<span class="opacity-60">Opening balance</span>
					<span class="tabular-nums">{formatCurrency(openingBalance)}</span>
				</div>
				<div class="flex justify-between gap-4">
					<span class="opacity-60">Credits</span>
					<span class="credit tabular-nums">+{formatCurrency(pageCredits)}</span>
				</div>
				<div class="flex justify-between gap-4">
					<span class="opacity-60">Debits</span>
					<span class="debit tabular-nums">-{formatCurrency(pageDebits)}</span>
				</div>
				<div class="flex justify-between gap-4 border-t border-ink/35 pt-1">
					<span class="opacity-60">Net movement</span>
					<span class="tabular-nums">{formatCurrency(pageCredits - pageDebits)}</span>
				</div>
				<div class="flex justify-between gap-4 border-t-[3px] border-double border-ink/70 pt-1 text-sm">
					<span class="uppercase tracking-wide">Closing balance</span>
					<span class="font-bold tabular-nums">{formatCurrency(closingBalance)}</span>
				</div>
			</div>
		</footer>
	</section>

	<!-- Activity by category: the statement's index, and the filter -->
	{#if incomeCategories.length > 0 || expenseCategories.length > 0}
		<section class="panel rounded-sm overflow-hidden">
			<div
				class="flex items-center gap-2 border-b border-line/15 bg-surface-0/50 px-4 py-2 text-[10px] uppercase tracking-[0.25em] text-fg-muted"
			>
				<span>Activity by category</span>
				<span class="ml-auto font-mono normal-case tracking-normal">Last 30 days</span>
			</div>
			<div class="grid sm:grid-cols-2 sm:divide-x divide-line/10">
				{#each [{ cats: incomeCategories, income: true }, { cats: expenseCategories, income: false }] as col}
					{#if col.cats.length > 0}
						<ul class="px-3 py-2 space-y-0.5">
							{#each col.cats as cat (cat.type)}
								<li>
									<button
										type="button"
										onclick={() => toggleFilter(cat.type)}
										aria-pressed={activeFilter === cat.type}
										class="tap-target flex items-center justify-between gap-3 w-full py-1.5 px-2 rounded-sm text-xs transition-colors {activeFilter ===
										cat.type
											? col.income
												? 'bg-positive-bg/18'
												: 'bg-red-600/10'
											: 'hover:bg-surface-9'}"
									>
										<span class={activeFilter === cat.type ? "text-fg font-semibold" : "text-fg-muted"}>
											{typeLabels[cat.type] || cat.type}
										</span>
										<span class="font-mono {col.income ? 'text-positive-fg' : 'text-red-300'}">
											{col.income ? "+" : "-"}{formatCurrency(col.income ? cat.income : cat.expenses)}
										</span>
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				{/each}
			</div>
		</section>
	{/if}

	<!-- Entry register controls -->
	<div class="flex items-center justify-between gap-2 px-1">
		<h2 class="section-title">Entries</h2>
		<div class="flex items-center gap-2">
			{#if activeFilter}
				<Button
					type="button"
					variant="ghost"
					size="xs"
					icon={FluentFilterDismiss20Filled}
					onclick={() => (activeFilter = null)}
				>
					{typeLabels[activeFilter] || activeFilter}
				</Button>
			{/if}
			<span class="font-mono text-xs text-fg-muted">{filteredTransactions.length}/{data.pagination.totalCount}</span>
		</div>
	</div>

	<!-- Pagination -->
	{#if data.pagination.totalPages > 1}
		<nav class="flex items-center justify-center gap-2 pt-2 pb-4">
			{#if data.pagination.hasPreviousPage}
				<Button
					href="?page={data.pagination.currentPage - 1}"
					variant="secondary"
					size="sm"
					icon={FluentChevronLeft20Filled}
				>
					Prev
				</Button>
			{:else}
				<Button variant="subtle" size="sm" icon={FluentChevronLeft20Filled} disabled>Prev</Button>
			{/if}

			<div class="flex items-center gap-1">
				{#each Array.from({ length: data.pagination.totalPages }, (_, i) => i + 1) as pageNum}
					{#if pageNum === data.pagination.currentPage}
						<span class={buttonClass({ variant: "soft-amber", size: "sm", class: "min-w-[2.5rem] font-mono" })}>
							{pageNum}
						</span>
					{:else if Math.abs(pageNum - data.pagination.currentPage) <= 2 || pageNum === 1 || pageNum === data.pagination.totalPages}
						<Button href="?page={pageNum}" variant="subtle" size="sm" class="min-w-[2.5rem] font-mono">
							{pageNum}
						</Button>
					{:else if Math.abs(pageNum - data.pagination.currentPage) === 3}
						<span class="text-fg-muted/60 px-1">…</span>
					{/if}
				{/each}
			</div>

			{#if data.pagination.hasNextPage}
				<Button
					href="?page={data.pagination.currentPage + 1}"
					variant="secondary"
					size="sm"
					iconRight={FluentChevronRight20Filled}
				>
					Next
				</Button>
			{:else}
				<Button variant="subtle" size="sm" iconRight={FluentChevronRight20Filled} disabled>Next</Button>
			{/if}
		</nav>
	{/if}
</PageContainer>

<style>
	/* Printed statement: credits and debits stay legible as ink on paper,
	   not as the console's saturated signal colours. */
	.statement .credit {
		color: color-mix(in oklab, var(--color-positive) 62%, var(--color-ink));
	}
	.statement .debit {
		color: color-mix(in oklab, var(--color-hostile) 68%, var(--color-ink));
	}
</style>

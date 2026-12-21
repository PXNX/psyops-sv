<!-- src/routes/(authenticated)/(dock)/market/+page.svelte -->
<!-- The market: the biggest movers on a large chart, then every commodity
     with its last price, 24h move and a week sparkline. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import FluentArrowTrending20Filled from "~icons/fluent/arrow-trending-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import ResourceIcon from "#lib/component/ResourceIcon.svelte";
	import { Button, buttonClass } from "#lib/component/ui/index.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import PriceChart from "./PriceChart.svelte";
	import Sparkline from "./Sparkline.svelte";
	import { DAY, HOUR, money, type SeriesPoint } from "./series";
	import { dtgDate, dtgShortDate, dtgTime } from "#lib/utils/dtg.js";
	import { goodLabel } from "#lib/config/index.js";
	import { countUp } from "#lib/utils/count-up.js";

	let { data, form } = $props();
	let buyingStock = $state<number | null>(null);
	let listingStock = $state<number | null>(null);

	const stockEnhance = (kind: "buy" | "list", companyId: number) => {
		if (kind === "buy") buyingStock = companyId;
		else listingStock = companyId;
		return async ({
			update,
			result
		}: {
			update: () => Promise<void>;
			result: { type: string; data?: unknown; error?: unknown };
		}) => {
			await update();
			buyingStock = null;
			listingStock = null;
			toastResult(result);
		};
	};

	const all = $derived(data.groups.flatMap((g) => g.quotes));

	// Ticker tape: every quoted line with a price, name and move.
	const tape = $derived(
		all
			.map((q) => ({
				key: q.name,
				name: goodLabel(q.label ?? q.name),
				price: q.ask ?? q.last,
				change: q.change24h ?? q.change7d,
				href: q.href ?? `/market/${q.name}`
			}))
			.filter((t) => t.price !== null)
			.slice(0, 28)
	);

	// Ranked by the size of the 24h move; items that only moved over the week follow.
	const movers = $derived(
		all
			.filter((q) => q.week.length > 0)
			.sort((a, b) => {
				const score = (q: (typeof all)[number]) =>
					q.change24h !== null ? 1000 + Math.abs(q.change24h) : Math.abs(q.change7d ?? 0);
				return score(b) - score(a);
			})
			.slice(0, 4)
	);

	let picked = $state<string | null>(null);
	const hero = $derived(movers.find((m) => m.name === picked) ?? movers[0] ?? null);
	let hover = $state<SeriesPoint | null>(null);
	const heroPrice = $derived(hover?.price ?? hero?.ask ?? hero?.last ?? null);

	const now = $derived(data.now);
	// Zoom to the traded part of the week so a young market isn't a dot at the edge.
	const heroStart = $derived(
		hero?.week.length ? Math.min(Math.max(now - 7 * DAY, hero.week[0].t), now - 6 * HOUR) : now - 7 * DAY
	);
	const weekTime = (t: number) => `${dtgShortDate(t)} ${dtgTime(t)}`;
	const weekAxis = $derived((t: number) => (now - heroStart < 2 * DAY ? dtgTime(t) : dtgShortDate(t)));
</script>

<PageContainer maxWidth="6xl">
	<PageHeader title="Market">
		{#snippet actions()}
			<div class="flex flex-wrap justify-end gap-2">
				<div class="panel-muted rounded-sm px-3 py-2 text-right">
					<p class="text-[10px] text-fg-muted uppercase tracking-wide">Cash</p>
					<p class="text-sm sm:text-base font-bold text-fg font-mono">
						$<span use:countUp={{ value: data.wallet.balance, format: (n) => Math.round(n).toLocaleString() }}>
							{data.wallet.balance.toLocaleString()}
						</span>
					</p>
				</div>
				<div class="panel-muted rounded-sm px-3 py-2 text-right">
					<p class="flex items-center justify-end gap-1.5 text-[10px] text-fg-muted uppercase tracking-wide">
						<span class="size-1.5 rounded-full bg-positive" aria-hidden="true"></span> Exchange open
					</p>
					<p class="data mt-0.5 text-xs font-bold text-fg-soft">Last update {dtgTime(data.now)}Z</p>
					<p class="data text-[9px] uppercase tracking-wide text-fg-faint">{dtgDate(data.now)}</p>
				</div>
			</div>
		{/snippet}
	</PageHeader>

	<!-- Ticker tape: the board's last prices, running under the masthead. -->
	{#if tape.length}
		<div class="ticker overflow-hidden border-y border-line/15 bg-surface-0/50" aria-label="Market ticker">
			<div class="ticker-track flex w-max items-center gap-5 py-1.5 pr-5">
				{#each [tape, tape] as copy, copyIndex (copyIndex)}
					<div
						class="flex items-center gap-5 {copyIndex === 1 ? 'ticker-dup' : ''}"
						aria-hidden={copyIndex === 1 ? "true" : undefined}
					>
						{#each copy as t (t.key)}
							<a
								href={t.href}
								class="ticker-item group flex shrink-0 items-baseline gap-2 font-mono text-[11px] tabular-nums"
								tabindex={copyIndex === 1 ? -1 : undefined}
							>
								<span class="text-[10px] uppercase tracking-wide text-fg-muted group-hover:text-fg">{t.name}</span>
								<span class="font-bold text-fg">{money(t.price ?? 0)}</span>
								{#if t.change !== null}
									<span class={t.change >= 0 ? "text-positive" : "text-hostile"}>
										{t.change >= 0 ? "▲" : "▼"}{Math.abs(t.change).toFixed(1)}%
									</span>
								{/if}
							</a>
						{/each}
					</div>
				{/each}
			</div>
		</div>
	{/if}

	{#if hero}
		<section class="panel rounded-sm overflow-hidden">
			<div class="px-4 pt-4 sm:px-5 sm:pt-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
				<a href={hero.href ?? `/market/${hero.name}`} class="group flex items-center gap-3 min-w-0">
					<span class="size-12 shrink-0 flex items-center justify-center rounded-sm panel-muted">
						{#if hero.kind === "stock"}<span class="text-2xl">📈</span>{:else}<ResourceIcon
								name={hero.name}
								class="size-7"
							/>{/if}
					</span>
					<span class="min-w-0">
						<span
							class="block font-sans text-lg sm:text-xl font-semibold capitalize text-fg group-hover:text-primary-fg transition-colors truncate"
						>
							{goodLabel(hero.label ?? hero.name)}
						</span>
						<span class="flex items-center gap-2">
							{#key heroPrice}
								<span class="animate-tick font-mono text-lg font-bold tabular-nums text-fg">
									{heroPrice !== null ? money(heroPrice) : "—"}
								</span>
							{/key}
							{#if hover}
								<span class="font-mono text-xs text-fg-muted">{weekTime(hover.t)}</span>
							{/if}
						</span>
					</span>
				</a>
				{#if movers.length > 1}
					<div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Movers">
						{#each movers as m (m.name)}
							{const on = $derived(m.name === hero.name)}
							{const pct = $derived(m.change24h ?? m.change7d)}
							<button
								type="button"
								role="tab"
								aria-selected={on}
								class={buttonClass({
									variant: on ? "soft-amber" : "subtle",
									size: "sm",
									class: "gap-1.5"
								})}
								onclick={() => {
									picked = m.name;
									hover = null;
								}}
							>
								{#if m.kind === "stock"}<span class="text-sm">📈</span>{:else}<ResourceIcon
										name={m.name}
										class="size-4"
									/>{/if}
								<span>{goodLabel(m.label ?? m.name)}</span>
								{#if pct !== null}
									<span class="font-mono tabular-nums {pct >= 0 ? 'text-positive' : 'text-hostile'}">
										{pct >= 0 ? "+" : ""}{pct.toFixed(1)}%
									</span>
								{/if}
							</button>
						{/each}
					</div>
				{/if}
			</div>
			<div class="mt-2 px-1 sm:px-2 pb-2">
				{#key hero.name}
					<div class="animate-rise-in">
						<PriceChart
							points={hero.week}
							start={heroStart}
							end={now}
							height={220}
							formatTime={hover ? weekTime : weekAxis}
							bind:active={hover}
						/>
					</div>
				{/key}
			</div>
		</section>
	{/if}

	<div class="grid gap-x-5 gap-y-6 lg:grid-cols-2 items-start">
		{#each data.groups as group}
			<section class="min-w-0">
				<!-- Exchange rule: group name over a double rule, column heads at the right -->
				<div class="mb-1 flex items-baseline justify-between gap-2 border-b-2 border-double border-line/25 px-1 pb-1">
					<h2 class="text-[10px] font-bold uppercase tracking-[0.2em] text-fg-muted">{group.title}</h2>
					<span class="data text-[9px] uppercase tracking-[0.18em] text-fg-faint">Last · Chg</span>
				</div>
				<ul class="panel divide-y divide-line/10 rounded-sm px-2 py-0.5">
					{#each group.quotes as q, i (q.name)}
						{const price = $derived(q.ask ?? q.last)}
						<li class="animate-rise-in" style="--rise-delay: {i * 35}ms">
							<a
								href={q.href ?? `/market/${q.name}`}
								class="group press-spring flex items-baseline gap-2 py-1.5"
								style="--press-scale: 0.995"
							>
								<span
									class="size-6 shrink-0 self-center flex items-center justify-center rounded-sm border border-line/10 bg-surface-3 transition-colors group-hover:border-primary/45"
								>
									{#if q.kind === "stock"}<span class="text-sm">📈</span>{:else}<ResourceIcon
											name={q.name}
											class="size-4"
										/>{/if}
								</span>
								<span class="min-w-0">
									<span
										class="block truncate text-sm font-medium capitalize text-fg transition-colors group-hover:text-primary-fg"
									>
										{goodLabel(q.label ?? q.name)}
									</span>
									<span class="block text-[10px] text-fg-faint">
										{#if q.held}<span class="data text-fg-soft">{q.held.toLocaleString()}</span> held{/if}
										{#if q.held && q.unitsOnOffer}·{/if}
										{#if q.unitsOnOffer}<span class="data">{q.unitsOnOffer.toLocaleString()}</span> offered{/if}
										{#if !q.held && !q.unitsOnOffer}No asks{/if}
									</span>
								</span>
								<!-- Dot leader runs to the fixed price column -->
								<span class="mb-1 min-w-4 flex-1 self-end border-b border-dotted border-line/25" aria-hidden="true"
								></span>
								<Sparkline prices={q.week.map((p) => p.price)} class="h-6 w-14 self-center shrink-0" />
								<span class="w-20 shrink-0 text-right">
									{#if price !== null}
										<span class="block font-mono text-sm font-bold tabular-nums text-fg">{money(price)}</span>
										{#if q.change24h !== null}
											<span
												class="block font-mono text-[10px] tabular-nums {q.change24h >= 0
													? 'text-positive'
													: 'text-hostile'}"
											>
												{q.change24h >= 0 ? "▲" : "▼"}
												{Math.abs(q.change24h).toFixed(1)}%
											</span>
										{:else if q.ask !== null}
											<span class="block text-[9px] uppercase tracking-wide text-fg-muted">ask</span>
										{/if}
									{:else}
										<span class="text-xs text-fg-muted">—</span>
									{/if}
								</span>
							</a>
						</li>
					{:else}
						<li>
							<EmptyState
								icon={FluentArrowTrending20Filled}
								title="Nothing trading in this group yet"
								subtitle="Quotes show up here once something in it is on the market."
							/>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>

	<!-- Earnings pulse: the fortnightly reports that move the quotes above. -->
	{#if data.earnings.length}
		<section class="panel rounded-sm p-4">
			<h2 class="section-title mb-3">Earnings pulse</h2>
			<ul class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
				{#each data.earnings as report (report.id)}
					<li class="panel-muted rounded-sm p-3 min-w-0">
						<a
							href="/company/{report.companyId}"
							class="block truncate text-sm font-semibold text-fg hover:text-primary-fg"
						>
							{report.companyName}
						</a>
						<p class="font-mono text-[10px] text-fg-muted">{dtgDate(report.periodEnd)}</p>
						<p class="mt-2 font-mono text-sm font-bold {report.profit >= 0 ? 'text-positive-fg' : 'text-hostile-fg'}">
							{report.profit >= 0 ? "+" : ""}{money(report.profit)}
						</p>
						<p class="text-[11px] text-fg-muted">dividends {money(report.dividendsPaid)}</p>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<!-- Stocks: shares of public companies, bought and sold from the order book. -->
	<section class="panel rounded-sm p-4 mt-4">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="section-title">Stocks</h2>
			<a href="/company" class="text-xs text-fg-muted hover:text-primary-fg">Browse companies →</a>
		</div>
		<p class="mt-1 text-xs text-fg-muted">
			Public company shares trade here. Buy the cheapest open offer or post your own; a company's shares only trade 72
			hours after its IPO.
		</p>
		{#if form?.error}
			<p class="field-error mt-2">{form.error}</p>
		{/if}
		{#if data.stocks.length === 0}
			<p class="mt-3 text-sm text-fg-muted">No public companies yet — shares appear here once one files for an IPO.</p>
		{:else}
			<div class="mt-3 overflow-x-auto rounded-sm">
				<table class="w-full min-w-[36rem] text-sm">
					<thead class="text-left text-[10px] uppercase tracking-wide text-fg-muted">
						<tr>
							<th class="sticky left-0 z-10 bg-surface-1 py-1.5 pr-3 font-medium">Company</th>
							<th class="py-1.5 pr-3 text-right font-medium">Quote</th>
							<th class="py-1.5 pr-3 text-right font-medium">Best ask</th>
							<th class="py-1.5 pr-3 text-right font-medium">On offer</th>
							<th class="py-1.5 pr-3 text-right font-medium">Yours</th>
							<th class="py-1.5 font-medium text-right">Trade</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line/15">
						{#each data.stocks as stock (stock.companyId)}
							<tr>
								<td class="sticky left-0 z-10 bg-surface-1 py-2 pr-3">
									<a href="/company/{stock.companyId}" class="font-semibold text-fg hover:text-primary-fg">
										{stock.name}
									</a>
								</td>
								<td class="py-2 pr-3 text-right font-mono text-xs">{money(stock.price)}</td>
								<td class="py-2 pr-3 text-right font-mono text-xs text-fg-muted">
									{stock.ask === null ? "—" : money(stock.ask)}
								</td>
								<td class="py-2 pr-3 text-right font-mono text-xs">
									<span use:countUp={{ value: stock.unitsOnOffer, format: (n) => Math.round(n).toLocaleString() }}>
										{stock.unitsOnOffer.toLocaleString()}
									</span>
								</td>
								<td class="py-2 pr-3 text-right font-mono text-xs text-primary-fg">
									<span use:countUp={{ value: stock.held, format: (n) => Math.round(n).toLocaleString() }}>
										{stock.held.toLocaleString()}
									</span>
								</td>
								<td class="py-2 text-right">
									<div class="flex flex-wrap items-center justify-end gap-1.5">
										{#if stock.embargoReason}
											<span
												class="text-[10px] font-semibold uppercase tracking-wide text-hostile-fg"
												title={stock.embargoReason}
											>
												Embargoed
											</span>
										{/if}
										{#if stock.bestAskId !== null}
											<form method="POST" action="?/buyStock" use:enhance={() => stockEnhance("buy", stock.companyId)}>
												<input type="hidden" name="listingId" value={stock.bestAskId} />
												<input
													type="number"
													name="quantity"
													min="1"
													max={stock.unitsOnOffer}
													value="1"
													aria-label="Shares to buy"
													class="field-control w-16 rounded-sm px-1.5 py-1 text-xs font-mono"
													disabled={!!stock.embargoReason}
												/>
												<Button
													type="submit"
													size="xs"
													variant="primary"
													loading={buyingStock === stock.companyId}
													disabled={!!stock.embargoReason}
													title={stock.embargoReason ?? undefined}
												>
													Buy
												</Button>
											</form>
										{/if}
										{#if stock.held > 0}
											<form
												method="POST"
												action="?/listStock"
												use:enhance={() => stockEnhance("list", stock.companyId)}
											>
												<input type="hidden" name="companyId" value={stock.companyId} />
												<input
													type="number"
													name="quantity"
													min="1"
													max={stock.held}
													value="1"
													aria-label="Shares to sell"
													class="field-control w-16 rounded-sm px-1.5 py-1 text-xs font-mono"
												/>
												<input
													type="number"
													name="pricePerUnit"
													min="1"
													value={stock.ask ?? stock.price}
													aria-label="Price per share"
													class="field-control w-20 rounded-sm px-1.5 py-1 text-xs font-mono"
												/>
												<Button type="submit" size="xs" variant="secondary" loading={listingStock === stock.companyId}>
													Sell
												</Button>
											</form>
										{/if}
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</PageContainer>

<style>
	/* Ticker tape: two identical runs, sliding by half the track for a seamless loop. */
	.ticker-track {
		animation: ticker-run 52s linear infinite;
	}
	.ticker:hover .ticker-track,
	.ticker:focus-within .ticker-track {
		animation-play-state: paused;
	}
	@keyframes ticker-run {
		to {
			transform: translateX(-50%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ticker {
			overflow-x: auto;
		}
		.ticker-track {
			animation: none;
		}
		.ticker-dup {
			display: none;
		}
	}
</style>

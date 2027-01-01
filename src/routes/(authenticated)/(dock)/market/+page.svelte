<!-- src/routes/(authenticated)/(dock)/market/+page.svelte -->
<!-- The exchange floor: a ticker tape, one continuous quote board as the main
     table, the featured instrument's chart, listed company instruments and the
     movers / earnings side boards. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import FluentArrowTrending20Filled from "~icons/fluent/arrow-trending-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import ResourceIcon from "#lib/component/ResourceIcon.svelte";
	import { Button } from "#lib/component/ui/index.js";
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
			.slice(0, 5)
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

	const listedCount = $derived(all.filter((q) => (q.ask ?? q.last) !== null).length);
	const holdingsCount = $derived(all.filter((q) => q.held > 0).length);

	// One shared column grid keeps the board's headers and every row in line.
	const boardGrid =
		"grid grid-cols-[minmax(0,1fr)_4.5rem_4rem] items-center gap-x-2 sm:grid-cols-[minmax(0,1fr)_4rem_5rem_4.5rem_4rem]";

	const pctTone = (pct: number | null) =>
		pct === null ? "text-fg-faint" : pct >= 0 ? "text-positive" : "text-hostile";
	const pctArrow = (pct: number | null) => (pct === null ? "" : pct >= 0 ? "▲" : "▼");
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Exchange"
		kicker="Commerce · Exchange"
		subtitle="Commodities, goods and listed company shares."
		documentTitle="Market"
		icon={FluentArrowTrending20Filled}
	>
		{#snippet actions()}
			<div class="panel-muted flex items-stretch divide-x divide-line/10 rounded-sm">
				<div class="px-3 py-1.5 text-right">
					<p class="text-[10px] tracking-wide text-fg-muted uppercase">Cash</p>
					<p class="data text-sm font-bold text-fg sm:text-base">
						$<span use:countUp={{ value: data.wallet.balance, format: (n) => Math.round(n).toLocaleString() }}>
							{data.wallet.balance.toLocaleString()}
						</span>
					</p>
				</div>
				<div class="px-3 py-1.5 text-right">
					<p class="flex items-center justify-end gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
						<span class="size-1.5 rounded-full bg-positive" aria-hidden="true"></span> Exchange open
					</p>
					<p class="data mt-0.5 text-xs font-bold text-fg-soft">Last update {dtgTime(data.now)}Z</p>
					<p class="data text-[9px] tracking-wide text-fg-faint uppercase">{dtgDate(data.now)}</p>
				</div>
			</div>
		{/snippet}
	</PageHeader>

	<!-- Ticker tape: the board's last prices, running under the masthead. -->
	{#if tape.length}
		<div
			class="ticker overflow-hidden border-y border-line/15 bg-surface-0/50"
			role="region"
			aria-label="Market ticker"
		>
			<div class="ticker-track flex w-max items-center gap-5 py-1.5 pr-5">
				{#each [tape, tape] as copy, copyIndex (copyIndex)}
					<div
						class="flex items-center gap-5 {copyIndex === 1 ? 'ticker-dup' : ''}"
						aria-hidden={copyIndex === 1 ? "true" : undefined}
					>
						{#each copy as t (t.key)}
							<a
								href={t.href}
								class="ticker-item group tap-target flex shrink-0 items-baseline gap-2 py-1 font-mono text-[11px] tabular-nums"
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

	<div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
		<div class="min-w-0 space-y-4">
			<!-- Featured instrument -->
			{#if hero}
				<section class="panel overflow-hidden rounded-sm" aria-label="Featured instrument">
					<div class="flex flex-wrap items-start justify-between gap-3 px-4 pt-3 sm:px-5">
						<a href={hero.href ?? `/market/${hero.name}`} class="group flex min-w-0 items-center gap-3">
							<span class="panel-muted flex size-10 shrink-0 items-center justify-center rounded-sm">
								{#if hero.kind === "stock"}<span class="text-xl">📈</span>{:else}<ResourceIcon
										name={hero.name}
										class="size-6"
									/>{/if}
							</span>
							<span class="min-w-0">
								<span class="block text-[9px] uppercase tracking-[0.2em] text-fg-faint">Featured instrument</span>
								<span
									class="block font-sans text-lg font-semibold text-fg capitalize break-words transition-colors group-hover:text-primary-fg"
								>
									{goodLabel(hero.label ?? hero.name)}
								</span>
							</span>
						</a>
						<div class="text-right">
							{#key heroPrice}
								<span class="animate-tick block font-mono text-xl font-bold tabular-nums text-fg">
									{heroPrice !== null ? money(heroPrice) : "—"}
								</span>
							{/key}
							<span class="block font-mono text-[10px] text-fg-muted">
								{#if hover}{weekTime(hover.t)}{:else}LAST QUOTE{/if}
							</span>
						</div>
					</div>

					<!-- Quote strip -->
					<dl class="mt-3 grid grid-cols-2 gap-px border-y border-line/10 bg-line/10 sm:grid-cols-5">
						<div class="bg-surface-4 px-3 py-1.5">
							<dt class="text-[9px] uppercase tracking-wide text-fg-faint">Last</dt>
							<dd class="data text-xs font-bold text-fg">{hero.last !== null ? money(hero.last) : "—"}</dd>
						</div>
						<div class="bg-surface-4 px-3 py-1.5">
							<dt class="text-[9px] uppercase tracking-wide text-fg-faint">Best ask</dt>
							<dd class="data text-xs font-bold text-fg">{hero.ask !== null ? money(hero.ask) : "—"}</dd>
						</div>
						<div class="bg-surface-4 px-3 py-1.5">
							<dt class="text-[9px] uppercase tracking-wide text-fg-faint">24h</dt>
							<dd class="data text-xs font-bold {pctTone(hero.change24h)}">
								{hero.change24h === null ? "—" : `${pctArrow(hero.change24h)}${Math.abs(hero.change24h).toFixed(1)}%`}
							</dd>
						</div>
						<div class="bg-surface-4 px-3 py-1.5">
							<dt class="text-[9px] uppercase tracking-wide text-fg-faint">7d</dt>
							<dd class="data text-xs font-bold {pctTone(hero.change7d)}">
								{hero.change7d === null ? "—" : `${pctArrow(hero.change7d)}${Math.abs(hero.change7d).toFixed(1)}%`}
							</dd>
						</div>
						<div class="bg-surface-4 px-3 py-1.5">
							<dt class="text-[9px] uppercase tracking-wide text-fg-faint">Position</dt>
							<dd class="data text-xs font-bold text-fg-soft">
								{hero.held.toLocaleString()} held
								{#if hero.unitsOnOffer}· {hero.unitsOnOffer.toLocaleString()} offered{/if}
							</dd>
						</div>
					</dl>

					<div class="px-1 pb-2 sm:px-2">
						{#key hero.name}
							<div class="animate-rise-in">
								<PriceChart
									points={hero.week}
									start={heroStart}
									end={now}
									height={230}
									formatTime={hover ? weekTime : weekAxis}
									bind:active={hover}
								/>
							</div>
						{/key}
					</div>
				</section>
			{/if}

			<!-- The board: every quoted line in one table -->
			<section class="panel overflow-hidden rounded-sm">
				<header
					class="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/15 bg-surface-0/40 px-3 py-2"
				>
					<div>
						<h2 class="section-title">The Board</h2>
						<p class="mt-0.5 text-[10px] text-fg-faint">
							{listedCount} listed · {holdingsCount} held · prices in $ per unit
						</p>
					</div>
					<div class="flex items-center gap-2 font-mono text-[9px] uppercase tracking-wide text-fg-faint">
						<span class="flex items-center gap-1"><span class="text-positive">▲</span> up</span>
						<span class="flex items-center gap-1"><span class="text-hostile">▼</span> down</span>
					</div>
				</header>

				<div
					class="{boardGrid} border-b border-line/10 bg-surface-2/50 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-faint"
				>
					<span>Security</span>
					<span class="hidden text-right sm:block">7d trend</span>
					<span class="text-right">Last</span>
					<span class="text-right">24h</span>
					<span class="hidden text-right sm:block">7d</span>
				</div>

				{#each data.groups as group}
					<div class="flex items-baseline justify-between gap-2 border-y border-line/15 bg-surface-2/70 px-3 py-1">
						<h3 class="text-[10px] font-bold uppercase tracking-[0.2em] text-fg-soft">{group.title}</h3>
						<span class="data text-[9px] text-fg-faint">{group.quotes.length}</span>
					</div>
					{#each group.quotes as q, i (q.name)}
						{const price = $derived(q.ask ?? q.last)}
						<a
							href={q.href ?? `/market/${q.name}`}
							class="{boardGrid} group min-h-10 border-b border-line/5 px-3 py-2 transition-colors last:border-0 hover:bg-surface-3/50"
						>
							<span class="flex min-w-0 items-center gap-2">
								<span
									class="flex size-6 shrink-0 items-center justify-center rounded-sm border border-line/10 bg-surface-3 transition-colors group-hover:border-primary/45"
								>
									{#if q.kind === "stock"}<span class="text-sm">📈</span>{:else}<ResourceIcon
											name={q.name}
											class="size-4"
										/>{/if}
								</span>
								<span class="min-w-0">
									<span class="block text-xs font-medium text-fg capitalize break-words group-hover:text-primary-fg">
										{goodLabel(q.label ?? q.name)}
									</span>
									<span class="block font-mono text-[9px] break-words text-fg-faint">
										{#if q.held}{q.held.toLocaleString()} held{/if}
										{#if q.held && q.unitsOnOffer}·{/if}
										{#if q.unitsOnOffer}{q.unitsOnOffer.toLocaleString()} offered{/if}
										{#if !q.held && !q.unitsOnOffer}no asks{/if}
									</span>
								</span>
							</span>
							<Sparkline
								prices={q.week.map((p) => p.price)}
								class="hidden h-5 w-full self-center sm:block"
								tone={q.change7d === null ? null : q.change7d >= 0 ? "up" : "down"}
							/>
							<span class="data text-right text-xs font-bold tabular-nums text-fg">
								{price !== null ? money(price) : "—"}
							</span>
							<span class="data text-right text-[11px] tabular-nums {pctTone(q.change24h)}">
								{#if q.change24h !== null}
									{pctArrow(q.change24h)}{Math.abs(q.change24h).toFixed(1)}%
								{:else}
									<span class="text-[9px] uppercase text-fg-faint">ask</span>
								{/if}
							</span>
							<span class="data hidden text-right text-[11px] tabular-nums sm:block {pctTone(q.change7d)}">
								{#if q.change7d !== null}
									{pctArrow(q.change7d)}{Math.abs(q.change7d).toFixed(1)}%
								{:else}
									<span class="text-[9px] uppercase text-fg-faint">—</span>
								{/if}
							</span>
						</a>
					{:else}
						<div class="panel-muted m-3 rounded-sm px-3 py-4 text-center">
							<p class="text-xs text-fg-muted">Nothing trading in this group yet.</p>
							<p class="mt-0.5 text-[10px] text-fg-faint">Quotes show up here once something in it is on the market.</p>
						</div>
					{/each}
				{/each}
			</section>
		</div>

		<!-- Side boards -->
		<aside class="space-y-4" aria-label="Exchange side boards">
			<section class="panel overflow-hidden rounded-sm">
				<header class="flex items-baseline justify-between gap-2 border-b border-line/15 bg-surface-0/40 px-3 py-2">
					<h2 class="section-title">Movers</h2>
					<span class="data text-[9px] uppercase tracking-wide text-fg-faint">24h</span>
				</header>
				{#if movers.length}
					<ol class="divide-y divide-line/10">
						{#each movers as m, i (m.name)}
							{const pct = $derived(m.change24h ?? m.change7d)}
							{const on = $derived(m.name === hero?.name)}
							<li>
								<button
									type="button"
									onclick={() => {
										picked = m.name;
										hover = null;
									}}
									aria-pressed={on}
									class="flex w-full min-h-10 items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-surface-3/60 {on
										? 'bg-primary/10'
										: ''}"
								>
									<span class="data w-4 shrink-0 text-[10px] text-fg-faint">{i + 1}</span>
									<span class="flex min-w-0 flex-1 items-center gap-1.5">
										{#if m.kind === "stock"}<span class="text-xs">📈</span>{:else}<ResourceIcon
												name={m.name}
												class="size-3.5 shrink-0"
											/>{/if}
										<span class="min-w-0 break-words text-xs text-fg">{goodLabel(m.label ?? m.name)}</span>
									</span>
									<span class="data shrink-0 text-[11px] tabular-nums {pctTone(pct)}">
										{pct === null ? "—" : `${pctArrow(pct)}${Math.abs(pct).toFixed(1)}%`}
									</span>
								</button>
							</li>
						{/each}
					</ol>
				{:else}
					<div class="panel-muted m-3 rounded-sm px-3 py-4 text-center text-xs text-fg-muted">
						No movers to report yet.
					</div>
				{/if}
			</section>

			{#if data.earnings.length}
				<section class="panel overflow-hidden rounded-sm">
					<header class="flex items-baseline justify-between gap-2 border-b border-line/15 bg-surface-0/40 px-3 py-2">
						<h2 class="section-title">Earnings pulse</h2>
						<span class="data text-[9px] uppercase tracking-wide text-fg-faint">Fortnightly</span>
					</header>
					<ul class="divide-y divide-line/10">
						{#each data.earnings as report (report.id)}
							<li class="px-3 py-2">
								<div class="flex items-baseline justify-between gap-2">
									<a
										href="/company/{report.companyId}"
										class="min-w-0 flex-1 text-xs font-semibold text-fg break-words transition-colors hover:text-primary-fg"
									>
										{report.companyName}
									</a>
									<span
										class="data shrink-0 text-[11px] font-bold {report.profit >= 0
											? 'text-positive-fg'
											: 'text-hostile-fg'}"
									>
										{report.profit >= 0 ? "+" : ""}{money(report.profit)}
									</span>
								</div>
								<div class="flex justify-between font-mono text-[9px] text-fg-faint">
									<span>{dtgDate(report.periodEnd)}</span>
									<span>div {money(report.dividendsPaid)}</span>
								</div>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<!-- Floor ledger: the reader's own position in one ruled slip -->
			<section class="panel rounded-sm p-3">
				<h2 class="section-title mb-2">Your floor position</h2>
				<dl class="space-y-1 font-mono text-[11px]">
					<div class="flex justify-between gap-2 border-b border-dashed border-line/15 pb-1">
						<dt class="text-fg-muted">Cash</dt>
						<dd class="text-fg">${data.wallet.balance.toLocaleString()}</dd>
					</div>
					<div class="flex justify-between gap-2 border-b border-dashed border-line/15 pb-1">
						<dt class="text-fg-muted">Instruments held</dt>
						<dd class="text-fg">{holdingsCount}</dd>
					</div>
					<div class="flex justify-between gap-2">
						<dt class="text-fg-muted">Quotes on the board</dt>
						<dd class="text-fg">{listedCount}</dd>
					</div>
				</dl>
			</section>
		</aside>
	</div>

	<!-- Listed instruments: public company shares -->
	<section class="panel overflow-hidden rounded-sm" aria-labelledby="listed-instruments-heading">
		<header
			class="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/15 bg-surface-0/40 px-4 py-2"
		>
			<div>
				<h2 id="listed-instruments-heading" class="section-title">Listed instruments</h2>
				<p class="mt-0.5 text-[10px] text-fg-faint">
					Public company shares · trade <span class="text-fg-soft">72h</span> after the IPO.
				</p>
			</div>
			<a href="/company" class="tap-target py-1 text-xs text-fg-muted transition-colors hover:text-primary-fg">
				Browse companies →
			</a>
		</header>
		{#if form?.error}
			<p class="field-error px-4 pt-3">{form.error}</p>
		{/if}
		{#if data.stocks.length === 0}
			<div class="p-4">
				<EmptyState
					icon={FluentArrowTrending20Filled}
					title="No public companies yet"
					subtitle="Shares appear here once a company files for an IPO."
				/>
			</div>
		{:else}
			<ul class="grid gap-3 p-3 sm:p-4 md:grid-cols-2">
				{#each data.stocks as stock (stock.companyId)}
					<li class="panel-muted flex min-w-0 flex-col rounded-sm p-3">
						<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
							<a
								href="/company/{stock.companyId}"
								class="min-w-0 text-sm font-semibold text-fg break-words transition-colors hover:text-primary-fg"
							>
								{stock.name}
							</a>
							{#if stock.embargoReason}
								<span
									class="text-[9px] font-semibold tracking-wide text-hostile-fg uppercase"
									title={stock.embargoReason}
								>
									Embargoed
								</span>
							{/if}
						</div>
						<dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[10px] sm:grid-cols-4">
							<div class="flex justify-between gap-2 border-b border-dotted border-line/15 pb-0.5">
								<dt class="tracking-wide text-fg-faint uppercase">Last</dt>
								<dd class="font-bold text-fg">{money(stock.price)}</dd>
							</div>
							<div class="flex justify-between gap-2 border-b border-dotted border-line/15 pb-0.5">
								<dt class="tracking-wide text-fg-faint uppercase">Ask</dt>
								<dd class="text-fg-body">{stock.ask === null ? "—" : money(stock.ask)}</dd>
							</div>
							<div class="flex justify-between gap-2 border-b border-dotted border-line/15 pb-0.5">
								<dt class="tracking-wide text-fg-faint uppercase">Offer</dt>
								<dd class="text-fg-body">
									<span use:countUp={{ value: stock.unitsOnOffer, format: (n) => Math.round(n).toLocaleString() }}>
										{stock.unitsOnOffer.toLocaleString()}
									</span>
								</dd>
							</div>
							<div class="flex justify-between gap-2 border-b border-dotted border-line/15 pb-0.5">
								<dt class="tracking-wide text-fg-faint uppercase">Yours</dt>
								<dd class="font-bold text-primary-fg">
									<span use:countUp={{ value: stock.held, format: (n) => Math.round(n).toLocaleString() }}>
										{stock.held.toLocaleString()}
									</span>
								</dd>
							</div>
						</dl>
						<div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
							{#if stock.bestAskId !== null}
								<form
									method="POST"
									action="?/buyStock"
									use:enhance={() => stockEnhance("buy", stock.companyId)}
									class="flex items-center gap-1 rounded-sm border border-line/15 bg-surface-2/50 px-1.5 py-1"
								>
									<input type="hidden" name="listingId" value={stock.bestAskId} />
									<span class="font-mono text-[9px] tracking-wide text-fg-faint uppercase">Buy</span>
									<input
										type="number"
										name="quantity"
										min="1"
										max={stock.unitsOnOffer}
										value="1"
										aria-label="Shares to buy"
										class="field-control h-10 w-16 rounded-sm px-1.5 py-1 text-xs font-mono"
										disabled={!!stock.embargoReason}
									/>
									<Button
										type="submit"
										size="sm"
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
									class="flex flex-wrap items-center gap-1 rounded-sm border border-line/15 bg-surface-2/50 px-1.5 py-1"
								>
									<input type="hidden" name="companyId" value={stock.companyId} />
									<span class="font-mono text-[9px] tracking-wide text-fg-faint uppercase">Sell</span>
									<input
										type="number"
										name="quantity"
										min="1"
										max={stock.held}
										value="1"
										aria-label="Shares to sell"
										class="field-control h-10 w-16 rounded-sm px-1.5 py-1 text-xs font-mono"
									/>
									<input
										type="number"
										name="pricePerUnit"
										min="1"
										value={stock.ask ?? stock.price}
										aria-label="Price per share"
										class="field-control h-10 w-20 rounded-sm px-1.5 py-1 text-xs font-mono"
									/>
									<Button type="submit" size="sm" variant="secondary" loading={listingStock === stock.companyId}>
										List
									</Button>
								</form>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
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

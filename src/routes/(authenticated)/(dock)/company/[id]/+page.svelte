<!-- src/routes/company/[id]/+page.svelte -->
<!-- A company as its commercial register extract: the registry entry, the
     balance sheet, the share capital (certificates, register, order book)
     and the works it operates. -->
<script lang="ts">
	import Muster from "#lib/component/live/Muster.svelte";
	import { goodLabel } from "#lib/config/index.js";
	import { tick, untrack } from "svelte";
	import { enhance, type SubmitFunction } from "$app/forms";
	import { vanish } from "#lib/utils/motion.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { getRegionName, formatDate, regionCoatUrl } from "#lib/utils/formatting.js";
	import { dtgDate } from "#lib/utils/dtg.js";
	import FluentBuilding20Filled from "~icons/fluent/building-20-filled";
	import FluentFactory20Filled from "~icons/fluent/building-factory-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentHome20Filled from "~icons/fluent/home-20-filled";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentArrowDownload20Filled from "~icons/fluent/arrow-download-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentLightbulb20Filled from "~icons/fluent/lightbulb-20-filled";
	import FluentTag20Filled from "~icons/fluent/tag-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";

	import PageContainer from "#lib/component/PageContainer.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { Button, IconButton, Badge, BackLink } from "#lib/component/ui/index.js";
	import EditCompanySheet from "./EditCompanySheet.svelte";
	import DividendsPanel from "./DividendsPanel.svelte";
	import PriceChart from "../../market/PriceChart.svelte";
	import { changePct } from "../../market/series";
	import { companySector } from "../sector";

	let { data } = $props();

	let showEditCompanySheet = $state(false);

	let depositAmount = $state(10000);
	let isDepositing = $state(false);
	let fundShifts = $state(1);
	let isFunding = $state(false);
	let isSettingHq = $state(false);

	let isGoingPublic = $state(false);

	let listQuantity = $state(1);
	let listPrice = $state(untrack(() => data.shares?.ipoPrice ?? 100));
	let isListing = $state(false);
	let isFiring = $state(false);

	let buyQuantities = $state<Record<number, number>>({});
	let isBuying = $state<Record<number, boolean>>({});

	let balanceEl = $state<HTMLElement | null>(null);
	let capitalEl = $state<HTMLElement | null>(null);

	const maxRate = $derived(Math.max(1, ...data.resourceProduction.map((r) => r.productionRate)));
	const myPercent = $derived(data.shares ? Math.round((data.myHolding / data.shares.totalShares) * 1000) / 10 : 0);
	const founderPercent = $derived(
		data.shares ? Math.round((data.shares.founderLockedShares / data.shares.totalShares) * 1000) / 10 : 0
	);
	const today = formatDate(new Date());
	const holderName = $derived(data.profile?.name ?? "Registered shareholder");
	const certNo = $derived(
		`SC-${String(data.company.id).padStart(4, "0")}-${String(data.account?.id ?? "0000")
			.replace(/[^a-zA-Z0-9]/g, "")
			.slice(-4)
			.toUpperCase()}`
	);

	// The trade a company is known for, read off the types of its works.
	const sector = $derived(companySector(data.factories.map((f) => f.factoryType)));
	// The current quote comes from the same service the exchange uses; a private
	// company has none, so the price panels fall back to "not quoted".
	const currentPrice = $derived(data.dividends?.overview.sharePrice ?? (data.shares ? data.stockChart.last : null));
	const valuation = $derived(
		data.marketCap ?? (data.isOwner && data.ipoQuote ? data.ipoQuote.price * data.ipoConfig.totalShares : null)
	);
	const chartSeries = $derived(data.stockChart.series);
	const chartHigh = $derived(chartSeries.length ? Math.max(...chartSeries.map((p) => p.high)) : null);
	const chartLow = $derived(chartSeries.length ? Math.min(...chartSeries.map((p) => p.low)) : null);
	const chartVolume = $derived(chartSeries.reduce((n, p) => n + p.volume, 0));
	const chartChange = $derived(changePct(chartSeries));
	const myValue = $derived(currentPrice !== null ? data.myHolding * currentPrice : null);

	type StatTile = { label: string; value: string; hint?: string; tone?: string; title?: string };
	const statTiles = $derived.by(() => {
		const tiles: StatTile[] = [];
		if (valuation !== null) {
			tiles.push({
				label: "Valuation",
				value: `$${money(valuation)}`,
				hint: data.shares ? "At the current quote" : "Indicative, pre-IPO"
			});
		}
		tiles.push({
			label: "Shares issued",
			value: data.shares ? data.shares.totalShares.toLocaleString() : "None"
		});
		tiles.push({
			label: "Workforce",
			value: `${data.totalWorkers} in ${data.factories.length} ${data.factories.length === 1 ? "factory" : "factories"}`
		});
		tiles.push({
			label: "Civilians available",
			value: data.civilianWorkforce.toLocaleString(),
			hint: "In operating regions",
			title: "Civilians still available in the regions where this company operates, after employed workers are counted"
		});
		tiles.push({
			label: "EBITDA / shift",
			value: `$${data.ebitda.toLocaleString()}`,
			tone: data.ebitda >= 0 ? "text-positive-fg" : "text-hostile-fg",
			title: "Operating earnings per shift before interest, tax and depreciation"
		});
		return tiles;
	});

	const hasSideRail = $derived(data.payroll.length > 0 || (data.isOwner && data.resourceProduction.length > 0));

	/** Successes celebrate the part of the page that changed; failures toast. */
	function settle(target: () => HTMLElement | null) {
		return async ({ result, update }: { result: { type: string; data?: unknown }; update: () => Promise<void> }) => {
			await update();
			if (result.type === "success") {
				await tick();
				celebrate(target());
			} else {
				toastResult(result);
			}
		};
	}

	/** Dismissals settle in place: toast failures, lock the button while running. */
	const fireWorker: SubmitFunction =
		() =>
		async ({ result, update }) => {
			isFiring = true;
			await update();
			toastResult(result);
			isFiring = false;
		};

	const money = (n: number) => n.toLocaleString();
</script>

<svelte:head>
	<title>{`${data.company.name} · PsyOps`}</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<BackLink href="/company" label="Commercial register" class="-ml-3 self-start" />

	{#if data.firstCompanyDetail}
		<aside
			class="panel flex items-start gap-3 rounded-sm border-l-4 border-positive/60 p-4"
			role="note"
			aria-label="Your first company"
		>
			<FluentLightbulb20Filled class="size-5 mt-0.5 shrink-0 text-positive" />
			<div class="text-sm text-fg-body space-y-1">
				<p class="font-serif font-bold text-fg">Your first company — a field note</p>
				<p>
					A company is a separate purse from your wallet: deposit funds here to pay workers, who produce resources on
					your shifts. Build factories in regions, sell on the market, and issue shares once you are ready to go public.
					Dividends and civic works are other ways to make your name. This note appears only once.
				</p>
			</div>
		</aside>
	{/if}

	<!-- Register extract -->
	<header class="panel relative rounded-sm p-5 sm:p-6">
		<div class="flex flex-wrap items-start justify-between gap-4">
			<div class="flex min-w-0 flex-1 items-start gap-4">
				<Logo
					src={data.company.logo}
					alt=""
					placeholderIcon={FluentBuilding20Filled}
					placeholderGradient="from-surface-13 to-surface-6"
					class="size-16 shrink-0 rounded-sm sm:size-20"
				/>
				<div class="min-w-0 flex-1">
					<h1 class="font-serif text-2xl leading-tight font-black break-words text-fg sm:text-4xl">
						{data.company.name}
					</h1>
					<p class="mt-1 font-mono text-[10px] tracking-[0.18em] text-fg-muted uppercase">
						Commercial register · extract CR-{String(data.company.id).padStart(5, "0")} · {today}
					</p>
					<Badge tone={data.shares ? "green" : "amber"} size="xs" class="mt-1 uppercase tracking-widest sm:hidden">
						{data.shares ? "Listed" : "Private"}
					</Badge>
					{#if data.company.description}
						<p class="mt-1.5 max-w-2xl font-serif text-sm text-fg-soft italic sm:text-base">
							{data.company.description}
						</p>
					{/if}
					<div class="mt-2 flex flex-wrap items-center gap-1.5">
						{#if sector}
							<Badge tone="purple" size="xs" icon={FluentTag20Filled}>{sector}</Badge>
						{/if}
						<Badge tone="neutral" size="xs" icon={FluentCalendar20Filled}>
							Est. {formatDate(data.company.foundedAt)}
						</Badge>
					</div>
				</div>
			</div>
			<div class="flex shrink-0 flex-col items-end gap-2">
				{#if data.isOwner}
					<IconButton
						icon={FluentEdit20Filled}
						label="Edit Company"
						variant="secondary"
						size="sm"
						shape="square"
						onclick={() => (showEditCompanySheet = true)}
					/>
				{/if}
				<span
					class="hidden animate-stamp rounded-sm border-2 px-3 py-1 font-serif text-sm font-black tracking-widest uppercase sm:inline-block {data.shares
						? 'border-positive/70 text-positive-fg'
						: 'border-primary/60 text-primary-fg'}"
					style="transform: rotate(-8deg)"
				>
					{data.shares ? "Listed" : "Private"}
				</span>
			</div>
		</div>

		<dl class="mt-5 grid grid-cols-1 border-t border-line/20 sm:grid-cols-3">
			<div class="border-b border-line/10 py-3 sm:border-b-0 sm:pr-4">
				<dt class="mb-1.5 text-[10px] tracking-wide text-fg-muted uppercase">Proprietor</dt>
				<dd>
					<UserLink
						id={data.company.ownerId}
						name={data.company.ownerName}
						avatar={data.company.ownerLogo}
						party={{ abbreviation: data.company.ownerPartyAbbreviation, color: data.company.ownerPartyColor }}
						size="md"
					/>
				</dd>
			</div>

			<div class="border-b border-line/10 py-3 sm:border-b-0 sm:border-l sm:border-line/10 sm:px-4">
				<dt class="mb-1.5 text-[10px] tracking-wide text-fg-muted uppercase">Registered office</dt>
				<dd class="space-y-2">
					{#if data.company.stateName}
						<a
							href="/state/{data.company.stateId}"
							class="tap-target flex min-w-0 items-center gap-2 text-sm text-fg-body transition-colors hover:text-primary-hover"
						>
							{#if data.company.regionId}
								<img
									src={regionCoatUrl(data.company.regionId)}
									alt=""
									class="size-6 shrink-0 object-contain"
									loading="lazy"
									decoding="async"
								/>
							{:else}
								<FluentHome20Filled class="size-5 shrink-0 text-friendly" />
							{/if}
							<span class="min-w-0 break-words">
								<span class="font-semibold">{data.company.regionName ?? data.company.stateName}</span>
								{#if data.company.regionName}<span class="text-fg-muted">, {data.company.stateName}</span>{/if}
							</span>
						</a>
					{:else}
						<p class="text-sm text-fg-muted">None on file</p>
					{/if}

					{#if data.isOwner}
						{#if data.residenceRegion && data.residenceRegion.id !== data.company.regionId}
							<form
								method="POST"
								action="?/setHeadquarters"
								use:enhance={() => {
									isSettingHq = true;
									return async ({ update, result }) => {
										await update();
										isSettingHq = false;
										toastResult(result);
									};
								}}
							>
								<Button type="submit" variant="soft-blue" size="xs" icon={FluentHome20Filled} loading={isSettingHq}>
									Move to {data.residenceRegion.name}
								</Button>
							</form>
						{:else if !data.residenceRegion}
							<p class="text-xs text-fg-muted">Needs a residence to register an office.</p>
						{/if}
					{/if}
				</dd>
			</div>

			<div class="py-3 sm:border-l sm:border-line/10 sm:pl-4">
				<dt class="mb-1.5 text-[10px] tracking-wide text-fg-muted uppercase">Operating in</dt>
				<dd class="flex flex-wrap gap-1.5">
					{#each data.uniqueStates as state (state.id)}
						<a href="/state/{state.id}" class="tap-target inline-flex">
							<Badge tone="neutral" size="xs" class="hover:text-primary-hover">{state.name}</Badge>
						</a>
					{:else}
						<span class="text-sm text-fg-muted">—</span>
					{/each}
				</dd>
			</div>
		</dl>
	</header>

	<!-- Today's roll call -->
	<Muster kind="company" id={data.company.id} />

	<!-- Summary strip: the whole register entry on one ruled line -->
	<dl class="panel animate-rise-in overflow-hidden rounded-sm" aria-label="Company at a glance">
		<div class="grid grid-cols-2 gap-px bg-line/10 sm:grid-cols-3 lg:grid-cols-5">
			{#each statTiles as tile (tile.label)}
				<div class="min-w-0 bg-surface-4 p-3" title={tile.title}>
					<dt class="text-[10px] tracking-wide text-fg-muted uppercase">{tile.label}</dt>
					<dd class="data mt-1 text-base leading-tight font-bold break-words {tile.tone ?? 'text-fg'}">
						{tile.value}
					</dd>
					{#if tile.hint}
						<p class="mt-0.5 text-[10px] text-fg-muted">{tile.hint}</p>
					{/if}
				</div>
			{/each}
		</div>
	</dl>

	{#if data.embargoReason}
		<div
			class="flex items-center gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-4 text-red-300"
			role="alert"
		>
			<FluentWarning20Filled class="size-5 shrink-0 text-red-400" />
			<p class="text-sm">{data.embargoReason}</p>
		</div>
	{/if}

	<!-- Primary ledger: price, balance sheet, share capital and distributions -->
	<div class="grid items-start gap-4 {hasSideRail ? 'lg:grid-cols-[minmax(0,1fr)_19rem]' : ''}">
		<div class="min-w-0 space-y-4">
			<!-- Share price history -->
			<section class="panel space-y-3 rounded-sm p-4 sm:p-5">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h2 class="section-title">Share price</h2>
					<div class="text-right">
						<p class="font-mono text-sm text-fg">
							{#if currentPrice !== null}
								${money(currentPrice)}
								{#if chartChange !== null}
									<span
										class="ml-2 font-sans text-xs font-semibold {chartChange >= 0
											? 'text-positive-fg'
											: 'text-hostile-fg'}"
									>
										{chartChange >= 0 ? "▲" : "▼"}
										{Math.abs(chartChange).toFixed(1)}%
									</span>
								{/if}
							{:else}
								<span class="text-fg-muted">Private · not quoted</span>
							{/if}
						</p>
						<p class="text-[11px] text-fg-muted">last 30 days of trades</p>
					</div>
				</div>

				{#if chartSeries.length}
					<PriceChart points={chartSeries} start={data.stockChart.start} end={data.stockChart.end} height={200} />
					<dl class="grid grid-cols-2 gap-2 border-t border-line/10 pt-3 text-xs sm:grid-cols-3">
						<div>
							<dt class="text-fg-muted">30d high</dt>
							<dd class="font-mono text-fg">${money(chartHigh ?? 0)}</dd>
						</div>
						<div>
							<dt class="text-fg-muted">30d low</dt>
							<dd class="font-mono text-fg">${money(chartLow ?? 0)}</dd>
						</div>
						<div>
							<dt class="text-fg-muted">Volume</dt>
							<dd class="font-mono text-fg">{chartVolume.toLocaleString()} shares</dd>
						</div>
					</dl>
				{:else}
					<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
						{#if currentPrice !== null && data.shares}
							<div class="panel-muted rounded-sm p-3">
								<p class="text-[10px] uppercase tracking-wide text-fg-muted">Last quote</p>
								<p class="font-mono text-lg font-bold text-fg">${money(currentPrice)}</p>
							</div>
						{:else}
							<div class="panel-muted col-span-2 rounded-sm p-3 sm:col-span-3">
								<p class="text-[10px] uppercase tracking-wide text-fg-muted">Status</p>
								<p class="text-sm font-semibold text-fg">Privately held · no shares issued</p>
								<p class="mt-0.5 text-xs text-fg-muted">
									There is no quote to chart yet. An owner can file for an IPO from the share capital section.
								</p>
							</div>
						{/if}
					</div>
					{#if data.shares}
						<p class="text-xs text-fg-muted">No share trades recorded yet — the chart starts with the first sale.</p>
					{/if}
				{/if}
			</section>

			<!-- Balance sheet (owner only) -->
			{#if data.isOwner}
				<section class="panel rounded-sm p-5 sm:p-6" bind:this={balanceEl}>
					<div class="flex items-baseline justify-between gap-3 border-b-2 border-double border-line/40 pb-2">
						<h2 class="font-serif text-xl font-bold text-fg">Balance Sheet</h2>
						<span class="text-xs text-fg-muted">as of {today}</span>
					</div>

					<div class="mt-3 grid gap-x-8 gap-y-4 font-mono text-sm sm:grid-cols-2">
						<!-- Assets -->
						<div>
							<h3 class="mb-1 font-sans text-[10px] uppercase tracking-[0.18em] text-fg-muted">Assets</h3>
							<div class="flex justify-between gap-2 border-b border-dashed border-line/15 py-1.5">
								<span class="font-sans text-fg-soft">Cash at bank</span>
								{#key data.budget.balance}
									<span class="text-fg animate-tick">{money(data.budget.balance)}</span>
								{/key}
							</div>
							<div
								class="mt-1 flex justify-between gap-2 border-b-4 border-double border-line/40 py-1.5 text-xs font-bold uppercase tracking-wide"
							>
								<span>Total assets</span>
								<span>{money(data.budget.balance)}</span>
							</div>
						</div>
						<!-- Liabilities and equity -->
						<div>
							<h3 class="mb-1 font-sans text-[10px] uppercase tracking-[0.18em] text-fg-muted">
								Liabilities &amp; equity
							</h3>
							<div class="flex justify-between gap-2 border-b border-dashed border-line/15 py-1.5">
								<span class="font-sans text-fg-soft">Share capital · paid in</span>
								<span class="text-positive-fg">{money(data.budget.totalDeposited)}</span>
							</div>
							<div class="flex justify-between gap-2 border-b border-dashed border-line/15 py-1.5">
								<span class="font-sans text-fg-soft">Retained earnings</span>
								<span class={data.budget.balance - data.budget.totalDeposited >= 0 ? "text-fg-body" : "text-red-300"}>
									{money(data.budget.balance - data.budget.totalDeposited)}
								</span>
							</div>
							<div
								class="mt-1 flex justify-between gap-2 border-b-4 border-double border-line/40 py-1.5 text-xs font-bold uppercase tracking-wide"
							>
								<span>Total liabilities &amp; equity</span>
								<span>{money(data.budget.balance)}</span>
							</div>
						</div>
					</div>

					<!-- Memorandum: the running figures behind the sheet -->
					<dl class="mt-3 grid gap-2 text-xs sm:grid-cols-3">
						<div class="panel-muted flex items-baseline justify-between gap-2 rounded-sm px-2.5 py-1.5">
							<dt class="text-fg-muted">Wages &amp; costs paid</dt>
							<dd class="font-mono text-fg-body">{money(data.budget.totalSpent)}</dd>
						</div>
						<div class="panel-muted flex items-baseline justify-between gap-2 rounded-sm px-2.5 py-1.5">
							<dt class="text-fg-muted">Wage bill / shift</dt>
							<dd class="font-mono text-fg-body">{money(data.totalWageCost)}</dd>
						</div>
						<div class="panel-muted flex items-baseline justify-between gap-2 rounded-sm px-2.5 py-1.5">
							<dt class="text-fg-muted">Shifts covered</dt>
							<dd class="font-mono text-fg-body">{data.totalWageCost > 0 ? data.shiftsAffordable : "—"}</dd>
						</div>
					</dl>

					<div class="mt-5 grid sm:grid-cols-2 gap-3">
						<form
							method="POST"
							action="?/depositBudget"
							class="panel-muted rounded-sm p-3 space-y-2"
							use:enhance={() => {
								isDepositing = true;
								const handle = settle(() => balanceEl);
								return async (args) => {
									await handle(args);
									isDepositing = false;
								};
							}}
						>
							<label class="field-label flex justify-between" for="amount">
								<span>Pay in from wallet</span>
								<span class="text-positive-fg flex items-center gap-1">
									<FluentMoney20Filled class="size-3.5" />{money(data.ownerBalance)}
								</span>
							</label>
							<div class="flex gap-2">
								<input
									id="amount"
									type="number"
									name="amount"
									bind:value={depositAmount}
									min="1"
									max={data.ownerBalance}
									class="field-control min-h-10 w-full min-w-0 rounded-sm px-3 py-2.5 font-mono"
									required
								/>
								<Button
									type="submit"
									variant="soft-emerald"
									icon={FluentArrowDownload20Filled}
									loading={isDepositing}
									disabled={depositAmount > data.ownerBalance || depositAmount < 1}
								>
									Deposit
								</Button>
							</div>
						</form>

						<form
							method="POST"
							action="?/fundWages"
							class="panel-muted rounded-sm p-3 space-y-2"
							use:enhance={() => {
								isFunding = true;
								const handle = settle(() => balanceEl);
								return async (args) => {
									await handle(args);
									isFunding = false;
								};
							}}
						>
							<label class="field-label flex justify-between" for="shifts">
								<span>Pay wages in advance</span>
								<span class="font-mono text-fg-muted">{money(data.totalWageCost * (fundShifts || 0))}</span>
							</label>
							<div class="flex gap-2">
								<input
									id="shifts"
									type="number"
									name="shifts"
									bind:value={fundShifts}
									min="1"
									max={Math.max(1, data.shiftsAffordable)}
									class="field-control min-h-10 w-full min-w-0 rounded-sm px-3 py-2.5 font-mono"
									required
									disabled={data.totalWageCost === 0}
								/>
								<Button
									type="submit"
									variant="secondary"
									loading={isFunding}
									disabled={data.totalWageCost === 0 || fundShifts < 1 || fundShifts > data.shiftsAffordable}
								>
									Fund shifts
								</Button>
							</div>
							{#if data.totalWageCost === 0}
								<p class="field-hint">No workers on the payroll.</p>
							{/if}
						</form>
					</div>
				</section>
			{/if}

			<!-- Share capital -->
			<section class="panel rounded-sm p-5 sm:p-6 space-y-5" bind:this={capitalEl}>
				<h2 class="section-title">Share Capital</h2>

				{#if !data.shares}
					{#if data.isOwner}
						<div class="border-2 border-dashed border-line/30 rounded-sm p-4 sm:p-5 text-center">
							<p class="font-serif text-lg text-fg-body">
								{data.ipoConfig.totalShares.toLocaleString()} shares, unissued
							</p>
							<p class="mt-1 text-xs text-fg-muted">
								You keep a locked {data.ipoConfig.founderLockedPercent}% block; the rest lists after {data.ipoQuote
									?.listingHours}h.
							</p>
							{#if data.ipoQuote}
								<div class="mt-3 inline-block text-left text-xs text-fg-muted">
									<span class="font-mono text-base font-bold text-primary-fg">
										${data.ipoQuote.price.toLocaleString()}/share
									</span>
									· ${data.ipoQuote.cash.toLocaleString()} cash + {data.ipoQuote.factories} × ${data.ipoQuote.factoryValue.toLocaleString()}
									factories ÷ {data.ipoConfig.totalShares.toLocaleString()} shares
								</div>
							{/if}
							<form
								method="POST"
								action="?/goPublic"
								class="mt-3 flex justify-center"
								use:enhance={() => {
									isGoingPublic = true;
									const handle = settle(() => capitalEl);
									return async (args) => {
										await handle(args);
										isGoingPublic = false;
									};
								}}
							>
								<Button type="submit" variant="primary" loading={isGoingPublic} loadingText="Filing…"
									>File for IPO</Button
								>
							</form>
						</div>
					{:else}
						<p class="text-sm text-fg-muted">Privately held. No shares issued.</p>
					{/if}
				{:else}
					<dl class="grid grid-cols-2 sm:grid-cols-3 gap-2">
						<div class="panel-muted rounded-sm p-3">
							<dt class="text-[10px] text-fg-muted uppercase tracking-wide">Issued</dt>
							<dd class="font-mono text-base font-bold text-fg">{data.shares.totalShares.toLocaleString()}</dd>
						</div>
						<div class="panel-muted rounded-sm p-3">
							<dt class="text-[10px] text-fg-muted uppercase tracking-wide">Issue price</dt>
							<dd class="font-mono text-base font-bold text-primary-fg">${data.shares.ipoPrice.toLocaleString()}</dd>
						</div>
						<div
							class="panel-muted rounded-sm p-3"
							title="All {data.shares.totalShares.toLocaleString()} issued shares at the current price per share"
						>
							<dt class="text-[10px] text-fg-muted uppercase tracking-wide">Market cap</dt>
							<dd class="font-mono text-base font-bold text-positive-fg">
								${(data.marketCap ?? 0).toLocaleString()}
							</dd>
						</div>
					</dl>

					<!-- Who owns the capital: the founder's locked block, the holders and
				     the float, plus your own position when you hold shares. -->
					<div class="grid gap-3 sm:grid-cols-2">
						<div class="panel-muted rounded-sm p-3">
							<h3 class="mb-2 text-[10px] uppercase tracking-wide text-fg-muted">Ownership</h3>
							<dl class="space-y-1.5 text-sm">
								<div class="flex justify-between gap-2">
									<dt class="text-fg-muted">Founder block (locked)</dt>
									<dd class="font-mono text-fg">
										{data.shares.founderLockedShares.toLocaleString()} · {founderPercent}%
									</dd>
								</div>
								<div class="flex justify-between gap-2">
									<dt class="text-fg-muted">Held by shareholders</dt>
									<dd class="font-mono text-fg">{(data.dividends?.heldShares ?? 0).toLocaleString()}</dd>
								</div>
								<div class="flex justify-between gap-2">
									<dt class="text-fg-muted">On offer</dt>
									<dd class="font-mono text-fg">{data.floatOutstanding.toLocaleString()}</dd>
								</div>
								<div class="flex justify-between gap-2">
									<dt class="text-fg-muted">Registered holders</dt>
									<dd class="font-mono text-fg">{(data.dividends?.holderCount ?? 0).toLocaleString()}</dd>
								</div>
							</dl>
						</div>

						{#if data.myHolding > 0}
							<div class="paper relative overflow-hidden rounded-sm p-2.5">
								<!-- Ornate frame: double rule with corner fleurons -->
								<div class="relative border-2 border-double border-ink/45 px-3 py-2.5">
									{#each ["left-1 top-0.5", "right-1 top-0.5", "left-1 bottom-0.5 rotate-180", "right-1 bottom-0.5 rotate-180"] as corner (corner)}
										<span
											class="pointer-events-none absolute {corner} font-serif text-[10px] text-ink/40"
											aria-hidden="true">❧</span
										>
									{/each}

									<div class="flex items-start justify-between gap-2">
										<div class="min-w-0">
											<p class="font-serif text-base font-bold leading-none">Share Certificate</p>
											<p class="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] opacity-60">
												No. {certNo}
											</p>
										</div>
										<span
											class="stamp shrink-0 text-[9px]"
											style="--stamp-tilt: -7deg; --color-stamp: var(--color-positive-bg)"
										>
											Registered
										</span>
									</div>

									<dl class="mt-2 space-y-1 font-mono text-[10px]">
										<div class="flex justify-between gap-2">
											<dt class="shrink-0 uppercase tracking-wide opacity-55">Holder</dt>
											<dd class="font-bold break-words">{holderName}</dd>
										</div>
										<div class="flex justify-between gap-2">
											<dt class="shrink-0 uppercase tracking-wide opacity-55">Company</dt>
											<dd class="break-words">{data.company.name}</dd>
										</div>
										<div class="flex justify-between gap-2">
											<dt class="shrink-0 uppercase tracking-wide opacity-55">Shares</dt>
											<dd class="font-bold">{data.myHolding.toLocaleString()}</dd>
										</div>
										<div class="flex justify-between gap-2">
											<dt class="shrink-0 uppercase tracking-wide opacity-55">Holding</dt>
											<dd>{myPercent}% of issued capital</dd>
										</div>
										{#if myValue !== null}
											<div class="flex justify-between gap-2">
												<dt class="shrink-0 uppercase tracking-wide opacity-55">Value at quote</dt>
												<dd>${money(myValue)}</dd>
											</div>
										{/if}
									</dl>

									<div class="mt-3 flex items-end justify-between gap-3">
										<div class="min-w-0 flex-1">
											<p class="border-t border-ink/45 pt-0.5 font-serif text-[9px] italic opacity-65">
												Registrar signature
											</p>
										</div>
										<p class="shrink-0 font-mono text-[8px] uppercase tracking-wide opacity-50">
											{data.shares.totalShares.toLocaleString()} issued
										</p>
									</div>
								</div>
							</div>
						{/if}
					</div>

					{#if !data.shares.isListed}
						<div class="panel-muted rounded-sm p-3 text-sm text-fg-muted">
							<p class="font-semibold text-fg">Shares pending listing</p>
							<p>
								The IPO is filed at ${data.shares.ipoPrice.toLocaleString()}/share. Shares reach the market on
								{formatDate(data.shares.listAt)}, {data.ipoQuote?.listingHours ?? 72} hours after filing. The order book opens
								automatically.
							</p>
						</div>
					{/if}

					{#if data.shares.isListed}
						<!-- Shareholder register -->
						{#if data.topHolders.length > 0}
							<div>
								<div class="mb-2 flex items-baseline justify-between gap-2">
									<h3 class="text-[10px] uppercase tracking-wide text-fg-muted">Register of shareholders</h3>
									<span class="font-mono text-[10px] text-fg-faint">
										{data.topHolders.length} entry{data.topHolders.length === 1 ? "" : "ies"}
									</span>
								</div>
								<div class="overflow-x-auto">
									<table class="w-full text-xs">
										<thead>
											<tr
												class="border-y border-line/15 text-left text-[9px] uppercase tracking-[0.16em] text-fg-muted"
											>
												<th class="w-8 py-1.5 pr-2 text-right font-medium">No.</th>
												<th class="py-1.5 pr-2 font-medium">Holder of record</th>
												<th class="py-1.5 pr-2 text-right font-medium">Shares</th>
												<th class="py-1.5 pr-2 text-right font-medium">Held</th>
												<th class="w-20 py-1.5 font-medium sm:w-28">Share</th>
											</tr>
										</thead>
										<tbody class="divide-y divide-line/10">
											{#each data.topHolders as holder, i (holder.userId)}
												<tr class="transition-colors hover:bg-surface-3/40">
													<td class="py-2 pr-2 text-right font-mono text-[10px] text-fg-faint">
														{String(i + 1).padStart(2, "0")}
													</td>
													<td class="py-2 pr-2">
														<UserLink id={holder.userId} name={holder.name} avatar={holder.avatar} size="xs" />
													</td>
													<td class="py-2 pr-2 text-right font-mono text-fg-body">
														{holder.quantity.toLocaleString()}
													</td>
													<td class="py-2 pr-2 text-right font-mono text-primary-fg">{holder.percent}%</td>
													<td class="py-2">
														<div class="h-1 overflow-hidden rounded-full bg-surface-4">
															<div class="h-full rounded-full bg-primary/70" style="width: {holder.percent}%"></div>
														</div>
													</td>
												</tr>
											{/each}
										</tbody>
									</table>
								</div>
							</div>
						{/if}

						<!-- Order book -->
						<div>
							<div class="flex items-baseline justify-between mb-2">
								<h3 class="text-[10px] uppercase tracking-wide text-fg-muted">Best offer</h3>
								{#if data.embargoReason}
									<span class="text-xs text-red-300">Buying blocked by embargo</span>
								{/if}
							</div>

							{#if data.listings.length > 0}
								<ul class="space-y-1.5">
									{#each data.listings as listing (listing.id)}
										<li
											out:vanish
											class="panel-muted rounded-sm px-3 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-2"
										>
											<div class="min-w-0 flex-1">
												<p class="font-mono text-base font-bold text-primary-fg">
													${listing.pricePerUnit.toLocaleString()}
													<span class="font-sans text-xs font-normal text-fg-muted">
														× {listing.quantity.toLocaleString()}
													</span>
												</p>
												{#if listing.isMine}
													<Badge tone="amber" size="xs">Your offer</Badge>
												{:else}
													<UserLink
														id={listing.sellerId}
														name={listing.sellerName}
														avatar={listing.sellerAvatar}
														size="xs"
													/>
												{/if}
											</div>

											{#if listing.isMine}
												<form
													method="POST"
													action="?/removeShareListing"
													use:enhance={() =>
														async ({ update, result }) => {
															await update();
															toastResult(result);
														}}
												>
													<input type="hidden" name="listingId" value={listing.id} />
													<Button type="submit" variant="subtle" size="sm">Withdraw</Button>
												</form>
											{:else}
												<form
													method="POST"
													action="?/buyShareListing"
													class="flex items-center gap-2 shrink-0"
													use:enhance={() => {
														isBuying[listing.id] = true;
														const handle = settle(() => capitalEl);
														return async (args) => {
															await handle(args);
															isBuying[listing.id] = false;
														};
													}}
												>
													<input type="hidden" name="listingId" value={listing.id} />
													<input
														type="number"
														name="quantity"
														bind:value={buyQuantities[listing.id]}
														min="1"
														max={listing.quantity}
														placeholder="Qty"
														aria-label="Quantity"
														class="field-control h-10 w-20 rounded-sm px-2 text-sm font-mono"
														required
														disabled={!!data.embargoReason}
													/>
													<Button
														type="submit"
														variant="primary"
														size="sm"
														loading={isBuying[listing.id]}
														disabled={!!data.embargoReason}
													>
														Buy
													</Button>
												</form>
											{/if}
										</li>
									{/each}
								</ul>
							{:else}
								<div class="panel-muted rounded-sm px-4 py-5 text-center">
									<p class="text-sm text-fg-muted">No shares on offer.</p>
								</div>
							{/if}
						</div>

						{#if data.myHolding > 0}
							<form
								method="POST"
								action="?/createShareListing"
								class="panel-muted rounded-sm p-3 grid grid-cols-2 sm:grid-cols-[8rem_8rem_auto] gap-2 items-end"
								use:enhance={() => {
									isListing = true;
									return async ({ update, result }) => {
										await update();
										isListing = false;
										toastResult(result);
									};
								}}
							>
								<div>
									<label class="field-label" for="listQuantity">Shares</label>
									<input
										id="listQuantity"
										type="number"
										name="quantity"
										bind:value={listQuantity}
										min="1"
										max={data.myHolding}
										class="field-control min-h-10 w-full rounded-sm px-3 py-2.5 font-mono"
										required
									/>
								</div>
								<div>
									<label class="field-label" for="listPrice">Price each</label>
									<input
										id="listPrice"
										type="number"
										name="pricePerUnit"
										bind:value={listPrice}
										min={data.ipoConfig.minPrice}
										class="field-control min-h-10 w-full rounded-sm px-3 py-2.5 font-mono"
										required
									/>
								</div>
								<Button type="submit" variant="secondary" loading={isListing} class="col-span-2 sm:col-span-1">
									Offer for sale
								</Button>
							</form>
						{/if}
					{/if}
				{/if}
			</section>

			{#if data.dividends}
				<DividendsPanel
					dividends={data.dividends}
					config={data.dividendConfig}
					budgetBalance={data.budget.balance}
					isOwner={data.isOwner}
				/>
			{/if}

			<!-- Fortnightly earnings, published by the investment cron. -->
			<section class="panel rounded-sm p-4">
				<h2 class="section-title mb-3">Earnings reports</h2>
				{#if !data.earnings.length}
					<div class="panel-muted rounded-sm px-4 py-6 text-center">
						<p class="text-sm text-fg-muted">The next report is published at the fortnightly close.</p>
					</div>
				{:else}
					<div class="overflow-x-auto">
						<table class="w-full text-sm">
							<thead>
								<tr class="text-left text-[10px] uppercase tracking-wide text-fg-muted">
									<th class="py-1.5 pr-3 font-medium">Period ended</th>
									<th class="py-1.5 pr-3 font-medium text-right">Revenue</th>
									<th class="py-1.5 pr-3 font-medium text-right">Costs</th>
									<th class="py-1.5 pr-3 font-medium text-right">Profit</th>
									<th
										class="py-1.5 pr-3 font-medium text-right"
										title="Earnings before interest, taxes, depreciation and amortisation"
									>
										EBITDA
									</th>
									<th class="py-1.5 font-medium text-right">Dividends</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-line/15">
								{#each data.earnings as report (report.id)}
									<tr>
										<td class="py-2 pr-3 font-mono text-xs text-fg-soft">{dtgDate(report.periodEnd)}</td>
										<td class="py-2 pr-3 text-right font-mono text-xs">{report.revenue.toLocaleString()}</td>
										<td class="py-2 pr-3 text-right font-mono text-xs text-fg-muted"
											>{report.expenses.toLocaleString()}</td
										>
										<td
											class="py-2 pr-3 text-right font-mono text-xs {report.profit >= 0
												? 'text-positive-fg'
												: 'text-hostile-fg'}"
										>
											{report.profit.toLocaleString()}
										</td>
										<td
											class="py-2 pr-3 text-right font-mono text-xs {report.ebitda >= 0
												? 'text-positive-fg'
												: 'text-hostile-fg'}"
										>
											{report.ebitda.toLocaleString()}
										</td>
										<td class="py-2 text-right font-mono text-xs">{report.dividendsPaid.toLocaleString()}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</section>
		</div>

		{#if hasSideRail}
			<aside class="min-w-0 space-y-4" aria-label="Operations">
				{#if data.payroll.length}
					<section class="panel rounded-sm p-4 sm:p-5">
						<h2 class="section-title mb-3">
							Payroll · {data.payroll.length} worker{data.payroll.length === 1 ? "" : "s"}
						</h2>
						<ul class="divide-y divide-line/15">
							{#each data.payroll as worker (worker.userId)}
								<li class="flex flex-wrap items-center gap-2 py-2 text-sm">
									<UserLink id={worker.userId} name={worker.name} size="sm" />
									<span class="min-w-0 text-xs text-fg-muted break-words">{worker.factoryName}</span>
									{#if data.isOwner}
										<form method="POST" action="?/fireWorker" use:enhance={fireWorker} class="ml-auto">
											<input type="hidden" name="userId" value={worker.userId} />
											<Button type="submit" size="xs" variant="soft-red" loading={isFiring} loadingText="Dismissing…">
												Dismiss
											</Button>
										</form>
									{/if}
								</li>
							{/each}
						</ul>
					</section>
				{/if}

				<!-- Output schedule (owner) -->
				{#if data.isOwner && data.resourceProduction.length > 0}
					<section class="panel rounded-sm p-4 sm:p-5">
						<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
							<h2 class="section-title">Output per Shift</h2>
							<Button href="/production" variant="ghost" size="sm">Inventory</Button>
						</div>
						<ul class="space-y-3">
							{#each data.resourceProduction as resource (resource.type)}
								<li>
									<div class="flex items-baseline justify-between gap-3 text-sm">
										<span class="font-semibold text-fg-body">{goodLabel(resource.type)}</span>
										<span class="font-mono text-fg">{resource.productionRate.toLocaleString()}</span>
									</div>
									<div class="mt-1 h-2 rounded-full bg-surface-4 overflow-hidden">
										<div
											class="h-full rounded-full bg-primary/75"
											style="width: {(resource.productionRate / maxRate) * 100}%"
										></div>
									</div>
									<p class="mt-0.5 text-xs text-fg-muted">
										{resource.factoryCount}
										{resource.factoryCount === 1 ? "factory" : "factories"} · {resource.totalWorkers}
										{resource.totalWorkers === 1 ? "worker" : "workers"}
									</p>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</aside>
		{/if}
	</div>

	<!-- Works -->
	<section class="space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2 class="section-title">Works</h2>
			{#if data.isOwner}
				<Button href="/factory/create" variant="secondary" size="sm" icon={FluentAdd20Filled}>New factory</Button>
			{/if}
		</div>
		{#if data.factories.length > 0}
			<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
				{#each data.factories as factory (factory.id)}
					{const fill = $derived(
						factory.maxWorkers ? Math.min(100, (factory.workerCount / factory.maxWorkers) * 100) : 0
					)}
					<a href="/factory/{factory.id}" class="panel-interactive rounded-sm p-4 block group">
						<div class="flex items-start gap-3">
							<img
								loading="lazy"
								decoding="async"
								src={regionCoatUrl(factory.regionId)}
								alt=""
								class="size-9 object-contain shrink-0"
							/>
							<div class="min-w-0 flex-1">
								<h3 class="font-bold text-fg transition-colors break-words group-hover:text-primary-hover">
									{factory.name}
								</h3>
								<p class="text-xs text-fg-muted break-words">
									{getRegionName(factory.regionId)}, {factory.stateName}
								</p>
							</div>
							<div class="flex flex-col items-end gap-1 shrink-0">
								<Badge tone="purple" size="xs" class="capitalize">
									{factory.resourceOutput || factory.productOutput}
								</Badge>
								{#if factory.onStrike}
									<Badge tone="amber" size="xs">Strike</Badge>
								{/if}
							</div>
						</div>

						<div class="mt-3">
							<div class="flex justify-between text-xs text-fg-muted">
								<span class="flex items-center gap-1"><FluentPeople20Filled class="size-3.5" /> Workers</span>
								<span class="font-mono text-fg-body">{factory.workerCount}/{factory.maxWorkers}</span>
							</div>
							<div class="mt-1 h-1.5 rounded-full bg-surface-4 overflow-hidden">
								<div class="h-full rounded-full bg-friendly/70" style="width: {fill}%"></div>
							</div>
						</div>

						<div class="mt-3 pt-3 border-t border-line/10 flex flex-wrap gap-x-4 gap-y-1 text-xs">
							<span class="text-fg-muted">
								Wage <span class="font-mono text-positive-fg">{factory.workerWage.toLocaleString()}</span>
							</span>
							<span class="text-fg-muted">
								Output <span class="font-mono text-friendly-fg">{factory.productionRate}/shift</span>
							</span>
							{#if data.isOwner && factory.lastWorked}
								<span class="text-fg-muted sm:ml-auto">Last shift {formatDate(factory.lastWorked)}</span>
							{/if}
						</div>
					</a>
				{/each}
			</div>
		{:else}
			<EmptyState
				icon={FluentFactory20Filled}
				title="No works yet"
				subtitle={data.isOwner
					? "Found a factory to start producing and put your crew to work."
					: "This company has not built any factories yet."}
			/>
		{/if}
	</section>
</PageContainer>

{#if data.isOwner && data.editForm}
	<EditCompanySheet
		bind:open={showEditCompanySheet}
		editForm={data.editForm}
		currentLogo={data.company.logo}
		foundedAt={data.company.foundedAt}
		factoryCount={data.factories.length}
		workerCount={data.totalWorkers}
		editCost={data.companyEditCost}
		userBalance={data.ownerBalance}
		canAfford={data.ownerBalance >= data.companyEditCost}
		isOnCooldown={data.isCompanyEditOnCooldown}
		cooldownEndsAt={data.companyEditCooldownEndsAt}
		cooldownHours={data.companyEditCooldownHours}
	/>
{/if}

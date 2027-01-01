<!-- src/routes/(authenticated)/(dock)/market/[item]/+page.svelte -->
<!-- One instrument: a ticker header with the quote strip, a framed market
     chart, the broker's desk, the best offer and a numbered sell ticket. -->
<script lang="ts">
	import type { SubmitFunction } from "$app/forms";
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import CallIt from "#lib/component/live/CallIt.svelte";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { goodLabel } from "#lib/config/index.js";
	import { vanish } from "#lib/utils/motion.js";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-regular";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import PriceChart from "../PriceChart.svelte";
	import RegionTradeDesk from "./RegionTradeDesk.svelte";
	import { buildSeries, changePct, DAY, HOUR, money, type SeriesPoint } from "../series";
	import { dtgShortDate, dtgTime } from "#lib/utils/dtg.js";
	import { bestAsk, offeredQuantity } from "#lib/utils/market-price.js";
	import ResourceIcon from "#lib/component/ResourceIcon.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { Button, Badge, BackLink } from "#lib/component/ui/index.js";

	let { data } = $props();

	/** Toast the result; on success let `target` glow once. */
	function submitWith(target: () => Element | null | undefined, onSuccess?: () => void): SubmitFunction {
		return () =>
			async ({ result, update }) => {
				submitting = true;
				await update();
				toastResult(result);
				if (result.type === "success") {
					onSuccess?.();
					celebrate(target());
				}
				submitting = false;
			};
	}
	const withToast: SubmitFunction =
		() =>
		async ({ result, update }) => {
			submitting = true;
			await update();
			toastResult(result);
			submitting = false;
		};

	/** One lock for every write on this page; prevents double buys/listings. */
	let submitting = $state(false);

	let buyQuantities = $state<Record<string, number>>({});

	let createQty = $state(1);
	let createPrice = $state(untrack(() => data.statistics?.lowestPrice ?? 1000));

	let isEditing = $state(false);
	let editQty = $state(untrack(() => data.myListing?.quantity ?? 1));
	let editPrice = $state(untrack(() => data.myListing?.pricePerUnit ?? 1000));

	let cooldownTimeRemaining = $state(untrack(() => data.cooldownRemaining));

	// The form fields start from the loaded data but must follow it when it
	// changes: another good (same component, new params) or a reload after an
	// action (e.g. removing a listing starts the sell cooldown).
	let shownItem = untrack(() => data.itemName);
	$effect.pre(() => {
		const item = data.itemName;
		const listing = data.myListing;
		const lowest = data.statistics?.lowestPrice;
		cooldownTimeRemaining = data.cooldownRemaining;
		untrack(() => {
			if (item !== shownItem) {
				shownItem = item;
				isEditing = false;
				createQty = 1;
				createPrice = lowest ?? 1000;
			}
			if (!isEditing) {
				editQty = listing?.quantity ?? 1;
				editPrice = listing?.pricePerUnit ?? 1000;
			}
		});
	});

	let ticketEl = $state<HTMLElement>();
	const rowEls: Record<number, HTMLElement> = $state({});

	const RANGES = {
		"24h": { span: DAY, bucket: HOUR },
		"7d": { span: 7 * DAY, bucket: 4 * HOUR },
		"30d": { span: 30 * DAY, bucket: 12 * HOUR }
	} as const;
	type Range = keyof typeof RANGES;
	let range = $state<Range>("7d");
	let hover = $state<SeriesPoint | null>(null);

	const rangeStart = $derived(data.now - RANGES[range].span);
	const series = $derived(buildSeries(data.candles, data.openingPrice, rangeStart, data.now, RANGES[range].bucket));
	const traded = $derived(series.filter((p) => p.volume > 0));
	const rangeLow = $derived(traded.length ? Math.min(...traded.map((p) => p.low)) : null);
	const rangeHigh = $derived(traded.length ? Math.max(...traded.map((p) => p.high)) : null);
	const rangeVolume = $derived(traded.reduce((s, p) => s + p.volume, 0));
	const rangeChange = $derived(changePct(series));

	const lastTrade = $derived(data.candles.at(-1)?.close ?? data.openingPrice);
	const liveOffers = $derived([
		...(data.myListing ? [data.myListing] : []),
		...(data.bestOffer ? [data.bestOffer] : [])
	]);
	const currentPrice = $derived(bestAsk(liveOffers) ?? lastTrade);
	const shownPrice = $derived(hover?.price ?? currentPrice);

	const clock = (d: Date) => dtgTime(d);
	const weekday = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
	const dayMonth = (d: Date) => dtgShortDate(d);
	const axisTime = $derived((t: number) => {
		const d = new Date(t);
		return range === "24h" ? clock(d) : range === "7d" ? weekday(d) : dayMonth(d);
	});
	const pointTime = $derived((t: number) => {
		const d = new Date(t);
		return range === "24h" ? clock(d) : range === "7d" ? `${weekday(d)} ${clock(d)}` : `${dayMonth(d)} ${clock(d)}`;
	});

	const bestAskPrice = $derived(bestAsk(liveOffers));
	const unitsOnOffer = $derived(offeredQuantity(liveOffers));
	const totalAvailableForListing = $derived(data.userItemQuantity + (data.myListing?.quantity ?? 0));
	const deepest = $derived(Math.max(1, data.bestOffer?.quantity ?? 1));

	const cooldownDisplay = $derived.by(() => {
		if (cooldownTimeRemaining <= 0) return null;
		const minutes = Math.floor(cooldownTimeRemaining / 60000);
		const seconds = Math.floor((cooldownTimeRemaining % 60000) / 1000);
		return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
	});

	const coolingDown = $derived(cooldownTimeRemaining > 0);
	$effect(() => {
		if (!coolingDown) return;
		const interval = setInterval(() => {
			cooldownTimeRemaining = Math.max(0, cooldownTimeRemaining - 1000);
		}, 1000);
		return () => clearInterval(interval);
	});

	function startEditing() {
		editQty = data.myListing?.quantity ?? 1;
		editPrice = data.myListing?.pricePerUnit ?? 1000;
		isEditing = true;
	}

	function priceVsMarket(price: number): { label: string; cls: string } | null {
		const low = data.statistics?.lowestPrice;
		if (!low) return null;
		const diff = price - low;
		if (diff < 0) return { label: `$${Math.abs(diff).toLocaleString()} under the low`, cls: "text-primary-fg" };
		if (diff > 0) return { label: `$${diff.toLocaleString()} over the low`, cls: "text-[color:var(--color-stamp)]" };
		return { label: "At the market low", cls: "text-primary-fg" };
	}

	const ticker = $derived(
		data.itemName
			.replace(/[^a-zA-Z]/g, "")
			.slice(0, 4)
			.toUpperCase()
	);
	const ticketNo = $derived(data.myListing ? String(data.myListing.id).padStart(5, "0") : "OPEN");
	const ticketStatus = $derived(data.myListing ? "Listed" : coolingDown ? "Cooldown" : "Open");
	const ticketStampInk = $derived(
		data.myListing ? "var(--color-positive-bg)" : coolingDown ? "var(--color-accent)" : "var(--color-ink)"
	);

	const quoteCells = $derived([
		{ label: "Last", value: lastTrade !== null ? money(lastTrade) : "—", cls: "text-fg" },
		{ label: `Low ${range}`, value: rangeLow !== null ? money(rangeLow) : "—", cls: "text-hostile-fg" },
		{ label: `High ${range}`, value: rangeHigh !== null ? money(rangeHigh) : "—", cls: "text-positive-fg" },
		{ label: `Volume ${range}`, value: rangeVolume.toLocaleString(), cls: "text-fg" },
		{ label: "Best ask", value: bestAskPrice !== null ? money(bestAskPrice) : "—", cls: "text-warning" },
		{ label: "On offer", value: unitsOnOffer.toLocaleString(), cls: "text-fg" }
	]);
</script>

<svelte:head>
	<title>{goodLabel(data.itemName)} market · PsyOps</title>
</svelte:head>

{#snippet qtyPrice(
	qtyId: string,
	priceId: string,
	max: number,
	qty: number,
	setQty: (n: number) => void,
	price: number,
	setPrice: (n: number) => void
)}
	<div class="grid grid-cols-2 gap-3">
		<div class="min-w-0">
			<label for={qtyId} class="field-label">
				<span class="font-mono opacity-60">1.</span> Units <span class="font-normal opacity-60">max {max}</span>
			</label>
			<div class="join w-full">
				<input
					type="number"
					id={qtyId}
					name="quantity"
					min="1"
					{max}
					value={qty}
					oninput={(e) => setQty(parseInt(e.currentTarget.value) || 0)}
					class="field-control join-item h-10 min-w-0 flex-1 rounded-sm px-2 font-mono text-sm"
				/>
				<Button type="button" variant="secondary" size="sm" class="join-item h-10" onclick={() => setQty(max)}>
					MAX
				</Button>
			</div>
		</div>
		<div class="min-w-0">
			<label for={priceId} class="field-label"><span class="font-mono opacity-60">2.</span> Price / unit</label>
			<div class="join w-full">
				<span
					class="join-item flex h-10 items-center rounded-sm border border-line/20 bg-surface-2 px-2.5 font-mono text-sm text-fg-muted"
				>
					$
				</span>
				<input
					type="number"
					id={priceId}
					name="pricePerUnit"
					min="1"
					value={price}
					oninput={(e) => setPrice(parseInt(e.currentTarget.value) || 0)}
					class="field-control join-item h-10 min-w-0 flex-1 rounded-sm px-2 font-mono text-sm"
				/>
			</div>
		</div>
	</div>
{/snippet}

<PageContainer maxWidth="5xl">
	<BackLink href="/market" label="Market" class="-ml-3 self-start" />

	<!-- Ticker header -->
	<header class="panel animate-rise-in overflow-hidden rounded-sm">
		<div
			class="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 bg-surface-0/40 px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted"
		>
			<span>PsyOps Exchange · {data.itemType === "resource" ? "Commodities" : "Goods"} desk</span>
			<span class="text-fg-faint">{ticker} · {data.itemName} · UTC</span>
		</div>

		<div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 px-4 pt-3 sm:px-5">
			<div class="flex min-w-0 items-center gap-3">
				<div class="panel-muted flex size-11 shrink-0 items-center justify-center rounded-sm">
					<ResourceIcon name={data.itemName} class="size-7" />
				</div>
				<div class="min-w-0">
					<h1 class="break-words font-serif text-xl font-bold text-fg sm:text-2xl">{goodLabel(data.itemName)}</h1>
					<p class="font-mono text-[10px] uppercase tracking-wide text-fg-muted">
						{data.itemType === "resource" ? "Raw material" : "Goods"} ·
						<span class="text-fg-soft">{data.userItemQuantity.toLocaleString()}</span> in stock
					</p>
				</div>
			</div>

			<div class="flex flex-wrap items-end gap-3">
				<div class="text-right">
					<p class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-faint">
						{hover ? pointTime(hover.t) : "Last quote"}
					</p>
					{#key shownPrice}
						<p class="animate-tick data text-3xl font-bold tabular-nums text-fg sm:text-4xl">
							{shownPrice !== null ? money(shownPrice) : "—"}
						</p>
					{/key}
					{#if hover}
						<p class="font-mono text-[10px] text-fg-muted">
							{#if hover.volume}
								{hover.volume.toLocaleString()} {hover.volume === 1 ? "unit" : "units"}
							{/if}
						</p>
					{:else if rangeChange !== null}
						<p
							class="font-mono text-[10px] font-semibold tabular-nums {rangeChange >= 0
								? 'text-positive'
								: 'text-hostile'}"
						>
							{rangeChange >= 0 ? "▲" : "▼"}
							{Math.abs(rangeChange).toFixed(1)}% <span class="font-normal opacity-70">{range}</span>
						</p>
					{/if}
				</div>

				<!-- Range selector -->
				<div class="flex rounded-sm border border-line/15 bg-surface-2 p-0.5" role="group" aria-label="Time range">
					{#each Object.keys(RANGES) as Range[] as r}
						<button
							type="button"
							aria-pressed={range === r}
							class="tap-target press-spring rounded-xs px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase transition-colors {range ===
							r
								? 'bg-primary text-primary-content'
								: 'text-fg-muted hover:text-fg'}"
							onclick={() => {
								range = r;
								hover = null;
							}}
						>
							{r}
						</button>
					{/each}
				</div>
			</div>
		</div>

		<!-- Quote strip -->
		<dl class="mt-3 grid grid-cols-3 divide-x divide-line/10 border-t border-line/10 sm:grid-cols-6">
			{#each quoteCells as cell (cell.label)}
				<div class="min-w-0 px-3 py-2">
					<dt class="truncate text-[9px] uppercase tracking-wide text-fg-faint">{cell.label}</dt>
					<dd class="truncate font-mono text-sm font-bold tabular-nums {cell.cls}">{cell.value}</dd>
				</div>
			{/each}
		</dl>
	</header>

	<!-- Market chart, framed -->
	<section class="panel animate-rise-in overflow-hidden rounded-sm">
		<div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/10 px-4 py-2">
			<h2 class="section-title">Market chart · {range}</h2>
			<span class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-faint">{ticker} · $ per unit</span>
		</div>
		<div class="px-1 py-1">
			<PriceChart
				points={series}
				start={rangeStart}
				end={data.now}
				height={260}
				reference={bestAskPrice !== null ? { value: bestAskPrice, label: "Ask" } : null}
				formatTime={hover ? pointTime : axisTime}
				bind:active={hover}
			/>
		</div>
		<div
			class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line/10 px-4 py-1.5 font-mono text-[9px] uppercase tracking-wide text-fg-faint"
		>
			<span>
				O {data.openingPrice != null ? money(data.openingPrice) : "—"} · H {rangeHigh !== null ? money(rangeHigh) : "—"} ·
				L {rangeLow !== null ? money(rangeLow) : "—"} · C {lastTrade !== null ? money(lastTrade) : "—"}
			</span>
			<span>Vol {rangeVolume.toLocaleString()}</span>
		</div>
	</section>

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
		<!-- Best offer: the market shows only the cheapest ask, never the rest of the book. -->
		<section class="panel animate-rise-in overflow-hidden rounded-sm">
			<div class="flex items-center justify-between gap-3 border-b border-line/10 px-4 py-2">
				<h2 class="section-title">Order book · best offer</h2>
				{#if data.taxRate}
					<span class="font-mono text-[10px] text-warning">+{data.taxRate}% tax</span>
				{/if}
			</div>

			{#if data.bestOffer}
				{const listing = $derived(data.bestOffer)}
				{const buyQty = $derived(buyQuantities[listing.id] || 1)}
				{const itemCost = $derived(listing.pricePerUnit * buyQty)}
				{const taxAmount = $derived(data.taxRate ? Math.floor((itemCost * data.taxRate) / 100) : 0)}
				<ol class="divide-y divide-line/10">
					<li
						out:vanish
						bind:this={rowEls[listing.id]}
						class="relative flex animate-rise-in flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
					>
						<span
							aria-hidden="true"
							class="pointer-events-none absolute inset-y-1 right-0 bg-positive/10 transition-[width] duration-500"
							style="width: {Math.max(4, (listing.quantity / deepest) * 100)}%"
						></span>
						<div class="relative flex min-w-0 flex-1 items-center gap-3">
							<div class="w-24 shrink-0">
								<p class="data text-lg font-bold leading-tight text-positive-fg">
									${listing.pricePerUnit.toLocaleString()}
								</p>
								<p class="text-[10px] text-fg-muted">
									<span class="font-mono">{listing.quantity.toLocaleString()}</span> units
								</p>
							</div>
							<UserLink id={listing.sellerId} name={listing.sellerName} avatar={listing.sellerAvatar} size="sm" />
							<Badge tone="green" size="xs" class="ml-auto shrink-0 sm:ml-0">Best</Badge>
						</div>

						<div class="relative flex items-center gap-2">
							<form
								method="POST"
								action="?/buyListing"
								use:enhance={submitWith(() => rowEls[listing.id] ?? ticketEl)}
								class="flex flex-1 items-center gap-2 sm:flex-none"
							>
								<input type="hidden" name="listingId" value={listing.id} />
								<input
									type="number"
									name="quantity"
									min="1"
									max={listing.quantity}
									value={buyQty}
									aria-label="Units to buy"
									class="field-control h-10 w-16 rounded-sm px-2 text-center font-mono text-sm"
									oninput={(e) => {
										buyQuantities[listing.id] = parseInt(e.currentTarget.value) || 1;
									}}
								/>
								<span
									class="flex-1 text-right font-mono text-sm tabular-nums text-fg sm:w-24"
									title={taxAmount ? `incl. $${taxAmount.toLocaleString()} tax` : undefined}
								>
									${(itemCost + taxAmount).toLocaleString()}
								</span>
								<Button type="submit" size="sm" variant="primary" disabled={submitting}>Buy</Button>
							</form>
							{#if data.governmentState}
								<form method="POST" action="?/buyListingAsState" use:enhance={submitWith(() => rowEls[listing.id])}>
									<input type="hidden" name="listingId" value={listing.id} />
									<input type="hidden" name="quantity" value={buyQty} />
									<Button
										type="submit"
										disabled={submitting}
										size="sm"
										variant="soft-amber"
										icon={FluentBuildingGovernment20Filled}
										title="Buy for {data.governmentState
											.name} (treasury ${data.governmentState.treasuryBalance.toLocaleString()})"
									>
										<span class="sr-only sm:not-sr-only">State</span>
									</Button>
								</form>
							{/if}
						</div>
					</li>
				</ol>
			{:else}
				<div class="panel-muted m-3 rounded-sm px-4 py-6 text-center">
					<p class="text-sm text-fg-muted">No asks on the board.</p>
				</div>
			{/if}
		</section>

		<!-- Sell order ticket -->
		<section bind:this={ticketEl} class="paper animate-rise-in overflow-hidden rounded-sm">
			<div class="flex items-start justify-between gap-2 border-b-2 border-double border-ink/40 px-4 py-2">
				<div class="min-w-0">
					<p class="font-serif text-lg font-bold leading-none">Sell Order</p>
					<p class="mt-0.5 truncate font-mono text-[8px] uppercase tracking-[0.18em] opacity-60">
						Exchange ticket · {goodLabel(data.itemName)}
					</p>
				</div>
				<div class="shrink-0 text-right">
					<p class="font-mono text-[8px] uppercase tracking-wide opacity-55">Ticket no.</p>
					<p class="font-mono text-xs font-bold">{ticketNo}</p>
					<span class="stamp mt-1 inline-block text-[8px]" style="--stamp-tilt: -4deg; --color-stamp: {ticketStampInk}">
						{ticketStatus}
					</span>
				</div>
			</div>

			<div class="px-4 py-3">
				{#if data.myListing && !isEditing}
					{const cmp = $derived(priceVsMarket(data.myListing.pricePerUnit))}
					<dl class="space-y-2 text-sm">
						<div class="flex justify-between gap-3 border-b border-dashed border-ink/20 pb-1.5">
							<dt class="opacity-60"><span class="font-mono opacity-60">1.</span> Units</dt>
							<dd class="font-mono">{data.myListing.quantity.toLocaleString()}</dd>
						</div>
						<div class="flex justify-between gap-3 border-b border-dashed border-ink/20 pb-1.5">
							<dt class="opacity-60"><span class="font-mono opacity-60">2.</span> Ask</dt>
							<dd class="text-right">
								<span class="font-mono font-bold text-[color:var(--color-stamp)]"
									>${data.myListing.pricePerUnit.toLocaleString()}</span
								>
								{#if cmp}<span class="block text-[10px] {cmp.cls}">{cmp.label}</span>{/if}
							</dd>
						</div>
						<div class="flex justify-between gap-3 pt-1">
							<dt class="opacity-60"><span class="font-mono opacity-60">3.</span> Value</dt>
							<dd class="font-mono font-bold">
								${(data.myListing.quantity * data.myListing.pricePerUnit).toLocaleString()}
							</dd>
						</div>
					</dl>
					<div class="mt-4 flex gap-2">
						<Button variant="secondary" size="sm" grow icon={FluentEdit20Filled} onclick={startEditing}>Amend</Button>
						<form
							method="POST"
							action="?/removeListing"
							use:confirmSubmit={{
								title: "Withdraw this order?",
								body: "Units go back to your stock. You can't list again for an hour.",
								confirmLabel: "Withdraw",
								danger: true
							}}
							use:enhance={withToast}
							class="flex flex-1"
						>
							<input type="hidden" name="listingId" value={data.myListing.id} />
							<Button type="submit" variant="soft-red" size="sm" grow icon={FluentDelete20Filled} disabled={submitting}>
								Withdraw
							</Button>
						</form>
					</div>
				{:else if data.myListing && isEditing}
					{const cmp = $derived(priceVsMarket(editPrice))}
					<form
						method="POST"
						action="?/updateListing"
						use:enhance={submitWith(
							() => ticketEl,
							() => (isEditing = false)
						)}
						class="space-y-3"
					>
						<input type="hidden" name="listingId" value={data.myListing.id} />
						{@render qtyPrice(
							"edit-qty",
							"edit-price",
							totalAvailableForListing,
							editQty,
							(n) => (editQty = n),
							editPrice,
							(n) => (editPrice = n)
						)}
						{#if cmp}<p class="text-[10px] {cmp.cls}">{cmp.label}</p>{/if}
						<p class="flex justify-between border-t border-dashed border-ink/20 pt-2 text-sm">
							<span class="opacity-60"><span class="font-mono opacity-60">3.</span> Value</span>
							<span class="font-mono font-bold">${(editQty * editPrice).toLocaleString()}</span>
						</p>
						<div class="flex gap-2">
							<Button
								type="button"
								variant="secondary"
								size="sm"
								grow
								icon={FluentDismiss20Filled}
								onclick={() => (isEditing = false)}
							>
								Cancel
							</Button>
							<Button type="submit" size="sm" grow icon={FluentCheckmark20Filled} disabled={submitting}>Save</Button>
						</div>
					</form>
				{:else if data.userItemQuantity > 0 && cooldownTimeRemaining <= 0}
					{const cmp = $derived(priceVsMarket(createPrice))}
					<form method="POST" action="?/createListing" use:enhance={submitWith(() => ticketEl)} class="space-y-3">
						{@render qtyPrice(
							"create-qty",
							"create-price",
							data.userItemQuantity,
							createQty,
							(n) => (createQty = n),
							createPrice,
							(n) => (createPrice = n)
						)}
						{#if cmp}<p class="text-[10px] {cmp.cls}">{cmp.label}</p>{/if}
						<p class="flex justify-between border-t border-dashed border-ink/20 pt-2 text-sm">
							<span class="opacity-60"><span class="font-mono opacity-60">3.</span> Value</span>
							<span class="font-mono font-bold">${(createQty * createPrice).toLocaleString()}</span>
						</p>
						<Button
							type="submit"
							size="sm"
							block
							icon={FluentAdd20Filled}
							disabled={submitting || createQty < 1 || createQty > data.userItemQuantity || createPrice < 1}
						>
							Post ask
						</Button>
					</form>
				{:else if cooldownTimeRemaining > 0}
					<p class="flex items-center gap-2 text-sm text-[color:var(--color-stamp)]">
						<FluentClock20Filled class="size-4 shrink-0" />
						Next order in <span class="font-mono">{cooldownDisplay}</span>
					</p>
				{:else}
					<p class="text-sm text-fg-muted">No {goodLabel(data.itemName)} in stock to sell.</p>
				{/if}
			</div>

			<!-- Ticket stub -->
			<div
				class="flex items-center justify-between gap-2 border-t border-dashed border-ink/35 px-4 py-1.5 font-mono text-[8px] uppercase tracking-[0.16em] opacity-55"
			>
				<span>
					Good for {data.myListing && !isEditing ? data.myListing.quantity : isEditing ? editQty : createQty} units
				</span>
				<span>{data.myListing ? "Void if amended" : "Void unless signed"}</span>
			</div>
		</section>
	</div>

	{#if data.calls.length}
		<section class="panel space-y-4 p-4" aria-label="Price calls">
			{#each data.calls as call (call.subject)}
				<CallIt
					view={call}
					question={call.open
						? "Where does tomorrow close?"
						: call.outcome === null
							? "Your call for today"
							: "Your call for yesterday"}
					options={[
						{ id: "up", label: "Higher" },
						{ id: "flat", label: "Unchanged" },
						{ id: "down", label: "Lower" }
					]}
				/>
			{/each}
		</section>
	{/if}

	{#if data.governedRegions.length}
		<RegionTradeDesk itemName={data.itemName} regions={data.governedRegions} desk={data.regionDesk} />
	{/if}
</PageContainer>

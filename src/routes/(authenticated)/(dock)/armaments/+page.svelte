<!-- src/routes/(authenticated)/(dock)/armaments/+page.svelte -->
<!-- The arms exchange: one card per good, a live order book, the licence desk
     and the player's own offers and shipments. Shared pieces live beside this
     page; rules and walkthroughs do not live on the trading screen. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import { Badge, Button, OddsRing, SearchSelect } from "#lib/component/ui/index.js";
	import { toast, toastResult } from "#lib/ui/toast.svelte.js";
	import {
		conditionGrade,
		deliveryHours,
		levyPercent,
		type ArmamentCategory,
		type ArmamentGood,
		type ArmsRoute
	} from "#lib/config/game/armaments.config.js";
	import DepthChart from "./DepthChart.svelte";
	import ConditionRing from "./ConditionRing.svelte";
	import GoodCard from "./GoodCard.svelte";
	import ShipmentProgress from "./ShipmentProgress.svelte";
	import StatBars from "./StatBars.svelte";
	import { GOOD_ICON } from "./icons.js";
	import { GRADE_LABEL, ROUTE, money, units, ago } from "./view.js";
	import type { ArmsProfile, MarketDelivery, MarketGood, MarketOffer } from "./view.js";
	import IconShield from "~icons/fluent/shield-20-regular";
	import IconWallet from "~icons/fluent/wallet-20-regular";
	import IconBox from "~icons/fluent/box-multiple-20-regular";
	import IconTruck from "~icons/fluent/vehicle-truck-profile-20-regular";
	import IconCertificate from "~icons/fluent/certificate-20-regular";
	import IconHistogram from "~icons/fluent/data-histogram-20-regular";
	import IconHistory from "~icons/fluent/history-20-regular";
	import IconTag from "~icons/fluent/tag-20-regular";
	import IconCart from "~icons/fluent/shopping-bag-20-regular";
	import IconCheck from "~icons/fluent/checkmark-circle-20-regular";
	import IconUndo from "~icons/fluent/arrow-undo-20-regular";
	import IconDismiss from "~icons/fluent/dismiss-20-regular";
	import IconScales from "~icons/fluent/scales-20-regular";
	import IconGlobe from "~icons/fluent/globe-20-regular";
	import IconGov from "~icons/fluent/building-government-20-regular";
	import IconArrowRight from "~icons/fluent/arrow-right-20-regular";

	let { data } = $props();

	const goods = $derived(data.goods as MarketGood[]);
	const offers = $derived(data.offers as MarketOffer[]);
	const profiles = $derived(data.profiles as unknown as Record<string, ArmsProfile>);
	const profile = (good: string) => profiles[good]!;
	const offersOf = (good: string) => offers.filter((o) => o.good === good && !o.mine);
	const bestAsk = (good: string) => offersOf(good).find((o) => !o.blocker) ?? offersOf(good)[0] ?? null;

	// ── Live clock for ETAs ───────────────────────────────────────────────
	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 20_000);
		return () => clearInterval(t);
	});

	// ── Filters ───────────────────────────────────────────────────────────
	let category = $state<"all" | ArmamentCategory>("all");
	let reachableOnly = $state(false);
	const cards = $derived(
		goods.filter(
			(g) =>
				(category === "all" || profile(g.good).category === category) &&
				(!reachableOnly || offersOf(g.good).some((o) => !o.blocker))
		)
	);

	const stockUnits = $derived(goods.reduce((n, g) => n + g.held, 0));
	const inTransit = $derived((data.deliveries as MarketDelivery[]).filter((d) => !d.deliveredAt));

	// ── Order book ────────────────────────────────────────────────────────
	let bookGood = $state("rifles");
	// The book follows the category tabs instead of listing every good again.
	const bookGoods = $derived(goods.filter((g) => category === "all" || profile(g.good).category === category));
	const activeBookGood = $derived(
		bookGoods.some((g) => g.good === bookGood) ? bookGood : (bookGoods[0]?.good ?? bookGood)
	);
	const book = $derived(offersOf(activeBookGood));
	const bookMeta = $derived(goods.find((g) => g.good === activeBookGood)!);

	// ── Trade drawer ──────────────────────────────────────────────────────
	let dialog: HTMLDialogElement | undefined = $state();
	let drawerGood = $state<string | null>(null);
	let compareGood = $state("");
	let tab = $state<"buy" | "sell">("buy");
	const drawer = $derived(drawerGood ? (goods.find((g) => g.good === drawerGood) ?? null) : null);
	const compare = $derived(compareGood ? (goods.find((g) => g.good === compareGood) ?? null) : null);

	function openDrawer(good: string, mode: "buy" | "sell" = "buy", offerId: number | null = null) {
		drawerGood = good;
		tab = mode;
		compareGood = "";
		pickedId = offerId ?? bestAsk(good)?.id ?? null;
		buyQty = 1;
		const g = goods.find((x) => x.good === good)!;
		grade = g.fresh > 0 || g.used === 0 ? "new" : "used";
		sellQty = Math.max(1, Math.min(10, grade === "new" ? g.fresh : g.used));
		price = grade === "new" ? g.guide : g.usedGuide;
		buyerMode = "open";
		targetId = undefined;
		dialog?.showModal();
	}
	const closeDrawer = () => dialog?.close();

	// Buy
	let pickedId = $state<number | null>(null);
	let buyQty = $state(1);
	const picked = $derived(drawer ? (offersOf(drawer.good).find((o) => o.id === pickedId) ?? null) : null);
	const buyTotal = $derived(picked ? picked.pricePerUnit * buyQty : 0);
	const buyBlock = $derived(
		!picked
			? "Pick an offer."
			: picked.blocker
				? picked.blocker
				: !Number.isInteger(buyQty) || buyQty < 1 || buyQty > picked.quantity
					? `Choose 1 to ${units(picked.quantity)} units.`
					: buyTotal > data.wallet
						? "Your wallet can't cover it."
						: null
	);

	// Sell
	let grade = $state<"new" | "used">("new");
	let sellQty = $state(1);
	let price = $state(1);
	let buyerMode = $state<"open" | "state">("open");
	let targetId = $state<string | undefined>();
	const sellAvail = $derived(drawer ? (grade === "new" ? drawer.fresh : drawer.used) : 0);
	const sellBand = $derived(drawer ? (grade === "new" ? drawer.band : drawer.usedBand) : { min: 1, max: 1 });
	const sellGuide = $derived(drawer ? (grade === "new" ? drawer.guide : drawer.usedGuide) : 1);
	const sellCondition = $derived(drawer ? (grade === "new" ? 100 : drawer.usedCondition) : 100);
	const target = $derived(
		buyerMode === "state" && targetId ? (data.states.find((s) => String(s.id) === targetId) ?? null) : null
	);
	const sellRoute = $derived<ArmsRoute>(target ? target.route : "domestic");
	const sellLevy = $derived(levyPercent(sellRoute));
	const proceeds = $derived(Math.floor(sellQty * price * (1 - sellLevy / 100)));
	const stateItems = $derived(
		data.states
			.filter((s) => s.id !== data.state?.id)
			.map((s) => ({ id: s.id, name: s.name, hint: s.route === "foreign" ? "foreign · licence" : "bloc partner" }))
	);
	const sellBlock = $derived(
		!data.state
			? "You need a residence to trade arms."
			: sellAvail < 1
				? `You hold no ${grade === "new" ? "new" : "second-hand"} units of this.`
				: !Number.isInteger(sellQty) || sellQty < 1 || sellQty > sellAvail
					? `Choose 1 to ${units(sellAvail)} units.`
					: !Number.isInteger(price) || price < sellBand.min || price > sellBand.max
						? `Price must be ${units(sellBand.min)}–${units(sellBand.max)}.`
						: buyerMode === "state" && !target
							? "Choose the buying state."
							: null
	);

	const submit =
		(after?: () => void) =>
		() =>
		async ({ result, update }: { result: { type: string; data?: unknown }; update: () => Promise<void> }) => {
			await update();
			toastResult(result);
			const message = (result.data as { message?: unknown } | undefined)?.message;
			if (result.type === "success") {
				if (typeof message === "string") toast.success(message);
				after?.();
			}
		};
</script>

<svelte:head><title>Armaments exchange · PsyOps</title></svelte:head>

<PageContainer maxWidth="6xl">
	<header class="panel arms-hero relative overflow-hidden rounded-sm">
		<div class="relative flex flex-wrap items-center gap-4 p-4 sm:p-5">
			<span
				class="grid size-14 shrink-0 place-items-center rounded-full bg-primary/15 text-primary-fg ring-1 ring-primary/30"
			>
				<IconShield class="size-7" />
			</span>
			<div class="min-w-0 flex-1">
				<p class="section-title">Arms exchange</p>
				<h1 class="mt-0.5 font-serif text-2xl leading-tight font-bold text-fg sm:text-3xl">Armaments market</h1>
				<div class="mt-2 flex flex-wrap gap-1.5">
					{#if data.state}
						<Badge tone="blue" icon={IconGov}>Trading from {data.state.name}</Badge>
					{:else}
						<Badge tone="red">No residence — trading closed</Badge>
					{/if}
					{#if data.authority}
						<Badge tone="amber" icon={IconCertificate}>
							Licensing office · {data.authority === "president" ? "president" : "defence minister"}
						</Badge>
					{/if}
				</div>
			</div>
		</div>
		<dl class="relative grid grid-cols-2 border-t border-line/15">
			<div class="flex min-w-0 items-center gap-2.5 p-3">
				<IconWallet class="size-5 shrink-0 text-positive-fg" />
				<div class="min-w-0">
					<dt class="section-title">Treasury</dt>
					<dd class="data truncate text-lg text-fg">{money(data.wallet)}</dd>
				</div>
			</div>
			<div class="flex min-w-0 items-center gap-2.5 p-3">
				<IconBox class="size-5 shrink-0 text-primary-fg" />
				<div class="min-w-0">
					<dt class="section-title">Stock</dt>
					<dd class="data truncate text-lg text-fg">{units(stockUnits)}</dd>
				</div>
			</div>
		</dl>
	</header>

	<div class="mt-4 flex flex-wrap items-center justify-between gap-2">
		<div class="flex max-w-full gap-1 overflow-x-auto rounded-sm bg-surface-3 p-1" role="tablist" aria-label="Category">
			{#each [{ id: "all", label: "All" }, ...data.categories] as c (c.id)}
				<button
					type="button"
					role="tab"
					aria-selected={category === c.id}
					class="shrink-0 rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors {category === c.id
						? 'bg-surface-7 text-fg shadow-sm'
						: 'text-fg-muted hover:text-fg'}"
					onclick={() => (category = c.id as typeof category)}
				>
					{c.label}
				</button>
			{/each}
		</div>
		<label class="flex items-center gap-2 text-xs text-fg-muted">
			<input type="checkbox" bind:checked={reachableOnly} class="accent-(--color-primary)" />
			Only what I can buy
		</label>
	</div>

	<div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
		{#each cards as g (g.good)}
			<GoodCard
				good={g}
				profile={profile(g.good)}
				categoryLabel={data.categories.find((c) => c.id === profile(g.good).category)?.label ?? ""}
				ask={bestAsk(g.good)}
				onBuy={() => openDrawer(g.good, "buy")}
				onSell={() => openDrawer(g.good, "sell")}
			/>
		{:else}
			<p class="panel p-4 text-sm text-fg-muted sm:col-span-2 lg:col-span-3">No goods in this view.</p>
		{/each}
	</div>

	<!-- Order book and tape -->
	<div class="mt-4 grid gap-4 lg:grid-cols-5">
		<section class="panel min-w-0 rounded-sm p-4 lg:col-span-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="section-title flex items-center gap-1.5"><IconHistogram class="size-4" /> Order book</h2>
				<span class="data text-[11px] text-fg-faint">Band {money(bookMeta.band.min)}–{money(bookMeta.band.max)}</span>
			</div>
			<div class="mt-2 flex max-w-full gap-1 overflow-x-auto">
				{#each bookGoods as g (g.good)}
					<button
						type="button"
						class="shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] transition-colors {activeBookGood === g.good
							? 'border-primary/50 bg-primary/15 text-primary-fg'
							: 'border-line/20 text-fg-muted hover:text-fg'}"
						onclick={() => (bookGood = g.good)}
						aria-pressed={activeBookGood === g.good}
					>
						{profile(g.good).label}
					</button>
				{/each}
			</div>
			<div class="mt-3">
				<DepthChart
					asks={book.map((o) => ({ price: o.pricePerUnit, quantity: o.quantity, buyable: !o.blocker }))}
					guide={bookMeta.guide}
					label="Depth of offers for {profile(activeBookGood).label}"
				/>
			</div>
			{#if book.length}
				<ul class="mt-2 divide-y divide-line/10">
					{#each book as o (o.id)}
						<li class="flex min-w-0 items-center gap-3 py-2">
							<span class="data w-16 shrink-0 text-sm text-fg">{money(o.pricePerUnit)}</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-xs text-fg">{units(o.quantity)} × · {o.sellerName}</span>
								<span class="block truncate text-[10px] text-fg-faint">
									{o.sellerStateName}{o.targetName ? ` → ${o.targetName}` : ""} · {GRADE_LABEL[
										conditionGrade(o.condition)
									]}
								</span>
							</span>
							<ConditionRing condition={o.condition} />
							<Badge tone={ROUTE[o.route].tone} size="xs">{ROUTE[o.route].label}</Badge>
							<Button
								size="xs"
								variant={o.blocker ? "ghost" : "secondary"}
								onclick={() => openDrawer(o.good, "buy", o.id)}
							>
								{o.blocker ? "View" : "Trade"}
							</Button>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-3 text-sm text-fg-muted">No offers for {profile(activeBookGood).label}.</p>
			{/if}
		</section>

		<section class="panel min-w-0 rounded-sm p-4 lg:col-span-2">
			<h2 class="section-title flex items-center gap-1.5"><IconHistory class="size-4" /> Recent trades</h2>
			{#if data.trades.length}
				<ol class="mt-3 max-h-[26rem] space-y-1 overflow-y-auto pr-1">
					{#each data.trades as t (t.id)}
						{@const Icon = GOOD_ICON[t.good as ArmamentGood]}
						<li class="flex min-w-0 items-center gap-2 rounded-sm px-1.5 py-1 hover:bg-surface-3">
							<Icon class="size-4 shrink-0 text-fg-faint" />
							<span class="min-w-0 flex-1">
								<span class="block truncate text-xs text-fg">
									{units(t.quantity)}
									{profile(t.good).label.toLowerCase()} @ <span class="data">{money(t.pricePerUnit)}</span>
								</span>
								<span class="block truncate text-[10px] text-fg-faint">
									{t.from} → {t.to} · {ago(t.createdAt, now)}
								</span>
							</span>
							<Badge tone={ROUTE[t.route as ArmsRoute]?.tone ?? "neutral"} size="xs">
								{ROUTE[t.route as ArmsRoute]?.label ?? t.route}
							</Badge>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="mt-3 text-sm text-fg-muted">No trades this week.</p>
			{/if}
		</section>
	</div>

	<!-- Licence desk -->
	{#if data.authority}
		<section class="panel mt-4 rounded-sm p-4">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="section-title flex items-center gap-1.5"><IconCertificate class="size-4" /> Export licence desk</h2>
				<span class="data text-[11px] text-fg-faint">{data.licenceQueue.length} pending</span>
			</div>
			{#if data.licenceQueue.length}
				<ul class="mt-3 grid gap-2 md:grid-cols-2">
					{#each data.licenceQueue as o (o.id)}
						{@const Icon = GOOD_ICON[o.good as ArmamentGood]}
						<li class="panel-muted flex min-w-0 flex-wrap items-center gap-3 rounded-sm p-3">
							<span class="grid size-9 shrink-0 place-items-center rounded-sm bg-primary/15 text-primary-fg">
								<Icon class="size-5" />
							</span>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold text-fg">
									{units(o.quantity)}
									{profile(o.good).label.toLowerCase()} → {o.targetName}
								</p>
								<p class="data truncate text-[11px] text-fg-muted">
									{o.sellerName} · {money(o.pricePerUnit)}/unit · levy {money(
										(o.quantity * o.pricePerUnit * data.rules.exportTax) / 100
									)}
								</p>
							</div>
							<div class="flex gap-1.5">
								<form method="POST" action="?/approve" use:enhance={submit()}>
									<input type="hidden" name="listingId" value={o.id} />
									<Button type="submit" size="xs" variant="primary" icon={IconCheck}>Grant</Button>
								</form>
								<form method="POST" action="?/reject" use:enhance={submit()}>
									<input type="hidden" name="listingId" value={o.id} />
									<Button type="submit" size="xs" variant="ghost">Refuse</Button>
								</form>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-3 text-sm text-fg-muted">No licence requests waiting.</p>
			{/if}
		</section>
	{/if}

	<!-- My offers and shipments -->
	<div class="mt-4 grid gap-4 lg:grid-cols-2">
		<section class="panel min-w-0 rounded-sm p-4">
			<h2 class="section-title flex items-center gap-1.5"><IconTag class="size-4" /> Your offers</h2>
			{#if data.myOffers.length}
				<ul class="mt-3 space-y-2">
					{#each data.myOffers as o (o.id)}
						<li class="panel-muted flex min-w-0 items-center gap-3 rounded-sm px-3 py-2">
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm text-fg">
									{units(o.quantity)}
									{profile(o.good).label.toLowerCase()} · <span class="data">{money(o.pricePerUnit)}</span>
								</p>
								<p class="truncate text-[11px] text-fg-faint">
									{o.targetName ? `for ${o.targetName}` : "own state & bloc"} · {GRADE_LABEL[
										conditionGrade(o.condition)
									]}
									<span class="data">({o.condition}%)</span>
								</p>
							</div>
							{#if !o.licensed}
								<Badge tone="amber" size="xs">Licence pending</Badge>
							{:else if o.exportLicence}
								<Badge tone="green" size="xs">Licensed</Badge>
							{:else}
								<Badge tone="green" size="xs">Live</Badge>
							{/if}
							{#if !o.exportLicence || !o.licensed}
								<form method="POST" action="?/withdraw" use:enhance={submit()}>
									<input type="hidden" name="listingId" value={o.id} />
									<Button type="submit" size="xs" variant="ghost" icon={IconUndo} aria-label="Withdraw offer">
										Withdraw
									</Button>
								</form>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-3 text-sm text-fg-muted">Nothing on offer. Pick a card and choose Sell.</p>
			{/if}
		</section>

		<section class="panel min-w-0 rounded-sm p-4">
			<div class="flex items-baseline justify-between gap-2">
				<h2 class="section-title flex items-center gap-1.5"><IconTruck class="size-4" /> Deliveries</h2>
				<span class="data text-[11px] text-fg-faint">{inTransit.length} in transit</span>
			</div>
			{#if data.deliveries.length}
				<ul class="mt-3 space-y-3">
					{#each data.deliveries as d (d.id)}
						{@const delivery = d as MarketDelivery}
						<li class="min-w-0">
							<div class="flex min-w-0 items-baseline gap-2">
								<p class="min-w-0 flex-1 truncate text-sm text-fg">
									{units(delivery.quantity)}
									{profile(delivery.good).label.toLowerCase()}
									<span class="text-[11px] text-fg-faint">from {delivery.from}</span>
								</p>
								<Badge tone={ROUTE[delivery.route]?.tone ?? "neutral"} size="xs">
									{ROUTE[delivery.route]?.label ?? delivery.route}
								</Badge>
							</div>
							<div class="mt-1.5">
								<ShipmentProgress
									createdAt={delivery.createdAt}
									arrivesAt={delivery.arrivesAt}
									deliveredAt={delivery.deliveredAt}
									{now}
								/>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-3 text-sm text-fg-muted">No shipments yet.</p>
			{/if}
		</section>
	</div>
</PageContainer>

<!-- Trade drawer -->
<dialog
	bind:this={dialog}
	class="arms-drawer bg-surface-2 text-fg"
	aria-labelledby="arms-drawer-title"
	onclose={() => (drawerGood = null)}
	onclick={(e) => e.target === dialog && closeDrawer()}
>
	{#if drawer}
		<div class="flex h-full flex-col">
			<header class="flex items-start gap-3 border-b border-line/15 p-4">
				<span class="grid size-12 shrink-0 place-items-center rounded-sm bg-primary/15 text-primary-fg">
					<IconShield class="size-6" />
				</span>
				<div class="min-w-0 flex-1">
					<h2 id="arms-drawer-title" class="font-serif text-xl font-bold text-fg">{profile(drawer.good).label}</h2>
					<p class="text-xs text-fg-muted">{profile(drawer.good).blurb}</p>
				</div>
				<button
					type="button"
					class="rounded-sm p-1 text-fg-muted hover:bg-surface-5 hover:text-fg"
					onclick={closeDrawer}
					aria-label="Close"
				>
					<IconDismiss class="size-5" />
				</button>
			</header>

			<div class="flex-1 space-y-4 overflow-y-auto p-4">
				<div class="flex items-center gap-3">
					<OddsRing
						value={drawer.demand + drawer.supply ? drawer.demand / (drawer.demand + drawer.supply) : 0.5}
						size={56}
						label="Demand share"
					/>
					<div class="grid min-w-0 flex-1 grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
						<div>
							<p class="text-fg-faint">Guide</p>
							<p class="data text-sm text-fg">{money(drawer.guide)}</p>
						</div>
						<div>
							<p class="text-fg-faint">Last trade</p>
							<p class="data text-sm text-fg">{drawer.lastPrice ? money(drawer.lastPrice) : "—"}</p>
						</div>
						<div>
							<p class="text-fg-faint">On offer</p>
							<p class="data text-sm text-fg">{units(drawer.supply)}</p>
						</div>
					</div>
				</div>

				<section class="rounded-sm border border-line/15 p-3">
					<div class="flex items-center justify-between gap-2">
						<h3 class="section-title flex items-center gap-1.5"><IconScales class="size-4" /> Compare</h3>
						<select
							bind:value={compareGood}
							class="field-control rounded-sm px-2 py-1 text-xs"
							aria-label="Compare with"
						>
							<option value="">Pick hardware…</option>
							{#each goods.filter((g) => g.good !== drawer.good) as g (g.good)}
								<option value={g.good}>{profile(g.good).label}</option>
							{/each}
						</select>
					</div>
					<div class="mt-3">
						<StatBars stats={profile(drawer.good).stats} compare={compare ? profile(compare.good).stats : null} />
					</div>
					{#if compare}
						<p class="mt-2 flex flex-wrap gap-x-3 text-[10px] text-fg-faint">
							<span class="inline-flex items-center gap-1">
								<span class="size-2 rounded-full bg-primary"></span>{profile(drawer.good).label}
								{money(drawer.guide)}
							</span>
							<span class="inline-flex items-center gap-1">
								<span class="size-2 rounded-full bg-friendly"></span>{profile(compare.good).label}
								{money(compare.guide)}
							</span>
						</p>
					{/if}
				</section>

				<section class="rounded-sm border border-line/15">
					<div class="grid grid-cols-2 border-b border-line/15" role="tablist" aria-label="Trade">
						{#each [{ id: "buy", label: "Buy", icon: IconCart }, { id: "sell", label: "Sell", icon: IconTag }] as t (t.id)}
							<button
								type="button"
								role="tab"
								aria-selected={tab === t.id}
								class="flex items-center justify-center gap-1.5 py-2 text-sm font-semibold transition-colors {tab ===
								t.id
									? 'bg-surface-4 text-fg'
									: 'text-fg-muted hover:text-fg'}"
								onclick={() => (tab = t.id as typeof tab)}
							>
								<t.icon class="size-4" />{t.label}
							</button>
						{/each}
					</div>

					{#if tab === "buy"}
						<div class="space-y-3 p-3">
							{#if offersOf(drawer.good).length}
								<fieldset class="min-w-0 space-y-1.5">
									<legend class="field-label">Offer</legend>
									{#each offersOf(drawer.good) as o (o.id)}
										<label
											class="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-sm border px-2.5 py-2 transition-colors {pickedId ===
											o.id
												? 'border-primary/50 bg-primary/10'
												: 'border-line/15 hover:bg-surface-3'}"
										>
											<input type="radio" name="offer-pick" value={o.id} bind:group={pickedId} class="sr-only" />
											<ConditionRing condition={o.condition} size={30} />
											<span class="min-w-0 flex-1">
												<span class="block truncate text-xs text-fg">
													<span class="data">{money(o.pricePerUnit)}</span> · {units(o.quantity)} · {o.sellerName}
												</span>
												<span class="block truncate text-[10px] {o.blocker ? 'text-hostile-fg' : 'text-fg-faint'}">
													{o.blocker ?? `${o.sellerStateName} · ~${deliveryHours(o.route, buyQty)} h`}
												</span>
											</span>
											<Badge tone={ROUTE[o.route].tone} size="xs">{ROUTE[o.route].label}</Badge>
										</label>
									{/each}
								</fieldset>
								{#if picked}
									<form method="POST" action="?/buy" use:enhance={submit(closeDrawer)} class="space-y-3">
										<input type="hidden" name="listingId" value={picked.id} />
										<div class="block">
											<label class="field-label" for="buy-quantity">Quantity</label>
											<div class="flex items-center gap-2">
												<button
													type="button"
													class="grid size-9 shrink-0 place-items-center rounded-sm border border-line/20 text-sm text-fg-muted transition-colors hover:text-fg disabled:opacity-40"
													onclick={() => (buyQty = Math.max(1, (Number(buyQty) || 1) - 1))}
													disabled={buyQty <= 1}
													aria-label="Decrease quantity"
												>
													−
												</button>
												<input
													id="buy-quantity"
													type="number"
													name="quantity"
													min="1"
													max={picked.quantity}
													bind:value={buyQty}
													class="field-control min-w-0 flex-1 rounded-sm px-2 py-1.5 text-sm"
													required
												/>
												<button
													type="button"
													class="grid size-9 shrink-0 place-items-center rounded-sm border border-line/20 text-sm text-fg-muted transition-colors hover:text-fg disabled:opacity-40"
													onclick={() => (buyQty = Math.min(picked.quantity, (Number(buyQty) || 0) + 1))}
													disabled={buyQty >= picked.quantity}
													aria-label="Increase quantity"
												>
													+
												</button>
											</div>
										</div>
										<dl class="grid grid-cols-2 gap-2 rounded-sm bg-surface-3 p-2 text-[11px] sm:grid-cols-3">
											<div>
												<dt class="text-fg-faint">Total</dt>
												<dd class="data text-sm {buyTotal > data.wallet ? 'text-hostile-fg' : 'text-fg'}">
													{money(buyTotal)}
												</dd>
											</div>
											<div>
												<dt class="text-fg-faint">Arrives</dt>
												<dd class="data text-sm text-fg">~{deliveryHours(picked.route, buyQty)} h</dd>
											</div>
											<div>
												<dt class="text-fg-faint">Condition</dt>
												<dd class="data text-sm text-fg">{picked.condition}%</dd>
											</div>
										</dl>
										{#if buyBlock}<p class="text-xs text-hostile-fg">{buyBlock}</p>{/if}
										<Button type="submit" block disabled={!!buyBlock} icon={IconCart}>Buy for {money(buyTotal)}</Button>
									</form>
								{/if}
							{:else}
								<p class="text-sm text-fg-muted">
									Nobody is offering {profile(drawer.good).label.toLowerCase()} right now.
								</p>
							{/if}
						</div>
					{:else}
						<form method="POST" action="?/list" use:enhance={submit(closeDrawer)} class="space-y-3 p-3">
							<input type="hidden" name="good" value={drawer.good} />
							<input type="hidden" name="grade" value={grade} />
							<div>
								<span class="field-label">Stock</span>
								<div class="grid grid-cols-2 gap-2">
									{#each [{ id: "new", label: "New", n: drawer.fresh, c: 100 }, { id: "used", label: "Second-hand", n: drawer.used, c: drawer.usedCondition }] as s (s.id)}
										<button
											type="button"
											class="flex items-center gap-2 rounded-sm border px-2.5 py-2 text-left transition-colors {grade ===
											s.id
												? 'border-primary/50 bg-primary/10'
												: 'border-line/15 hover:bg-surface-3'}"
											aria-pressed={grade === s.id}
											onclick={() => {
												grade = s.id as typeof grade;
												price = grade === "new" ? drawer.guide : drawer.usedGuide;
											}}
										>
											<ConditionRing condition={s.c} />
											<span class="min-w-0">
												<span class="block text-xs font-semibold text-fg">{s.label}</span>
												<span class="block text-[10px] text-fg-faint">{units(s.n)} held</span>
											</span>
										</button>
									{/each}
								</div>
							</div>
							<div class="grid grid-cols-2 gap-2">
								<label class="block min-w-0">
									<span class="field-label">Quantity</span>
									<input
										type="number"
										name="quantity"
										min="1"
										max={Math.max(1, sellAvail)}
										bind:value={sellQty}
										class="field-control w-full rounded-sm px-2 py-1.5 text-sm"
										required
									/>
								</label>
								<label class="block min-w-0">
									<span class="field-label flex justify-between">
										<span>Price each</span>
										<button
											type="button"
											class="text-[10px] text-primary-fg hover:underline"
											onclick={() => (price = sellGuide)}
										>
											guide {money(sellGuide)}
										</button>
									</span>
									<input
										type="number"
										name="pricePerUnit"
										min={sellBand.min}
										max={sellBand.max}
										bind:value={price}
										class="field-control w-full rounded-sm px-2 py-1.5 text-sm"
										required
									/>
								</label>
							</div>
							<div>
								<span class="field-label">Buyer</span>
								<div class="grid grid-cols-2 gap-2">
									<button
										type="button"
										class="flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs transition-colors {buyerMode ===
										'open'
											? 'border-primary/50 bg-primary/10 text-fg'
											: 'border-line/15 text-fg-muted'}"
										aria-pressed={buyerMode === "open"}
										onclick={() => (buyerMode = "open")}
									>
										<IconGov class="size-4" /> Own state &amp; bloc
									</button>
									<button
										type="button"
										class="flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs transition-colors {buyerMode ===
										'state'
											? 'border-primary/50 bg-primary/10 text-fg'
											: 'border-line/15 text-fg-muted'}"
										aria-pressed={buyerMode === "state"}
										onclick={() => (buyerMode = "state")}
									>
										<IconGlobe class="size-4" /> One state
									</button>
								</div>
								{#if buyerMode === "state"}
									<div class="mt-2">
										<SearchSelect
											items={stateItems}
											bind:value={targetId}
											name="targetStateId"
											showId
											placeholder="Choose the buying state…"
											searchPlaceholder="Search states…"
										/>
									</div>
								{/if}
							</div>
							<dl class="grid grid-cols-2 gap-2 rounded-sm bg-surface-3 p-2 text-[11px] sm:grid-cols-3">
								<div>
									<dt class="text-fg-faint">Route</dt>
									<dd class="text-sm text-fg">{ROUTE[sellRoute].label}</dd>
								</div>
								<div>
									<dt class="text-fg-faint">Levy</dt>
									<dd class="data text-sm text-fg">{sellLevy}%</dd>
								</div>
								<div>
									<dt class="text-fg-faint">You receive</dt>
									<dd class="data text-sm text-positive-fg">{money(proceeds)}</dd>
								</div>
							</dl>
							{#if sellRoute === "foreign"}<Badge tone="amber" size="xs" icon={IconCertificate}>
									Licence required
								</Badge>{/if}
							{#if sellBlock}<p class="text-xs text-hostile-fg">{sellBlock}</p>{/if}
							<Button
								type="submit"
								block
								disabled={!!sellBlock}
								icon={sellRoute === "foreign" ? IconCertificate : IconArrowRight}
							>
								{sellRoute === "foreign" ? "Request licence & list" : "Publish offer"}
							</Button>
						</form>
					{/if}
				</section>
			</div>
		</div>
	{/if}
</dialog>

<style>
	.arms-hero {
		background-image:
			radial-gradient(
				120% 140% at 100% 0%,
				color-mix(in oklab, var(--color-primary) 14%, transparent),
				transparent 60%
			),
			repeating-linear-gradient(
				135deg,
				color-mix(in oklab, var(--color-fg) 3%, transparent) 0 1px,
				transparent 1px 14px
			);
	}
	.arms-drawer {
		margin: 0 0 0 auto;
		width: min(30rem, 100vw);
		max-width: 100vw;
		height: 100dvh;
		max-height: 100dvh;
		padding: 0;
		border-left: 1px solid color-mix(in oklab, var(--color-line) 25%, transparent);
	}
	.arms-drawer[open] {
		animation: drawer-in 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.arms-drawer::backdrop {
		background: rgb(0 0 0 / 0.5);
		backdrop-filter: blur(2px);
	}
	@keyframes drawer-in {
		from {
			transform: translateX(100%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.arms-drawer[open] {
			animation: none;
		}
	}
</style>

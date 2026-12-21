<!-- One catalogue entry: a technical plate, stencil markings, the price
     ticket, the cheapest reachable offer and what the player already holds.
     Detailed stats live in the trade drawer. -->
<script lang="ts">
	import { Badge, Button } from "#lib/component/ui/index.js";
	import TrendLine from "./TrendLine.svelte";
	import { GOOD_ICON } from "./icons.js";
	import type { MarketGood, MarketOffer, ArmsProfile } from "./view.js";
	import { ROUTE, change, money, units } from "./view.js";
	import type { ArmamentCategory, ArmamentGood } from "#lib/config/game/armaments.config.js";

	let {
		good,
		profile,
		categoryLabel,
		ask,
		no,
		onBuy,
		onSell
	}: {
		good: MarketGood;
		profile: ArmsProfile;
		categoryLabel: string;
		ask: MarketOffer | null;
		no: number;
		onBuy: () => void;
		onSell: () => void;
	} = $props();

	const CATEGORY_TINT: Record<ArmamentCategory, string> = {
		small_arms: "bg-friendly/15 text-friendly-fg",
		heavy: "bg-hostile/15 text-hostile-fg",
		armour: "bg-primary/15 text-primary-fg"
	};

	const Icon = $derived(GOOD_ICON[good.good as ArmamentGood]);
	const pct = $derived(change(good.trend));
	const catalogueNo = $derived(String(no).padStart(2, "0"));
	const serial = $derived(good.good.slice(0, 4).toUpperCase());
	const inStock = $derived(good.held > 0);
</script>

<article class="panel group relative flex min-w-0 flex-col overflow-hidden rounded-sm">
	<!-- Stencil strip -->
	<div class="flex items-center justify-between gap-2 border-b border-line/10 bg-surface-0/40 px-3 py-1">
		<span class="font-mono text-[9px] uppercase tracking-[0.22em] text-fg-faint">
			Cat. {catalogueNo} · {categoryLabel}
		</span>
		<span class="font-mono text-[9px] uppercase tracking-[0.18em] {inStock ? 'text-positive-fg' : 'text-fg-faint'}">
			{inStock ? "In service" : "Out of stock"}
		</span>
	</div>

	<div class="p-3">
		<!-- Technical plate -->
		<div
			class="plate relative flex h-20 items-center justify-center overflow-hidden rounded-sm border border-line/15 bg-surface-2/60"
		>
			<span class="absolute left-1 top-1 size-2 border-l border-t border-line/40" aria-hidden="true"></span>
			<span class="absolute right-1 top-1 size-2 border-r border-t border-line/40" aria-hidden="true"></span>
			<span class="absolute bottom-1 left-1 size-2 border-b border-l border-line/40" aria-hidden="true"></span>
			<span class="absolute bottom-1 right-1 size-2 border-b border-r border-line/40" aria-hidden="true"></span>
			<span class="plate-grid absolute inset-0 opacity-50" aria-hidden="true"></span>
			<span class="relative grid size-12 place-items-center rounded-sm {CATEGORY_TINT[profile.category]}">
				<Icon class="size-8" />
			</span>
			<span class="absolute bottom-1 left-2 font-mono text-[8px] uppercase tracking-[0.2em] text-fg-faint">
				Plate {catalogueNo}
			</span>
			<span class="absolute right-2 top-1.5 font-mono text-[8px] uppercase tracking-[0.2em] text-fg-faint">
				{serial} · Fig. {no}
			</span>
		</div>

		<!-- Title and price ticket -->
		<div class="mt-2 flex items-start justify-between gap-2">
			<div class="min-w-0">
				<p class="truncate text-sm font-semibold uppercase tracking-wide text-fg">{profile.label}</p>
				<p class="truncate font-mono text-[9px] uppercase tracking-[0.16em] text-fg-faint">
					{categoryLabel} · class {serial}
				</p>
			</div>
			<div class="shrink-0 text-right">
				<p class="data text-base leading-none text-fg">{money(good.guide)}</p>
				<p
					class="mt-0.5 font-mono text-[10px] {pct > 0.5
						? 'text-positive-fg'
						: pct < -0.5
							? 'text-hostile-fg'
							: 'text-fg-faint'}"
				>
					{pct > 0 ? "+" : ""}{pct.toFixed(1)}% · 7d
				</p>
			</div>
		</div>

		<TrendLine prices={good.trend} class="mt-2 h-8 w-full" label="{profile.label} price over seven days" />

		<!-- Spec table -->
		<dl class="mt-2 grid grid-cols-3 divide-x divide-line/10 border-y border-line/10 py-1.5 text-[10px]">
			<div class="min-w-0 px-1.5">
				<dt class="text-[8px] uppercase tracking-wide text-fg-faint">On offer</dt>
				<dd class="data truncate text-fg">{units(good.supply)}</dd>
			</div>
			<div class="min-w-0 px-1.5">
				<dt class="text-[8px] uppercase tracking-wide text-fg-faint">Traded 7d</dt>
				<dd class="data truncate text-fg">{units(good.demand)}</dd>
			</div>
			<div class="min-w-0 px-1.5">
				<dt class="text-[8px] uppercase tracking-wide text-fg-faint">Your stock</dt>
				<dd class="data truncate text-fg">{units(good.held)}</dd>
			</div>
		</dl>

		<!-- Best reachable offer -->
		<div class="mt-2 flex min-w-0 items-center gap-2 rounded-sm bg-surface-3 px-2 py-1.5 text-[11px]">
			{#if ask}
				<span class="min-w-0 flex-1 truncate text-fg-muted">
					<span class="data text-fg">{money(ask.pricePerUnit)}</span> · {ask.sellerName}
				</span>
				{#if ask.blocker}
					<Badge tone="red" size="xs">Locked</Badge>
				{:else}
					<Badge tone={ROUTE[ask.route].tone} size="xs">{ROUTE[ask.route].label}</Badge>
				{/if}
			{:else}
				<span class="text-fg-faint">No offers</span>
			{/if}
		</div>

		<div class="mt-2 flex gap-2">
			<Button size="xs" variant="primary" grow onclick={onBuy}>Buy</Button>
			<Button size="xs" variant="secondary" grow onclick={onSell} disabled={!good.held}>Sell</Button>
		</div>
	</div>
</article>

<style>
	/* Faint engineering grid behind the plate. */
	.plate-grid {
		background-image:
			linear-gradient(to right, color-mix(in oklab, var(--color-line) 12%, transparent) 1px, transparent 1px),
			linear-gradient(to bottom, color-mix(in oklab, var(--color-line) 12%, transparent) 1px, transparent 1px);
		background-size: 12px 12px;
	}
</style>

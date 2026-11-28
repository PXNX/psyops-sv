<!-- One market card: price and trend, the cheapest reachable offer, and what
     the player already holds. Detailed stats live in the trade drawer. -->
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
		onBuy,
		onSell
	}: {
		good: MarketGood;
		profile: ArmsProfile;
		categoryLabel: string;
		ask: MarketOffer | null;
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
</script>

<article class="panel flex min-w-0 flex-col rounded-sm p-3">
	<div class="flex min-w-0 items-start gap-3">
		<span class="grid size-11 shrink-0 place-items-center rounded-sm {CATEGORY_TINT[profile.category]}">
			<Icon class="size-6" />
		</span>
		<div class="min-w-0 flex-1">
			<p class="truncate font-semibold text-fg">{profile.label}</p>
			<p class="text-[11px] text-fg-faint">{categoryLabel}</p>
		</div>
		<div class="shrink-0 text-right">
			<p class="data text-base text-fg">{money(good.guide)}</p>
			<p
				class="inline-flex items-center gap-0.5 text-[11px] {pct > 0.5
					? 'text-positive-fg'
					: pct < -0.5
						? 'text-hostile-fg'
						: 'text-fg-faint'}"
			>
				{pct > 0 ? "+" : ""}{pct.toFixed(1)}% · 7d
			</p>
		</div>
	</div>

	<TrendLine prices={good.trend} class="mt-2 h-9 w-full" label="{profile.label} price over seven days" />

	<div class="mt-2 grid grid-cols-3 gap-2 border-t border-line/10 pt-2 text-[11px]">
		<div class="min-w-0">
			<p class="text-fg-faint">On offer</p>
			<p class="data truncate text-fg">{units(good.supply)}</p>
		</div>
		<div class="min-w-0">
			<p class="text-fg-faint">Traded 7d</p>
			<p class="data truncate text-fg">{units(good.demand)}</p>
		</div>
		<div class="min-w-0">
			<p class="text-fg-faint">Your stock</p>
			<p class="data truncate text-fg">{units(good.held)}</p>
		</div>
	</div>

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
</article>

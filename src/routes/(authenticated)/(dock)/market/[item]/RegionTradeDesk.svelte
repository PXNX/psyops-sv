<!-- src/routes/(authenticated)/(dock)/market/[item]/RegionTradeDesk.svelte -->
<!-- The broker's desk: "trade for me / region X". Only governors see it. With a
     region chosen, the governor buys the cheapest offer into the regional
     stockpile (paid from the regional budget) or lists stockpile units for
     sale (proceeds to the budget). -->
<script lang="ts">
	import type { SubmitFunction } from "$app/forms";
	import { enhance } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import { goodLabel } from "#lib/config/index.js";
	import FluentDelete20Filled from "~icons/fluent/delete-20-regular";
	import { Button } from "#lib/component/ui/index.js";

	type Offer = { id: number; quantity: number; pricePerUnit: number };
	let {
		itemName,
		regions,
		desk
	}: {
		itemName: string;
		regions: { id: number; name: string }[];
		desk: {
			regionId: number;
			regionName: string;
			balance: number;
			stock: number;
			listing: Offer | null;
			bestOffer: Offer | null;
		} | null;
	} = $props();

	let buyQty = $state(1);
	let sellQty = $state(1);
	let sellPrice = $state(1);
	$effect.pre(() => {
		// Start the ask at the cheapest offer, if there is one.
		if (desk?.bestOffer) sellPrice = desk.bestOffer.pricePerUnit;
	});

	const withToast: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update({ reset: false });
			toastResult(result);
		};

	const buyTotal = $derived(desk?.bestOffer ? desk.bestOffer.pricePerUnit * Math.max(1, buyQty) : 0);
	const tabClass = (active: boolean) =>
		`tap-target inline-flex items-center gap-1 rounded-sm px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide transition-colors ${
			active ? "bg-primary/20 text-primary-fg" : "text-fg-muted hover:text-fg"
		}`;
</script>

<section class="panel overflow-hidden rounded-sm" data-testid="region-trade-desk">
	<!-- Desk head: the client book -->
	<div class="flex flex-wrap items-center justify-between gap-2 border-b border-line/15 bg-surface-0/40 px-4 py-2">
		<div class="flex min-w-0 items-center gap-2">
			<span
				class="grid size-6 shrink-0 place-items-center rounded-full border border-line/30 font-mono text-[10px] text-fg-muted"
			>
				B
			</span>
			<div class="min-w-0">
				<h2 class="section-title">Broker's desk</h2>
				<p class="truncate font-mono text-[9px] uppercase tracking-[0.18em] text-fg-faint">
					{desk ? `Regional account · ${desk.regionName}` : "Personal account"}
				</p>
			</div>
		</div>
		<nav class="flex flex-wrap gap-1" aria-label="Trade for">
			<a href="/market/{itemName}" class={tabClass(!desk)} aria-current={!desk ? "page" : undefined}>Me</a>
			{#each regions as r (r.id)}
				<a
					href="/market/{itemName}?for={r.id}"
					class={tabClass(desk?.regionId === r.id)}
					aria-current={desk?.regionId === r.id ? "page" : undefined}
				>
					{r.name}
				</a>
			{/each}
		</nav>
	</div>

	{#if desk}
		<!-- Blotter -->
		<dl class="grid grid-cols-2 divide-x divide-line/10 border-b border-line/15 font-mono">
			<div class="min-w-0 px-4 py-2">
				<dt class="text-[9px] uppercase tracking-[0.16em] text-fg-faint">Regional budget</dt>
				<dd class="truncate text-base font-bold text-fg">${desk.balance.toLocaleString()}</dd>
			</div>
			<div class="min-w-0 px-4 py-2">
				<dt class="text-[9px] uppercase tracking-[0.16em] text-fg-faint">
					{goodLabel(itemName)} in stockpile
				</dt>
				<dd class="truncate text-base font-bold text-fg">{desk.stock.toLocaleString()}</dd>
			</div>
		</dl>

		<div class="grid sm:grid-cols-2 sm:divide-x sm:divide-line/10">
			<!-- Buy slip -->
			<div class="p-4">
				<div class="flex items-baseline justify-between gap-2 border-b border-dashed border-line/25 pb-1">
					<h3 class="font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted">Buy slip</h3>
					<span class="font-mono text-[9px] uppercase tracking-wide text-fg-faint">B-{desk.regionId}</span>
				</div>
				<p class="mt-1 font-serif text-sm italic text-fg-muted">For the account of {desk.regionName}.</p>
				{#if desk.bestOffer}
					<dl class="mt-2 space-y-1 font-mono text-[11px]">
						<div class="flex justify-between gap-2 border-b border-dotted border-line/15 pb-1">
							<dt class="text-fg-muted">Best offer</dt>
							<dd class="text-fg">${desk.bestOffer.pricePerUnit.toLocaleString()}</dd>
						</div>
						<div class="flex justify-between gap-2 border-b border-dotted border-line/15 pb-1">
							<dt class="text-fg-muted">On offer</dt>
							<dd class="text-fg">{desk.bestOffer.quantity.toLocaleString()} units</dd>
						</div>
					</dl>
					<form
						method="POST"
						action="?for={desk.regionId}&/buyListingAsRegion"
						use:enhance={withToast}
						class="mt-2 flex items-center gap-2"
					>
						<input type="hidden" name="regionId" value={desk.regionId} />
						<input type="hidden" name="listingId" value={desk.bestOffer.id} />
						<input
							type="number"
							name="quantity"
							min="1"
							max={desk.bestOffer.quantity}
							bind:value={buyQty}
							aria-label="Units to buy for the region"
							class="field-control h-10 w-20 rounded-sm px-2 text-center font-mono text-sm"
						/>
						<span class="flex-1 text-right font-mono text-sm tabular-nums">${buyTotal.toLocaleString()}</span>
						<Button type="submit" size="sm" variant="primary" disabled={buyTotal > desk.balance}>Buy</Button>
					</form>
					<p class="mt-1 font-mono text-[9px] uppercase tracking-wide text-fg-faint">
						Paid from the regional budget · no market tax
					</p>
				{:else}
					<p class="panel-muted mt-2 rounded-sm px-3 py-4 text-center text-sm text-fg-muted">
						No offer the region can buy.
					</p>
				{/if}
			</div>

			<!-- Sell slip -->
			<div class="border-t border-line/10 p-4 sm:border-t-0">
				<div class="flex items-baseline justify-between gap-2 border-b border-dashed border-line/25 pb-1">
					<h3 class="font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted">Sell slip</h3>
					<span class="font-mono text-[9px] uppercase tracking-wide text-fg-faint">S-{desk.regionId}</span>
				</div>
				<p class="mt-1 font-serif text-sm italic text-fg-muted">Sales pay into the regional budget.</p>
				{#if desk.listing}
					<dl class="mt-2 space-y-1 font-mono text-[11px]">
						<div class="flex justify-between gap-2 border-b border-dotted border-line/15 pb-1">
							<dt class="text-fg-muted">Listed</dt>
							<dd class="text-fg">{desk.listing.quantity.toLocaleString()} units</dd>
						</div>
						<div class="flex justify-between gap-2 border-b border-dotted border-line/15 pb-1">
							<dt class="text-fg-muted">Ask</dt>
							<dd class="text-warning">${desk.listing.pricePerUnit.toLocaleString()}</dd>
						</div>
					</dl>
					<form
						method="POST"
						action="?for={desk.regionId}&/withdrawRegionListing"
						use:confirmSubmit={{
							title: "Withdraw the region's order?",
							body: "Unsold units go back to the regional stockpile.",
							confirmLabel: "Withdraw",
							danger: true
						}}
						use:enhance={withToast}
						class="mt-2"
					>
						<input type="hidden" name="regionId" value={desk.regionId} />
						<input type="hidden" name="listingId" value={desk.listing.id} />
						<Button type="submit" variant="soft-red" size="sm" icon={FluentDelete20Filled}>Withdraw</Button>
					</form>
				{:else if desk.stock > 0}
					<form
						method="POST"
						action="?for={desk.regionId}&/createRegionListing"
						use:enhance={withToast}
						class="mt-2 space-y-2"
					>
						<input type="hidden" name="regionId" value={desk.regionId} />
						<div class="flex items-center gap-2">
							<label class="min-w-0 flex-1 text-[10px] uppercase tracking-wide text-fg-muted">
								Units
								<input
									type="number"
									name="quantity"
									min="1"
									max={desk.stock}
									bind:value={sellQty}
									class="field-control mt-1 h-10 w-full rounded-sm px-2 font-mono text-sm"
								/>
							</label>
							<label class="min-w-0 flex-1 text-[10px] uppercase tracking-wide text-fg-muted">
								$ per unit
								<input
									type="number"
									name="pricePerUnit"
									min="1"
									bind:value={sellPrice}
									class="field-control mt-1 h-10 w-full rounded-sm px-2 font-mono text-sm"
								/>
							</label>
						</div>
						<Button type="submit" size="sm" variant="secondary" grow>Post region ask</Button>
					</form>
				{:else}
					<p class="panel-muted mt-2 rounded-sm px-3 py-4 text-center text-sm text-fg-muted">
						No {goodLabel(itemName)} in the regional stockpile.
					</p>
				{/if}
			</div>
		</div>
	{/if}
</section>

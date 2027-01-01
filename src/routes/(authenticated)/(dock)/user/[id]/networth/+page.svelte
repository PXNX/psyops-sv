<!-- src/routes/(authenticated)/(dock)/user/[id]/networth/+page.svelte -->
<!-- What a player owns, priced at today's market: cash, shares, stockpiles
     and loans to states, plus where that sits on the richest board. -->
<script lang="ts">
	import type { PageData } from "./$types";
	import type { Component } from "svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import ProfileComposition from "../ProfileComposition.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import FluentChevronLeft20Filled from "~icons/fluent/chevron-left-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentWallet20Filled from "~icons/fluent/wallet-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentChartMultiple20Filled from "~icons/fluent/chart-multiple-20-filled";
	import FluentBox20Filled from "~icons/fluent/box-20-filled";
	import FluentReceiptMoney20Filled from "~icons/fluent/receipt-money-20-filled";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import { goodLabel } from "#lib/config/index.js";

	let { data }: { data: PageData } = $props();

	const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
	const qty = (n: number) => n.toLocaleString("en-US");

	interface WorthPart {
		label: string;
		value: number;
		color: string;
		text: string;
		icon: Component;
	}

	const parts = $derived.by((): WorthPart[] => [
		{
			label: "Cash",
			value: data.worth.cash,
			color: "bg-positive-fg",
			text: "text-positive-fg",
			icon: FluentWallet20Filled
		},
		{
			label: "Shares",
			value: data.worth.stocks,
			color: "bg-primary",
			text: "text-primary-fg",
			icon: FluentChartMultiple20Filled
		},
		{
			label: "Resources",
			value: data.worth.resources,
			color: "bg-warning",
			text: "text-warning",
			icon: FluentBox20Filled
		},
		{
			label: "Bonds",
			value: data.worth.bonds,
			color: "bg-fg-soft",
			text: "text-fg",
			icon: FluentReceiptMoney20Filled
		}
	]);

	const segments = $derived(
		parts.map((part) => ({ label: part.label, value: part.value, color: part.color, display: money(part.value) }))
	);
</script>

<svelte:head>
	<title>Net worth · {data.userName} · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Net worth"
		subtitle="Cash, shares, stockpiles and bonds, priced at today's market"
		icon={FluentMoney20Filled}
		documentTitle={false}
	>
		{#snippet actions()}
			<UserLink id={data.userId} name={data.userName} size="sm" class="min-w-0" />
			<Button href="/user/{data.userId}" variant="secondary" size="sm" icon={FluentChevronLeft20Filled}>Profile</Button>
			<Button href="/user/richest" variant="ghost" size="sm" icon={FluentTrophy20Filled}>Richest board</Button>
		{/snippet}
	</PageHeader>

	<!-- Total assets and how they are split. -->
	<section class="panel rounded-sm p-4 sm:p-5 space-y-4">
		<div class="flex flex-wrap items-end justify-between gap-3">
			<div>
				<h2 class="section-title flex items-center gap-2">
					<FluentMoney20Filled class="size-4 text-primary-fg" /> Total assets
				</h2>
				<p class="mt-1 font-mono text-3xl font-bold text-fg">{money(data.worth.total)}</p>
			</div>
			{#if data.rank}
				<a
					href="/user/richest"
					class="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-primary-fg"
					title="Richest players"
				>
					Rank #{data.rank} of {data.totalPlayers.toLocaleString()}
					<FluentArrowRight20Filled class="size-3" />
				</a>
			{/if}
		</div>

		<ProfileComposition {segments} total={data.worth.total} ariaLabel="Net worth composition" />

		<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
			{#each parts as part (part.label)}
				{const Icon = $derived(part.icon)}
				<div class="panel-muted rounded-sm p-3">
					<p class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
						<Icon class="size-3.5" />{part.label}
					</p>
					<p class="mt-1 font-mono text-lg font-bold {part.text}">{money(part.value)}</p>
					<p class="text-[10px] text-fg-faint">
						{data.worth.total > 0 ? ((part.value / data.worth.total) * 100).toFixed(1) : "0.0"}%
					</p>
				</div>
			{/each}
		</div>
	</section>

	<!-- The balance sheet, one section per holding group. -->
	<div class="grid gap-4 lg:grid-cols-2">
		<section class="panel rounded-sm p-4">
			<div class="mb-2 flex items-center justify-between gap-2">
				<h2 class="section-title flex items-center gap-2">
					<FluentChartMultiple20Filled class="size-4 text-primary-fg" /> Held shares
				</h2>
				<div class="flex items-center gap-2">
					<span class="font-mono text-xs text-fg-muted">{money(data.worth.stocks)}</span>
					<Button href="/market" variant="ghost" size="xs">Market</Button>
				</div>
			</div>
			{#if data.worth.shareHoldings.length}
				<ul class="divide-y divide-line/15 text-sm">
					{#each data.worth.shareHoldings as holding (holding.label)}
						<li class="flex items-center justify-between gap-3 py-2">
							<span class="min-w-0 flex-1">
								{#if holding.href}
									<a href={holding.href} class="block truncate text-fg hover:text-primary-fg">{holding.label}</a>
								{:else}
									<span class="block truncate text-fg">{holding.label}</span>
								{/if}
								<span class="block text-xs text-fg-muted">· {qty(holding.quantity)} × {money(holding.unitPrice)}</span>
							</span>
							<span class="shrink-0 font-mono text-fg">{money(holding.value)}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-fg-muted">No shares held.</p>
			{/if}
		</section>

		<section class="panel rounded-sm p-4">
			<div class="mb-2 flex items-center justify-between gap-2">
				<h2 class="section-title flex items-center gap-2">
					<FluentBox20Filled class="size-4 text-warning" /> Resources &amp; goods
				</h2>
				<div class="flex items-center gap-2">
					<span class="font-mono text-xs text-fg-muted">{money(data.worth.resources)}</span>
					<Button href="/market" variant="ghost" size="xs">Market</Button>
				</div>
			</div>
			{#if data.worth.inventory.length}
				<ul class="divide-y divide-line/15 text-sm">
					{#each data.worth.inventory as holding (holding.label)}
						<li class="flex items-center justify-between gap-3 py-2">
							<span class="min-w-0 flex-1">
								{#if holding.href}
									<a href={holding.href} class="block truncate text-fg hover:text-primary-fg"
										>{goodLabel(holding.label)}</a
									>
								{:else}
									<span class="block truncate text-fg">{goodLabel(holding.label)}</span>
								{/if}
								<span class="block text-xs text-fg-muted">· {qty(holding.quantity)} × {money(holding.unitPrice)}</span>
							</span>
							<span class="shrink-0 font-mono text-fg">{money(holding.value)}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-fg-muted">No stockpile.</p>
			{/if}
		</section>

		<section class="panel rounded-sm p-4">
			<div class="mb-2 flex items-center justify-between gap-2">
				<h2 class="section-title flex items-center gap-2">
					<FluentReceiptMoney20Filled class="size-4 text-fg" /> Bonds
				</h2>
				<div class="flex items-center gap-2">
					<span class="font-mono text-xs text-fg-muted">{money(data.worth.bonds)}</span>
					<Button href="/bonds" variant="ghost" size="xs">Bonds</Button>
				</div>
			</div>
			{#if data.worth.bondHoldings.length}
				<ul class="divide-y divide-line/15 text-sm">
					{#each data.worth.bondHoldings as holding, i (i)}
						<li class="flex items-center justify-between gap-3 py-2">
							<span class="min-w-0 truncate">
								<a href={holding.href} class="text-fg hover:text-primary-fg">{holding.label}</a>
							</span>
							<span class="shrink-0 font-mono text-fg">{money(holding.value)}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-fg-muted">No outstanding bonds.</p>
			{/if}
		</section>
	</div>
</PageContainer>

<!-- src/routes/(authenticated)/(dock)/state/[id]/economy/+page.svelte -->
<!-- The finance minister's desk: a compact overview linking to the treasury,
     energy and market desks. -->
<script lang="ts">
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentFlash20Filled from "~icons/fluent/flash-20-filled";
	import FluentCart20Filled from "~icons/fluent/cart-20-filled";
	import FluentReceiptMoney20Filled from "~icons/fluent/receipt-money-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Badge } from "#lib/component/ui/index.js";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const money = new Intl.NumberFormat("en-US", {
		style: "currency",
		currency: "USD",
		minimumFractionDigits: 0,
		maximumFractionDigits: 0
	});

	const energyUtilization = $derived(
		data.energyInfo.totalProduction > 0
			? Math.round((data.energyInfo.usedProduction / data.energyInfo.totalProduction) * 100)
			: 0
	);

	const drawers = $derived([
		{ href: `/state/${data.state.id}/budget`, label: "Treasury statement", icon: FluentReceiptMoney20Filled },
		{ href: `/state/${data.state.id}/energy`, label: "Energy desk", icon: FluentFlash20Filled },
		{ href: `/state/${data.state.id}/market`, label: "Government market", icon: FluentCart20Filled },
		{ href: `/state/${data.state.id}/proposal/create`, label: "Draft a tax bill", icon: FluentDocument20Filled }
	]);
</script>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Ministry of Economy"
		subtitle={data.state.name}
		icon={FluentMoney20Filled}
		backHref="/state/{data.state.id}"
		backLabel={data.state.name}
	>
		{#snippet actions()}
			{#if data.isPresident}
				<Badge tone="amber">President</Badge>
			{/if}
		{/snippet}
	</PageHeader>

	<div class="grid sm:grid-cols-2 gap-4">
		<a href="/state/{data.state.id}/budget" class="panel panel-interactive rounded-sm p-4 space-y-1">
			<span class="text-[10px] uppercase tracking-wide text-fg-muted">Treasury balance</span>
			<span class="block font-mono text-2xl font-bold text-primary-fg truncate">
				{money.format(data.treasury.balance)}
			</span>
			<span class="block text-xs text-fg-muted">
				{data.debt > 0 ? `Debt ${money.format(data.debt)}` : "No state debt"} · open budget →
			</span>
		</a>
		<a href="/state/{data.state.id}/energy" class="panel panel-interactive rounded-sm p-4 space-y-1">
			<span class="text-[10px] uppercase tracking-wide text-fg-muted">Power grid load</span>
			<span class="block font-mono text-2xl font-bold text-fg">{energyUtilization}%</span>
			<span class="block text-xs text-fg-muted">
				{data.energyInfo.usedProduction} / {data.energyInfo.totalProduction} MW · open energy desk →
			</span>
		</a>
	</div>

	<nav class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2" aria-label="Ministry tools">
		{#each drawers as drawer (drawer.href)}
			<a href={drawer.href} class="group panel-interactive rounded-sm p-3 flex items-center gap-3 min-w-0">
				<drawer.icon class="size-5 shrink-0 text-primary-fg" />
				<span
					class="flex-1 text-sm font-semibold text-fg-body group-hover:text-primary-hover transition-colors truncate"
				>
					{drawer.label}
				</span>
				<FluentChevronRight20Filled class="size-4 shrink-0 text-fg-muted group-hover:text-primary-hover" />
			</a>
		{/each}
	</nav>
</PageContainer>

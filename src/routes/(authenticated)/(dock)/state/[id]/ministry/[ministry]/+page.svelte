<!-- src/routes/(authenticated)/(dock)/state/[id]/ministry/[ministry]/+page.svelte -->
<!-- One ministry's desk: the office holder, the live figures they own and the
     state desks they administer. -->
<script lang="ts">
	import type { Component } from "svelte";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentBriefcase20Filled from "~icons/fluent/briefcase-20-filled";
	import FluentDataBarVertical20Filled from "~icons/fluent/data-bar-vertical-20-filled";
	import FluentLink20Filled from "~icons/fluent/link-20-filled";
	import FluentDocumentText20Filled from "~icons/fluent/document-text-20-filled";
	import FluentReceiptMoney20Filled from "~icons/fluent/receipt-money-20-filled";
	import FluentLocation20Filled from "~icons/fluent/location-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentTag20Filled from "~icons/fluent/tag-20-filled";
	import FluentWallet20Filled from "~icons/fluent/wallet-20-filled";
	import FluentFlash20Filled from "~icons/fluent/flash-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentMap20Filled from "~icons/fluent/map-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentHeartPulse20Filled from "~icons/fluent/heart-pulse-20-filled";
	import FluentBuilding20Filled from "~icons/fluent/building-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { Badge } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";
	import { formatMoney } from "#lib/utils/money.js";

	let { data } = $props();

	/** A desk's icon, chosen by the last meaningful segment of its href. */
	const deskIcons: Record<string, Component> = {
		budget: FluentReceiptMoney20Filled,
		market: FluentTag20Filled,
		debt: FluentWallet20Filled,
		economy: FluentMoney20Filled,
		energy: FluentFlash20Filled,
		power: FluentFlash20Filled,
		"foreign-affairs": FluentGlobe20Filled,
		training: FluentShield20Filled,
		map: FluentMap20Filled,
		residents: FluentPeople20Filled,
		civilians: FluentHeartPulse20Filled,
		construction: FluentBuilding20Filled
	};

	function deskIcon(href: string): Component {
		for (const segment of href.split("/").filter(Boolean).reverse()) {
			const icon = deskIcons[segment];
			if (icon) return icon;
		}
		return FluentArrowRight20Filled;
	}

	// Tone turns a bare number into a reading: good, bad, or merely informational.
	const toneCard: Record<string, string> = {
		positive: "border-positive/25 bg-positive-bg/10",
		hostile: "border-hostile/25 bg-hostile/10",
		neutral: "border-line/10 bg-surface-2"
	};
	const toneText: Record<string, string> = {
		positive: "text-positive-fg",
		hostile: "text-hostile-fg",
		neutral: "text-fg"
	};
	const toneDot: Record<string, string> = {
		positive: "bg-positive",
		hostile: "bg-hostile",
		neutral: "bg-fg-faint"
	};

	const related: {
		href: string;
		label: string;
		icon: Component;
		value: string;
		unit: string;
		detail: string;
		tone: string;
	}[] = $derived([
		{
			href: `/state/${data.state.id}/proposal`,
			label: "Proposals",
			icon: FluentDocumentText20Filled,
			value: String(data.related.proposals.open),
			unit: "open",
			detail: `${data.related.proposals.total} filed in parliament`,
			tone: data.related.proposals.open > 0 ? "text-primary-fg" : "text-fg"
		},
		{
			href: `/state/${data.state.id}/budget`,
			label: "Treasury",
			icon: FluentReceiptMoney20Filled,
			value: formatMoney(data.related.treasury.balance),
			unit: "",
			detail:
				data.related.treasury.debt > 0
					? `${formatMoney(data.related.treasury.debt)} debt outstanding`
					: "No debt outstanding",
			tone: data.related.treasury.balance < 0 ? "text-hostile-fg" : "text-fg"
		},
		{
			href: `/state/${data.state.id}/region`,
			label: "Regions",
			icon: FluentLocation20Filled,
			value: String(data.related.regions.count),
			unit: data.related.regions.count === 1 ? "region" : "regions",
			detail: `${data.related.regions.hospitalLevels} hospital · ${data.related.regions.infrastructureLevels} infrastructure levels`,
			tone: "text-fg"
		}
	]);
</script>

<svelte:head><title>{data.spec.label} · {data.state.name} · PsyOps</title></svelte:head>

<PageContainer maxWidth="4xl">
	<PageHeader
		documentTitle={false}
		title="{data.spec.icon} {data.spec.label}"
		subtitle={data.state.name}
		backHref="/state/{data.state.id}/ministry"
		backLabel="All ministries"
	/>

	<!-- Hero: the office, its holder and how long they have held it. -->
	<section class="panel animate-rise-in relative overflow-hidden rounded-sm">
		<span
			class="pointer-events-none absolute -right-4 -top-10 select-none text-[9rem] leading-none opacity-[0.04]"
			aria-hidden="true"
		>
			{data.spec.icon}
		</span>
		<div class="relative p-5">
			<div class="flex flex-wrap items-center gap-2">
				<Badge tone="neutral" size="xs">{data.portfolioLabel}</Badge>
				<Badge tone="amber" size="xs">{data.spec.label} Ministry</Badge>
				{#if data.holder}
					<Badge tone="green" size="xs" icon={FluentCheckmark20Filled}>Office held</Badge>
				{:else}
					<Badge tone="neutral" size="xs" icon={FluentPerson20Filled}>Vacant</Badge>
				{/if}
			</div>

			<p class="mt-3 max-w-2xl text-sm text-fg-body">{data.spec.blurb}</p>

			<div class="mt-4 grid gap-3 border-t border-line/15 pt-4 sm:grid-cols-[1fr_auto] sm:items-center">
				{#if data.holder}
					<div class="min-w-0">
						<p class="text-[10px] uppercase tracking-[0.2em] text-fg-muted">Office holder</p>
						<div class="mt-1.5">
							<UserLink
								id={data.holder.id}
								name={data.holder.name}
								avatar={data.holder.avatar}
								size="md"
								subtitle="Appointed {formatDate(data.holder.appointedAt)}"
							/>
						</div>
					</div>
					<div class="panel-muted flex items-center gap-3 rounded-sm px-4 py-2.5">
						<div>
							<p class="font-mono text-2xl font-bold leading-none text-fg">
								{data.holder.daysInOffice.toLocaleString()}
							</p>
							<p class="mt-1 text-[10px] uppercase tracking-wide text-fg-muted">
								{data.holder.daysInOffice === 1 ? "day" : "days"} in office
							</p>
						</div>
					</div>
				{:else}
					<div class="flex items-center gap-3">
						<span
							class="flex size-11 shrink-0 items-center justify-center rounded-full border border-dashed border-line/25 text-fg-faint"
						>
							<FluentPerson20Filled class="size-5" />
						</span>
						<div>
							<p class="text-sm font-semibold text-fg-soft">Office vacant</p>
							<p class="text-xs text-fg-muted">
								No minister currently holds this office. The portfolio's figures and desks stay on the record below.
							</p>
						</div>
					</div>
				{/if}
			</div>
		</div>
	</section>

	<!-- Live figures, each with a tone when the number says something good or bad. -->
	<section class="panel animate-rise-in rounded-sm p-5" style="--rise-delay: 80ms">
		<div class="flex items-center justify-between gap-2">
			<h2 class="section-title"><FluentDataBarVertical20Filled class="size-4 text-primary-fg" /> Live figures</h2>
			<span class="text-[10px] uppercase tracking-wide text-fg-faint">As of today</span>
		</div>
		<dl class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
			{#each data.metrics as metric (metric.label)}
				<div class="rounded-sm border p-3 {toneCard[metric.tone] ?? toneCard.neutral}">
					<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
						<span class="size-1.5 shrink-0 rounded-full {toneDot[metric.tone] ?? toneDot.neutral}"></span>
						{metric.label}
					</dt>
					<dd class="mt-1 font-mono text-lg font-bold tabular-nums {toneText[metric.tone] ?? toneText.neutral}">
						{metric.value}
					</dd>
				</div>
			{/each}
		</dl>
	</section>

	<!-- Desks this ministry administers. -->
	<section class="animate-rise-in" style="--rise-delay: 140ms">
		<div class="mb-2 flex items-center justify-between gap-2">
			<h2 class="section-title"><FluentBriefcase20Filled class="size-4 text-primary-fg" /> Desks</h2>
			<span class="font-mono text-[10px] text-fg-faint">
				{data.tools.length}
				{data.tools.length === 1 ? "desk" : "desks"}
			</span>
		</div>
		{#if data.tools.length}
			<nav class="grid gap-2 sm:grid-cols-2" aria-label="{data.spec.label} tools">
				{#each data.tools as tool (tool.href)}
					{const Icon = $derived(deskIcon(tool.href))}
					<a href={tool.href} class="panel-interactive group flex items-center gap-3 rounded-sm p-3">
						<span class="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface-6 text-primary-fg">
							<Icon class="size-4" />
						</span>
						<span class="flex-1 text-sm font-semibold text-fg group-hover:text-primary-fg">{tool.label}</span>
						<FluentChevronRight20Filled class="size-4 text-fg-muted" />
					</a>
				{/each}
			</nav>
		{:else}
			<div class="panel-muted flex items-center gap-3 rounded-sm p-4">
				<span class="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface-6 text-fg-faint">
					<FluentBriefcase20Filled class="size-4" />
				</span>
				<p class="text-sm text-fg-muted">
					No dedicated desks yet. This ministry's work runs through the related offices below.
				</p>
			</div>
		{/if}
	</section>

	<!-- Related offices, with the figures that make each one worth opening. -->
	<section class="animate-rise-in" style="--rise-delay: 200ms">
		<h2 class="section-title mb-2"><FluentLink20Filled class="size-4 text-primary-fg" /> Related offices</h2>
		<nav class="grid gap-2 sm:grid-cols-3" aria-label="Related state offices">
			{#each related as link (link.href)}
				{const Icon = $derived(link.icon)}
				<a href={link.href} class="panel-interactive group flex flex-col rounded-sm p-3">
					<span class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
						<Icon class="size-3.5" />
						{link.label}
						<FluentChevronRight20Filled class="ml-auto size-3.5 transition-transform group-hover:translate-x-0.5" />
					</span>
					<span class="mt-1.5 flex items-baseline gap-1">
						<span class="font-mono text-lg font-bold leading-none {link.tone}">{link.value}</span>
						{#if link.unit}
							<span class="text-[10px] uppercase tracking-wide text-fg-muted">{link.unit}</span>
						{/if}
					</span>
					<span class="mt-1 text-[11px] leading-snug text-fg-muted">{link.detail}</span>
				</a>
			{/each}
		</nav>
	</section>
</PageContainer>

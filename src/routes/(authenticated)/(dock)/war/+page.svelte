<!-- src/routes/(authenticated)/(dock)/war/+page.svelte -->
<!-- The war room: every active conflict as a dispatch card, the viewer's own
     wars first, with both sides, battle tallies and exhaustion. -->
<script lang="ts">
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentHatGraduation20Regular from "~icons/fluent/hat-graduation-20-regular";
	import FluentMap20Filled from "~icons/fluent/map-20-filled";
	import FluentFire20Filled from "~icons/fluent/fire-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";

	const { data } = $props();

	type War = (typeof data.wars)[number];
	const mine = $derived(data.wars.filter((w) => w.mySide));
	const others = $derived(data.wars.filter((w) => !w.mySide));
	const exhaustionPct = (war: War) => Math.min(100, (war.exhaustion / war.exhaustionLimit) * 100);
</script>

<svelte:head>
	<title>War room · PsyOps</title>
</svelte:head>

{#snippet warCard(war: War)}
	<li>
		<a href="/war/{war.id}" class="panel-interactive group block rounded-sm p-3 sm:p-4">
			<div class="flex items-center gap-2 sm:gap-4">
				<div class="flex min-w-0 flex-1 items-center gap-2">
					<Logo
						src={war.attacker.state.logo}
						alt={war.attacker.state.name}
						class="size-9 shrink-0 rounded-sm border border-red-500/30 sm:size-11"
						placeholderIcon={FluentFlag20Filled}
						placeholderGradient="from-red-700 to-red-900"
					/>
					<div class="min-w-0">
						<p class="truncate text-sm font-semibold text-fg group-hover:text-primary-hover sm:text-base">
							{war.attacker.state.name}
						</p>
						{#if war.attacker.bloc}
							<p class="flex items-center gap-1 truncate text-[10px] text-fg-muted">
								<span class="size-1.5 shrink-0 rounded-full" style:background={war.attacker.bloc.color}></span>
								{war.attacker.bloc.name}
							</p>
						{/if}
					</div>
				</div>

				<span class="shrink-0 font-serif text-xs italic text-fg-muted">vs</span>

				<div class="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
					<div class="min-w-0">
						<p class="truncate text-sm font-semibold text-fg group-hover:text-primary-hover sm:text-base">
							{war.defender.state.name}
						</p>
						{#if war.defender.bloc}
							<p class="flex items-center justify-end gap-1 truncate text-[10px] text-fg-muted">
								{war.defender.bloc.name}
								<span class="size-1.5 shrink-0 rounded-full" style:background={war.defender.bloc.color}></span>
							</p>
						{/if}
					</div>
					<Logo
						src={war.defender.state.logo}
						alt={war.defender.state.name}
						class="size-9 shrink-0 rounded-sm border border-friendly/30 sm:size-11"
						placeholderIcon={FluentFlag20Filled}
						placeholderGradient="from-friendly-bg to-friendly-deep"
					/>
				</div>
			</div>

			<div
				class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/10 pt-2 text-[11px] text-fg-muted"
			>
				{#if war.mySide}
					<Badge tone="red" size="xs">{war.mySide === "attacker" ? "Your offensive" : "Your defence"}</Badge>
				{/if}
				<span>{war.battles} {war.battles === 1 ? "battle" : "battles"}</span>
				{#if war.ongoingBattles}
					<span class="flex items-center gap-1 text-red-300">
						<span class="size-1.5 animate-pulse rounded-full bg-red-500"></span>
						{war.ongoingBattles} live
					</span>
				{/if}
				<span class="ml-auto flex items-center gap-1">
					Last activity
					<span class="font-mono text-fg-soft">{formatDateTime(war.lastActivity)}</span>
				</span>
			</div>

			<div class="mt-2 flex items-center gap-2">
				<div
					class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10"
					role="progressbar"
					aria-valuenow={Math.round(exhaustionPct(war))}
					aria-valuemin={0}
					aria-valuemax={100}
					aria-label="War exhaustion"
				>
					<div
						class="h-full rounded-full transition-[width] duration-700 {exhaustionPct(war) > 80
							? 'bg-gradient-to-r from-red-600 to-red-400'
							: 'bg-gradient-to-r from-primary to-friendly'}"
						style:width="{exhaustionPct(war)}%"
					></div>
				</div>
				<span class="shrink-0 font-mono text-[10px] text-fg-muted">{war.exhaustion}% exhausted</span>
			</div>
		</a>
	</li>
{/snippet}

<PageContainer maxWidth="5xl">
	<PageHeader
		title="War room"
		subtitle={data.stats.active
			? `${data.stats.active} active ${data.stats.active === 1 ? "war" : "wars"} · ${data.stats.ongoingBattles} battles raging`
			: "No active wars"}
		icon={FluentFlag20Filled}
	>
		{#snippet actions()}
			<Button href="/war/corps" variant="secondary" icon={FluentHatGraduation20Regular}>Officer corps</Button>
		{/snippet}
	</PageHeader>

	<div class="grid grid-cols-3 gap-2">
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] uppercase tracking-wide text-fg-muted">Active wars</p>
			<p class="font-mono text-2xl font-bold text-fg">{data.stats.active}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] uppercase tracking-wide text-fg-muted">Yours</p>
			<p class="font-mono text-2xl font-bold {data.stats.mine ? 'text-red-300' : 'text-fg'}">{data.stats.mine}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="text-[10px] uppercase tracking-wide text-fg-muted">Battles raging</p>
			<p class="flex items-center gap-1.5 font-mono text-2xl font-bold text-fg">
				{#if data.stats.ongoingBattles}<FluentFire20Filled class="size-5 text-red-400" />{/if}
				{data.stats.ongoingBattles}
			</p>
		</div>
	</div>

	{#if data.wars.length === 0}
		<EmptyState
			icon={FluentFlag20Filled}
			title="No wars are being fought"
			subtitle="The world is quiet for now. Watch the map for flashpoints, or muster forces before the next one starts."
		>
			{#snippet actions()}
				<Button href="/map" variant="primary" icon={FluentMap20Filled}>Open the map</Button>
				<Button href="/training" variant="secondary" icon={FluentShield20Filled}>Muster forces</Button>
			{/snippet}
		</EmptyState>
	{:else}
		{#if mine.length}
			<section class="space-y-2">
				<h2 class="section-title">
					<FluentShield20Filled class="size-4 text-red-300" /> Your wars
					<Badge tone="red" size="xs">{mine.length}</Badge>
				</h2>
				<ul class="space-y-2 rise-stagger">
					{#each mine as war (war.id)}{@render warCard(war)}{/each}
				</ul>
			</section>
		{/if}

		{#if others.length}
			<section class="space-y-2">
				<h2 class="section-title">
					Elsewhere in the world
					<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
						{others.length}
						{others.length === 1 ? "conflict" : "conflicts"}
					</span>
				</h2>
				<ul class="space-y-2 rise-stagger">
					{#each others as war (war.id)}{@render warCard(war)}{/each}
				</ul>
			</section>
		{/if}
	{/if}

	<a href="/map" class="flex items-center justify-center gap-1 text-xs text-fg-muted hover:text-primary-hover">
		See the front on the map <FluentArrowRight20Filled class="size-3" />
	</a>
</PageContainer>

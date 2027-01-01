<!-- src/routes/(authenticated)/(dock)/user/richest/+page.svelte -->
<!-- Who owns the most, ranked by the same balance sheet the net worth pages use. -->
<script lang="ts">
	import PageContainer from "#lib/component/PageContainer.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import Badge from "#lib/component/ui/Badge.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import FluentChevronLeft20Filled from "~icons/fluent/chevron-left-20-filled";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import FluentCrown20Filled from "~icons/fluent/crown-20-filled";

	let { data } = $props();

	const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
	const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
	const shortMoney = (n: number) => `$${compact.format(Math.round(n))}`;

	const maxTotal = $derived(Math.max(1, ...data.players.map((p) => p.total)));
	const viewerShare = $derived(data.totalWealth > 0 ? data.viewerTotal / data.totalWealth : 0);
	const viewerPercentile = $derived(
		data.viewerRank > 0 ? Math.max(1, Math.ceil((data.viewerRank / Math.max(1, data.totalPlayers)) * 100)) : null
	);

	const podium = $derived(data.players.slice(0, 3));
	const rest = $derived(data.players.slice(3));
	// 2 - 1 - 3 on wide screens so the leader stands in the middle.
	const podiumOrder = ["sm:order-2", "sm:order-1", "sm:order-3"];
	const podiumTone = ["amber", "neutral", "orange"] as const;
	const podiumBar = ["bg-warning", "bg-fg-soft/60", "bg-hostile-fg/50"];
</script>

<svelte:head>
	<title>Richest players · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Richest players"
		subtitle="Cash, shares, stockpiles and bonds, priced at today's market"
		icon={FluentTrophy20Filled}
		documentTitle={false}
	>
		{#snippet actions()}
			<Button href="/user/{data.viewerId}/networth" variant="secondary" size="sm" icon={FluentChevronLeft20Filled}>
				My net worth
			</Button>
		{/snippet}
	</PageHeader>

	<!-- Where you stand -->
	<section class="panel animate-rise-in mt-3 flex flex-wrap items-center gap-4 rounded-sm p-4">
		<div class="flex min-w-0 flex-1 items-center gap-3">
			<div
				class="flex size-11 shrink-0 items-center justify-center rounded-sm border border-primary/35 bg-primary/10 font-mono text-sm font-bold text-primary-fg"
			>
				{#if data.viewerRank > 0}#{data.viewerRank}{:else}–{/if}
			</div>
			<div class="min-w-0">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Your position</p>
				<p class="truncate text-sm font-semibold text-fg">
					{#if data.viewerRank > 0}
						Rank #{data.viewerRank} of {data.totalPlayers} · top {viewerPercentile}%
					{:else}
						Not ranked yet
					{/if}
				</p>
			</div>
		</div>
		<div class="text-right">
			<p class="text-[10px] tracking-wide text-fg-muted uppercase">Your net worth</p>
			<p class="font-mono text-lg font-bold text-fg">{money(data.viewerTotal)}</p>
			{#if viewerShare > 0}
				<p class="text-[11px] text-fg-faint">{(viewerShare * 100).toFixed(1)}% of all wealth</p>
			{/if}
		</div>
	</section>

	{#if data.players.length === 0}
		<section class="panel mt-3 rounded-sm">
			<EmptyState
				icon={FluentTrophy20Filled}
				title="No players yet"
				subtitle="The leaderboard fills up as players build their fortunes."
				class="p-6 sm:p-8"
			/>
		</section>
	{:else}
		<!-- The podium -->
		{#if podium.length > 0}
			<div class="mt-4 grid gap-3 sm:grid-cols-3 sm:items-end">
				{#each podium as player, i (player.id)}
					<div
						class="panel animate-rise-in relative flex flex-col items-center overflow-hidden rounded-sm p-4 text-center {podiumOrder[
							i
						]} {player.id === data.viewerId ? 'border border-primary/35' : ''}"
						style="--rise-delay: {i * 60}ms"
					>
						{#if i === 0}
							<FluentCrown20Filled class="absolute top-3 right-3 size-5 text-warning" />
						{/if}
						<Badge tone={podiumTone[i]} size="xs">#{i + 1}</Badge>
						<UserLink id={player.id} name={player.name} size="md" class="mt-3 justify-center" />
						<p class="mt-3 font-mono text-lg font-bold text-fg">{shortMoney(player.total)}</p>
						<p class="text-[11px] text-fg-faint">{money(player.total)}</p>
						<div class="mt-3 h-1 w-full overflow-hidden rounded-full bg-line/15" aria-hidden="true">
							<div
								class="{podiumBar[i]} h-full rounded-full transition-all duration-700"
								style="width: {Math.max(4, (player.total / maxTotal) * 100)}%"
							></div>
						</div>
					</div>
				{/each}
			</div>
		{/if}

		<!-- The full board -->
		<section class="panel mt-3 overflow-hidden rounded-sm">
			<div class="flex items-center gap-2 border-b border-line/15 px-4 py-3">
				<FluentTrophy20Filled class="size-4 text-warning" />
				<h2 class="section-title">Leaderboard</h2>
				<span class="ml-auto font-mono text-xs text-fg-muted">
					{data.players.length < data.totalPlayers
						? `Top ${data.players.length} of ${data.totalPlayers}`
						: `${data.totalPlayers} players`}
				</span>
			</div>
			<div class="overflow-x-auto rounded-sm">
				<ol class="min-w-[20rem]" aria-label="Richest players">
					{#each rest as player, i (player.id)}
						{const rank = $derived(i + 4)}
						<li
							class="group flex items-center gap-3 border-b border-line/10 px-3 py-2.5 last:border-0 sm:px-4 {player.id ===
							data.viewerId
								? 'bg-primary/8'
								: ''}"
						>
							<span class="w-7 shrink-0 text-right font-mono text-xs text-fg-muted">{rank}</span>
							<span class="min-w-0 flex-1">
								<UserLink id={player.id} name={player.name} size="sm" />
								<span class="mt-1.5 block h-1 overflow-hidden rounded-full bg-line/10" aria-hidden="true">
									<span
										class="block h-full rounded-full bg-primary/45 transition-all duration-500 group-hover:bg-primary/70"
										style="width: {Math.max(2, (player.total / maxTotal) * 100)}%"
									></span>
								</span>
							</span>
							<span class="shrink-0 text-right">
								<span class="block font-mono text-sm font-bold text-fg">{money(player.total)}</span>
								<span class="block text-[10px] text-fg-faint">
									{data.totalWealth > 0 ? ((player.total / data.totalWealth) * 100).toFixed(1) : "0.0"}%
								</span>
							</span>
						</li>
					{/each}
				</ol>
			</div>
		</section>
	{/if}
</PageContainer>

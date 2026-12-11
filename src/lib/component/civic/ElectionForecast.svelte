<!-- src/lib/component/civic/ElectionForecast.svelte -->
<!-- Public campaign outlook: where the wind blows before the polls close.
     Built only from mood/appeal signals, never from cast ballots. -->
<script lang="ts">
	import type { CampaignOutlook } from "#lib/server/services/politics/election-scoring.js";
	import FluentArrowTrendingLines20Filled from "~icons/fluent/arrow-trending-lines-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentSparkle20Filled from "~icons/fluent/sparkle-20-filled";

	let { outlook }: { outlook: CampaignOutlook } = $props();

	const sorted = $derived([...outlook.parties].sort((a, b) => b.share - a.share));
	const maxShare = $derived(Math.max(1, ...sorted.map((p) => p.share)));
	const leader = $derived(sorted[0]);
	const moodLabel = (value: number) => (value >= 65 ? "strong" : value >= 45 ? "steady" : "faint");
	const leanLabel: Record<string, string> = {
		left: "left-leaning",
		right: "right-leaning",
		green: "green",
		libertarian: "libertarian",
		centrist: "centrist",
		other: "mixed"
	};
</script>

<section class="panel rounded-sm p-5 space-y-4 animate-rise-in" aria-label="Campaign outlook">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div class="flex items-center gap-2">
			<FluentArrowTrendingLines20Filled class="size-5 text-primary-fg" />
			<div>
				<h2 class="text-lg font-semibold text-fg">Campaign outlook</h2>
				<p class="text-xs text-fg-muted">The political pendulum, before the ballots are counted.</p>
			</div>
		</div>
		<span
			class="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-fg"
		>
			<FluentSparkle20Filled class="size-3.5" /> Projection
		</span>
	</div>

	<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
		<div class="rounded-sm border border-line/12 bg-surface-1/50 p-3">
			<div class="text-[10px] uppercase tracking-wider text-fg-muted">Public confidence</div>
			<div class="mt-1 text-lg font-bold text-fg">
				{outlook.mood.reputation}<span class="text-xs font-normal text-fg-muted">/100</span>
			</div>
			<div class="text-[10px] text-fg-muted">{moodLabel(outlook.mood.reputation)}</div>
		</div>
		<div class="rounded-sm border border-line/12 bg-surface-1/50 p-3">
			<div class="text-[10px] uppercase tracking-wider text-fg-muted">Economic mood</div>
			<div class="mt-1 text-lg font-bold text-fg">
				{outlook.mood.economy}<span class="text-xs font-normal text-fg-muted">/100</span>
			</div>
			<div class="text-[10px] text-fg-muted">{moodLabel(outlook.mood.economy)}</div>
		</div>
		<div class="rounded-sm border border-line/12 bg-surface-1/50 p-3">
			<div class="text-[10px] uppercase tracking-wider text-fg-muted">President's standing</div>
			<div class="mt-1 text-lg font-bold text-fg">
				{outlook.mood.presidentApproval ?? "—"}{#if outlook.mood.presidentApproval != null}<span
						class="text-xs font-normal text-fg-muted"
					>
						/100
					</span>{/if}
			</div>
			<div class="text-[10px] text-fg-muted">
				{outlook.mood.presidentApproval == null ? "no incumbent" : moodLabel(outlook.mood.presidentApproval)}
			</div>
		</div>
		<div class="rounded-sm border border-line/12 bg-surface-1/50 p-3">
			<div class="text-[10px] uppercase tracking-wider text-fg-muted">Electorate mood</div>
			<div class="mt-1 text-lg font-bold capitalize text-fg">{leanLabel[outlook.mood.orientation]}</div>
			<div class="text-[10px] text-fg-muted">{outlook.electorate.toLocaleString()} residents</div>
		</div>
	</div>

	{#if sorted.length === 0}
		<p class="text-sm text-fg-muted">No parties are standing in this election yet.</p>
	{:else}
		<div class="space-y-2">
			{#each sorted as party, i (party.id)}
				<div
					class="rounded-sm border border-line/12 bg-surface-1/40 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 animate-rise-in"
					style:--rise-delay="{i * 40}ms"
				>
					<div class="flex items-center justify-between gap-3">
						<div class="min-w-0 flex-1">
							<div class="flex items-center gap-2">
								<span class="font-mono text-[10px] text-fg-muted">#{i + 1}</span>
								<span class="truncate font-semibold text-fg">{party.name}</span>
								{#if party.id === leader?.id}
									<span
										class="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[9px] text-primary-fg"
									>
										front-runner
									</span>
								{/if}
							</div>
							<div class="mt-2 h-2 overflow-hidden rounded-full bg-surface-0">
								<div
									class="h-full rounded-full bg-gradient-to-r from-primary-deep to-primary transition-[width] duration-700 ease-out"
									style:width="{(party.share / maxShare) * 100}%"
								></div>
							</div>
						</div>
						<div class="shrink-0 text-right">
							<div class="font-mono text-lg font-bold text-fg">{party.share}%</div>
							<div class="text-[10px] text-fg-muted">{party.seats} seat{party.seats === 1 ? "" : "s"} projected</div>
						</div>
					</div>
					<div class="mt-2 flex flex-wrap gap-1.5 text-[10px] text-fg-muted">
						<span class="rounded-full border border-line/15 px-2 py-0.5">appeal {party.appeal}</span>
						<span class="rounded-full border border-line/15 px-2 py-0.5">goodwill {party.drivers.goodwill}</span>
						{#if party.drivers.hasPresident}
							<span class="rounded-full border border-line/15 px-2 py-0.5">
								president {party.drivers.presidentApproval}
							</span>
						{/if}
						{#if party.drivers.propagandaFor > 0}
							<span class="rounded-full border border-friendly/25 bg-friendly/10 px-2 py-0.5 text-friendly-fg">
								+{party.drivers.propagandaFor} backing
							</span>
						{/if}
						{#if party.drivers.propagandaAgainst < 0}
							<span class="rounded-full border border-red-500/25 bg-red-500/10 px-2 py-0.5 text-red-300">
								{party.drivers.propagandaAgainst} attacks
							</span>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<p class="flex items-start gap-1.5 text-[10px] leading-relaxed text-fg-muted">
		<FluentInfo20Filled class="mt-0.5 size-3.5 shrink-0" />
		<span>
			Based on public mood, party appeal, incumbent standing and propaganda — not on cast ballots. Individual votes stay
			secret until the polls close, so this is a campaign read, not a result.
		</span>
	</p>
</section>

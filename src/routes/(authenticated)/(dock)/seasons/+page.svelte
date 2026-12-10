<!-- src/routes/(authenticated)/(dock)/seasons/+page.svelte -->
<!-- Fictional scenarios layered on the real world. Joining is free; points
     come from the ordinary things a player already does. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { countUp } from "#lib/utils/count-up.js";
	import FluentTrophy20Regular from "~icons/fluent/trophy-20-regular";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";

	let { data } = $props();
	let joining = $state<string | null>(null);

	function rankFill(rank: number, standings: number) {
		if (standings <= 1) return 100;
		return ((standings - rank) / (standings - 1)) * 100;
	}

	function topPercent(rank: number, standings: number) {
		if (standings <= 0) return 100;
		return Math.max(1, Math.ceil((rank / standings) * 100));
	}
</script>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Scenario Seasons"
		subtitle="Fictional scenarios scored from the war you are already fighting"
		icon={FluentTrophy20Regular}
	/>

	<p class="text-xs text-fg-muted leading-relaxed panel-muted rounded-sm px-4 py-3 animate-rise-in">
		Seasons are invented scenarios, not alternate histories about real people or events. Joining is free and never
		changes the rules of the main world — it only gives your ordinary actions a second scoreboard.
	</p>

	<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3 rise-stagger">
		{#each data.seasons as season (season.id)}
			<section
				class="panel rounded-sm p-5 space-y-3 soft-lift {season.featured
					? 'border border-primary/35 shadow-[0_0_0_1px_rgba(47,129,247,0.12)]'
					: ''}"
			>
				<div class="flex items-start justify-between gap-3">
					<div>
						<span class="text-2xl inline-block {season.featured ? 'animate-float' : ''}" aria-hidden="true">
							{season.icon}
						</span>
						<h2 class="font-serif text-lg text-heading mt-2">{season.name}</h2>
						<p class="text-[11px] uppercase tracking-[0.16em] text-primary-fg mt-1">{season.tagline}</p>
					</div>
					{#if season.featured}
						<span
							class="text-[10px] uppercase tracking-wide text-primary-fg border border-primary/35 rounded-sm px-2 py-1 bg-primary/10"
						>
							Featured
						</span>
					{/if}
				</div>

				<p class="text-sm text-fg-soft leading-relaxed">{season.blurb}</p>
				<p class="text-[11px] text-fg-muted italic leading-relaxed">{season.briefing}</p>

				{#if season.joined}
					<div class="grid grid-cols-3 gap-2 panel-muted rounded-sm py-2 text-center">
						<div>
							<p class="text-[10px] uppercase tracking-wide text-fg-muted">Score</p>
							<p class="font-mono text-lg text-fg">
								<span use:countUp={{ value: season.score, format: (n) => Math.round(n).toLocaleString() }}>
									{season.score}
								</span>
							</p>
						</div>
						<div>
							<p class="text-[10px] uppercase tracking-wide text-fg-muted">Rank</p>
							<p class="font-mono text-lg text-primary-fg">#{season.rank}</p>
						</div>
						<div>
							<p class="text-[10px] uppercase tracking-wide text-fg-muted">Field</p>
							<p class="font-mono text-lg text-fg-soft">{season.standings}</p>
						</div>
					</div>
					<div class="space-y-1">
						<div class="flex items-center justify-between text-[10px] uppercase tracking-wide text-fg-muted">
							<span>Standing</span>
							<span class="text-primary-fg">Top {topPercent(season.rank, season.standings)}%</span>
						</div>
						<div class="h-1.5 rounded-full bg-surface-7 overflow-hidden">
							<div
								class="h-full rounded-full bg-gradient-to-r from-primary to-friendly progress-shine"
								style="width: {rankFill(season.rank, season.standings)}%"
								role="progressbar"
								aria-valuenow={Math.round(rankFill(season.rank, season.standings))}
								aria-valuemin={0}
								aria-valuemax={100}
								aria-label="Season standing"
							></div>
						</div>
					</div>
					<p class="flex items-center gap-1.5 text-xs text-positive-fg">
						<FluentCheckmark20Filled class="size-4" /> Joined — points update daily
					</p>
				{:else}
					<form
						method="POST"
						action="?/join"
						use:enhance={() => {
							joining = season.id;
							return async ({ update, result }) => {
								await update();
								joining = null;
								toastResult(result);
							};
						}}
					>
						<input type="hidden" name="seasonId" value={season.id} />
						<Button
							type="submit"
							variant="primary"
							size="sm"
							block
							loading={joining === season.id}
							loadingText="Joining…"
						>
							Take the field
						</Button>
					</form>
				{/if}
				<Button href="/seasons/{season.id}" variant="secondary" size="sm" block>Briefing &amp; map</Button>
			</section>
		{/each}
	</div>
</PageContainer>

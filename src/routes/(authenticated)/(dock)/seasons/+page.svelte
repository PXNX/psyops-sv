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

	let { data } = $props();
	let joining = $state<string | null>(null);

	function topPercent(rank: number | null, standings: number) {
		if (rank === null || standings <= 0) return 100;
		return Math.max(1, Math.ceil((rank / standings) * 100));
	}
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Scenario Seasons"
		subtitle="Fictional scenarios scored from the war you are already fighting"
		icon={FluentTrophy20Regular}
	/>

	<p class="text-xs text-fg-muted leading-relaxed panel-muted rounded-sm px-4 py-3 animate-rise-in">
		Seasons are invented scenarios, not alternate histories about real people or events. Joining is free and never
		changes the rules of the main world — it only gives your ordinary actions a second scoreboard.
	</p>

	{#if data.seasons.length === 0}
		<div class="paper rounded-sm px-6 py-10 text-center">
			<p class="font-serif text-lg italic text-fg-muted">No scenario files on the rack yet.</p>
		</div>
	{:else}
		<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3 rise-stagger">
			{#each data.seasons as season, i (season.id)}
				<section class="paper relative flex flex-col overflow-hidden rounded-sm">
					<!-- File band -->
					<div
						class="flex items-center justify-between gap-2 border-b border-line/30 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted"
					>
						<span>Scenario file · No. {String(i + 1).padStart(2, "0")}</span>
						{#if season.featured}
							<span class="flex items-center gap-1 text-fg">
								<span class="size-1.5 rounded-full bg-[var(--color-stamp)]"></span>Featured
							</span>
						{/if}
					</div>

					<div class="flex flex-1 flex-col px-4 py-4">
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0">
								<span class="text-2xl inline-block {season.featured ? 'animate-float' : ''}" aria-hidden="true">
									{season.icon}
								</span>
								<h2 class="mt-2 break-words font-serif text-xl font-black uppercase leading-tight text-fg">
									{season.name}
								</h2>
								<p class="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-muted">{season.tagline}</p>
							</div>
							{#if season.joined}
								<span
									class="stamp animate-stamp shrink-0"
									style="--stamp-tilt: 7deg; --color-stamp: var(--color-positive-deep); --rise-delay: {i * 60}ms"
								>
									Joined
								</span>
							{/if}
						</div>

						<p class="mt-3 font-serif text-sm leading-relaxed text-fg-soft">{season.blurb}</p>

						{#if season.joined}
							<dl
								class="mt-3 border-y border-line/30 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted"
							>
								<div class="flex items-baseline gap-1.5">
									<dt>Score</dt>
									<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
									<dd class="data text-fg">
										<span use:countUp={{ value: season.score, format: (n) => Math.round(n).toLocaleString() }}>
											{season.score}
										</span>
									</dd>
								</div>
								<div class="flex items-baseline gap-1.5">
									<dt>Standing</dt>
									<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
									<dd class="data text-fg">
										#{season.rank} of {season.standings} · top {topPercent(season.rank, season.standings)}%
									</dd>
								</div>
							</dl>
							<p class="mt-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">Points update daily</p>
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
								class="mt-3"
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

						<Button href="/seasons/{season.id}" variant="secondary" size="sm" block class="mt-2">
							Briefing &amp; map
						</Button>
					</div>
				</section>
			{/each}
		</div>
	{/if}
</PageContainer>

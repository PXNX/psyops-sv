<!-- After-action report: who carried the fight, when it turned, and where it
     looks like it's going. Pure presentation of the server forecast. -->
<script lang="ts">
	import type { BattleForecast, ForecastSide } from "#lib/utils/battle-forecast.js";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import FluentChartMultiple20Filled from "~icons/fluent/chart-multiple-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";

	interface Unit {
		id: number;
		name: string;
		unitType: string;
		ownerName: string;
		isMine: boolean;
		strength: number;
		maxStrength: number;
		damageDealt: number;
		damageTaken: number;
		destroyed: boolean;
	}

	interface Props {
		forecast: BattleForecast;
		attackers: Unit[];
		defenders: Unit[];
		rounds: { number: number; attackerDamage: number; defenderDamage: number }[];
		ended: boolean;
	}

	let { forecast, attackers, defenders, rounds, ended }: Props = $props();

	let expanded = $state(false);

	const sideLabel = (side: ForecastSide) => (side === "attacker" ? "Attackers" : "Defenders");
	const winnerLabel = $derived(
		forecast.projectedWinner === "stalemate"
			? "Too close to call"
			: `${sideLabel(forecast.projectedWinner)} projected to win`
	);
	const winnerTone = $derived(
		forecast.projectedWinner === "attacker"
			? "text-red-300 border-red-500/35 bg-red-500/10"
			: forecast.projectedWinner === "defender"
				? "text-friendly-fg border-friendly/35 bg-friendly/10"
				: "text-primary-fg border-primary/35 bg-primary/10"
	);
	const momentum = $derived.by(() => {
		const total = forecast.avgAttackerDamage + forecast.avgDefenderDamage;
		return total > 0 ? Math.round((forecast.avgAttackerDamage / total) * 100) : 50;
	});
	const contributions = $derived.by(() => {
		const rows = [
			...attackers.map((u) => ({ ...u, side: "attacker" as const })),
			...defenders.map((u) => ({ ...u, side: "defender" as const }))
		]
			.filter((u) => u.damageDealt > 0 || u.damageTaken > 0)
			.sort((a, b) => b.damageDealt - a.damageDealt);
		return expanded ? rows : rows.slice(0, 6);
	});
	const maxDamage = $derived(Math.max(1, ...contributions.map((u) => u.damageDealt)));
	const recentRounds = $derived(
		rounds
			.toSorted((a, b) => b.number - a.number)
			.slice(0, 12)
			.reverse()
	);
	const maxSwing = $derived(Math.max(1, ...recentRounds.map((r) => Math.abs(r.attackerDamage - r.defenderDamage))));
	const confidenceLabel = $derived({ low: "Low", medium: "Fair", high: "High" }[forecast.confidence]);
</script>

<section class="panel rounded-sm p-5 space-y-5 animate-rise-in" aria-label="After-action report">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-2">
			<FluentChartMultiple20Filled class="size-5 text-primary-fg" />
			<div>
				<h2 class="text-lg font-semibold text-fg">After-action report</h2>
				<p class="text-xs text-fg-muted">Momentum, turning points and who earned their keep.</p>
			</div>
		</div>
		<span class="text-[10px] font-mono uppercase tracking-wider text-fg-muted">
			{forecast.sampleSize} round{forecast.sampleSize === 1 ? "" : "s"} analysed · {confidenceLabel} confidence
		</span>
	</div>

	<div class="grid gap-3 lg:grid-cols-3">
		<div class="rounded-sm border {winnerTone} p-4 transition-all duration-300 hover:-translate-y-0.5">
			<div class="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em]">
				<FluentTrophy20Filled class="size-4" />
				{ended ? "Final result" : "Projected outcome"}
			</div>
			<div class="mt-2 text-lg font-bold">{winnerLabel}</div>
			{#if forecast.roundsRemaining != null}
				<div class="mt-1 text-xs text-fg-soft">
					At the recent pace, about <span class="font-mono">{forecast.roundsRemaining}</span> more round{forecast.roundsRemaining ===
					1
						? ""
						: "s"}.
				</div>
			{:else}
				<div class="mt-1 text-xs text-fg-muted">Not enough combat data to project the finish.</div>
			{/if}
		</div>

		<div class="rounded-sm border border-line/15 bg-surface-1/50 p-4">
			<div class="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-fg-muted">
				<span class="text-red-300">Attacker output</span>
				<span class="text-friendly-fg">Defender output</span>
			</div>
			<div class="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-0 flex">
				<div
					class="h-full bg-gradient-to-r from-red-700 to-red-400 transition-[width] duration-700 ease-out"
					style:width="{momentum}%"
				></div>
				<div class="h-full flex-1 bg-gradient-to-r from-friendly to-friendly-deep transition-all duration-700"></div>
			</div>
			<div class="mt-2 flex justify-between text-xs font-mono text-fg-soft">
				<span>{forecast.avgAttackerDamage}/round</span>
				<span>{forecast.avgDefenderDamage}/round</span>
			</div>
			<div class="mt-2 text-[11px] text-fg-muted">
				Recent exchange:
				<span
					class="font-semibold {forecast.lead === 'attacker'
						? 'text-red-300'
						: forecast.lead === 'defender'
							? 'text-friendly-fg'
							: 'text-fg-soft'}"
				>
					{forecast.lead === "even" ? "dead even" : `${sideLabel(forecast.lead)} ahead`}
				</span>
			</div>
		</div>

		<div class="rounded-sm border border-line/15 bg-surface-1/50 p-4">
			<div class="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-fg-muted">
				<FluentFlag20Filled class="size-4" />
				Turning point
			</div>
			{#if forecast.turningPoint}
				<div class="mt-2 text-lg font-bold text-fg">Round #{forecast.turningPoint.number}</div>
				<div class="mt-1 text-xs text-fg-soft">
					<span class="font-mono {forecast.turningPoint.side === 'attacker' ? 'text-red-300' : 'text-friendly-fg'}">
						{Math.abs(forecast.turningPoint.swing)}
					</span>
					more damage dealt by {sideLabel(forecast.turningPoint.side)} than the enemy that round.
				</div>
			{:else}
				<div class="mt-2 text-sm text-fg-muted">No rounds fought yet.</div>
			{/if}
		</div>
	</div>

	{#if recentRounds.length > 0}
		<div>
			<div class="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-fg-muted">Round momentum</div>
			<div class="flex h-16 items-end gap-1 rounded-sm bg-surface-0/60 p-2">
				{#each recentRounds as r (r.number)}
					{const swing = $derived(r.attackerDamage - r.defenderDamage)}
					<div
						class="group relative flex h-full flex-1 items-end"
						title="Round {r.number}: {r.attackerDamage} / {r.defenderDamage}"
					>
						<div
							class="w-full rounded-t-sm transition-all duration-300 group-hover:opacity-100 opacity-80 {swing >= 0
								? 'bg-red-400/80 group-hover:bg-red-300'
								: 'bg-friendly/80 group-hover:bg-friendly'}"
							style:height="{Math.max(4, (Math.abs(swing) / maxSwing) * 100)}%"
						></div>
					</div>
				{/each}
			</div>
			<p class="mt-1 text-[10px] text-fg-muted">
				Taller bars mean a more one-sided round. Red favours attackers, blue favours defenders.
			</p>
		</div>
	{/if}

	<div>
		<div class="mb-2 flex items-center justify-between">
			<div class="text-[10px] font-bold uppercase tracking-[0.18em] text-fg-muted">Contribution leaderboard</div>
			<button
				type="button"
				class="text-[11px] text-primary-fg hover:text-primary-hover transition-colors"
				onclick={() => (expanded = !expanded)}
			>
				{expanded ? "Show top 6" : "Show all"}
			</button>
		</div>
		{#if contributions.length === 0}
			<p class="text-sm text-fg-muted">No damage has been recorded by either side yet.</p>
		{:else}
			<ul class="space-y-1.5">
				{#each contributions as u (u.side + "-" + u.id)}
					<li
						class="flex items-center gap-3 rounded-sm border border-line/10 bg-surface-1/40 px-3 py-2 transition-colors hover:border-line/25"
					>
						<span
							class="w-6 shrink-0 text-center font-mono text-xs {u.side === 'attacker'
								? 'text-red-300'
								: 'text-friendly-fg'}"
						>
							{u.side === "attacker" ? "A" : "D"}
						</span>
						<div class="min-w-0 flex-1">
							<div class="flex items-center gap-2">
								<span class="truncate text-sm font-semibold text-fg">{u.name}</span>
								{#if u.isMine}<span class="rounded-sm bg-primary/15 px-1.5 py-0.5 text-[9px] text-primary-fg"
										>yours</span
									>{/if}
								{#if u.destroyed}<span class="text-[10px] text-error-fg">destroyed</span>{/if}
							</div>
							<div class="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-0">
								<div
									class="h-full rounded-full transition-[width] duration-500 {u.side === 'attacker'
										? 'bg-red-400'
										: 'bg-friendly'}"
									style:width="{(u.damageDealt / maxDamage) * 100}%"
								></div>
							</div>
						</div>
						<div class="shrink-0 text-right">
							<div class="font-mono text-sm text-fg">{u.damageDealt.toLocaleString()}</div>
							<div class="text-[10px] text-fg-muted">{u.damageTaken.toLocaleString()} taken</div>
						</div>
						<FluentArrowRight20Filled class="size-3 shrink-0 text-fg-faint" />
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</section>

<!-- Two ways to play for a few minutes: a match against another commander and
     the drills of the day. A match that waits for a move comes first. -->
<script lang="ts">
	import FluentCheckmark from "~icons/fluent/checkmark-16-filled";
	import FluentChess from "~icons/fluent/chess-20-filled";
	import TurnClock from "#lib/component/duel/TurnClock.svelte";
	import SectionCard from "#lib/component/SectionCard.svelte";
	import { DRILL_ICONS } from "#lib/component/drill/icons.js";
	import { buttonClass } from "#lib/component/ui/index.js";
	import { drillById, DRILLS } from "#lib/config/index.js";
	import type { PlayNow } from "#lib/server/services/play-now.js";

	const { play }: { play: PlayNow } = $props();

	const turn = $derived(play.duels.yourMove[0]);
	const next = $derived(play.drills.next && drillById(play.drills.next));
	const more = $derived(play.duels.yourMove.length - 1);
	const lobby = $derived(
		play.duels.challenges > 0
			? `${play.duels.challenges} ${play.duels.challenges === 1 ? "commander challenges" : "commanders challenge"} you`
			: play.duels.open > 0
				? `${play.duels.open} open ${play.duels.open === 1 ? "table" : "tables"} waiting for a rival`
				: play.duels.running > 0
					? `${play.duels.running} ${play.duels.running === 1 ? "match" : "matches"} being fought right now`
					: "Open a table and wait for a rival"
	);
	const eager = $derived(!!turn || play.duels.challenges > 0);
</script>

<section class="min-w-0" aria-label="Play now">
	<SectionCard padding="sm" class="flex flex-col gap-3 {eager ? 'border-primary/50' : ''}">
		<h2 class="section-title border-b border-line/12 pb-2">
			<FluentChess class="size-3.5 text-primary-fg" aria-hidden="true" /> Play now
		</h2>

		<div class="flex flex-col gap-2">
			<div class="min-w-0">
				<div class="flex items-start justify-between gap-2">
					<div class="min-w-0">
						<h3 class="text-sm font-semibold text-fg">{turn ? "Your move" : "Duels"}</h3>
						<p class="text-xs text-fg-muted">
							{turn ? `${turn.map}${more > 0 ? `, and ${more} more` : ""}` : lobby}
						</p>
					</div>
					{#if turn?.turnEndsAt}<TurnClock endsAt={turn.turnEndsAt} seconds={300} />{/if}
				</div>
			</div>
			<a
				href={turn ? `/duels/${turn.id}` : "/duels"}
				class={buttonClass({ variant: eager ? "soft-blue" : "subtle", size: "sm", class: "min-h-10 w-full" })}
			>
				{turn ? "To the board" : play.duels.challenges > 0 ? "Answer the challenge" : "Find a match"}
			</a>
		</div>

		<div class="border-t border-line/10 pt-3">
			<div class="flex items-start justify-between gap-2">
				<div class="min-w-0">
					<h3 class="text-sm font-semibold text-fg">{next ? next.name : "Every drill done"}</h3>
					<p class="text-xs text-fg-muted">{next ? next.brief : "Go again to climb today's list"}</p>
				</div>
				<span class="data shrink-0 text-xs text-fg-muted">{play.drills.played.length}/{DRILLS.length} today</span>
			</div>
			<ul class="mt-2 grid grid-cols-7 gap-0.5 md:grid-cols-4 min-[840px]:grid-cols-7">
				{#each DRILLS as drill (drill.id)}
					{const Icon = $derived(DRILL_ICONS[drill.id])}
					{const done = $derived(play.drills.played.includes(drill.id))}
					<li class="min-w-0">
						<a
							href="/drills?play={drill.id}"
							class="press-spring relative grid min-h-11 place-items-center rounded-sm border {done
								? 'border-positive-fg/40 bg-positive-fg/10 text-positive-fg'
								: drill.id === play.drills.next
									? 'border-primary bg-primary/15 text-primary-fg'
									: 'border-line/20 text-fg-soft hover:border-primary/50'}"
							aria-label="{drill.name}{done ? ', played today' : ''}"
							title={drill.name}
						>
							<Icon class="size-5" aria-hidden="true" />
							{#if done}<FluentCheckmark class="absolute top-0.5 right-0.5 size-3" aria-hidden="true" />{/if}
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</SectionCard>
</section>

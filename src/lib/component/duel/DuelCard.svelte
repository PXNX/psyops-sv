<!-- One match in a list: a small live picture of the board, who plays, and how
     it stands. -->
<script lang="ts">
	import type { Snippet } from "svelte";
	import Avatar from "#lib/component/live/Avatar.svelte";
	import { duelBattle, duelMapName, duelPace, type DuelView, otherSide } from "#lib/config/index.js";
	import HexBoard from "./HexBoard.svelte";

	interface Props {
		duel: DuelView;
		selfId: string | null;
		/** A button instead of the whole card being a link. */
		action?: Snippet;
	}
	const { duel, selfId, action }: Props = $props();

	const battle = $derived(duelBattle(duel.scenarioId)!);
	const guestSide = $derived(otherSide(battle, duel.hostSide));
	const ownSide = $derived(selfId === duel.host.id ? duel.hostSide : selfId === duel.guest?.id ? guestSide : null);
	const yourMove = $derived(duel.status === "active" && duel.state.side === ownSide);
	const seats = $derived([
		{ side: duel.hostSide, who: duel.host },
		{ side: guestSide, who: duel.guest ?? duel.invited }
	]);
	const color = (side: string) => battle.sides.find(({ id }) => id === side)!.color;
</script>

{#snippet body()}
	<div class="w-28 shrink-0 sm:w-32" aria-hidden="true">
		<HexBoard {battle} board={duel.state} />
	</div>
	<div class="min-w-0 flex-1 space-y-1.5">
		<p class="flex items-baseline justify-between gap-2 text-xs text-fg-muted">
			<span class="truncate">{duelMapName(duel.scenarioId)}</span>
			<span class="shrink-0">
				{duel.status === "active" ? `Round ${duel.state.turn}` : duelPace(duel.turnSeconds).label}
			</span>
		</p>
		{#each seats as { side, who } (side)}
			<p class="flex items-center gap-2 text-sm">
				<span class="h-5 w-1 shrink-0 rounded-full" style:background-color={color(side)}></span>
				{#if who}
					<Avatar id={who.id} name={who.name} logo={who.logo} class="size-5" />
					<span
						class={[
							"min-w-0 flex-1 truncate",
							duel.winnerId === who.id ? "font-bold text-fg" : "text-fg-soft",
							who.id === duel.invited?.id && duel.status === "open" && "italic"
						]}
					>
						{who.name}
					</span>
				{:else}
					<span class="flex-1 text-fg-muted italic">Open seat</span>
				{/if}
				{#if duel.status !== "open"}<span class="data font-bold text-fg">{duel.state.points[side]}</span>{/if}
			</p>
		{/each}
		{#if yourMove}
			<p class="text-xs font-semibold text-primary-fg">Your move</p>
		{/if}
	</div>
{/snippet}

{#if action}
	<div class="panel flex flex-wrap items-center gap-3 rounded-sm p-3">
		{@render body()}
		<div class="flex w-full gap-2 sm:w-auto">{@render action()}</div>
	</div>
{:else}
	<a
		href="/duels/{duel.id}"
		class={["panel-interactive flex items-center gap-3 rounded-sm p-3", yourMove && "border-primary/60"]}
	>
		{@render body()}
	</a>
{/if}

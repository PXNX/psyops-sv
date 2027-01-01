<!-- src/routes/(authenticated)/(dock)/duels/[id]/+page.svelte -->
<!-- One match. Orders show at once and are confirmed by the server; the other
     player's arrive over the live line with the whole board. -->
<script lang="ts">
	import { goto, invalidate } from "$app/navigation";
	import { page } from "$app/state";
	import { untrack } from "svelte";
	import { fly } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import FluentReplay from "~icons/fluent/arrow-clockwise-20-filled";
	import FluentChess from "~icons/fluent/chess-20-filled";
	import FluentLink from "~icons/fluent/link-20-filled";
	import HexBoard from "#lib/component/duel/HexBoard.svelte";
	import TurnClock from "#lib/component/duel/TurnClock.svelte";
	import { askDuels } from "#lib/component/duel/ask.js";
	import Avatar from "#lib/component/live/Avatar.svelte";
	import CheerBar from "#lib/component/live/CheerBar.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import UserLink from "#lib/component/UserLink.svelte";
	import {
		citiesHeld,
		describeDuelEnd,
		DUEL,
		duelBattle,
		type DuelBoard,
		type DuelCommand,
		duelMapName,
		duelPace,
		duelTargets,
		hexDistance,
		hexToPixel,
		liveTopic,
		otherSide,
		playDuel,
		scenarioReachable,
		scenarioSide,
		scenarioTerrainDefence,
		type ScenarioTile,
		scenarioUnitAt,
		scenarioUnitSpec
	} from "#lib/config/index.js";
	import { onLive } from "#lib/live.svelte.js";
	import { confirmAction } from "#lib/ui/confirm.svelte.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { feedback } from "#lib/utils/feedback.js";

	const { data } = $props();
	const duel = $derived(data.duel);
	const selfId = $derived(data.account?.id ?? null);
	const battle = $derived(duelBattle(duel.scenarioId)!);
	const guestSide = $derived(otherSide(battle, duel.hostSide));

	const boardIn = ({ status, state, turnEndsAt, winnerId, endReason, rematchId, revision }: DuelBoard): DuelBoard => ({
		status,
		state,
		turnEndsAt,
		winnerId,
		endReason,
		rematchId,
		revision
	});
	let board = $state.raw<DuelBoard>(untrack(() => boardIn(data.duel)));
	let shownId = untrack(() => data.duel.id);
	let sending = $state(0);
	let selectedId = $state<string | null>(null);
	let busy = $state(false);

	/** Take a board from the server unless a newer one is already here. */
	function take(next: DuelBoard, force = false) {
		if (!force && next.revision <= board.revision) return;
		const [before, state] = [board, next.state];
		board = next;
		if (selectedId && !state.units.some((unit) => unit.id === selectedId)) selectedId = null;
		if (before.status === "active" && next.status === "finished") {
			selectedId = null;
			feedback(next.winnerId === selfId ? "win" : "success");
		} else if (next.status === "active" && ownSide && state.side === ownSide && before.state.side !== ownSide) {
			feedback("success");
		}
	}
	$effect(() => {
		const fresh = data.duel;
		untrack(() => {
			// A rematch is another match on the same page.
			const other = fresh.id !== shownId;
			shownId = fresh.id;
			if (other) selectedId = null;
			take(boardIn(fresh), other);
		});
	});

	const ownSide = $derived(selfId === duel.host.id ? duel.hostSide : selfId === duel.guest?.id ? guestSide : null);
	const playing = $derived(board.status === "active");
	const yourMove = $derived(playing && ownSide !== null && board.state.side === ownSide);
	const selected = $derived(yourMove ? (board.state.units.find(({ id }) => id === selectedId) ?? null) : null);
	const reachable = $derived(selected && !selected.acted ? scenarioReachable(battle, board.state, selected) : []);
	const targets = $derived(selected ? duelTargets(battle, board.state, selected) : new Map<string, number>());
	const seats = $derived([
		{ side: duel.hostSide, who: duel.host },
		{ side: guestSide, who: duel.guest }
	]);
	const unitsLeft = $derived(board.state.units.filter((unit) => unit.side === ownSide && !unit.acted).length);
	const winner = $derived(board.winnerId === duel.guest?.id ? duel.guest : duel.host);
	const motion = $derived(prefersReducedMotion.current ? 0 : 260);

	onLive(
		() => liveTopic.duel(duel.id),
		(event) => {
			const next = event.data.board as DuelBoard | undefined;
			if (event.kind !== "duel.board" || !next) return;
			// Someone sat down, or the ratings moved: names and numbers around the board change too.
			if (next.status !== board.status || next.rematchId !== board.rematchId) void invalidate("app:duel");
			if (sending === 0) take(next);
		}
	);

	// Orders leave in the order they were given.
	let line: Promise<unknown> = Promise.resolve();
	function order(command: DuelCommand) {
		const played = playDuel(battle, board.state, command);
		if (played.error) {
			feedback("error");
			return;
		}
		const next = played.state.units.find((unit) => unit.side === ownSide && !unit.acted && unit.id !== selectedId);
		feedback("tap");
		board = { ...board, state: played.state };
		selectedId = played.state.side === ownSide ? (next?.id ?? null) : null;
		sending++;
		line = line.then(async () => {
			const answer = await askDuels<{ board: DuelBoard }>({ ...command, id: duel.id });
			sending--;
			// What the page guessed is replaced once the last order is confirmed.
			if (answer && sending === 0) take(answer.board, true);
			if (!answer) await resync();
		});
	}
	async function resync() {
		await invalidate("app:duel");
		if (sending === 0) take(boardIn(data.duel), true);
	}

	function onhex(tile: ScenarioTile) {
		if (!yourMove) return;
		const unit = scenarioUnitAt(board.state, tile.q, tile.r);
		if (unit?.side === ownSide) {
			selectedId = unit.id;
			return;
		}
		if (!selected) return;
		if (unit && targets.has(unit.id)) return order({ do: "attack", unitId: selected.id, targetId: unit.id });
		if (!unit && reachable.some((hex) => hexDistance(hex, tile) === 0)) {
			return order({ do: "move", unitId: selected.id, q: tile.q, r: tile.r });
		}
		selectedId = null;
	}

	async function ask(body: Record<string, unknown>, follow = false) {
		if (busy) return;
		busy = true;
		const answer = await askDuels({ id: duel.id, ...body });
		if (answer && follow) await goto(`/duels/${answer.id}`);
		else await resync();
		busy = false;
	}
	async function resign() {
		const sure = await confirmAction({
			title: "Resign this match?",
			body: "Your opponent wins and takes the rating points.",
			confirmLabel: "Resign",
			danger: true
		});
		if (sure) await ask({ do: "resign" });
	}
	/** Players ask at once, spectators only if nobody else did. */
	function timeUp() {
		setTimeout(() => void ask({ do: "clock" }), ownSide ? DUEL.GRACE_MS + 300 : 6_000);
	}
	async function share() {
		try {
			await navigator.clipboard.writeText(page.url.href);
			toast.success("Link copied");
		} catch {
			toast.error("Could not copy the link");
		}
	}

	// On a narrow screen the table is wider than the view: show where the action is.
	let table = $state<HTMLElement>();
	$effect(() => {
		const focus = yourMove ? selectedId : (board.state.blow?.targetId ?? null);
		void board.revision;
		if (!table || table.scrollWidth <= table.clientWidth) return;
		const units = untrack(() => board.state.units);
		const shown = units.filter((unit) => (focus ? unit.id === focus : unit.side === (ownSide ?? unit.side)));
		if (shown.length === 0) return;
		const xs = battle.tiles.map((tile) => hexToPixel(tile).x);
		const [left, right] = [Math.min(...xs), Math.max(...xs)];
		const x = shown.reduce((sum, unit) => sum + hexToPixel(unit).x, 0) / shown.length;
		table.scrollTo({
			left: ((x - left) / (right - left)) * table.scrollWidth - table.clientWidth / 2,
			behavior: prefersReducedMotion.current ? "auto" : "smooth"
		});
	});

	const title = $derived(duelMapName(duel.scenarioId));
	const status = $derived(
		playing
			? `Round ${Math.min(board.state.turn, DUEL.ROUNDS)} of ${DUEL.ROUNDS}`
			: board.status === "open"
				? `Waiting for ${duel.invited?.name ?? "an opponent"} · ${duelPace(duel.turnSeconds).hint}`
				: board.status === "cancelled"
					? "This table was taken away"
					: "Match over"
	);
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		{title}
		documentTitle={yourMove ? `● Your move · ${title}` : `Duel · ${title}`}
		subtitle={status}
		icon={FluentChess}
		backHref="/duels"
		backLabel="Duels"
	/>

	<!-- Both players, their points and whose clock runs -->
	<section class="grid grid-cols-2 gap-2" aria-label="Players">
		{#each seats as { side, who }, i (side)}
			{const spec = $derived(scenarioSide(battle, side)!)}
			{const turn = $derived(playing && board.state.side === side)}
			<div
				class={[
					"panel relative min-w-0 overflow-hidden rounded-sm p-3 transition-colors",
					turn && "border-primary/60",
					i === 1 && "text-right"
				]}
			>
				<span class={["absolute inset-y-0 w-1", i === 0 ? "left-0" : "right-0"]} style:background-color={spec.color}
				></span>
				<div class={["flex items-center gap-2 px-1", i === 1 && "flex-row-reverse"]}>
					{#if who}
						<Avatar id={who.id} name={who.name} logo={who.logo} class="size-9" />
						<div class="min-w-0 flex-1">
							<UserLink plain id={who.id} name={who.name} class="max-w-full font-semibold" />
							<p class="truncate text-xs text-fg-muted"><span class="data">{who.rating}</span> · {spec.name}</p>
						</div>
					{:else}
						<div class="min-w-0 flex-1 py-1">
							<p class="text-sm text-fg-soft italic">{duel.invited?.name ?? "Open seat"}</p>
							<p class="truncate text-xs text-fg-muted">{spec.name}</p>
						</div>
					{/if}
				</div>
				<div class={["mt-2 flex items-center gap-2 px-1", i === 1 && "flex-row-reverse"]}>
					{#key board.state.points[side]}
						<span class="data animate-tick text-2xl leading-none font-bold text-fg">{board.state.points[side]}</span>
					{/key}
					<progress
						class={["points h-2 min-w-0 flex-1", i === 1 && "-scale-x-100"]}
						style:--side={spec.color}
						max={DUEL.POINTS_TO_WIN}
						value={Math.min(DUEL.POINTS_TO_WIN, board.state.points[side] ?? 0)}
						aria-label="{spec.name}: points of {DUEL.POINTS_TO_WIN}"
					></progress>
					<span class="data text-xs whitespace-nowrap text-fg-muted" title="Points this side scores each turn">
						+{citiesHeld(board.state, side)}
					</span>
				</div>
				<div class={["mt-1.5 flex h-5 items-center px-1", i === 1 && "justify-end"]}>
					{#if turn && board.turnEndsAt}
						<TurnClock endsAt={board.turnEndsAt} seconds={duel.turnSeconds} onend={timeUp} />
					{/if}
				</div>
			</div>
		{/each}
	</section>

	{#if board.status === "finished"}
		<section
			class="paper flex flex-wrap items-center gap-x-5 gap-y-3 rounded-sm px-5 py-4"
			in:fly={{ y: 12, duration: motion }}
		>
			<span class="stamp animate-stamp text-lg" style="--stamp-tilt: -5deg">
				{board.winnerId === null
					? "Draw"
					: ownSide === null
						? "Decided"
						: board.winnerId === selfId
							? "Victory"
							: "Defeat"}
			</span>
			<div class="min-w-0 flex-1 basis-48">
				<p class="font-serif text-lg leading-tight font-bold text-fg">
					{board.winnerId ? `${winner.name} wins ${describeDuelEnd(board.endReason)}` : "Nothing separates the sides"}
				</p>
				<p class="text-sm text-fg-muted">
					{#if board.state.swing}
						<span class="data">{board.state.swing}</span> rating points change hands
					{:else}
						Unrated
					{/if}
				</p>
			</div>
			{#if ownSide !== null}
				<Button icon={FluentReplay} loading={busy} onclick={() => ask({ do: "rematch" }, true)}>
					{board.rematchId ? "Go to the rematch" : "Rematch"}
				</Button>
			{:else if board.rematchId}
				<Button href="/duels/{board.rematchId}" variant="secondary">Watch the rematch</Button>
			{/if}
		</section>
	{/if}

	<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
		<section class="panel relative min-w-0 rounded-sm">
			<div class="overflow-x-auto p-2" bind:this={table}>
				<div class="min-w-[34rem]">
					<HexBoard
						{battle}
						board={board.state}
						selectedId={selected?.id ?? null}
						{reachable}
						{targets}
						ownSide={yourMove ? ownSide : null}
						blow={board.state.blow}
						label={title}
						onhex={ownSide && playing ? onhex : undefined}
					/>
				</div>
			</div>
			<div class="flex flex-wrap items-center gap-2 border-t border-line/15 p-3">
				{#if playing}
					<p class="mr-auto min-w-0 text-sm text-fg-soft" aria-live="polite">
						{#if ownSide === null}
							{scenarioSide(battle, board.state.side)?.name} to move
						{:else if !yourMove}
							{(ownSide === duel.hostSide ? duel.guest : duel.host)?.name} is thinking
						{:else if selected}
							{const spec = $derived(scenarioUnitSpec(selected.kind))}
							<strong class="text-fg">{spec.label}</strong>
							{selected.hp}/{spec.hp} · attack {spec.attack} · defence {spec.defence}{#if scenarioTerrainDefence(battle, selected.q, selected.r)}
								+{scenarioTerrainDefence(battle, selected.q, selected.r)}{/if}
						{:else}
							<strong class="text-primary-fg">Your move.</strong>
							{unitsLeft}
							{unitsLeft === 1 ? "unit" : "units"} ready
						{/if}
					</p>
					{#if ownSide !== null}
						<Button size="sm" variant="ghost" onclick={resign}>Resign</Button>
						<Button size="sm" disabled={!yourMove || sending > 0} onclick={() => order({ do: "end" })}>End turn</Button>
					{/if}
				{:else if board.status === "open"}
					<p class="mr-auto text-sm text-fg-soft">
						{selfId === duel.host.id
							? "The match starts as soon as someone sits down."
							: duel.invited && duel.invited.id !== selfId
								? "This seat is kept for someone else."
								: "This seat is free."}
					</p>
					{#if selfId === duel.host.id}
						<Button size="sm" variant="ghost" loading={busy} onclick={() => ask({ do: "cancel" })}>Take it away</Button>
						<Button size="sm" variant="secondary" icon={FluentLink} onclick={share}>Copy link</Button>
					{:else if !duel.invited || duel.invited.id === selfId}
						<Button size="sm" loading={busy} onclick={() => ask({ do: "join" })}>Take the seat</Button>
					{/if}
				{:else}
					<p class="text-sm text-fg-muted">{status}</p>
				{/if}
			</div>
			{#if duel.guest}
				<div class="border-t border-line/15 px-3 py-2"><CheerBar topic={liveTopic.duel(duel.id)} {selfId} /></div>
			{/if}
		</section>

		<aside class="min-w-0 space-y-4">
			<section class="panel rounded-sm p-4">
				<h2 class="section-title">Dispatches</h2>
				{#if board.state.log.length}
					<ol class="mt-2 max-h-72 space-y-1.5 overflow-y-auto pr-1 text-sm text-fg-muted" aria-live="off">
						{#each board.state.log.toReversed() as entry, i (board.state.log.length - i + entry)}
							<li class={i === 0 ? "text-fg" : ""}>{entry}</li>
						{/each}
					</ol>
				{:else}
					<p class="mt-2 text-sm text-fg-muted">No dispatches yet.</p>
				{/if}
			</section>
			<details class="panel rounded-sm p-4 text-sm text-fg-soft group">
				<summary class="tap-target flex cursor-pointer list-none items-center justify-between gap-2">
					<h2 class="section-title">To win</h2>
					<span class="text-xs text-fg-muted group-open:hidden">Show rules</span>
					<span class="hidden text-xs text-fg-muted group-open:inline">Hide rules</span>
				</summary>
				<ul class="mt-2 space-y-1.5">
					<li>Reach {DUEL.POINTS_TO_WIN} points: each city you hold scores one at the end of your turn.</li>
					<li>Or destroy every enemy unit.</li>
					<li>Two missed turns in a row lose the match.</li>
				</ul>
			</details>
		</aside>
	</div>
</PageContainer>

<style>
	.points {
		appearance: none;
		border: 0;
		border-radius: 999px;
		overflow: hidden;
		background: color-mix(in oklab, var(--color-line) 20%, transparent);
	}
	.points::-webkit-progress-bar {
		background: transparent;
	}
	.points::-webkit-progress-value {
		background: var(--side);
		border-radius: 999px;
	}
	.points::-moz-progress-bar {
		background: var(--side);
		border-radius: 999px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.points::-webkit-progress-value {
			transition: inline-size 500ms cubic-bezier(0.22, 1, 0.36, 1);
		}
	}
</style>

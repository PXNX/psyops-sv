<!-- src/routes/(authenticated)/(dock)/duels/+page.svelte -->
<!-- The duel lobby: set a table, take a seat, watch, and climb the ladder. -->
<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { untrack } from "svelte";
	import { flip } from "svelte/animate";
	import { fly } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import FluentChess from "~icons/fluent/chess-20-filled";
	import FluentTrophy from "~icons/fluent/trophy-20-filled";
	import DuelCard from "#lib/component/duel/DuelCard.svelte";
	import HexBoard from "#lib/component/duel/HexBoard.svelte";
	import { askDuels } from "#lib/component/duel/ask.js";
	import Avatar from "#lib/component/live/Avatar.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button, SearchSelect } from "#lib/component/ui/index.js";
	import UserLink from "#lib/component/UserLink.svelte";
	import { describeDuelEnd, DUEL_MAPS, DUEL_PACES, duelMapName, liveTopic, startDuel } from "#lib/config/index.js";
	import { refreshOnLive } from "#lib/live.svelte.js";

	const { data } = $props();
	const lobby = $derived(data.lobby);
	const selfId = $derived(data.account?.id ?? null);

	let mapId = $state(DUEL_MAPS[0]!.id);
	let side = $state("");
	let turnSeconds = $state(DUEL_PACES[0]!.seconds);
	// A profile's Challenge button brings its player along.
	let invitedId = $state(untrack(() => page.url.searchParams.get("rival") ?? ""));
	let busy = $state<string | null>(null);

	const map = $derived(DUEL_MAPS.find(({ id }) => id === mapId)!);
	const preview = $derived(startDuel(map.battle));

	refreshOnLive(() => liveTopic.duels, { dependency: "app:duels" });

	async function ask(key: string, body: Record<string, unknown>, follow = true) {
		if (busy) return;
		busy = key;
		const answer = await askDuels(body);
		if (answer && follow) await goto(`/duels/${answer.id}`);
		busy = null;
	}
	const motion = $derived(prefersReducedMotion.current ? 0 : 220);
	const choice = (on: boolean) => [
		"press-spring min-h-10 rounded-sm border px-3 py-2 text-left text-sm transition-colors",
		on ? "border-primary bg-primary/12 text-fg" : "border-line/20 bg-surface-1 text-fg-soft hover:border-primary/50"
	];
</script>

<PageContainer maxWidth="6xl">
	<PageHeader title="Duels" subtitle="Head to head on the skirmish table" icon={FluentChess} />

	{#if lobby.mine.length > 0}
		<section class="space-y-2">
			<h2 class="section-title">Your tables</h2>
			<ul class="grid gap-2 md:grid-cols-2">
				{#each lobby.mine as duel (duel.id)}
					<li animate:flip={{ duration: motion }} in:fly={{ y: 8, duration: motion }}>
						{#if duel.status === "open" && duel.invited?.id === selfId}
							<DuelCard {duel} {selfId}>
								{#snippet action()}
									<Button
										size="sm"
										loading={busy === `join-${duel.id}`}
										onclick={() => ask(`join-${duel.id}`, { do: "join", id: duel.id })}
									>
										Accept
									</Button>
									<Button
										size="sm"
										variant="ghost"
										loading={busy === `no-${duel.id}`}
										onclick={() => ask(`no-${duel.id}`, { do: "cancel", id: duel.id }, false)}
									>
										Decline
									</Button>
								{/snippet}
							</DuelCard>
						{:else}
							<DuelCard {duel} {selfId} />
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<div class="min-w-0 space-y-4">
			<section class="space-y-2">
				<h2 class="section-title">Open seats</h2>
				{#if lobby.open.length === 0}
					<p class="panel-muted rounded-sm px-4 py-5 text-center text-sm text-fg-muted">
						No one is waiting. Set a table below, or practise against the
						<a href="/seasons" class="text-primary-fg underline-offset-2 hover:underline">scenario staff</a>.
					</p>
				{:else}
					<ul class="space-y-2">
						{#each lobby.open as duel (duel.id)}
							<li animate:flip={{ duration: motion }} in:fly={{ y: 8, duration: motion }}>
								<DuelCard {duel} {selfId}>
									{#snippet action()}
										<Button
											size="sm"
											variant="secondary"
											class="flex-1"
											loading={busy === `join-${duel.id}`}
											onclick={() => ask(`join-${duel.id}`, { do: "join", id: duel.id })}
										>
											Take the seat
										</Button>
									{/snippet}
								</DuelCard>
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<section class="panel rounded-sm p-4">
				<h2 class="section-title">Set a table</h2>
				<div class="mt-3 grid gap-4 md:grid-cols-2">
					<div class="space-y-3">
						<div class="grid gap-1.5" role="group" aria-label="Map">
							{#each DUEL_MAPS as option (option.id)}
								<button
									type="button"
									aria-pressed={option.id === mapId}
									class={choice(option.id === mapId)}
									onclick={() => {
										mapId = option.id;
										side = "";
									}}
								>
									{option.name}
								</button>
							{/each}
						</div>
						<div class="rounded-sm bg-surface-1 p-2">
							{#key mapId}<HexBoard battle={map.battle} board={preview} label="{map.name}, opening position" />{/key}
						</div>
					</div>

					<div class="space-y-4">
						<div>
							<p class="mb-1.5 text-xs text-fg-muted">Your side</p>
							<div class="grid gap-1.5" role="group" aria-label="Your side">
								<button
									type="button"
									aria-pressed={side === ""}
									class={choice(side === "")}
									onclick={() => (side = "")}
								>
									Draw lots
								</button>
								{#each map.battle.sides as option, i (option.id)}
									<button
										type="button"
										aria-pressed={side === option.id}
										class={choice(side === option.id)}
										onclick={() => (side = option.id)}
									>
										<span class="flex items-center gap-2">
											<span class="size-2.5 rounded-full" style:background-color={option.color}></span>
											{option.name}
											<span class="ml-auto text-xs text-fg-muted">moves {i === 0 ? "first" : "second"}</span>
										</span>
									</button>
								{/each}
							</div>
						</div>
						<div>
							<p class="mb-1.5 text-xs text-fg-muted">Pace</p>
							<div class="grid grid-cols-3 gap-1.5" role="group" aria-label="Pace">
								{#each DUEL_PACES as pace (pace.seconds)}
									<button
										type="button"
										aria-pressed={turnSeconds === pace.seconds}
										class={choice(turnSeconds === pace.seconds)}
										onclick={() => (turnSeconds = pace.seconds)}
									>
										<span class="block font-semibold">{pace.label}</span>
										<span class="block text-[11px] leading-tight text-fg-muted">{pace.hint}</span>
									</button>
								{/each}
							</div>
						</div>
						<div>
							<label for="rival" class="mb-1.5 block text-xs text-fg-muted">Opponent</label>
							<SearchSelect
								id="rival"
								items={lobby.rivals}
								bind:value={invitedId}
								placeholder="Anyone"
								searchPlaceholder="Search players…"
								empty="No player by that name."
							/>
							{#if invitedId}
								<button
									type="button"
									class="tap-target mt-1 min-h-10 text-xs text-primary-fg hover:underline"
									onclick={() => (invitedId = "")}
								>
									Open it to anyone
								</button>
							{/if}
						</div>
						<Button
							block
							icon={FluentChess}
							loading={busy === "open"}
							onclick={() => ask("open", { do: "open", scenarioId: mapId, side, turnSeconds, invitedId })}
						>
							{invitedId ? "Send the challenge" : "Set the table"}
						</Button>
					</div>
				</div>
			</section>

			{#if lobby.watch.length > 0}
				<section class="space-y-2">
					<h2 class="section-title">Being played now</h2>
					<ul class="grid gap-2 md:grid-cols-2">
						{#each lobby.watch as duel (duel.id)}
							<li animate:flip={{ duration: motion }}><DuelCard {duel} {selfId} /></li>
						{/each}
					</ul>
				</section>
			{/if}
		</div>

		<aside class="min-w-0 space-y-4 self-start lg:sticky lg:top-4">
			<section class="panel rounded-sm p-4">
				<h2 class="section-title flex items-center gap-1.5">
					<FluentTrophy class="size-4" aria-hidden="true" /> Ladder
				</h2>
				{#if lobby.ladder.length === 0}
					<p class="mt-2 text-sm text-fg-muted">Nobody has finished a match yet. The top step is free.</p>
				{:else}
					<ol class="mt-2 divide-y divide-line/10">
						{#each lobby.ladder as row, i (row.id)}
							<li
								animate:flip={{ duration: motion }}
								class={["flex min-h-11 items-center gap-2 py-1.5 text-sm", row.id === selfId && "bg-primary/8"]}
							>
								<span class="data w-5 text-right text-fg-muted">{i + 1}</span>
								<Avatar id={row.id} name={row.name} logo={row.logo} />
								<div class="min-w-0 flex-1 truncate"><UserLink plain id={row.id} name={row.name} /></div>
								<span class="data text-xs text-fg-muted" title="Won and lost">{row.wins}–{row.losses}</span>
								<span class="data w-11 text-right font-bold text-fg">{row.rating}</span>
							</li>
						{/each}
					</ol>
				{/if}
			</section>

			{#if lobby.recent.length > 0}
				<section class="panel rounded-sm p-4">
					<h2 class="section-title">Results</h2>
					<ul class="mt-2 divide-y divide-line/10 text-sm">
						{#each lobby.recent as duel (duel.id)}
							{const won = $derived(duel.winnerId === duel.guest?.id ? duel.guest : duel.host)}
							{const lost = $derived(won === duel.host ? duel.guest : duel.host)}
							<li>
								<a href="/duels/{duel.id}" class="block min-h-11 py-2 text-fg-soft hover:text-fg">
									{#if duel.winnerId}
										<strong class="text-fg">{won?.name}</strong> beat {lost?.name}
									{:else}
										{duel.host.name} and {duel.guest?.name} drew
									{/if}
									<span class="block text-xs text-fg-muted">
										{duelMapName(duel.scenarioId)}{duel.winnerId ? `, ${describeDuelEnd(duel.endReason)}` : ""}
									</span>
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</aside>
	</div>
</PageContainer>

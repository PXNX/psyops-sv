<!-- src/routes/(authenticated)/(dock)/seasons/[id]/+page.svelte -->
<!-- One scenario: the briefing and side picker, then the singleplayer hex
     skirmish against the scenario's AI. -->
<script lang="ts">
	import { enhance, type SubmitFunction } from "$app/forms";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import FormError from "#lib/component/FormError.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import FluentTrophy20Regular from "~icons/fluent/trophy-20-regular";
	import {
		SCENARIO_DIFFICULTIES,
		duelTargets,
		hexDistance,
		scenarioDifficulty,
		scenarioReachable,
		scenarioSide,
		scenarioUnitAt,
		scenarioUnitSpec,
		startScenarioRun,
		type ScenarioDifficultyId,
		type ScenarioTile
	} from "#lib/config/index.js";
	import HexBoard from "#lib/component/duel/HexBoard.svelte";

	let { data, form } = $props();

	let selectedId = $state<string | null>(null);
	let difficulty = $state<ScenarioDifficultyId>("normal");
	let commandForm: HTMLFormElement | undefined = $state();
	let pending = $state({ command: "", unitId: "", q: 0, r: 0, targetId: "" });

	const battle = $derived(data.battle);
	const run = $derived(data.run?.state ?? null);
	const playerSide = $derived(run ? scenarioSide(battle, run.side) : null);
	const enemySide = $derived(run ? battle.sides.find((side) => side.id !== run.side) : null);
	const selected = $derived(run?.units.find((unit) => unit.id === selectedId) ?? null);
	const reachable = $derived(selected && run && !selected.acted ? scenarioReachable(battle, run, selected) : []);
	const targets = $derived(selected && run ? duelTargets(battle, run, selected) : new Map<string, number>());
	// The lobby shows the opening position of the first side as a preview.
	const preview = $derived(run ?? startScenarioRun(battle, battle.sides[0]!.id));

	function send(command: string, unitId: string, q = 0, r = 0, targetId = "") {
		pending = { command, unitId, q, r, targetId };
		commandForm?.requestSubmit();
	}

	function onhex(tile: ScenarioTile) {
		if (!run || run.outcome !== "playing") return;
		const unit = scenarioUnitAt(run, tile.q, tile.r);
		if (unit && unit.side === run.side) {
			selectedId = unit.id;
			return;
		}
		if (!selected) return;
		if (unit && unit.side !== run.side && hexDistance(selected, unit) === 1) {
			send("attack", selected.id, 0, 0, unit.id);
			return;
		}
		if (!unit && reachable.some((hex) => hex.q === tile.q && hex.r === tile.r))
			send("move", selected.id, tile.q, tile.r);
	}

	const resetSelection: SubmitFunction =
		() =>
		async ({ update }) => {
			await update();
			selectedId = null;
		};
</script>

<svelte:head>
	<title>{data.season?.name ?? "Scenario"} · PsyOps</title>
</svelte:head>

{#snippet difficultyPicker()}
	<fieldset>
		<legend class="text-[10px] uppercase tracking-wide text-fg-muted">Difficulty</legend>
		<div class="mt-1 grid grid-cols-3 gap-1">
			{#each SCENARIO_DIFFICULTIES as option (option.id)}
				<label
					class="tap-target cursor-pointer rounded-sm border px-2 py-2 text-center text-xs transition-colors {difficulty ===
					option.id
						? 'border-primary/60 bg-primary/10 text-fg'
						: 'border-line/20 bg-surface-1 text-fg-muted hover:border-primary/40'}"
				>
					<input type="radio" name="difficulty" value={option.id} bind:group={difficulty} class="sr-only" />
					{option.label}
				</label>
			{/each}
		</div>
		<p class="mt-1 text-[11px] text-fg-muted">{scenarioDifficulty(difficulty).blurb}</p>
	</fieldset>
{/snippet}

<PageContainer maxWidth="6xl">
	<PageHeader
		documentTitle={false}
		title={data.season?.name ?? "Scenario"}
		subtitle={run
			? `Turn ${run.turn} · ${playerSide?.name ?? run.side}`
			: (data.season?.tagline ?? "Singleplayer scenario")}
		icon={FluentTrophy20Regular}
		backHref="/seasons"
		backLabel="Scenarios"
	/>

	<FormError message={form?.error} class="" />

	{#if !run}
		<!-- ── Briefing and side picker: the operations order ────────────── -->
		<section class="paper relative overflow-hidden rounded-sm px-4 py-4 sm:px-6">
			<header class="border-b-[3px] border-double border-line/50 pb-2">
				<div
					class="flex items-baseline justify-between gap-3 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted"
				>
					<span>Restricted · Scenario briefing</span>
					<span>Copy 1 of 1</span>
				</div>
				<p class="mt-1 text-center font-serif text-lg font-black uppercase tracking-[0.24em]">Operations Order</p>
				<p class="text-center font-mono text-[10px] uppercase tracking-[0.16em] text-fg-muted">
					{data.season?.name ?? "Scenario"} · {battle.sides.map((side) => side.name).join(" vs ")}
				</p>
			</header>

			<ol class="mt-3 space-y-3">
				<li class="grid gap-1 sm:grid-cols-[7rem_minmax(0,1fr)]">
					<p class="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-fg">1. Situation</p>
					<div class="space-y-1 text-sm text-fg-soft">
						<p class="leading-relaxed">{data.season?.blurb}</p>
						<p class="font-serif text-xs italic leading-relaxed text-fg-muted">{data.season?.briefing}</p>
						<p class="font-mono text-[10px] uppercase tracking-[0.1em] text-fg-muted">
							{battle.sides.length} sides · {battle.units.length} units on the map
						</p>
					</div>
				</li>
				<li class="grid gap-1 sm:grid-cols-[7rem_minmax(0,1fr)]">
					<p class="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-fg">2. Mission</p>
					<p class="text-sm leading-relaxed text-fg-soft">{battle.objective}</p>
				</li>
				<li class="grid gap-1 sm:grid-cols-[7rem_minmax(0,1fr)]">
					<p class="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-fg">3. Execution</p>
					<div class="space-y-1 text-sm text-fg-soft">
						<p class="text-xs leading-relaxed text-fg-muted">
							You command one side; the other is run by the scenario. Pick your side and difficulty in the order below.
						</p>
					</div>
				</li>
				<li class="grid gap-1 sm:grid-cols-[7rem_minmax(0,1fr)]">
					<p class="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-fg">4. Forces</p>
					<div class="space-y-1.5 text-xs text-fg-muted">
						{#each battle.sides as side (side.id)}
							<p>
								<span class="inline-flex items-center gap-1.5 font-semibold text-fg-soft">
									<span class="size-2 rounded-full" style:background-color={side.color}></span>
									{side.name}
								</span>
								<span class="ml-2">
									{battle.units.filter((unit) => unit.side === side.id).length} units ·
									{[
										...new Set(
											battle.units
												.filter((unit) => unit.side === side.id)
												.map((unit) => scenarioUnitSpec(unit.kind).label)
										)
									].join(", ")}
								</span>
							</p>
						{/each}
					</div>
				</li>
				<li class="grid gap-1 sm:grid-cols-[7rem_minmax(0,1fr)]">
					<p class="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-fg">5. Command</p>
					<p class="text-xs leading-relaxed text-fg-muted">
						Orders are issued from the map. Click a unit, then a highlighted hex to move it, or an adjacent enemy to
						attack.
					</p>
				</li>
			</ol>

			<footer
				class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/25 pt-2 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted"
			>
				<span>Issued by the scenario staff</span>
				<span>PsyOps · {SCENARIO_DIFFICULTIES.length} difficulty settings</span>
			</footer>
		</section>

		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
			<div class="panel min-w-0 rounded-sm p-3">
				<div class="overflow-x-auto">
					<div class="min-w-[34rem]">
						<HexBoard {battle} board={preview} label="Opening position" />
					</div>
				</div>
			</div>

			<aside class="min-w-0 space-y-4">
				<section class="panel rounded-sm p-4">
					<h2 class="section-title">Choose a side</h2>
					<p class="mt-1 text-xs text-fg-muted">You command one side; the other is run by the scenario.</p>
					<form method="POST" action="?/start" use:enhance class="mt-3 space-y-2">
						{@render difficultyPicker()}
						{#each battle.sides as side (side.id)}
							<button
								type="submit"
								name="side"
								value={side.id}
								class="press-spring tap-target block w-full rounded-sm border border-line/25 bg-surface-1 p-3 text-left transition-colors hover:border-primary/50 hover:bg-surface-7"
							>
								<span class="flex items-center gap-2 text-sm font-semibold text-fg">
									<span class="size-2.5 rounded-full" style:background-color={side.color}></span>
									{side.name}
								</span>
								<span class="mt-1 block text-xs leading-relaxed text-fg-muted">{side.brief}</span>
							</button>
						{/each}
					</form>
				</section>

				<section class="panel rounded-sm p-4">
					<h2 class="section-title">Forces</h2>
					<ul class="mt-2 space-y-2 text-xs text-fg-muted">
						{#each battle.sides as side (side.id)}
							<li>
								<span class="flex items-center gap-1.5 font-semibold text-fg-soft">
									<span class="size-2 rounded-full" style:background-color={side.color}></span>
									{side.name}
								</span>
								<span class="mt-1 flex flex-wrap gap-1">
									{#each battle.units.filter((unit) => unit.side === side.id) as unit, i (i)}
										<span class="rounded-sm border border-line/20 bg-surface-1 px-1.5 py-0.5">
											{scenarioUnitSpec(unit.kind).icon}
											{scenarioUnitSpec(unit.kind).label}
										</span>
									{/each}
								</span>
							</li>
						{/each}
					</ul>
				</section>
			</aside>
		</div>
	{:else}
		<!-- ── The skirmish ─────────────────────────────────────────────── -->
		<div class="mb-3 flex flex-wrap items-center gap-2">
			<Badge tone="blue">Turn {run.turn}</Badge>
			<Badge tone="neutral">{scenarioDifficulty(run.difficulty).label}</Badge>
			<span class="flex items-center gap-1.5 text-xs text-fg-muted">
				<span class="size-2 rounded-full" style:background-color={playerSide?.color}></span>
				You: {playerSide?.name}
			</span>
			<span class="flex items-center gap-1.5 text-xs text-fg-muted">
				<span class="size-2 rounded-full" style:background-color={enemySide?.color}></span>
				AI: {enemySide?.name}
			</span>
			{#if run.outcome !== "playing"}
				<span class="ml-auto">
					<Badge tone={run.outcome === "won" ? "green" : "red"}>
						{run.outcome === "won" ? "You won the scenario" : "You lost the scenario"}
					</Badge>
				</span>
			{/if}
		</div>

		<!-- Turn actions: the primary order of the skirmish -->
		{#if run.outcome === "playing"}
			<div class="panel flex flex-wrap items-center gap-2 rounded-sm p-3">
				<p class="min-w-0 flex-1 text-xs text-fg-muted">End the turn when every unit has acted.</p>
				<div class="flex w-full flex-wrap gap-2 sm:w-auto">
					<form method="POST" action="?/command" use:enhance={resetSelection} class="flex-1 sm:flex-none">
						<input type="hidden" name="command" value="end" />
						<Button type="submit" size="sm" block>End turn</Button>
					</form>
					<form method="POST" action="?/command" use:enhance={resetSelection}>
						<input type="hidden" name="command" value="resign" />
						<Button type="submit" size="sm" variant="ghost">Resign</Button>
					</form>
				</div>
			</div>
		{/if}

		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
			<div class="panel min-w-0 rounded-sm p-3">
				<div class="overflow-x-auto">
					<div class="min-w-[34rem]">
						<HexBoard
							{battle}
							board={run}
							selectedId={selected?.id ?? null}
							{reachable}
							{targets}
							ownSide={run.outcome === "playing" ? run.side : null}
							{onhex}
						/>
					</div>
				</div>
				<p class="mt-2 px-1 text-[11px] text-fg-muted">
					{#if selected}
						Pick a highlighted hex to move, or a marked enemy to attack.
					{:else}
						Click one of your units (or a card on the right) to give it an order.
					{/if}
				</p>
			</div>

			<aside class="min-w-0 space-y-4">
				<!-- Your units -->
				<section class="panel rounded-sm p-4">
					<h2 class="section-title">Your units</h2>
					<ul class="mt-2 space-y-2">
						{#each run.units.filter((unit) => unit.side === run.side) as unit (unit.id)}
							{const spec = $derived(scenarioUnitSpec(unit.kind))}
							<li>
								<button
									type="button"
									class="tap-target w-full rounded-sm border p-2 text-left transition-colors {selectedId === unit.id
										? 'border-primary/60 bg-primary/10'
										: 'border-line/20 bg-surface-1 hover:border-primary/40'} {unit.acted ? 'opacity-55' : ''}"
									onclick={() => (selectedId = unit.id)}
									aria-pressed={selectedId === unit.id}
								>
									<span class="flex items-center gap-2 text-sm text-fg">
										<span aria-hidden="true">{spec.icon}</span>
										<span class="font-semibold">{spec.label}</span>
										<span class="ml-auto font-mono text-xs text-fg-muted">{unit.hp}/{spec.hp}</span>
									</span>
									<span class="mt-1 block text-[11px] text-fg-muted">
										{unit.acted
											? "Acted this turn"
											: `At ${unit.q},${unit.r} · atk ${spec.attack} · def ${spec.defence}`}
									</span>
								</button>
							</li>
						{/each}
					</ul>
				</section>

				<!-- Selected unit -->
				{#if selected}
					{const spec = $derived(scenarioUnitSpec(selected.kind))}
					<section class="panel rounded-sm p-4 space-y-2">
						<h2 class="section-title">{spec.icon} {spec.label}</h2>
						<dl class="grid grid-cols-3 gap-2 text-center text-xs">
							<div class="panel-muted rounded-sm py-1.5">
								<dt class="text-[9px] uppercase tracking-wide text-fg-muted">Attack</dt>
								<dd class="font-mono text-sm text-fg">{spec.attack}</dd>
							</div>
							<div class="panel-muted rounded-sm py-1.5">
								<dt class="text-[9px] uppercase tracking-wide text-fg-muted">Defence</dt>
								<dd class="font-mono text-sm text-fg">{spec.defence}</dd>
							</div>
							<div class="panel-muted rounded-sm py-1.5">
								<dt class="text-[9px] uppercase tracking-wide text-fg-muted">Move</dt>
								<dd class="font-mono text-sm text-fg">{spec.move}</dd>
							</div>
						</dl>
					</section>
				{/if}

				<!-- Dispatches -->
				<section class="panel rounded-sm p-4">
					<h2 class="section-title">Dispatches</h2>
					<ul class="mt-2 space-y-1 text-[11px] leading-relaxed text-fg-muted">
						{#each run.log.slice(-8).reverse() as line, i (i)}
							<li class={i === 0 ? "text-fg-soft" : ""}>{line}</li>
						{/each}
					</ul>
				</section>

				<!-- Replay after the scenario ends -->
				{#if run.outcome !== "playing"}
					<section class="panel rounded-sm p-4">
						<h2 class="section-title">{run.outcome === "won" ? "Victory" : "Defeat"}</h2>
						<p class="mt-1 text-xs text-fg-muted">Pick a side to play the scenario again.</p>
						<form method="POST" action="?/start" use:enhance class="mt-3 space-y-2">
							{@render difficultyPicker()}
							{#each battle.sides as side (side.id)}
								<button
									type="submit"
									name="side"
									value={side.id}
									class="press-spring tap-target block w-full rounded-sm border border-line/25 bg-surface-1 p-2 text-left text-sm text-fg transition-colors hover:border-primary/50 hover:bg-surface-7"
								>
									<span class="flex items-center gap-2">
										<span class="size-2 rounded-full" style:background-color={side.color}></span>
										Play as {side.name}
									</span>
								</button>
							{/each}
						</form>
					</section>
				{/if}
			</aside>
		</div>

		<!-- Map clicks land here -->
		<form method="POST" action="?/command" use:enhance={resetSelection} bind:this={commandForm} class="hidden">
			<input type="hidden" name="command" value={pending.command} />
			<input type="hidden" name="unitId" value={pending.unitId} />
			<input type="hidden" name="q" value={pending.q} />
			<input type="hidden" name="r" value={pending.r} />
			<input type="hidden" name="targetId" value={pending.targetId} />
		</form>
	{/if}
</PageContainer>

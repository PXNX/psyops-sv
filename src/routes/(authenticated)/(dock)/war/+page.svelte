<!-- src/routes/(authenticated)/(dock)/war/+page.svelte -->
<!-- The war room: the theatre board (tally and stance tabs), a wall of fronts
     (each war a front report with the belligerents facing each other across a
     front spine), and the closed files of finished wars. -->
<script lang="ts">
	import { onMount } from "svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentHatGraduation20Regular from "~icons/fluent/hat-graduation-20-regular";
	import FluentMap20Filled from "~icons/fluent/map-20-filled";
	import FluentFire20Filled from "~icons/fluent/fire-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentHistory20Regular from "~icons/fluent/history-20-regular";
	import FluentTarget20Regular from "~icons/fluent/target-20-regular";
	import FluentChevronDown20Regular from "~icons/fluent/chevron-down-20-regular";

	const { data } = $props();

	type ActiveWar = (typeof data.activeWars)[number];
	type FinishedWar = (typeof data.finishedWars)[number];
	type StanceFilter = "all" | "mine" | "attacker" | "defender" | "neutral";

	// A minute tick keeps "time at war" honest without a reload.
	let now = $state(Date.now());
	onMount(() => {
		const timer = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(timer);
	});

	let stance = $state<StanceFilter>("all");

	const filters = [
		{ id: "all", label: "All" },
		{ id: "mine", label: "Yours" },
		{ id: "attacker", label: "Attacker" },
		{ id: "defender", label: "Defender" },
		{ id: "neutral", label: "Bystander" }
	] as const satisfies readonly { id: StanceFilter; label: string }[];

	const counts: Record<StanceFilter, number> = $derived({
		all: data.activeWars.length,
		mine: data.activeWars.filter((w: ActiveWar) => w.mySide !== null).length,
		attacker: data.activeWars.filter((w: ActiveWar) => w.mySide === "attacker").length,
		defender: data.activeWars.filter((w: ActiveWar) => w.mySide === "defender").length,
		neutral: data.activeWars.filter((w: ActiveWar) => w.mySide === null).length
	});

	const matches = (war: ActiveWar, filter: StanceFilter) => {
		if (filter === "all") return true;
		if (filter === "mine") return war.mySide !== null;
		if (filter === "neutral") return war.mySide === null;
		return war.mySide === filter;
	};

	// One wall, yours in front: the stance tabs decide what is on it.
	const wall = $derived(
		data.activeWars
			.filter((w: ActiveWar) => matches(w, stance))
			.toSorted((a: ActiveWar, b: ActiveWar) => Number(b.mySide !== null) - Number(a.mySide !== null))
	);

	/** Precise time on station: "3d 4h" while it runs, exact span once ended. */
	function duration(from: Date | string, to?: Date | string | null): string {
		const end = to ? new Date(to).getTime() : now;
		const mins = Math.max(0, Math.floor((end - new Date(from).getTime()) / 60_000));
		const d = Math.floor(mins / 1440);
		const h = Math.floor((mins % 1440) / 60);
		if (d > 0) return `${d}d ${h}h`;
		const m = mins % 60;
		return h > 0 ? `${h}h ${m}m` : `${m}m`;
	}

	const exhaustionPct = (war: ActiveWar) => Math.max(0, Math.min(100, war.exhaustion));
	const nearExhaustion = (war: ActiveWar) => war.exhaustion >= war.exhaustionLimit * 0.8;

	const DRAW_LABELS: Record<string, string> = {
		exhaustion: "White peace",
		stalemate: "Frozen front",
		ceasefire: "Ceasefire",
		surrender: "Surrender",
		capitulation: "Capitulation"
	};
	const outcome = (war: FinishedWar) => {
		if (war.winnerSide === "attacker") return { label: `${war.attacker.state.name} won`, tone: "red" as const };
		if (war.winnerSide === "defender") return { label: `${war.defender.state.name} won`, tone: "green" as const };
		return { label: DRAW_LABELS[war.endedReasonKey ?? ""] ?? war.endedReason, tone: "neutral" as const };
	};
</script>

{#snippet stanceBadge(mySide: "attacker" | "defender" | null)}
	{#if mySide === "attacker"}
		<Badge tone="red" size="xs">You: attacker</Badge>
	{:else if mySide === "defender"}
		<Badge tone="green" size="xs">You: defender</Badge>
	{:else}
		<Badge tone="neutral" size="xs">Neutral</Badge>
	{/if}
{/snippet}

{#snippet exhaustionBar(war: ActiveWar)}
	{const pct = $derived(exhaustionPct(war))}
	{const near = $derived(nearExhaustion(war))}
	<div>
		<div
			class="flex items-baseline justify-between gap-2 font-mono text-[9px] tracking-[0.14em] text-fg-faint uppercase"
		>
			<span>Exhaustion</span>
			<span class={near ? "text-hostile-fg" : "text-fg-muted"}>
				{war.exhaustion} / {war.exhaustionLimit} · white peace
			</span>
		</div>
		<div class="relative mt-1 h-1.5">
			<progress
				class="progress-fill progress-glide h-1.5 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10 {near
					? 'progress-fill-hostile'
					: 'progress-fill-calm'}"
				value={pct}
				max={100}
				aria-label="War exhaustion {war.exhaustion} of {war.exhaustionLimit}"
			></progress>
			<span
				class="pointer-events-none absolute -inset-y-0.5 w-px bg-fg/70"
				style:left="{Math.min(100, war.exhaustionLimit)}%"
				title="White peace at {war.exhaustionLimit}"
				aria-hidden="true"
			></span>
		</div>
	</div>
{/snippet}

{#snippet warCard(war: ActiveWar)}
	{const sectors = $derived(Math.min(war.fronts, 10))}
	{const live = $derived(Math.min(war.ongoingBattles, sectors))}
	<li>
		<a href="/war/{war.id}" class="panel-interactive group relative block overflow-hidden rounded-sm">
			<!-- Pinned dispatch: a strip of tape over the file head -->
			<span
				class="pointer-events-none absolute -top-1 left-7 z-10 h-2.5 w-11 -rotate-2 border border-line/20 bg-surface-8/80 shadow-sm"
				aria-hidden="true"
			></span>

			<!-- File head -->
			<div
				class="flex items-center justify-between gap-2 border-b border-dashed border-line/15 px-3 py-1.5 font-mono text-[9px] tracking-[0.18em] text-fg-muted uppercase"
			>
				<span class="flex items-center gap-1.5">
					<FluentFlag20Filled class="size-3 text-hostile" />
					War No. {String(war.id).padStart(4, "0")}
				</span>
				<span class="flex items-center gap-2">
					{@render stanceBadge(war.mySide)}
					<span class="data">T+{duration(war.declaredAt)}</span>
				</span>
			</div>

			<!-- The two sides, facing each other across the front spine -->
			<div class="grid grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] items-stretch">
				<div class="flex min-w-0 flex-col gap-1.5 p-2.5">
					<span class="font-mono text-[8px] tracking-[0.18em] text-hostile-fg uppercase">Attacker</span>
					<div class="flex min-w-0 items-center gap-2">
						<Logo
							src={war.attacker.state.logo}
							alt={war.attacker.state.name}
							class="size-8 shrink-0 rounded-sm border border-hostile/30"
							placeholderIcon={FluentFlag20Filled}
							placeholderGradient="from-hostile to-surface-8"
						/>
						<div class="min-w-0">
							<p class="truncate text-sm font-semibold text-fg group-hover:text-primary-hover">
								{war.attacker.state.name}
							</p>
							{#if war.attacker.bloc}
								<p class="flex items-center gap-1 truncate text-[10px] text-fg-muted">
									<span class="size-1.5 shrink-0 rounded-full" style:background={war.attacker.bloc.color}></span>
									{war.attacker.bloc.name}
								</p>
							{/if}
						</div>
					</div>
				</div>

				<!-- Front spine: one tick per sector, live sectors blinking, attack arrow -->
				<div
					class="relative flex flex-col items-center justify-between border-x border-line/20 px-1 py-2"
					aria-label="{war.fronts} front sectors, {war.ongoingBattles} battles live"
				>
					{#if war.fronts}
						{#each Array(sectors) as _, i (i)}
							<span class="relative h-px w-full {i < live ? 'bg-hostile' : 'bg-line/30'}">
								{#if i < live}
									<span
										class="absolute -top-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-hostile motion-safe:animate-pulse"
									></span>
								{/if}
							</span>
						{/each}
					{:else}
						<span class="w-full border-t border-dashed border-line/25"></span>
					{/if}
					<span
						class="absolute top-1/2 left-1/2 grid size-4 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-surface-4 text-[9px] text-fg-muted"
						aria-hidden="true">→</span
					>
				</div>

				<div class="flex min-w-0 flex-col items-end gap-1.5 p-2.5 text-right">
					<span class="font-mono text-[8px] tracking-[0.18em] text-friendly-fg uppercase">Defender</span>
					<div class="flex min-w-0 items-center gap-2">
						<div class="min-w-0">
							<p class="truncate text-sm font-semibold text-fg group-hover:text-primary-hover">
								{war.defender.state.name}
							</p>
							{#if war.defender.bloc}
								<p class="flex items-center justify-end gap-1 truncate text-[10px] text-fg-muted">
									{war.defender.bloc.name}
									<span class="size-1.5 shrink-0 rounded-full" style:background={war.defender.bloc.color}></span>
								</p>
							{/if}
						</div>
						<Logo
							src={war.defender.state.logo}
							alt={war.defender.state.name}
							class="size-8 shrink-0 rounded-sm border border-friendly/30"
							placeholderIcon={FluentFlag20Filled}
							placeholderGradient="from-friendly-bg to-friendly-deep"
						/>
					</div>
				</div>
			</div>

			<div class="border-t border-line/10 px-3 py-2">
				{@render exhaustionBar(war)}
			</div>

			<!-- Footer ledger -->
			<div
				class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-dashed border-line/15 px-3 py-1.5 font-mono text-[9px] tracking-[0.12em] text-fg-faint uppercase"
			>
				<span>
					Score
					<span class="text-hostile-fg">{war.attackerWon}</span>:<span class="text-positive-fg">{war.defenderWon}</span>
				</span>
				<span>· {war.battles} eng · {war.fronts} sect</span>
				{#if war.ongoingBattles}<span class="text-hostile-fg">· {war.ongoingBattles} live</span>{/if}
				<span class="ml-auto normal-case">{formatDateTime(war.lastActivity)}</span>
			</div>
		</a>
	</li>
{/snippet}

{#snippet finishedRow(war: FinishedWar)}
	{const result = $derived(outcome(war))}
	<li>
		<a href="/war/{war.id}" class="panel-interactive flex items-center gap-3 rounded-sm px-2.5 py-2">
			<div class="flex shrink-0 -space-x-2">
				<Logo
					src={war.attacker.state.logo}
					alt={war.attacker.state.name}
					class="size-7 rounded-full ring-2 ring-surface-4"
					placeholderIcon={FluentFlag20Filled}
				/>
				<Logo
					src={war.defender.state.logo}
					alt={war.defender.state.name}
					class="size-7 rounded-full ring-2 ring-surface-4"
					placeholderIcon={FluentFlag20Filled}
				/>
			</div>
			<div class="min-w-0 flex-1">
				<p class="truncate text-sm text-fg">
					{war.attacker.state.name}
					<span class="text-fg-muted">vs</span>
					{war.defender.state.name}
				</p>
				<p class="truncate font-mono text-[10px] text-fg-muted">
					War No. {String(war.id).padStart(4, "0")} · {duration(war.declaredAt, war.endedAt)} · {war.battles}
					{war.battles === 1 ? "battle" : "battles"} · score
					<span class="text-hostile-fg">{war.attackerWon}</span>:<span class="text-positive-fg">{war.defenderWon}</span>
					{#if war.loser}· {war.loser.name} gave up{/if}
				</p>
			</div>
			<Badge tone={result.tone} size="xs" class="shrink-0">{result.label}</Badge>
		</a>
	</li>
{/snippet}

<PageContainer maxWidth="6xl">
	<PageHeader
		title="War room"
		subtitle={data.stats.active
			? `${data.stats.active} active ${data.stats.active === 1 ? "war" : "wars"} · ${data.stats.ongoingBattles} battles raging · ${data.stats.fronts} front sectors`
			: "No active wars"}
		icon={FluentFlag20Filled}
	>
		{#snippet actions()}
			<Button href="/war/corps" variant="secondary" icon={FluentHatGraduation20Regular}>Officer corps</Button>
		{/snippet}
	</PageHeader>

	{#if data.activeWars.length === 0 && data.finishedWars.length === 0}
		<EmptyState
			icon={FluentFlag20Filled}
			title="No wars are being fought"
			subtitle="The world is quiet for now. Watch the map for flashpoints, or muster forces before the next one starts."
		>
			{#snippet actions()}
				<Button href="/training" variant="secondary" icon={FluentShield20Filled}>Muster forces</Button>
				<Button href="/map" variant="ghost" icon={FluentMap20Filled}>Open the map</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<!-- Theatre board: the tally and what it is filtered to -->
		<section class="panel overflow-hidden rounded-sm" aria-label="War room tally">
			<div
				class="flex items-center justify-between gap-2 border-b border-line/15 bg-surface-5/50 px-3 py-1.5 font-mono text-[9px] tracking-[0.2em] text-fg-faint uppercase"
			>
				<span>Theatre board · J3</span>
				<span class="data">{new Date(now).toISOString().slice(0, 10)}</span>
			</div>
			<div class="grid grid-cols-2 gap-px bg-line/12 sm:grid-cols-4 [&>*]:bg-surface-4">
				<div class="px-3 py-2.5">
					<p class="font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">01 · Active wars</p>
					<p class="data mt-0.5 text-2xl leading-none font-bold text-fg">{data.stats.active}</p>
					<p class="mt-1 text-[10px] text-fg-muted">across all theatres</p>
				</div>
				<div class="px-3 py-2.5">
					<p class="font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">02 · Yours</p>
					<p class="data mt-0.5 text-2xl leading-none font-bold {data.stats.mine ? 'text-hostile-fg' : 'text-fg'}">
						{data.stats.mine}
					</p>
					<p class="mt-1 text-[10px] text-fg-muted">of {data.stats.active} engaged</p>
				</div>
				<div class="px-3 py-2.5">
					<p class="flex items-center gap-1 font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">
						03 · Battles raging
						{#if data.stats.ongoingBattles}<FluentFire20Filled class="size-3 text-hostile" />{/if}
					</p>
					<p class="data mt-0.5 text-2xl leading-none font-bold text-fg">{data.stats.ongoingBattles}</p>
					<p class="mt-1 text-[10px] text-fg-muted">live engagements</p>
				</div>
				<div class="px-3 py-2.5">
					<p class="flex items-center gap-1 font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">
						04 · Front sectors
						{#if data.stats.fronts}<FluentTarget20Regular class="size-3 text-fg-muted" />{/if}
					</p>
					<p class="data mt-0.5 text-2xl leading-none font-bold text-fg">{data.stats.fronts}</p>
					<p class="mt-1 text-[10px] text-fg-muted">contested sectors</p>
				</div>
			</div>
			{#if data.activeWars.length}
				<div
					class="flex flex-wrap items-center gap-1 border-t border-line/15 bg-surface-5/40 px-2 py-1.5"
					role="group"
					aria-label="Filter active conflicts"
				>
					{#each filters as filter (filter.id)}
						<button
							type="button"
							onclick={() => (stance = filter.id)}
							aria-pressed={stance === filter.id}
							class="tap-target inline-flex min-h-10 items-center rounded-full border px-2.5 py-1.5 text-[11px] transition-colors {stance ===
							filter.id
								? 'border-primary/60 bg-primary/15 text-primary-fg'
								: 'border-line/20 bg-surface-2 text-fg-muted hover:text-fg'}"
						>
							{filter.label}
							<span class="ml-0.5 font-mono">{counts[filter.id]}</span>
						</button>
					{/each}
					<span class="ml-auto font-mono text-[9px] tracking-[0.14em] text-fg-faint uppercase">
						{wall.length} on the wall
					</span>
				</div>
			{/if}
		</section>

		<!-- Wall of fronts -->
		{#if wall.length}
			<section class="space-y-2">
				<h2 class="section-title">
					<FluentShield20Filled class="size-4 text-hostile" /> Wall of fronts
					<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
						{wall.length}
						{wall.length === 1 ? "front report" : "front reports"}
					</span>
				</h2>
				<ul class="grid gap-3 rise-stagger lg:grid-cols-2">
					{#each wall as war (war.id)}{@render warCard(war)}{/each}
				</ul>
			</section>
		{:else if data.activeWars.length}
			<div class="panel-muted flex flex-col items-center gap-2 rounded-sm p-6 text-center">
				<p class="text-sm text-fg-muted">No active conflict matches this filter.</p>
				<Button size="xs" variant="ghost" onclick={() => (stance = "all")}>Show all</Button>
			</div>
		{/if}

		<!-- Closed files -->
		{#if data.finishedWars.length}
			<details class="group space-y-2" open={data.activeWars.length === 0}>
				<summary class="section-title tap-target min-h-10 cursor-pointer list-none select-none hover:text-fg">
					<FluentHistory20Regular class="size-4" /> Closed files
					<span class="ml-auto flex items-center gap-1 text-xs font-normal normal-case tracking-normal text-fg-muted">
						{data.finishedWars.length} recent
						<FluentChevronDown20Regular class="size-3 transition-transform group-open:rotate-180" aria-hidden="true" />
					</span>
				</summary>
				<ul class="mt-2 space-y-1">
					{#each data.finishedWars as war (war.id)}{@render finishedRow(war)}{/each}
				</ul>
			</details>
		{:else if data.activeWars.length}
			<p class="text-center text-xs text-fg-faint">No war has ended yet.</p>
		{/if}
	{/if}

	<a
		href="/map"
		class="tap-target flex min-h-10 items-center justify-center gap-1 text-xs text-fg-muted hover:text-primary-hover"
	>
		See the front on the map <FluentArrowRight20Filled class="size-3" />
	</a>
</PageContainer>

<!-- src/routes/(authenticated)/(dock)/war/+page.svelte -->
<!-- The war room: a conflict board of every active war (yours first), each with
     both belligerents, fronts, battle score, live exhaustion and stance, plus
     the recently finished wars and their outcomes. -->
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
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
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

	const filtered = $derived(data.activeWars.filter((w: ActiveWar) => matches(w, stance)));
	const mine = $derived(filtered.filter((w: ActiveWar) => w.mySide !== null));
	const others = $derived(filtered.filter((w: ActiveWar) => w.mySide === null));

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

<svelte:head>
	<title>War room · PsyOps</title>
</svelte:head>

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
	{const sectors = $derived(Math.min(war.fronts, 18))}
	{const live = $derived(Math.min(war.ongoingBattles, sectors))}
	<li>
		<a
			href="/war/{war.id}"
			class="panel-interactive group relative block space-y-2.5 rounded-sm p-3 pt-4 sm:p-4 sm:pt-5"
		>
			<!-- Pinned dispatch: tape and a pin head at the corners -->
			<span
				class="pointer-events-none absolute -top-1.5 left-6 h-3 w-12 -rotate-2 border border-line/20 bg-surface-8/80 shadow-sm"
				aria-hidden="true"
			></span>
			<span
				class="pointer-events-none absolute -top-1 right-6 size-2.5 rounded-full border border-line/30 bg-surface-8 shadow"
				aria-hidden="true"
			></span>

			<div
				class="flex items-center justify-between gap-2 border-b border-dashed border-line/15 pb-1.5 font-mono text-[9px] tracking-[0.18em] text-fg-muted uppercase"
			>
				<span class="flex items-center gap-1.5">
					<FluentFlag20Filled class="size-3 text-hostile" />
					War No. {String(war.id).padStart(4, "0")}
				</span>
				<span class="data">T+{duration(war.declaredAt)}</span>
			</div>

			<div class="flex items-center gap-2 sm:gap-4">
				<div class="flex min-w-0 flex-1 items-center gap-2">
					<Logo
						src={war.attacker.state.logo}
						alt={war.attacker.state.name}
						class="size-9 shrink-0 rounded-sm border border-hostile/30 sm:size-11"
						placeholderIcon={FluentFlag20Filled}
						placeholderGradient="from-hostile to-surface-8"
					/>
					<div class="min-w-0">
						<p class="truncate text-sm font-semibold text-fg group-hover:text-primary-hover sm:text-base">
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

				<div class="flex shrink-0 flex-col items-center gap-0.5">
					<span class="font-serif text-xs italic text-fg-muted">vs</span>
					<span class="font-mono text-[9px] text-fg-faint">{war.fronts} front{war.fronts === 1 ? "" : "s"}</span>
				</div>

				<div class="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
					<div class="min-w-0">
						<p class="truncate text-sm font-semibold text-fg group-hover:text-primary-hover sm:text-base">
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
						class="size-9 shrink-0 rounded-sm border border-friendly/30 sm:size-11"
						placeholderIcon={FluentFlag20Filled}
						placeholderGradient="from-friendly-bg to-friendly-deep"
					/>
				</div>
			</div>

			<!-- Front strip: sectors as ticks, live battles as blinking dots, attack direction -->
			<div class="flex items-center gap-2" aria-label="{war.fronts} front sectors, {war.ongoingBattles} battles live">
				<span class="shrink-0 font-mono text-[9px] tracking-[0.14em] text-hostile-fg uppercase">ATK</span>
				<span class="relative flex h-4 flex-1 items-end justify-between gap-px border-x border-line/20 px-1 pb-0.5">
					{#if war.fronts}
						{#each Array(sectors) as _, i (i)}
							<span class="relative w-px {i < live ? 'bg-hostile/70' : 'bg-line/30'}" style="height: 60%">
								{#if i < live}
									<span
										class="absolute -top-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-hostile motion-safe:animate-pulse"
									></span>
								{/if}
							</span>
						{/each}
						{#if war.fronts > sectors}
							<span class="absolute -top-1 right-0 font-mono text-[8px] text-fg-faint">+{war.fronts - sectors}</span>
						{/if}
					{:else}
						<span class="h-px flex-1 self-center border-t border-dashed border-line/25"></span>
						<span class="self-center font-mono text-[8px] text-fg-faint uppercase">no front</span>
					{/if}
				</span>
				<span class="shrink-0 font-mono text-[9px] tracking-[0.14em] text-friendly-fg uppercase">DEF</span>
				<span class="shrink-0 text-[10px] text-fg-faint" aria-hidden="true">→</span>
			</div>

			<div class="grid grid-cols-3 gap-1.5 border-y border-line/10 py-2 text-center">
				<div>
					<p class="font-mono text-[9px] uppercase tracking-wide text-fg-muted">Fronts</p>
					<p class="data text-sm font-bold text-fg">{war.fronts}</p>
				</div>
				<div>
					<p class="font-mono text-[9px] uppercase tracking-wide text-fg-muted">Battle score</p>
					<p class="data text-sm font-bold">
						<span class="text-hostile-fg">{war.attackerWon}</span>
						<span class="text-fg-faint"> : </span>
						<span class="text-positive-fg">{war.defenderWon}</span>
					</p>
				</div>
				<div>
					<p class="font-mono text-[9px] uppercase tracking-wide text-fg-muted">Engagements</p>
					<p class="data text-sm font-bold text-fg">{war.battles}</p>
				</div>
			</div>

			{@render exhaustionBar(war)}

			<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-fg-muted">
				{@render stanceBadge(war.mySide)}
				{#if war.ongoingBattles}
					<span class="text-hostile-fg">{war.ongoingBattles} live</span>
				{/if}
				<span class="ml-auto flex items-center gap-1">
					Last activity
					<span class="data text-fg-soft">{formatDateTime(war.lastActivity)}</span>
				</span>
			</div>
		</a>
	</li>
{/snippet}

{#snippet finishedRow(war: FinishedWar)}
	{const result = $derived(outcome(war))}
	<li>
		<a href="/war/{war.id}" class="panel-interactive flex items-center gap-3 rounded-sm p-3">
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
				<p class="truncate text-[11px] text-fg-muted">
					{duration(war.declaredAt, war.endedAt)} · {war.battles}
					{war.battles === 1 ? "battle" : "battles"} · {war.fronts} fronts · score
					<span class="font-mono text-hostile-fg">{war.attackerWon}</span>:<span class="font-mono text-positive-fg">
						{war.defenderWon}
					</span>
					{#if war.loser}· {war.loser.name} gave up{/if}
				</p>
			</div>
			<Badge tone={result.tone} size="xs" class="shrink-0">{result.label}</Badge>
		</a>
	</li>
{/snippet}

<PageContainer maxWidth="5xl">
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

	<!-- Tally board -->
	<section class="panel overflow-hidden rounded-sm" aria-label="War room tally">
		<div
			class="flex items-center justify-between gap-2 border-b border-line/15 bg-surface-5/50 px-3 py-1.5 font-mono text-[9px] tracking-[0.2em] text-fg-faint uppercase"
		>
			<span>Tally board · J3</span>
			<span class="data">{new Date(now).toISOString().slice(0, 10)}</span>
		</div>
		<div class="grid grid-cols-2 gap-px bg-line/12 sm:grid-cols-4 [&>*]:bg-surface-4">
			<div class="px-3 py-2.5">
				<p class="font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">01 · Active wars</p>
				<p class="data mt-0.5 text-2xl font-bold leading-none text-fg">{data.stats.active}</p>
				<p class="mt-1 text-[10px] text-fg-muted">across all theatres</p>
			</div>
			<div class="px-3 py-2.5">
				<p class="font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">02 · Yours</p>
				<p class="data mt-0.5 text-2xl font-bold leading-none {data.stats.mine ? 'text-hostile-fg' : 'text-fg'}">
					{data.stats.mine}
				</p>
				<p class="mt-1 text-[10px] text-fg-muted">of {data.stats.active} involving you</p>
			</div>
			<div class="px-3 py-2.5">
				<p class="flex items-center gap-1 font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">
					03 · Battles raging
					{#if data.stats.ongoingBattles}<FluentFire20Filled class="size-3 text-hostile" />{/if}
				</p>
				<p class="data mt-0.5 text-2xl font-bold leading-none text-fg">{data.stats.ongoingBattles}</p>
				<p class="mt-1 text-[10px] text-fg-muted">live engagements</p>
			</div>
			<div class="px-3 py-2.5">
				<p class="flex items-center gap-1 font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">
					04 · Front sectors
					{#if data.stats.fronts}<FluentTarget20Regular class="size-3 text-fg-muted" />{/if}
				</p>
				<p class="data mt-0.5 text-2xl font-bold leading-none text-fg">{data.stats.fronts}</p>
				<p class="mt-1 text-[10px] text-fg-muted">contested sectors</p>
			</div>
		</div>
	</section>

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
		{#if data.activeWars.length}
			<div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter active conflicts">
				{#each filters as filter (filter.id)}
					<button
						type="button"
						onclick={() => (stance = filter.id)}
						aria-pressed={stance === filter.id}
						class="rounded-full border px-2.5 py-1 text-[11px] transition-colors {stance === filter.id
							? 'border-primary/60 bg-primary/15 text-primary-fg'
							: 'border-line/20 bg-surface-2 text-fg-muted hover:text-fg'}"
					>
						{filter.label}
						<span class="ml-0.5 font-mono">{counts[filter.id]}</span>
					</button>
				{/each}
			</div>
		{/if}

		{#if filtered.length === 0 && data.activeWars.length}
			<div class="panel-muted flex flex-col items-center gap-2 rounded-sm p-6 text-center">
				<p class="text-sm text-fg-muted">No active conflict matches this filter.</p>
				<Button size="xs" variant="ghost" onclick={() => (stance = "all")}>Show all</Button>
			</div>
		{/if}

		{#if mine.length}
			<section class="space-y-2">
				<h2 class="section-title">
					<FluentShield20Filled class="size-4 text-hostile" /> Your wars
					<Badge tone="red" size="xs">{mine.length}</Badge>
				</h2>
				<ul class="space-y-2 rise-stagger">
					{#each mine as war (war.id)}{@render warCard(war)}{/each}
				</ul>
			</section>
		{/if}

		{#if others.length}
			<section class="space-y-2">
				<h2 class="section-title">
					<FluentPeople20Filled class="size-4" /> Elsewhere in the world
					<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
						{others.length}
						{others.length === 1 ? "conflict" : "conflicts"}
					</span>
				</h2>
				<ul class="space-y-2 rise-stagger">
					{#each others as war (war.id)}{@render warCard(war)}{/each}
				</ul>
			</section>
		{/if}

		{#if data.finishedWars.length}
			<details class="group space-y-2" open={data.activeWars.length === 0}>
				<summary class="section-title cursor-pointer list-none select-none hover:text-fg">
					<FluentHistory20Regular class="size-4" /> Finished wars
					<span class="ml-auto flex items-center gap-1 text-xs font-normal normal-case tracking-normal text-fg-muted">
						{data.finishedWars.length} recent
						<FluentChevronDown20Regular class="size-3 transition-transform group-open:rotate-180" aria-hidden="true" />
					</span>
				</summary>
				<ul class="mt-2 space-y-2">
					{#each data.finishedWars as war (war.id)}{@render finishedRow(war)}{/each}
				</ul>
			</details>
		{:else if data.activeWars.length}
			<p class="text-center text-xs text-fg-faint">No war has ended yet.</p>
		{/if}
	{/if}

	<a href="/map" class="flex items-center justify-center gap-1 text-xs text-fg-muted hover:text-primary-hover">
		See the front on the map <FluentArrowRight20Filled class="size-3" />
	</a>
</PageContainer>

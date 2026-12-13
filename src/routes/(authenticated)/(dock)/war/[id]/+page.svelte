<!-- src/routes/(authenticated)/(dock)/war/[id]/+page.svelte -->
<!-- A war as a situation report: belligerent cards, the war aims and settlement
     clock, front line, engagements with results, the air war, order of battle,
     communiqués, and the ceasefire/surrender desks for the two presidents. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import { onMount } from "svelte";
	import { formatDateTime, getRegionName, regionCoatUrl } from "#lib/utils/formatting.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { Badge, BackLink, Button } from "#lib/component/ui/index.js";
	import { StrikeLog } from "#lib/component/strike/index.js";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentTarget20Regular from "~icons/fluent/target-20-regular";
	import FluentClock20Regular from "~icons/fluent/clock-20-regular";
	import FluentFire20Filled from "~icons/fluent/fire-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentHandshake20Regular from "~icons/fluent/handshake-20-regular";

	const { data } = $props();

	type Side = "attacker" | "defender";
	type Battle = (typeof data.battles)[number];
	type BattleFilter = "all" | "ongoing" | "decided";

	const SIDE = {
		attacker: {
			label: "Attacker",
			text: "text-hostile-fg",
			ring: "border-hostile/50",
			gradient: "from-hostile to-surface-8"
		},
		defender: {
			label: "Defender",
			text: "text-friendly-fg",
			ring: "border-friendly/50",
			gradient: "from-friendly-bg to-friendly-deep"
		}
	} as const;

	// A minute tick keeps the duration, battle clocks and quiet days honest.
	let now = $state(Date.now());
	onMount(() => {
		const timer = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(timer);
	});

	const active = $derived(data.war.status === "active");
	const main = (side: Side) => data[side].states.find((s) => s.isMain) ?? data[side].states[0];

	const duration = $derived.by(() => {
		const end = data.war.endedAt ? new Date(data.war.endedAt).getTime() : now;
		const mins = Math.max(0, Math.floor((end - new Date(data.war.declaredAt).getTime()) / 60_000));
		const d = Math.floor(mins / 1440);
		const h = Math.floor((mins % 1440) / 60);
		return d > 0 ? `${d}d ${h}h` : `${h}h ${mins % 60}m`;
	});

	const exhaustionPct = $derived(Math.min(100, (data.war.exhaustion / data.war.exhaustionLimit) * 100));

	const ongoing = $derived(data.battles.filter((b) => b.status === "ongoing"));
	const finished = $derived(data.battles.filter((b) => b.status !== "ongoing"));

	let battleFilter = $state<BattleFilter>("all");
	const battleFilters = [
		{ id: "all", label: "All" },
		{ id: "ongoing", label: "Ongoing" },
		{ id: "decided", label: "Decided" }
	] as const satisfies readonly { id: BattleFilter; label: string }[];
	const battleCounts: Record<BattleFilter, number> = $derived({
		all: data.battles.length,
		ongoing: ongoing.length,
		decided: finished.length
	});
	const shownBattles = $derived(
		battleFilter === "ongoing" ? ongoing : battleFilter === "decided" ? finished : [...ongoing, ...finished]
	);

	// Every region that has seen a battle, most recent first, with its tally.
	const contested = $derived.by(() => {
		const map = new Map<number, { regionId: number; battles: number; ongoing: number; last: number }>();
		for (const b of data.battles) {
			const at = new Date(b.endedAt ?? b.startedAt).getTime();
			const entry = map.get(b.regionId);
			if (!entry) {
				map.set(b.regionId, { regionId: b.regionId, battles: 1, ongoing: b.status === "ongoing" ? 1 : 0, last: at });
				continue;
			}
			entry.battles++;
			if (b.status === "ongoing") entry.ongoing++;
			if (at > entry.last) entry.last = at;
		}
		return [...map.values()].sort((a, b) => b.last - a.last);
	});

	const underFire = $derived(data.frontLine.filter((r) => r.battleId !== null).length);

	// How long the front has been quiet, against the stalemate clock.
	const quietDays = $derived(Math.max(0, (now - new Date(data.war.lastActivity).getTime()) / 86_400_000));
	const quietLabel = $derived(quietDays >= 1 ? `${Math.floor(quietDays)}d` : `${Math.floor(quietDays * 24)}h`);
	const stalemateLeft = $derived(Math.max(0, data.war.stalemateDays - quietDays));

	// Air war totals from the strike log the load already provides.
	const civilianCasualties = $derived(data.strikes.reduce((n, s) => n + s.civilianCasualties, 0));

	let surrendering = $state(false);
	let ceasefireBusy = $state(false);
	const pendingCeasefire = $derived(
		data.ceasefires.find((c) => c.status === "pending" && new Date(c.expiresAt).getTime() > now) ?? null
	);
	const lastCeasefire = $derived(data.ceasefires.find((c) => c.status !== "pending") ?? null);

	/** Short duration "3d 4h" / "58m" between two stamps. */
	function span(from: Date | string, to?: Date | string | null): string {
		const end = to ? new Date(to).getTime() : now;
		const mins = Math.max(0, Math.floor((end - new Date(from).getTime()) / 60_000));
		const d = Math.floor(mins / 1440);
		const h = Math.floor((mins % 1440) / 60);
		if (d > 0) return `${d}d ${h}h`;
		if (h > 0) return `${h}h ${mins % 60}m`;
		return `${mins % 60}m`;
	}

	const destroyedLevels = (b: Battle) =>
		b.buildingsDestroyed ? Object.values(b.buildingsDestroyed).reduce((n, v) => n + (v ?? 0), 0) : 0;
</script>

<svelte:head>
	<title>{`${main("attacker")?.name ?? "War"} vs ${main("defender")?.name ?? ""} · PsyOps`}</title>
</svelte:head>

{#snippet belligerent(side: Side)}
	{@const s = main(side)}
	{@const info = SIDE[side]}
	<div class="flex min-w-0 flex-1 flex-col rounded-sm border {info.ring} bg-surface-2/50 p-2.5 sm:p-3">
		<a href="/state/{s?.id}" class="group flex min-w-0 flex-col items-center gap-2 text-center">
			<Logo
				src={s?.logo}
				alt={s?.name ?? ""}
				class="size-14 rounded-sm border-2 sm:size-16 transition-transform group-hover:-translate-y-0.5 {info.ring}"
				placeholderIcon={FluentBuildingGovernment20Filled}
				placeholderGradient={info.gradient}
			/>
			<div class="min-w-0 w-full">
				<p class="text-[9px] font-semibold uppercase tracking-[0.2em] {info.text}">{info.label}</p>
				<p
					class="line-clamp-2 font-serif text-base font-bold leading-tight text-fg group-hover:text-primary-hover sm:text-lg"
				>
					{s?.name}
				</p>
				{#if data[side].bloc}
					<p class="mt-0.5 flex items-center justify-center gap-1 text-[11px] text-fg-muted">
						<span class="size-2 rounded-full" style:background={data[side].bloc!.color}></span>
						{data[side].bloc!.name}
					</p>
				{/if}
			</div>
		</a>
		<dl class="mt-2 grid grid-cols-2 gap-1 border-t border-line/10 pt-2 text-center">
			<div>
				<dt class="text-[9px] uppercase tracking-wide text-fg-muted">Regions</dt>
				<dd class="font-mono text-sm font-bold text-fg">{data[side].regionsHeld}</dd>
			</div>
			<div>
				<dt class="text-[9px] uppercase tracking-wide text-fg-muted">Won</dt>
				<dd class="font-mono text-sm font-bold text-fg">{data[side].battlesWon}</dd>
			</div>
		</dl>
		<p class="mt-1.5 text-center text-[10px] text-fg-muted">
			{data[side].states.length}
			{data[side].states.length === 1 ? "state" : "states"}
			{#if data[side].capitulated}· {data[side].capitulated} capitulated{/if}
		</p>
	</div>
{/snippet}

{#snippet battleRow(b: Battle)}
	{@const won = b.status === "attacker_won" ? "attacker" : b.status === "defender_won" ? "defender" : null}
	{@const destroyed = destroyedLevels(b)}
	<li>
		<a href="/battle/{b.id}" class="panel-interactive flex items-start gap-3 rounded-sm p-3">
			<img src={regionCoatUrl(b.regionId)} alt="" class="size-10 shrink-0 object-contain" />
			<div class="min-w-0 flex-1 space-y-0.5">
				<div class="flex flex-wrap items-center gap-1.5">
					<p class="truncate font-semibold text-fg">Battle of {getRegionName(b.regionId)}</p>
					<Badge tone="neutral" size="xs" class="capitalize">{b.terrain}</Badge>
					{#if b.amphibious}<Badge tone="blue" size="xs">Amphibious</Badge>{/if}
				</div>
				<p class="truncate text-xs text-fg-muted">
					<span class="text-hostile-fg">{b.attackerName}</span>
					→
					<span class="text-friendly-fg">{b.defenderName}</span>
					· <span class="font-mono">{formatDateTime(b.startedAt)}</span>
					· <span class="font-mono">{span(b.startedAt, b.endedAt)}</span>
				</p>
				{#if destroyed}
					<p class="text-[10px] text-fg-faint">{destroyed} building levels destroyed</p>
				{/if}
			</div>
			{#if won}
				<span
					class="shrink-0 animate-stamp rounded-sm border-2 px-2 py-0.5 font-serif text-[11px] font-black uppercase tracking-widest {won ===
					'attacker'
						? 'border-hostile/60 text-hostile-fg'
						: 'border-friendly/60 text-friendly-fg'}"
					style="--stamp-tilt: -5deg"
				>
					{won === "attacker" ? "Taken" : "Held"}
				</span>
			{:else if b.phase === "active"}
				<span class="flex shrink-0 items-center gap-1.5 text-[10px] uppercase tracking-widest text-hostile-fg">
					<span class="size-1.5 animate-pulse rounded-full bg-hostile"></span>Fighting
				</span>
			{:else}
				<Badge tone="amber" size="xs">Preparing</Badge>
			{/if}
		</a>
	</li>
{/snippet}

<PageContainer maxWidth="5xl">
	<BackLink href="/war" label="War room" class="-ml-3" />

	<!-- Dispatch header -->
	<article class="panel relative overflow-hidden rounded-sm animate-rise-in {active ? 'border-hostile/20' : ''}">
		<div
			class="flex items-center justify-between gap-3 border-b border-line/15 bg-surface-4/70 px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-fg-muted"
		>
			<span>Situation report</span>
			<span class="font-mono">War No. {data.war.id}</span>
		</div>

		<div class="space-y-4 p-4 sm:p-5">
			<div class="grid grid-cols-2 gap-2 sm:gap-3">
				{@render belligerent("attacker")}
				{@render belligerent("defender")}
			</div>

			<div class="flex flex-wrap items-center justify-center gap-2">
				<span
					class="animate-stamp rounded-sm border-2 border-double px-3 py-1 font-serif text-sm font-black uppercase tracking-[0.25em] {active
						? 'border-hostile/70 text-hostile-fg'
						: 'border-line/60 text-fg-body'}"
					style="--stamp-tilt: -4deg"
				>
					{active ? "At war" : (data.war.endedReason ?? "Ended")}
				</span>
				{#if data.me.side}
					<Badge tone={data.me.side === "attacker" ? "red" : "green"} size="xs">
						Your state: {data.me.side}
					</Badge>
				{/if}
				{#if active}
					<span class="flex items-center gap-1 text-[10px] uppercase tracking-widest text-hostile-fg">
						<span class="size-1.5 animate-pulse rounded-full bg-hostile"></span> Active
					</span>
				{/if}
			</div>

			<div
				class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-y border-line/15 py-2 text-xs text-fg-muted"
			>
				<span>Declared <span class="font-mono text-fg-soft">{formatDateTime(data.war.declaredAt)}</span></span>
				{#if data.war.declaredBy}
					<span class="inline-flex items-center gap-1">
						by <UserLink
							size="xs"
							id={data.war.declaredBy.id}
							name={data.war.declaredBy.name}
							avatar={data.war.declaredBy.avatar}
						/>
					</span>
				{/if}
				<span aria-hidden="true">·</span>
				<span>{active ? "Day" : "Lasted"} <span class="font-mono text-fg-soft">{duration}</span></span>
				{#if !active && data.war.endedAt}
					<span aria-hidden="true">·</span>
					<span>Ended <span class="font-mono text-fg-soft">{formatDateTime(data.war.endedAt)}</span></span>
					{#if data.war.surrenderedByName}<span>· {data.war.surrenderedByName} gave up</span>{/if}
				{/if}
			</div>

			{#if active}
				<div>
					<div class="mb-1 flex justify-between text-[10px] uppercase tracking-wide text-fg-muted">
						<span>War exhaustion</span>
						<span class="font-mono text-fg-body">{data.war.exhaustion} / {data.war.exhaustionLimit}</span>
					</div>
					<div class="relative h-2.5 overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10">
						<div
							class="h-full rounded-full transition-[width] duration-700 progress-shine {exhaustionPct > 80
								? 'bg-hostile'
								: 'bg-gradient-to-r from-primary to-friendly'}"
							style:width="{exhaustionPct}%"
							role="progressbar"
							aria-valuenow={Math.round(exhaustionPct)}
							aria-valuemin={0}
							aria-valuemax={100}
							aria-label="War exhaustion"
						></div>
						{#each [25, 50, 75] as tick (tick)}
							<span class="absolute inset-y-0 w-px bg-surface-1/80" style:left="{tick}%"></span>
						{/each}
					</div>
					<p class="mt-1 text-right text-[10px] {exhaustionPct > 80 ? 'text-hostile-fg' : 'text-fg-muted'}">
						{#if exhaustionPct > 80}
							Critical exhaustion - white peace is close.
						{:else}
							White peace at {data.war.exhaustionLimit} or after {data.war.stalemateDays} quiet days
						{/if}
					</p>
				</div>
			{/if}

			<!-- Tally -->
			<div class="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
				<div class="panel-muted rounded-sm p-2.5">
					<p class="text-[10px] uppercase tracking-wide text-fg-muted">Battles won</p>
					<p class="font-mono text-lg font-bold">
						<span class="text-hostile-fg">{data.attacker.battlesWon}</span>
						<span class="text-fg-muted"> : </span>
						<span class="text-friendly-fg">{data.defender.battlesWon}</span>
					</p>
				</div>
				<div class="panel-muted rounded-sm p-2.5">
					<p class="text-[10px] uppercase tracking-wide text-fg-muted">Regions held</p>
					<p class="font-mono text-lg font-bold">
						<span class="text-hostile-fg">{data.attacker.regionsHeld}</span>
						<span class="text-fg-muted"> : </span>
						<span class="text-friendly-fg">{data.defender.regionsHeld}</span>
					</p>
				</div>
				<div class="panel-muted rounded-sm p-2.5">
					<p class="text-[10px] uppercase tracking-wide text-fg-muted">Battles on</p>
					<p class="font-mono text-lg font-bold {ongoing.length ? 'text-primary-fg' : 'text-fg'}">{ongoing.length}</p>
				</div>
				<div class="panel-muted rounded-sm p-2.5">
					<p class="text-[10px] uppercase tracking-wide text-fg-muted">Contested</p>
					<p class="font-mono text-lg font-bold text-fg">{contested.length}</p>
				</div>
			</div>
		</div>
	</article>

	<!-- SITREP numbers -->
	<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
		<div class="panel-muted rounded-sm p-3">
			<p class="flex items-center gap-1 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentClock20Regular class="size-3.5" /> Time at war
			</p>
			<p class="font-mono text-xl font-bold text-fg">{duration}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="flex items-center gap-1 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentTarget20Regular class="size-3.5" /> Engagements
			</p>
			<p class="font-mono text-xl font-bold text-fg">{data.battles.length}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="flex items-center gap-1 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentFire20Filled class="size-3.5" /> Air strikes
			</p>
			<p class="font-mono text-xl font-bold text-fg">{data.strikes.length}</p>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<p class="flex items-center gap-1 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentWarning20Filled class="size-3.5" /> Civilians killed
			</p>
			<p class="font-mono text-xl font-bold {civilianCasualties ? 'text-hostile-fg' : 'text-fg'}">
				{civilianCasualties.toLocaleString("en-US")}
			</p>
		</div>
	</div>

	<!-- War aims and the settlement clock -->
	{#if active}
		<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
			<h2 class="section-title">
				<FluentTarget20Regular class="size-4" /> War aims
				<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
					Last activity <span class="font-mono">{formatDateTime(data.war.lastActivity)}</span>
				</span>
			</h2>

			<div class="grid gap-2 sm:grid-cols-2">
				{#each ["attacker", "defender"] as const as side (side)}
					{@const info = SIDE[side]}
					<div class="panel-muted rounded-sm p-3">
						<p class="text-[10px] uppercase tracking-wide {info.text}">{info.label}</p>
						<p class="font-serif text-sm font-bold text-fg">
							{side === "attacker" ? "Break the front" : "Hold the line"}
						</p>
						<p class="mt-0.5 text-[11px] text-fg-muted">
							<span class="font-mono text-fg-soft">{data[side].battlesWon}</span> battles won ·
							<span class="font-mono text-fg-soft">{data[side].regionsHeld}</span> regions held ·
							<span class="font-mono text-fg-soft">{data[side].capitulated}</span> capitulated
						</p>
					</div>
				{/each}
			</div>

			<dl class="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line/10 pt-3 text-xs sm:grid-cols-4">
				<div>
					<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Exhaustion</dt>
					<dd class="font-mono text-fg">
						{data.war.exhaustion} / {data.war.exhaustionLimit}
						<span class="text-fg-faint">+{data.war.exhaustionPerHour}/h</span>
					</dd>
				</div>
				<div>
					<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Quiet</dt>
					<dd class="font-mono text-fg">
						{quietLabel} <span class="text-fg-faint">/ {data.war.stalemateDays}d</span>
					</dd>
				</div>
				<div>
					<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Ceasefire</dt>
					<dd class="text-fg">
						{#if pendingCeasefire}
							<span class="text-primary-fg">Offer open</span>
						{:else}
							<span class="text-fg-muted">None open</span>
						{/if}
					</dd>
				</div>
				<div>
					<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Stalemate in</dt>
					<dd class="font-mono text-fg">{stalemateLeft.toFixed(1)}d</dd>
				</div>
			</dl>
		</section>
	{/if}

	<!-- Front line -->
	{#if active}
		<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
			<h2 class="section-title">
				<FluentShield20Filled class="size-4" /> Front line
				{#if data.frontLine.length}
					<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
						{data.frontLine.length} sectors
						{#if underFire}· <span class="text-hostile-fg">{underFire} under fire</span>{/if}
					</span>
				{/if}
			</h2>
			{#if data.frontLine.length === 0}
				<p class="text-sm text-fg-muted">No shared border. Nothing to attack yet.</p>
			{:else}
				<div class="grid grid-cols-2 gap-2 rise-stagger sm:grid-cols-3">
					{#each data.frontLine as r (r.regionId)}
						<a
							href={r.battleId ? `/battle/${r.battleId}` : `/region/${r.regionId}`}
							class="panel-interactive flex items-center gap-2.5 rounded-sm p-2.5 {r.battleId
								? 'border-hostile/40 bg-hostile/5'
								: ''}"
						>
							<img src={regionCoatUrl(r.regionId)} alt="" class="size-9 shrink-0 object-contain" />
							<div class="min-w-0">
								<p class="truncate text-sm font-semibold text-fg">{getRegionName(r.regionId)}</p>
								{#if r.battleId}
									<p class="flex items-center gap-1 text-[11px] text-hostile-fg">
										<span class="size-1.5 animate-pulse rounded-full bg-hostile"></span>Under fire
									</p>
								{:else}
									<p class="truncate text-[11px] text-fg-muted">{r.stateName}</p>
								{/if}
							</div>
						</a>
					{/each}
				</div>
				{#if data.me.canAttack}
					<p class="text-[11px] text-fg-muted">Attack from a bordering region of yours.</p>
				{/if}
			{/if}
		</section>
	{/if}

	<!-- Engagements -->
	<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
		<h2 class="section-title">
			<FluentFire20Filled class="size-4" /> Engagements
			<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
				{data.battles.length}
			</span>
		</h2>

		{#if data.battles.length === 0}
			<p class="py-4 text-center text-sm text-fg-muted">No shots fired yet.</p>
		{:else}
			<div class="flex flex-wrap gap-1.5" role="group" aria-label="Filter engagements">
				{#each battleFilters as filter (filter.id)}
					<button
						type="button"
						onclick={() => (battleFilter = filter.id)}
						aria-pressed={battleFilter === filter.id}
						class="rounded-full border px-2.5 py-1 text-[11px] transition-colors {battleFilter === filter.id
							? 'border-primary/60 bg-primary/15 text-primary-fg'
							: 'border-line/20 bg-surface-2 text-fg-muted hover:text-fg'}"
					>
						{filter.label}
						<span class="ml-0.5 font-mono">{battleCounts[filter.id]}</span>
					</button>
				{/each}
			</div>

			{#if shownBattles.length === 0}
				<p class="py-3 text-center text-sm text-fg-muted">No engagement matches this filter.</p>
			{:else}
				<ul class="space-y-2 rise-stagger">
					{#each shownBattles as b (b.id)}{@render battleRow(b)}{/each}
				</ul>
			{/if}

			{#if contested.length}
				<div class="space-y-1.5 border-t border-line/10 pt-3">
					<p class="text-[10px] uppercase tracking-wide text-fg-muted">Contested regions</p>
					<div class="flex flex-wrap gap-1.5">
						{#each contested as c (c.regionId)}
							<a
								href="/region/{c.regionId}"
								class="tap-target rounded-full border border-line/20 bg-surface-2 px-2 py-0.5 text-[11px] text-fg-soft hover:border-primary/50 hover:text-primary-hover"
							>
								{getRegionName(c.regionId)}
								<span class="font-mono text-fg-faint">×{c.battles}</span>
								{#if c.ongoing}<span class="ml-1 inline-block size-1.5 rounded-full bg-hostile"></span>{/if}
							</a>
						{/each}
					</div>
				</div>
			{/if}
		{/if}
	</section>

	<!-- Air war -->
	{#if data.strikes.length}
		<section class="panel rounded-sm p-4 sm:p-5 space-y-3" id="strikes">
			<h2 class="section-title">
				<FluentFire20Filled class="size-4" /> Air war
				<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
					{data.strikes.length} strike{data.strikes.length === 1 ? "" : "s"} · {civilianCasualties.toLocaleString(
						"en-US"
					)} civilians killed
				</span>
			</h2>
			<StrikeLog entries={data.strikes} />
		</section>
	{/if}

	<!-- Order of battle -->
	<div class="grid gap-4 sm:grid-cols-2">
		{#each ["attacker", "defender"] as const as side (side)}
			<section class="panel rounded-sm p-4 space-y-2">
				<h2 class="section-title {SIDE[side].text}">
					{SIDE[side].label}s
					<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
						{data[side].states.length}
					</span>
				</h2>
				<ul class="divide-y divide-line/10 rise-stagger">
					{#each data[side].states as s (s.id)}
						<li>
							<a href="/state/{s.id}" class="group flex items-center gap-2.5 py-2 {s.capitulated ? 'opacity-60' : ''}">
								<Logo
									src={s.logo}
									alt={s.name}
									class="size-8 rounded-sm"
									placeholderIcon={FluentBuildingGovernment20Filled}
								/>
								<span
									class="min-w-0 flex-1 truncate text-sm text-fg group-hover:text-primary-hover {s.capitulated
										? 'line-through'
										: ''}"
								>
									{s.name}
								</span>
								<span class="shrink-0 font-mono text-[10px] text-fg-muted">{s.regions} reg</span>
								{#if s.isMain}<Badge size="xs">Main</Badge>{/if}
								{#if s.capitulated}<Badge tone="red" size="xs">Capitulated</Badge>{/if}
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>

	{#if data.surrenders.length}
		<section class="panel rounded-sm p-4 sm:p-5 space-y-2">
			<h2 class="section-title"><FluentFlag20Filled class="size-4" /> Communiqués</h2>
			{#each data.surrenders as s, i (i)}
				<blockquote class="border-l-2 border-line/40 pl-3">
					<p class="text-sm text-fg">
						{s.stateName} surrendered
						<span class="font-mono text-xs text-fg-muted">· {formatDateTime(s.at)}</span>
					</p>
					{#if s.reason}<p class="mt-1 font-serif text-sm italic text-fg-soft">“{s.reason}”</p>{/if}
				</blockquote>
			{/each}
		</section>
	{/if}

	<!-- Ceasefire -->
	{#if active && (data.me.canCeasefire || pendingCeasefire)}
		<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
			<div class="flex items-center justify-between gap-2">
				<h2 class="section-title"><FluentHandshake20Regular class="size-4" /> Ceasefire</h2>
				{#if pendingCeasefire}<Badge tone="amber" size="xs">Offer open</Badge>{/if}
			</div>

			{#if pendingCeasefire}
				<div class="space-y-2 rounded-sm border border-line/20 bg-surface-2/40 p-3">
					<p class="text-sm text-fg">
						<span class="font-semibold">{pendingCeasefire.proposedByStateName}</span> offered a ceasefire to
						<span class="font-semibold">{pendingCeasefire.targetStateName}</span>
						<span class="font-mono text-xs text-fg-muted">
							· expires {formatDateTime(pendingCeasefire.expiresAt)}
						</span>
					</p>
					{#if pendingCeasefire.message}
						<p class="font-serif text-sm italic text-fg-soft">“{pendingCeasefire.message}”</p>
					{/if}
					{#if data.me.stateId === pendingCeasefire.targetStateId}
						<div class="flex flex-wrap gap-2">
							<form
								method="POST"
								action="?/answerCeasefire"
								use:enhance={() => {
									ceasefireBusy = true;
									return async ({ result, update }) => {
										await update();
										ceasefireBusy = false;
										toastResult(result);
									};
								}}
							>
								<input type="hidden" name="proposalId" value={pendingCeasefire.id} />
								<input type="hidden" name="decision" value="accept" />
								<Button type="submit" loading={ceasefireBusy}>Accept - end the war</Button>
							</form>
							<form
								method="POST"
								action="?/answerCeasefire"
								use:enhance={() => {
									ceasefireBusy = true;
									return async ({ result, update }) => {
										await update();
										ceasefireBusy = false;
										toastResult(result);
									};
								}}
							>
								<input type="hidden" name="proposalId" value={pendingCeasefire.id} />
								<input type="hidden" name="decision" value="decline" />
								<Button type="submit" variant="ghost" loading={ceasefireBusy}>Decline</Button>
							</form>
						</div>
					{:else if data.me.stateId === pendingCeasefire.proposedByStateId}
						<form
							method="POST"
							action="?/withdrawCeasefire"
							use:enhance={() => {
								ceasefireBusy = true;
								return async ({ result, update }) => {
									await update();
									ceasefireBusy = false;
									toastResult(result);
								};
							}}
						>
							<input type="hidden" name="proposalId" value={pendingCeasefire.id} />
							<Button type="submit" variant="ghost" loading={ceasefireBusy}>Withdraw offer</Button>
						</form>
					{:else}
						<p class="text-xs text-fg-muted">Only the two main belligerents' presidents can act on this.</p>
					{/if}
				</div>
			{:else if data.me.canCeasefire}
				<form
					method="POST"
					action="?/proposeCeasefire"
					class="space-y-2"
					use:enhance={() => {
						ceasefireBusy = true;
						return async ({ result, update }) => {
							await update();
							ceasefireBusy = false;
							toastResult(result);
						};
					}}
				>
					<p class="text-xs text-fg-muted">
						The offer stays open for {data.ceasefireHours} hours. Accepting ends the war with no territory changing hands.
					</p>
					<textarea
						name="message"
						rows="2"
						maxlength="400"
						placeholder="Why stop now? (optional)"
						aria-label="Ceasefire message"
						class="field-control w-full rounded-sm px-3 py-2 text-sm"></textarea>
					<Button type="submit" variant="secondary" loading={ceasefireBusy}>Offer ceasefire</Button>
				</form>
			{/if}

			{#if lastCeasefire}
				<p class="text-xs text-fg-muted">
					Last offer {lastCeasefire.status} · {formatDateTime(lastCeasefire.createdAt)}
				</p>
			{/if}
		</section>
	{/if}

	<!-- Surrender -->
	{#if data.me.canSurrender}
		<section class="rounded-sm border border-hostile/30 bg-hostile/10 p-4 sm:p-5 space-y-3">
			<h2 class="section-title text-hostile-fg"><FluentFlag20Filled class="size-4" /> Surrender</h2>
			<form
				method="POST"
				action="?/surrender"
				class="space-y-3"
				use:confirmSubmit={{
					title: "Surrender and end the war?",
					body: "This can't be undone. Your state gives up and the war ends immediately.",
					confirmLabel: "Surrender",
					danger: true
				}}
				use:enhance={() => {
					surrendering = true;
					return async ({ result, update }) => {
						await update();
						surrendering = false;
						toastResult(result);
					};
				}}
			>
				<input
					name="reason"
					maxlength="300"
					placeholder="Statement to the world (optional)"
					aria-label="Surrender statement"
					class="field-control w-full rounded-sm px-3 py-2.5 text-sm"
				/>
				<div class="flex flex-wrap items-center gap-3">
					<Button type="submit" variant="danger" icon={FluentFlag20Filled} loading={surrendering}>Surrender</Button>
					<span class="text-xs text-fg-muted">Lost regions stay lost.</span>
				</div>
			</form>
		</section>
	{/if}

	<a href="/map" class="flex items-center justify-center gap-1 text-xs text-fg-muted hover:text-primary-hover">
		See the front on the map <FluentArrowRight20Filled class="size-3" />
	</a>
</PageContainer>

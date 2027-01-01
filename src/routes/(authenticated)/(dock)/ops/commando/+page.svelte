<!-- src/routes/(authenticated)/(dock)/ops/commando/+page.svelte -->
<!-- Kommando missions console: the teams you may command and how ready they
     are, the mission board with live odds, a target region in reach, and what
     every mission costs and risks. The server
     (services/military/special-operations.ts) enforces every rule; this page
     only reflects them. -->
<script lang="ts">
	import HoldButton from "#lib/component/ui/HoldButton.svelte";
	import { enhance } from "$app/forms";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button, OddsRing, SearchSelect } from "#lib/component/ui/index.js";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import {
		COMMANDO_MISSIONS,
		COMMANDO_MISSION_KINDS,
		commandoOdds,
		type CommandoMissionKind
	} from "#lib/config/index.js";
	import { countdown } from "#lib/utils/military.js";
	import { getRegionName } from "#lib/utils/formatting.js";
	import Meter from "../Meter.svelte";
	import IconTarget from "~icons/fluent/target-arrow-20-regular";
	import IconFactory from "~icons/fluent/building-factory-20-regular";
	import IconRadar from "~icons/fluent/radar-20-regular";
	import IconBox from "~icons/fluent/box-20-regular";
	import IconTeam from "~icons/fluent/shield-keyhole-20-regular";
	import IconHistory from "~icons/fluent/history-20-regular";
	import IconWarning from "~icons/fluent/warning-20-regular";
	import IconCheck from "~icons/fluent/checkmark-circle-20-regular";
	import IconClock from "~icons/fluent/clock-20-regular";
	import IconBack from "~icons/fluent/arrow-left-20-regular";
	import IconPlane from "~icons/fluent/airplane-20-regular";
	import IconRegion from "~icons/fluent/location-20-regular";
	import IconWallet from "~icons/fluent/wallet-20-regular";
	import IconEye from "~icons/fluent/eye-20-regular";
	import type { PageData } from "./$types";

	type Unit = PageData["units"][number];
	type Outcome = {
		mission: CommandoMissionKind;
		unitName: string;
		targetStateName: string;
		regionId: number;
		odds: { success: number; detection: number; attribution: number; loss: number };
		success: boolean;
		detected: boolean;
		attributed: boolean;
		lost: boolean;
		mauled: boolean;
		damage: number;
		loot: { ammunition: number } | null;
		commander: { id: number; name: string; wounded: number; killed: boolean } | null;
		casusBelli: boolean;
		exhaustion: number;
	};
	type MissionForm = { error?: string; outcome?: Outcome } | null;

	let { data, form }: { data: PageData; form: MissionForm } = $props();

	let now = $state(new Date());
	$effect(() => {
		const t = setInterval(() => (now = new Date()), 30_000);
		return () => clearInterval(t);
	});

	const MISSION_ICON: Record<CommandoMissionKind, typeof IconTarget> = {
		sabotage: IconFactory,
		radar_raid: IconRadar,
		supply_raid: IconBox,
		decapitation: IconTarget
	};
	const missionIcon = (mission?: CommandoMissionKind): typeof IconTarget =>
		mission ? MISSION_ICON[mission] : IconHistory;
	const MISSION_TINT: Record<CommandoMissionKind, string> = {
		sabotage: "bg-primary/15 text-primary-fg",
		radar_raid: "bg-warning/15 text-warning",
		supply_raid: "bg-positive/15 text-positive-fg",
		decapitation: "bg-hostile/15 text-hostile-fg"
	};

	// ── Teams ──────────────────────────────────────────────────────────────
	const units = $derived(data.units);
	const readyUnits = $derived(units.filter((u) => u.ready));
	const refitting = $derived(units.filter((u) => !u.ready));
	let unitId = $state<string | undefined>(undefined);
	$effect(() => {
		if (!unitId && readyUnits.length) unitId = String(readyUnits[0].id);
	});
	const unit = $derived(units.find((u) => String(u.id) === unitId) ?? null);
	const teamIcon = (u: Unit): typeof IconTeam => (u.unitType === "commando" ? IconTeam : IconPlane);
	const typeLabel = (u: Unit) => (u.unitType === "commando" ? "Kommandoeinheit" : "Paratrooper team");
	const regionName = (id: number | null) => (id ? getRegionName(id) : "in reserve");
	const unitItems = $derived(
		units.map((u) => ({
			id: u.id,
			name: u.name,
			hint: `${typeLabel(u)} · ${u.health}% · ${u.experience} xp${u.ready ? "" : ` · ${u.reason ?? "not ready"}`}`
		}))
	);
	const strengthTone = (health: number) => (health >= 60 ? "bg-positive" : health >= 30 ? "bg-warning" : "bg-hostile");

	// ── Targets in reach ───────────────────────────────────────────────────
	const statesInReach = $derived(data.targets);
	const regionRows = $derived(
		statesInReach.flatMap((t) =>
			t.regions.map((r) => ({
				...r,
				stateId: t.stateId,
				stateName: t.name,
				atWar: t.atWar,
				casusBelli: t.casusBelli
			}))
		)
	);
	const regionCount = $derived(regionRows.length);
	let mission = $state<CommandoMissionKind>("sabotage");
	let regionId = $state<string | undefined>(undefined);
	let launching = $state(false);

	const spec = $derived(COMMANDO_MISSIONS[mission]);
	const chosen = $derived(regionRows.find((r) => String(r.regionId) === regionId) ?? null);
	const regionItems = $derived(
		regionRows
			.filter((r) => r.hops <= Math.max(...COMMANDO_MISSION_KINDS.map((k) => COMMANDO_MISSIONS[k].maxHops)))
			.map((r) => ({
				id: r.regionId,
				name: r.name,
				hint: `${r.stateName} · ${r.atWar ? "at war" : r.casusBelli ? "casus belli" : "peace"} · ${r.hops} hop${r.hops === 1 ? "" : "s"} · radar ${r.radar} · forts ${r.fortifications} · garrison ${r.garrison}`
			}))
	);

	/** The same pure odds the mission resolution rolls against. */
	function oddsFor(kind: CommandoMissionKind) {
		if (!unit || !chosen) return null;
		return commandoOdds(kind, {
			garrison: chosen.garrison,
			radar: chosen.radar,
			fortifications: chosen.fortifications,
			experience: unit.experience,
			health: unit.health,
			unitType: unit.unitType,
			atWar: chosen.atWar || chosen.casusBelli
		});
	}
	const odds = $derived(oddsFor(mission));

	// ── Stores, cost and blockers ──────────────────────────────────────────
	const stores = $derived(data.stores ?? { treasury: 0, explosives: 0, ammunition: 0 });
	const costs = $derived({
		currency: spec.cost,
		explosives: spec.explosives,
		ammunition: spec.ammunition,
		cooldown: spec.cooldownHours
	});
	const available = $derived({
		currency: stores.treasury,
		explosives: stores.explosives,
		ammunition: stores.ammunition
	});
	const blocked = $derived.by((): string | null => {
		if (!data.canCommand) return "You command no Kommandoeinheit or paratrooper team.";
		if (!unit) return "Choose a team.";
		if (!unit.ready) return unit.reason ?? "That team is not ready.";
		if (!regionId) return "Choose a target region.";
		if (chosen && chosen.hops > spec.maxHops)
			return `${spec.label} teams reach ${spec.maxHops} border${spec.maxHops === 1 ? "" : "s"}; this region is ${chosen.hops} away.`;
		if (stores.treasury < spec.cost) return `The treasury can't cover $${spec.cost.toLocaleString()}.`;
		if (stores.explosives < spec.explosives)
			return `The stores hold ${stores.explosives} explosives; this needs ${spec.explosives}.`;
		if (stores.ammunition < spec.ammunition)
			return `The stores hold ${stores.ammunition} ammunition; this needs ${spec.ammunition}.`;
		if (spec.needsWar && chosen && !chosen.atWar && !chosen.casusBelli)
			return `This mission needs a war (or a casus belli) with ${chosen.stateName}.`;
		return null;
	});

	const money = (n: number) => `$${n.toLocaleString()}`;
	const pct = (n: number) => `${Math.round(n * 100)}%`;
	const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(Math.round(n * 100))}`;
	const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
	const outcome = $derived(form?.outcome ?? null);
	const history = $derived(data.history);
	const historyWins = $derived(history.filter((h) => h.data.success).length);
	const historyLosses = $derived(history.filter((h) => h.data.lost).length);
</script>

<svelte:head>
	<title>Kommando missions · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="6xl">
	<PageHeader
		documentTitle={false}
		kicker="J3 · Special operations"
		title="Kommando missions"
		subtitle={data.state ? `${data.state.name} · missions behind the lines` : undefined}
	>
		{#snippet actions()}
			<Button variant="ghost" size="sm" href="/ops" icon={IconBack}>Operations</Button>
			{#if data.state}
				<Button variant="secondary" size="sm" href="/ops/network">Network</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if !data.state}
		<EmptyState
			icon={IconTeam}
			title="No state, no special forces"
			subtitle="Settle in a state to command its Kommandoeinheiten and paratrooper teams."
		>
			{#snippet actions()}
				<Button href="/state" variant="secondary" icon={IconRegion}>Browse states</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<!-- Summary -->
		<dl class="panel grid grid-cols-2 gap-px overflow-hidden rounded-sm bg-line/12 lg:grid-cols-4 [&>*]:bg-surface-4">
			<div class="flex items-center gap-3 p-3">
				<OddsRing
					value={units.length ? readyUnits.length / units.length : 0}
					segments={Math.max(units.length, 1)}
					color="var(--color-positive)"
					size={40}
					dim={!units.length}
					label="Teams ready"
				>
					<IconTeam class="size-4 text-fg-muted" />
				</OddsRing>
				<div class="min-w-0">
					<dt class="section-title">Teams ready</dt>
					<dd class="data text-lg text-fg">
						{readyUnits.length}<span class="text-sm text-fg-faint">/{units.length}</span>
					</dd>
					<dd class="truncate text-[11px] text-fg-faint">
						{units.length ? `${refitting.length} refitting` : "none raised"}
					</dd>
				</div>
			</div>
			<div class="flex items-center gap-3 p-3">
				<span class="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary-fg">
					<IconTarget class="size-5" />
				</span>
				<div class="min-w-0">
					<dt class="section-title">In reach</dt>
					<dd class="data text-lg text-fg">{regionCount}</dd>
					<dd class="truncate text-[11px] text-fg-faint">
						regions · {statesInReach.length} state{statesInReach.length === 1 ? "" : "s"}
					</dd>
				</div>
			</div>
			<div class="flex items-center gap-3 p-3">
				<span class="grid size-10 shrink-0 place-items-center rounded-full bg-positive/15 text-positive-fg">
					<IconHistory class="size-5" />
				</span>
				<div class="min-w-0">
					<dt class="section-title">Recent missions</dt>
					<dd class="data text-lg text-fg">{history.length}</dd>
					<dd class="truncate text-[11px] text-fg-faint">
						{historyWins} won{#if historyLosses}
							· {historyLosses} team{historyLosses === 1 ? "" : "s"} lost{/if}
					</dd>
				</div>
			</div>
			<div class="flex items-center gap-3 p-3">
				<span class="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary-fg">
					<IconWallet class="size-5" />
				</span>
				<div class="min-w-0">
					<dt class="section-title">Stores</dt>
					<dd class="data truncate text-lg text-fg">{money(stores.treasury)}</dd>
					<dd class="text-[11px] text-fg-faint">
						{stores.explosives} explosives · {stores.ammunition} ammo
					</dd>
				</div>
			</div>
		</dl>

		<div class="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
			<!-- Orders sheet -->
			<section class="panel overflow-hidden" aria-labelledby="planner-title">
				<header
					class="flex items-center justify-between gap-2 border-b border-line/15 bg-surface-5/50 px-4 py-1.5 font-mono text-[9px] tracking-[0.2em] text-fg-faint uppercase"
				>
					<h2 id="planner-title" class="flex items-center gap-1.5">
						<IconTarget class="size-3.5" /> Special operations orders
					</h2>
					<span class="data">Form SO-1</span>
				</header>
				<div class="p-4">
					<p class="text-xs text-fg-muted">
						The team crosses the border, does the job and comes back. Or doesn't: garrison, radar and fortifications
						decide the odds, and a failed raid can cost the team.
					</p>

					<h3 class="section-title mt-4 mb-2"><IconTarget class="size-4" /> Mission</h3>
					<div class="grid gap-2 sm:grid-cols-2">
						{#each COMMANDO_MISSION_KINDS as kind (kind)}
							{const Icon = $derived(MISSION_ICON[kind])}
							{const s = $derived(COMMANDO_MISSIONS[kind])}
							{const o = $derived(oddsFor(kind))}
							{const selected = $derived(mission === kind)}
							<button
								type="button"
								class="flex flex-col gap-2 rounded-sm border p-3 text-left transition-colors {selected
									? 'border-primary/60 bg-primary/10'
									: 'border-line/25 bg-surface-2 hover:bg-surface-3'}"
								onclick={() => (mission = kind)}
								aria-pressed={selected}
							>
								<span class="flex items-start justify-between gap-2">
									<span class="grid size-8 shrink-0 place-items-center rounded-full {MISSION_TINT[kind]}">
										<Icon class="size-4" />
									</span>
									{#if o}
										<OddsRing value={o.success} size={34} textClass="text-[10px]" label="Success chance" />
									{:else}
										<OddsRing
											value={s.baseSuccess}
											size={34}
											dim={true}
											textClass="text-[10px]"
											label="Base success chance"
										/>
									{/if}
								</span>
								<span class="min-w-0">
									<span class="block text-sm leading-tight font-medium text-fg">{s.label}</span>
									<span class="mt-0.5 block text-[11px] leading-snug text-fg-muted">{s.blurb}</span>
								</span>
								<span class="mt-auto flex flex-wrap gap-1">
									<Badge size="xs">{money(s.cost)}</Badge>
									<Badge size="xs">{s.cooldownHours} h cooldown</Badge>
									<Badge size="xs" icon={IconTarget}>{s.maxHops} hop{s.maxHops === 1 ? "" : "s"}</Badge>
									{#if s.needsWar}<Badge size="xs" tone="amber">war only</Badge>{/if}
								</span>
							</button>
						{/each}
					</div>

					<form
						method="POST"
						action="?/launch"
						class="mt-4 space-y-3"
						use:enhance={() => {
							launching = true;
							return async ({ update }) => {
								await update();
								launching = false;
							};
						}}
					>
						<input type="hidden" name="kind" value={mission} />
						<div class="grid gap-3 sm:grid-cols-2">
							<label class="block">
								<span class="section-title">Team</span>
								<SearchSelect
									name="unitId"
									items={unitItems}
									bind:value={unitId}
									placeholder={readyUnits.length ? "Choose a team" : "No team ready"}
									searchPlaceholder="Search teams…"
								/>
							</label>
							<label class="block">
								<span class="section-title">Target region</span>
								<SearchSelect
									name="regionId"
									items={regionItems}
									bind:value={regionId}
									showId
									placeholder={regionItems.length ? "Choose a region" : "Nothing in reach"}
									searchPlaceholder="Search regions…"
								/>
							</label>
						</div>

						{#if chosen}
							<!-- Route diagram: from the team's station to the target region -->
							<div class="rounded-sm border border-line/15 bg-surface-2 p-2.5">
								<div
									class="flex items-center justify-between gap-2 font-mono text-[8px] tracking-[0.16em] text-fg-faint uppercase"
								>
									<span>Route · {chosen.hops} hop{chosen.hops === 1 ? "" : "s"}</span>
									<span class={chosen.atWar ? "text-hostile-fg" : chosen.casusBelli ? "text-warning" : ""}>
										{chosen.atWar ? "At war" : chosen.casusBelli ? "Casus belli" : "Peace"}
									</span>
								</div>
								<div class="mt-1.5 flex items-center gap-2">
									<span class="flex max-w-24 min-w-0 items-center gap-1 text-xs text-fg-soft sm:max-w-32">
										<IconRegion class="size-3.5 shrink-0" />
										<span class="truncate">{regionName(unit?.regionId ?? null)}</span>
									</span>
									<span class="relative h-3 flex-1" aria-hidden="true">
										<span class="absolute inset-x-0 top-1/2 border-t border-dashed border-line/40"></span>
										{#each Array(Math.min(chosen.hops, 10)) as _, i (i)}
											<span
												class="absolute top-1/2 size-1 -translate-y-1/2 rounded-full {i ===
												Math.min(chosen.hops, 10) - 1
													? 'bg-hostile'
													: 'bg-warning'}"
												style:left="{((i + 1) / (Math.min(chosen.hops, 10) + 1)) * 100}%"
											></span>
										{/each}
										<span class="absolute top-1/2 right-0 -translate-y-1/2 font-mono text-[8px] text-fg-faint">▶</span>
									</span>
									<span
										class="flex max-w-24 min-w-0 items-center justify-end gap-1 text-right text-xs text-fg-soft sm:max-w-32"
									>
										<span class="truncate">{chosen.name}</span>
									</span>
								</div>
								<div
									class="mt-1.5 grid grid-cols-3 gap-1 border-t border-dashed border-line/15 pt-1.5 text-center font-mono text-[9px] tracking-wide text-fg-faint uppercase"
								>
									<span>Radar <span class="text-fg-soft">{chosen.radar}</span></span>
									<span>Forts <span class="text-fg-soft">{chosen.fortifications}</span></span>
									<span>Garrison <span class="text-fg-soft">{chosen.garrison}</span></span>
								</div>
								<p class="mt-1 truncate text-[10px] text-fg-faint">{chosen.name}, {chosen.stateName}</p>
							</div>
						{/if}

						<ResourceRequirements {costs} {available} labels={{ cooldown: "Cooldown" }} />

						{#if blocked}
							<p class="flex items-center gap-2 text-xs text-fg-muted">
								<IconWarning class="size-3.5 shrink-0" />
								{blocked}
							</p>
						{/if}

						<!-- Live odds: the same pure maths the server rolls against. -->
						{#if odds}
							<div class="rounded-sm border border-line/15 bg-surface-2 p-3">
								<div class="grid grid-cols-2 gap-1 sm:grid-cols-4">
									<div class="flex flex-col items-center gap-1">
										<OddsRing value={odds.success} size={54} textClass="text-xs" label="Success chance" />
										<span class="section-title">Success</span>
									</div>
									<div class="flex flex-col items-center gap-1">
										<OddsRing
											value={odds.detection}
											color="var(--color-hostile)"
											size={54}
											textClass="text-xs"
											label="Chance of detection"
										/>
										<span class="section-title">Seen</span>
									</div>
									<div class="flex flex-col items-center gap-1">
										<OddsRing
											value={odds.attribution}
											color="var(--color-warning)"
											size={54}
											textClass="text-xs"
											label="Chance of being traced"
										/>
										<span class="section-title">Traced</span>
									</div>
									<div class="flex flex-col items-center gap-1">
										<OddsRing
											value={odds.loss}
											color="var(--color-hostile)"
											size={54}
											textClass="text-xs"
											label="Chance the team is lost on failure"
										/>
										<span class="section-title">Lost</span>
									</div>
								</div>
								{#if odds.factors.length}
									<ul class="mt-2 flex flex-wrap gap-1.5" aria-label="What moves the odds">
										{#each odds.factors as f (f.label)}
											<li
												class="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-surface-3 py-0.5 pr-1.5 pl-2.5 text-[11px] text-fg-soft"
											>
												{f.label}
												<span
													class="data inline-flex items-center gap-0.5 {f.success > 0
														? 'text-positive-fg'
														: f.success < 0
															? 'text-hostile-fg'
															: 'text-fg-muted'}"
													title="Success"
												>
													<IconCheck class="size-3" />{signed(f.success)}
												</span>
												{#if f.detection}
													<span
														class="data inline-flex items-center gap-0.5 {f.detection > 0
															? 'text-warning'
															: 'text-positive-fg'}"
														title="Detection"
													>
														<IconEye class="size-3" />{signed(f.detection)}
													</span>
												{/if}
											</li>
										{/each}
									</ul>
								{/if}
							</div>
						{:else}
							<p class="text-[11px] text-fg-muted">Pick a team and a region to see the live odds.</p>
						{/if}

						<HoldButton disabled={!!blocked} loading={launching} loadingText="Mission running…" block>
							{`Launch: ${spec.label}`}
						</HoldButton>
					</form>
				</div>
			</section>

			<div class="space-y-4">
				<!-- Outcome -->
				{#if form?.error}
					<div
						class="flex items-start gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-4 text-sm text-red-300"
						role="alert"
					>
						<IconWarning class="mt-0.5 size-4 shrink-0 text-red-400" />
						<span class="break-words">{form.error}</span>
					</div>
				{/if}
				{#if outcome}
					{const ok = $derived(outcome.success)}
					<section class="panel p-4" aria-labelledby="outcome-title">
						<div class="flex items-center justify-between gap-2">
							<h2 id="outcome-title" class="flex items-center gap-2 text-sm font-semibold text-fg">
								{#if ok}<IconCheck class="size-4 text-positive-fg" />{:else}<IconWarning
										class="size-4 text-hostile-fg"
									/>{/if}
								{ok ? "Mission succeeded" : "Mission failed"}
							</h2>
							<Badge tone={ok ? "green" : "red"}>{outcome.unitName}</Badge>
						</div>
						<p class="mt-2 text-sm text-fg-muted">
							{COMMANDO_MISSIONS[outcome.mission].label} against {outcome.targetStateName}
							<span class="text-fg-faint">· {regionName(outcome.regionId)}</span>.
						</p>
						<dl class="mt-3 grid grid-cols-3 gap-2 text-center">
							<div class="rounded-sm bg-surface-2 p-2">
								<dt class="section-title justify-center">Success</dt>
								<dd class="data text-sm text-fg">{pct(outcome.odds.success)}</dd>
							</div>
							<div class="rounded-sm bg-surface-2 p-2">
								<dt class="section-title justify-center">Detection</dt>
								<dd class="data text-sm text-fg">{pct(outcome.odds.detection)}</dd>
							</div>
							<div class="rounded-sm bg-surface-2 p-2">
								<dt class="section-title justify-center">Team lost</dt>
								<dd class="data text-sm text-fg">{pct(outcome.odds.loss)}</dd>
							</div>
						</dl>
						<ul class="mt-3 space-y-1 text-xs text-fg-muted">
							<li>
								{outcome.detected
									? outcome.attributed
										? "Traced back to us."
										: "Detected, but not traced."
									: "Unnoticed."}
							</li>
							{#if outcome.lost}<li class="text-hostile-fg">The team was lost ({outcome.damage} strength).</li>
							{:else if outcome.mauled}<li class="text-warning">
									The team was mauled ({outcome.damage} strength).
								</li>{/if}
							{#if outcome.loot?.ammunition}<li>{outcome.loot.ammunition} ammunition carried home.</li>{/if}
							{#if outcome.commander}<li>
									{outcome.commander.name}
									{outcome.commander.killed ? "was killed" : `was wounded (${outcome.commander.wounded})`}.
								</li>{/if}
							{#if outcome.casusBelli}<li>The target now holds a casus belli against us.</li>{/if}
							{#if outcome.exhaustion}<li>War exhaustion is now {outcome.exhaustion}.</li>{/if}
						</ul>
					</section>
				{/if}

				<!-- Teams -->
				<section class="panel p-4" aria-labelledby="teams-title">
					<h2 id="teams-title" class="flex items-center gap-2 text-sm font-semibold text-fg">
						<IconTeam class="size-4 text-fg-muted" /> Teams
						<span class="data ml-auto text-[11px] font-normal text-fg-muted">
							{readyUnits.length}/{units.length} ready
						</span>
					</h2>
					<ul class="mt-2 space-y-2">
						{#each units as u (u.id)}
							{const Icon = $derived(teamIcon(u))}
							{const selected = $derived(String(u.id) === unitId)}
							{const wait = $derived(u.readyAt ? countdown(u.readyAt, now) : null)}
							<li>
								<button
									type="button"
									onclick={() => (unitId = String(u.id))}
									aria-pressed={selected}
									class="w-full rounded-sm border p-2.5 text-left transition-colors {selected
										? 'border-primary bg-primary/10'
										: 'border-line/15 bg-surface-2 hover:border-line/40 hover:bg-surface-4'}"
								>
									<span class="flex items-center gap-2">
										<span
											class="grid size-7 shrink-0 place-items-center rounded-full {u.ready
												? 'bg-positive/15 text-positive-fg'
												: 'bg-surface-7 text-fg-muted'}"
										>
											<Icon class="size-3.5" />
										</span>
										<span class="min-w-0 flex-1">
											<span class="block truncate text-sm font-medium text-fg">{u.name}</span>
											<span class="block truncate text-[11px] text-fg-muted">
												{typeLabel(u)} · {u.stateName} · {regionName(u.regionId)}
											</span>
										</span>
										{#if u.ready}
											<Badge tone="green" size="xs">ready</Badge>
										{:else}
											<Badge tone="amber" size="xs" icon={IconClock}>{wait ?? u.reason ?? "not ready"}</Badge>
										{/if}
									</span>
									<span class="mt-2 grid grid-cols-2 gap-2">
										<Meter label="Strength" value={u.health} display="{u.health}%" tone={strengthTone(u.health)} />
										<Meter label="Experience" value={u.experience} display="{u.experience} xp" tone="bg-primary" />
									</span>
								</button>
								{#if !u.ready && u.reason && !wait}
									<p class="mt-1 px-1 text-[11px] text-fg-faint">{u.reason}</p>
								{/if}
							</li>
						{:else}
							<li class="mt-2 list-none">
								<EmptyState
									icon={IconTeam}
									title="No teams raised"
									subtitle="Raise a Kommandoeinheit or paratrooper team on the Forces page."
								>
									{#snippet actions()}
										<Button href="/training" variant="secondary" size="sm">Open Forces</Button>
									{/snippet}
								</EmptyState>
							</li>
						{/each}
					</ul>
				</section>

				<!-- History -->
				<section class="panel p-4" aria-labelledby="history-title">
					<h2 id="history-title" class="flex items-center gap-2 text-sm font-semibold text-fg">
						<IconHistory class="size-4 text-fg-muted" /> Mission history
						{#if history.length}
							<span class="data ml-auto text-[11px] font-normal text-fg-muted">{historyWins}/{history.length} won</span>
						{/if}
					</h2>
					<ul class="mt-2 divide-y divide-line/15">
						{#each history as h (h.id)}
							{const d = $derived(h.data)}
							{const Icon = $derived(missionIcon(d.mission))}
							<li class="py-2.5">
								<div class="flex items-start gap-2.5">
									<span
										class="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full {d.success
											? 'bg-positive/15 text-positive-fg'
											: 'bg-hostile/15 text-hostile-fg'}"
									>
										<Icon class="size-3.5" />
									</span>
									<div class="min-w-0 flex-1">
										<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
											<span class="text-sm font-medium text-fg">
												{d.mission ? COMMANDO_MISSIONS[d.mission].label : "Mission"}
											</span>
											{#if d.unitName}<span class="truncate text-xs text-fg-soft">{d.unitName}</span>{/if}
											<span class="ml-auto flex flex-wrap items-center gap-1">
												<Badge size="xs" tone={d.success ? "green" : "red"}>
													{d.success ? "succeeded" : "failed"}
												</Badge>
												{#if d.attributed}<Badge size="xs" tone="orange">traced</Badge>
												{:else if d.detected}<Badge size="xs" tone="amber">detected</Badge>
												{:else}<Badge size="xs" tone="neutral">unseen</Badge>{/if}
												{#if d.lost}<Badge size="xs" tone="red">team lost</Badge>
												{:else if d.mauled}<Badge size="xs" tone="amber">mauled</Badge>{/if}
											</span>
										</div>
										<p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-fg-muted">
											{#if d.regionId}
												<span class="inline-flex items-center gap-1">
													<IconRegion class="size-3" />{getRegionName(d.regionId)}
												</span>
											{/if}
											{#if d.loot}<span class="inline-flex items-center gap-1 text-positive-fg">
													<IconBox class="size-3" />{d.loot} ammo
												</span>{/if}
											{#if d.damage}<span class="text-hostile-fg">−{d.damage} strength</span>{/if}
											<span class="data ml-auto text-fg-faint">{when(h.createdAt)}</span>
										</p>
										{#if d.odds}
											<span class="mt-1.5 grid grid-cols-3 gap-2">
												<Meter label="Success" value={d.odds.success} display="{d.odds.success}%" tone="bg-positive" />
												<Meter label="Seen" value={d.odds.detection} display="{d.odds.detection}%" tone="bg-hostile" />
												<Meter label="Lost" value={d.odds.loss} display="{d.odds.loss}%" tone="bg-warning" />
											</span>
										{/if}
									</div>
								</div>
							</li>
						{:else}
							<li class="mt-2 list-none">
								<EmptyState
									icon={IconHistory}
									title="No missions yet"
									subtitle="Pick a mission and a team above to send one out."
								/>
							</li>
						{/each}
					</ul>
				</section>
			</div>
		</div>
	{/if}
</PageContainer>

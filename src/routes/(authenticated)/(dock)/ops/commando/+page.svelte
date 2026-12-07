<!-- src/routes/(authenticated)/(dock)/ops/commando/+page.svelte -->
<!-- Kommando missions console: pick a team, a mission and a target region in
     reach, read what it costs and what it can do, launch it, and watch the
     outcome. The server (services/military/special-operations.ts) enforces
     every rule; this page only reflects them. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import { Badge, Button, SearchSelect } from "#lib/component/ui/index.js";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import { COMMANDO_MISSIONS, COMMANDO_MISSION_KINDS, type CommandoMissionKind } from "#lib/config/index.js";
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

	let { data, form }: { data: any; form: { error?: string; outcome?: any } | null } = $props();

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

	const readyUnits = $derived(data.units.filter((u: any) => u.ready));
	let unitId = $state<string | undefined>(undefined);
	$effect(() => {
		if (!unitId && readyUnits.length) unitId = String(readyUnits[0].id);
	});
	let mission = $state<CommandoMissionKind>("sabotage");
	let regionId = $state<string | undefined>(undefined);
	let launching = $state(false);

	const spec = $derived(COMMANDO_MISSIONS[mission]);
	const unit = $derived(data.units.find((u: any) => String(u.id) === unitId) ?? null);
	const unitItems = $derived(
		data.units.map((u: any) => ({
			id: u.id,
			name: u.name,
			hint: `${u.unitType === "commando" ? "Kommandoeinheit" : "Paratroopers"} · ${u.health}% · ${u.experience} xp${u.ready ? "" : ` · ${u.reason}`}`
		}))
	);
	const regionItems = $derived(
		data.targets.flatMap((t: any) =>
			t.regions
				.filter((r: any) => r.hops <= spec.maxHops)
				.map((r: any) => ({
					id: r.regionId,
					name: r.name,
					hint: `${t.name} · ${t.atWar ? "at war" : t.casusBelli ? "casus belli" : "peace"} · ${r.hops} hop${r.hops === 1 ? "" : "s"} · radar ${r.radar} · forts ${r.fortifications}`
				}))
		)
	);
	const target = $derived(
		data.targets.find((t: any) => t.regions.some((r: any) => String(r.regionId) === regionId)) ?? null
	);
	const region = $derived(target?.regions.find((r: any) => String(r.regionId) === regionId) ?? null);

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
		if (region && region.hops > spec.maxHops) return "That region is out of range for this mission.";
		if (stores.treasury < spec.cost) return `The treasury can't cover $${spec.cost.toLocaleString()}.`;
		if (stores.explosives < spec.explosives)
			return `The stores hold ${stores.explosives} explosives; this needs ${spec.explosives}.`;
		if (stores.ammunition < spec.ammunition)
			return `The stores hold ${stores.ammunition} ammunition; this needs ${spec.ammunition}.`;
		if (spec.needsWar && target && !target.atWar && !target.casusBelli)
			return `This mission needs a war (or a casus belli) with ${target.name}.`;
		return null;
	});

	const money = (n: number) => `$${n.toLocaleString()}`;
	const pct = (n: number) => `${Math.round(n * 100)}%`;
	const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
	const outcome = $derived(form?.outcome ?? null);
	const history = $derived(data.history ?? []);

	const MISSION_TONE: Record<string, string> = {
		sabotage: "bg-primary/15 text-primary-fg",
		radar_raid: "bg-cyan-600/15 text-cyan-300",
		supply_raid: "bg-positive/15 text-positive-fg",
		decapitation: "bg-hostile/15 text-hostile-fg"
	};
</script>

<svelte:head>
	<title>Kommando missions · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="6xl">
	<header class="flex flex-wrap items-end justify-between gap-3">
		<div class="min-w-0">
			<p class="section-title">J3 · Special operations</p>
			<h1 class="mt-1 text-2xl font-semibold text-fg">Kommando missions</h1>
			{#if data.state}
				<p class="mt-0.5 text-sm text-fg-muted">
					{data.state.name} · missions behind the lines
				</p>
			{/if}
		</div>
		<div class="flex items-center gap-2">
			<Button variant="ghost" size="sm" href="/ops" icon={IconBack}>Operations</Button>
			{#if data.state}
				<Button variant="secondary" size="sm" href="/ops/network">Network</Button>
			{/if}
		</div>
	</header>

	{#if !data.state}
		<div class="panel mt-6 p-6 text-sm text-fg-muted">
			Settle in a state to command its special forces. <a class="text-primary-fg hover:underline" href="/states">
				Browse states
			</a>
		</div>
	{:else}
		<div class="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
			<!-- Planner -->
			<section class="panel p-4">
				<h2 class="text-sm font-semibold text-fg">Plan a mission</h2>
				<p class="mt-1 text-xs text-fg-muted">
					The team crosses the border, does the job and comes back. Or doesn't: garrison, radar and fortifications
					decide the odds, and a failed raid can cost the team.
				</p>

				<div class="mt-4 grid gap-2 sm:grid-cols-2">
					{#each COMMANDO_MISSION_KINDS as kind (kind)}
						{@const Icon = MISSION_ICON[kind]}
						{@const s = COMMANDO_MISSIONS[kind]}
						<button
							type="button"
							class="flex items-start gap-3 rounded-sm border p-3 text-left transition-colors {mission === kind
								? 'border-primary/60 bg-primary/10'
								: 'border-line/25 bg-surface-2 hover:bg-surface-3'}"
							onclick={() => (mission = kind)}
							aria-pressed={mission === kind}
						>
							<span class="grid size-9 shrink-0 place-items-center rounded-full {MISSION_TONE[kind]}">
								<Icon class="size-4" />
							</span>
							<span class="min-w-0">
								<span class="block text-sm font-medium text-fg">{s.label}</span>
								<span class="mt-0.5 block text-[11px] leading-snug text-fg-muted">{s.blurb}</span>
								<span class="mt-1 flex flex-wrap gap-1">
									<Badge size="xs">{money(s.cost)}</Badge>
									<Badge size="xs">{s.cooldownHours} h cooldown</Badge>
									{#if s.needsWar}<Badge size="xs" tone="amber">war only</Badge>{/if}
								</span>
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

					<ResourceRequirements {costs} {available} labels={{ cooldown: "Cooldown" }} />

					{#if region}
						<p class="text-[11px] text-fg-faint">
							{region.name}: {region.hops} border crossing{region.hops === 1 ? "" : "s"} · radar {region.radar} · fortifications
							{region.fortifications}
						</p>
					{/if}

					{#if blocked}
						<p class="flex items-center gap-2 text-xs text-fg-muted">
							<IconWarning class="size-3.5 shrink-0" />
							{blocked}
						</p>
					{/if}
					<Button type="submit" disabled={!!blocked || launching} class="w-full">
						{launching ? "Mission running…" : `Launch: ${spec.label}`}
					</Button>
				</form>
			</section>

			<div class="space-y-4">
				<!-- Outcome -->
				{#if form?.error}
					<div class="panel flex items-start gap-3 border-hostile/40 p-4 text-sm text-hostile-fg">
						<IconWarning class="mt-0.5 size-4 shrink-0" />
						<span>{form.error}</span>
					</div>
				{/if}
				{#if outcome}
					{@const ok = outcome.success}
					<section class="panel p-4">
						<div class="flex items-center justify-between gap-2">
							<h2 class="flex items-center gap-2 text-sm font-semibold text-fg">
								{#if ok}<IconCheck class="size-4 text-positive-fg" />{:else}<IconWarning
										class="size-4 text-hostile-fg"
									/>{/if}
								{ok ? "Mission succeeded" : "Mission failed"}
							</h2>
							<Badge tone={ok ? "green" : "red"}>{outcome.unitName}</Badge>
						</div>
						<p class="mt-2 text-sm text-fg-muted">
							{COMMANDO_MISSIONS[outcome.mission as CommandoMissionKind].label} against {outcome.targetStateName}.
						</p>
						<dl class="mt-3 grid grid-cols-3 gap-2 text-center">
							<div class="rounded-sm bg-surface-2 p-2">
								<dt class="section-title">Success</dt>
								<dd class="data text-sm text-fg">{pct(outcome.odds.success)}</dd>
							</div>
							<div class="rounded-sm bg-surface-2 p-2">
								<dt class="section-title">Detection</dt>
								<dd class="data text-sm text-fg">{pct(outcome.odds.detection)}</dd>
							</div>
							<div class="rounded-sm bg-surface-2 p-2">
								<dt class="section-title">Team lost</dt>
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
							{:else if outcome.mauled}<li class="text-amber-300">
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
				<section class="panel p-4">
					<h2 class="flex items-center gap-2 text-sm font-semibold text-fg">
						<IconTeam class="size-4 text-fg-muted" /> Teams
					</h2>
					<ul class="mt-2 divide-y divide-line/15">
						{#each data.units as u (u.id)}
							<li class="flex items-center justify-between gap-3 py-2">
								<div class="min-w-0">
									<p class="truncate text-sm text-fg">{u.name}</p>
									<p class="text-[11px] text-fg-muted">
										{u.health}% · {u.experience} xp · {u.regionId ? `region #${u.regionId}` : "in reserve"}
									</p>
								</div>
								{#if u.ready}
									<Badge tone="green" size="xs">ready</Badge>
								{:else}
									<Badge tone="amber" size="xs" icon={IconClock}>{u.reason}</Badge>
								{/if}
							</li>
						{:else}
							<li class="py-3 text-sm text-fg-muted">
								No Kommandoeinheit or paratrooper team. Raise one in the training Forces page.
							</li>
						{/each}
					</ul>
				</section>

				<!-- History -->
				<section class="panel p-4">
					<h2 class="flex items-center gap-2 text-sm font-semibold text-fg">
						<IconHistory class="size-4 text-fg-muted" /> Mission history
					</h2>
					<ul class="mt-2 divide-y divide-line/15">
						{#each history as h (h.id)}
							<li class="py-2">
								<div class="flex items-center justify-between gap-2">
									<Badge size="xs" tone={h.data.success ? "green" : "red"}>
										{h.data.success ? "succeeded" : "failed"}
									</Badge>
									<span class="data text-[11px] text-fg-faint">{when(h.createdAt)}</span>
								</div>
								<p class="mt-1 text-xs text-fg-muted">{h.message}</p>
								{#if h.data.odds}
									<p class="text-[11px] text-fg-faint">
										success {h.data.odds.success}% · detection {h.data.odds.detection}% · loss {h.data.odds.loss}%
									</p>
								{/if}
							</li>
						{:else}
							<li class="py-3 text-sm text-fg-muted">No missions yet.</li>
						{/each}
					</ul>
				</section>
			</div>
		</div>
	{/if}
</PageContainer>

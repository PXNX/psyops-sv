<!-- src/lib/component/battle/BattleSidebar.svelte -->
<!-- Battle console sidebar: unit inspector with posture buttons, terrain
     inspector of the selected unit's footprint, casualties, save/load and the
     turn log. -->
<script lang="ts">
	import { Button } from "#lib/component/ui/index.js";
	import FluentSave20Regular from "~icons/fluent/save-20-regular";
	import FluentFolderOpen20Regular from "~icons/fluent/folder-open-20-regular";
	import FluentArrowClockwise20Filled from "~icons/fluent/arrow-clockwise-20-filled";
	import FluentCursor20Regular from "~icons/fluent/cursor-20-regular";
	import {
		POSTURES,
		POSTURE_IDS,
		TERRAIN_COVER,
		TERRAIN_LABEL,
		TERRAIN_SWATCH,
		unprojectLocal,
		type BattleMapModel,
		type Posture,
		type Side,
		type TurnLogEntry
	} from "#lib/tactical/index.js";
	import type { BattleMapInput } from "#lib/tactical/battle-map.js";

	interface Props {
		model: BattleMapModel;
		battle: BattleMapInput["battle"];
		conditions: BattleMapInput["conditions"];
		selectedKey: string | null;
		marchKey?: string | null;
		logs: TurnLogEntry[];
		currentRound: number | null;
		turn: number;
		attackerName: string;
		defenderName: string;
		onposture: (key: string, posture: Posture) => void;
		onmarchmode: (key: string) => void;
		onselect: (key: string | null) => void;
		onsave: () => void;
		onload: (file: File) => void;
		onreset: () => void;
		status?: string | null;
	}

	let {
		model,
		battle,
		conditions,
		selectedKey,
		marchKey = null,
		logs,
		currentRound,
		turn,
		attackerName,
		defenderName,
		onposture,
		onmarchmode,
		onselect,
		onsave,
		onload,
		onreset,
		status = null
	}: Props = $props();

	let fileInput: HTMLInputElement;

	const selected = $derived(model.units.find((u) => u.key === selectedKey) ?? null);
	const marchPlan = $derived(selected?.marchPlan ?? null);
	const gapCrossing = $derived(selected?.gapCrossing ?? null);
	const ROUTE_TONE: Record<string, string> = {
		green: "border-positive/40 bg-positive/10 text-positive-fg",
		amber: "border-warning/40 bg-warning/10 text-warning",
		red: "border-hostile/40 bg-hostile/10 text-hostile-fg",
		black: "border-fg/40 bg-fg/10 text-fg"
	};
	const pos = $derived(selected ? unprojectLocal(model.env.geo.center, selected.position) : null);
	const riverName = $derived(selected?.footprint.clippedByRiver ? `River ${selected.footprint.riverId ?? 1}` : null);
	const coverPct = $derived(selected ? TERRAIN_COVER[selected.composition.dominant] : 0);
	const cUas = $derived(
		selected
			? model.units.some(
					(u) =>
						!u.destroyed &&
						u.side === selected.side &&
						u.meta.symbol === "air_defence" &&
						Math.hypot(u.position.x - selected.position.x, u.position.y - selected.position.y) < 28
				)
				? "yes (AD umbrella)"
				: "none"
			: "none"
	);
	const terrainMod = $derived.by(() => {
		if (!selected) return "";
		const cls = selected.composition.dominant;
		if (cls === "urban") return "−25% speed · +30% defence";
		if (cls === "forest") return "−20% speed · +15% defence";
		if (cls === "slow") return "−30% speed · +10% defence";
		if (cls === "restricted") return "−15% speed";
		if (cls === "water") return "−50% speed · no cover";
		return "no modifier";
	});
	const vehicles = $derived(
		selected ? ["armor", "mechanized", "artillery", "air_defence"].includes(selected.meta.symbol) : false
	);
	const sideLabel = (side: Side) => (side === "attacker" ? attackerName : defenderName);

	function onFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (file) onload(file);
		input.value = "";
	}

	function logColor(tag: string) {
		if (tag.includes("combat")) return "text-hostile-fg";
		if (tag.includes("clock")) return "text-fg-muted";
		if (tag.includes("setup")) return "text-warning";
		return "text-primary-fg";
	}
</script>

<aside class="flex h-full min-h-0 flex-col divide-y divide-line/10 overflow-y-auto bg-surface-1 text-xs">
	<!-- Unit inspector -->
	<section class="space-y-2.5 p-3">
		<div class="flex items-center justify-between">
			<h3 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Unit inspector</h3>
			{#if selected}
				<button type="button" class="tap-target text-[10px] text-fg-muted hover:text-fg" onclick={() => onselect(null)}>
					Clear
				</button>
			{/if}
		</div>

		{#if !selected}
			<p
				class="flex items-start gap-1.5 rounded-sm border border-line/10 bg-surface-0/60 px-2.5 py-2 text-[11px] text-fg-muted"
			>
				<FluentCursor20Regular class="mt-0.5 size-3.5 shrink-0" />
				Click a unit marker on the map.
			</p>
			{#if model.units.length}
				<div class="space-y-1">
					<p class="text-[9px] font-semibold uppercase tracking-wide text-fg-faint">Forces on the map</p>
					<div class="max-h-44 space-y-0.5 overflow-y-auto pr-0.5">
						{#each model.units as u (u.key)}
							<button
								type="button"
								class="flex w-full items-center gap-2 rounded-sm border border-line/10 bg-surface-0/45 px-2 py-1 text-left text-[11px] transition hover:border-line/30 hover:bg-surface-2/70 {u.destroyed
									? 'opacity-45'
									: ''}"
								onclick={() => onselect(u.key)}
							>
								<span class="size-2 shrink-0 rounded-full {u.side === 'attacker' ? 'bg-red-400' : 'bg-friendly'}"
								></span>
								<span class="min-w-0 flex-1 truncate text-fg-body">{u.name}</span>
								<span class="font-mono text-[9px] text-fg-muted">{u.meta.short}</span>
							</button>
						{/each}
					</div>
				</div>
			{:else}
				<p class="text-[11px] text-fg-muted">No formations have reached this battle yet.</p>
			{/if}
		{:else}
			<div class="rounded-sm border border-line/12 bg-surface-0/55 p-2.5">
				<div class="flex items-start justify-between gap-2">
					<div class="min-w-0">
						<p class="truncate text-sm font-bold text-fg">{selected.name}</p>
						<p class="text-[10px] text-fg-muted">
							{sideLabel(selected.side)} · {selected.nation}
							{#if selected.commander}<span> · {selected.commander}</span>{/if}
						</p>
					</div>
					<span
						class="shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase {selected.side ===
						'attacker'
							? 'border-red-500/40 bg-red-500/12 text-red-300'
							: 'border-friendly/40 bg-friendly-bg/12 text-friendly-fg'}"
					>
						{selected.meta.short}
					</span>
				</div>
				{#if selected.scenario}
					<span
						class="mt-1 inline-block rounded-sm border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[9px] text-warning"
					>
						Scenario unit · local only
					</span>
				{/if}
				<div class="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono text-[10px]">
					<span class="text-fg-muted">Position</span>
					<span class="text-right text-fg-body">
						{#if pos}{Math.abs(pos.lat).toFixed(4)}°{pos.lat >= 0 ? "N" : "S"}
							{Math.abs(pos.lon).toFixed(4)}°{pos.lon >= 0 ? "E" : "W"}{/if}
					</span>
					<span class="text-fg-muted">Local grid</span>
					<span class="text-right text-fg-body"
						>X {selected.position.x.toFixed(1)} · Y {selected.position.y.toFixed(1)} km</span
					>
					<span class="text-fg-muted">Strength</span>
					<span class="text-right text-fg-body"
						>{Math.round(selected.strength)} / {Math.round(selected.maxStrength)} ({Math.round(
							selected.strengthPct
						)}%)</span
					>
					<span class="text-fg-muted">MP / Supply</span>
					<span class="text-right text-fg-body">{selected.supply} / 100</span>
					<span class="text-fg-muted">Quality / Org</span>
					<span class="text-right text-fg-body">{selected.organization} / 100</span>
					<span class="text-fg-muted">Off / Def</span>
					<span class="text-right text-fg-body">{selected.attack} / {selected.defense}</span>
					<span class="text-fg-muted">Tracks</span>
					<span class="text-right text-fg-body">{vehicles ? "mk 3 · tracked" : "foot / light"}</span>
					<span class="text-fg-muted">Air support</span>
					<span class="text-right text-fg-body"
						>{selected.airSupport > 1 ? `×${selected.airSupport.toFixed(2)}` : "none"}</span
					>
					<span class="text-fg-muted">Night fighting</span>
					<span class="text-right text-fg-body">
						{selected.nightFighting ? "thermal sights" : conditions.night ? "limited" : "daylight only"}
					</span>
					<span class="text-fg-muted">Active protection</span>
					<span class="text-right text-fg-body">{selected.activeProtection ? "APS fitted" : "none"}</span>
					<span class="text-fg-muted">Thermal</span>
					<span class="text-right text-fg-body">{selected.thermal ? "yes" : "no"}</span>
					<span class="text-fg-muted">Higher HQ</span>
					<span class="text-right text-fg-body">{selected.higherHq}</span>
					<span class="text-fg-muted">Assets</span>
					<span class="text-right text-fg-body">{selected.tags.length ? selected.tags.join(", ") : "—"}</span>
					<span class="text-fg-muted">C-UAS cover</span>
					<span class="text-right text-fg-body">{cUas}</span>
					<span class="text-fg-muted">Suppression</span>
					<span class="text-right text-fg-body">{selected.suppression}%</span>
					<span class="text-fg-muted">Terrain modifiers</span>
					<span class="text-right text-fg-body">{terrainMod}</span>
				</div>

				<div class="mt-2.5 space-y-1.5 border-t border-line/10 pt-2">
					<p class="text-[9px] font-semibold uppercase tracking-wide text-fg-muted">Sandbox · posture · footprint</p>
					<div class="grid grid-cols-3 gap-1">
						{#each POSTURE_IDS as p (p)}
							<button
								type="button"
								class="tap-target rounded-sm border px-1.5 py-1 text-[10px] font-semibold transition active:scale-[0.97] {selected.posture ===
								p
									? 'border-primary bg-primary/18 text-fg'
									: 'border-line/15 bg-surface-1 text-fg-soft hover:border-primary/40'}"
								title={POSTURES[p].hint}
								aria-pressed={selected.posture === p}
								onclick={() => {
									onposture(selected.key, p);
									if (p === "march") onmarchmode(selected.key);
								}}
							>
								{POSTURES[p].label}
							</button>
						{/each}
					</div>
					<p class="text-[10px] text-fg-muted">{POSTURES[selected.posture].hint}</p>
					{#if marchKey === selected.key}
						<p class="rounded-sm border border-primary/35 bg-primary/10 px-2 py-1 text-[10px] text-primary-fg">
							Click the map to set the March target.
						</p>
					{:else if selected.posture === "march" && selected.footprint.routeKm != null}
						<p class="text-[10px] text-fg-muted">
							Road route <span class="font-mono text-fg-body">{selected.footprint.routeKm.toFixed(1)} km</span> ·
							destination X {selected.marchTarget?.x.toFixed(1)} Y {selected.marchTarget?.y.toFixed(1)}
						</p>
					{/if}
				</div>
			</div>
		{/if}
	</section>

	<!-- Terrain inspector -->
	<section class="space-y-2 p-3">
		<h3 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Terrain inspector</h3>
		{#if !selected}
			<p class="text-[11px] text-fg-muted">Select a unit to read posture-driven terrain.</p>
		{:else}
			<div class="space-y-1.5 rounded-sm border border-line/12 bg-surface-0/55 p-2.5 font-mono text-[10px]">
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">Terrain</span>
					<span class="text-right text-fg-body">
						{TERRAIN_LABEL[selected.composition.dominant]} ({Math.round(selected.composition.dominantShare * 100)}% of
						cell)
					</span>
				</div>
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">Dispersal</span>
					<span class="text-fg-body">{coverPct}% cover</span>
				</div>
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">Footprint</span>
					<span class="text-right text-fg-body">
						{selected.footprint.areaKm2.toFixed(1)} km² ({selected.footprint.spread.widthKm.toFixed(1)} × {selected.footprint.spread.heightKm.toFixed(
							1
						)} km)
						<span class="text-fg-muted">{POSTURES[selected.posture].label.toLowerCase()}</span>
					</span>
				</div>
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">River</span>
					<span class="text-right {selected.footprint.clippedByRiver ? 'text-friendly-fg' : 'text-fg-muted'}">
						{selected.footprint.clippedByRiver ? `clipped along ${riverName}` : "not adjacent"}
					</span>
				</div>
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">Stack</span>
					<span class="text-fg-body">{selected.stackCount} {selected.stackCount === 1 ? "unit" : "units"}</span>
				</div>
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">Crowded</span>
					<span class="text-right {selected.crowded ? 'text-warning' : 'text-fg-body'}">
						{selected.crowded ? "Yes (−20% speed, +25% indirect fire)" : "No"}
					</span>
				</div>
			</div>
			<div class="space-y-1">
				{#each selected.composition.shares as s (s.cls)}
					<div class="flex items-center gap-2 text-[10px]">
						<span
							class="inline-block size-2.5 rounded-[1px] border border-line/20"
							style:background={TERRAIN_SWATCH[s.cls]}
						></span>
						<span class="w-24 shrink-0 text-fg-soft">{TERRAIN_LABEL[s.cls]}</span>
						<div class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-0">
							<div class="h-full rounded-full bg-primary/70" style:width="{s.share * 100}%"></div>
						</div>
						<span class="w-8 text-right font-mono text-fg-muted">{Math.round(s.share * 100)}%</span>
					</div>
				{/each}
			</div>
		{/if}
	</section>

	<!-- Symbology -->
	<section class="space-y-2 p-3">
		<h3 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">
			Symbology · APP-6 / MIL-STD-2525 shaped
		</h3>
		{#if !selected}
			<p class="text-[11px] text-fg-muted">Select a unit to read its symbol fields.</p>
		{:else}
			<div class="space-y-1.5 rounded-sm border border-line/12 bg-surface-0/55 p-2.5 font-mono text-[10px]">
				<p class="break-all rounded-sm border border-line/15 bg-surface-1 px-2 py-1 text-[11px] tracking-wide text-fg">
					{selected.sidc}
				</p>
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">Affiliation / set</span>
					<span class="text-fg-body">{selected.symbology.affiliation} · {selected.symbology.symbolSet}</span>
				</div>
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">Function / echelon</span>
					<span class="text-fg-body">{selected.symbology.functionId} · {selected.symbology.echelon}</span>
				</div>
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">Status</span>
					<span class="text-fg-body">{selected.symbology.status}</span>
				</div>
				<div class="flex justify-between gap-2">
					<span class="text-fg-muted">Modifiers</span>
					<span class="text-right text-fg-body">{selected.symbology.modifiers?.join(" ") || "—"}</span>
				</div>
				<p class="text-[9px] text-fg-faint">
					Provisional project-local field layout, not certified APP-6E / MIL-STD-2525E encoding.
				</p>
			</div>
		{/if}
	</section>

	<!-- Movement control -->
	{#if marchPlan}
		<section class="space-y-2 p-3">
			<div class="flex items-center justify-between gap-2">
				<h3 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Movement control · ATP 4-16</h3>
				<span
					class="rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase {ROUTE_TONE[
						marchPlan.routeStatus
					] ?? ROUTE_TONE.amber}"
				>
					{marchPlan.routeStatus}
				</span>
			</div>
			<div
				class="grid grid-cols-2 gap-x-3 gap-y-0.5 rounded-sm border border-line/12 bg-surface-0/55 p-2.5 font-mono text-[10px]"
			>
				<span class="text-fg-muted">Road space</span>
				<span class="text-right text-fg-body">{marchPlan.roadSpaceKm.toFixed(1)} km</span>
				<span class="text-fg-muted">Pass time</span>
				<span class="text-right text-fg-body">{Math.round(marchPlan.passTimeMin)} min</span>
				<span class="text-fg-muted">Movement credit</span>
				<span class="text-right text-fg-body">{Math.round(marchPlan.movementCreditMin)} min</span>
				<span class="text-fg-muted">ETA</span>
				<span class="text-right text-fg-body">{Math.round(marchPlan.etaMinutes)} min</span>
				<span class="text-fg-muted">Speed / crossings</span>
				<span class="text-right text-fg-body">{Math.round(marchPlan.speedKph)} km/h · {marchPlan.crossings}</span>
			</div>
			{#if marchPlan.statusReasons.length}
				<p class="text-[10px] text-fg-muted">{marchPlan.statusReasons.join(" · ")}</p>
			{/if}
			{#if marchPlan.checkpoints.length}
				<ul class="space-y-0.5 font-mono text-[10px]">
					{#each marchPlan.checkpoints as cp (cp.kind + cp.atKm)}
						<li class="flex items-center gap-2 rounded-sm border border-line/10 bg-surface-0/40 px-2 py-0.5">
							<span class="w-12 text-fg-muted">{cp.atKm.toFixed(1)} km</span>
							<span class="w-16 uppercase {cp.kind === 'halt' ? 'text-warning' : 'text-fg-muted'}">{cp.kind}</span>
							<span class="min-w-0 flex-1 truncate text-fg-soft">{cp.label}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}

	<!-- Gap crossing -->
	{#if gapCrossing}
		<section class="space-y-2 p-3">
			<div class="flex items-center justify-between gap-2">
				<h3 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Gap crossing · FM 3-34</h3>
				<span
					class="rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase {gapCrossing.risk === 'high'
						? 'border-red-500/40 bg-red-500/10 text-red-300'
						: gapCrossing.risk === 'medium'
							? 'border-warning/40 bg-warning/10 text-warning'
							: 'border-positive/40 bg-positive/10 text-positive-fg'}"
				>
					{gapCrossing.risk} risk
				</span>
			</div>
			<div
				class="grid grid-cols-2 gap-x-3 gap-y-0.5 rounded-sm border border-line/12 bg-surface-0/55 p-2.5 font-mono text-[10px]"
			>
				<span class="text-fg-muted">Method</span>
				<span class="text-right text-fg-body">{gapCrossing.method.replace("_", " ")}</span>
				<span class="text-fg-muted">Crossing time</span>
				<span class="text-right text-fg-body"
					>{gapCrossing.crossingTimeMin ? `${Math.round(gapCrossing.crossingTimeMin)} min` : "—"}</span
				>
				<span class="text-fg-muted">Bridgehead</span>
				<span class="text-right text-fg-body">{gapCrossing.bridgeheadRadiusKm.toFixed(1)} km</span>
				<span class="text-fg-muted">Engineer support</span>
				<span class="text-right text-fg-body">{gapCrossing.engineerNeeded ? "needed" : "not required"}</span>
			</div>
			{#if gapCrossing.notes.length}
				<ul class="space-y-0.5 text-[10px] text-fg-muted">
					{#each gapCrossing.notes as note, i (i)}
						<li>· {note}</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}

	<!-- Casualties -->
	<section class="space-y-2 p-3">
		<h3 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Casualties</h3>
		{#if model.casualties.names.length === 0}
			<p class="text-[11px] text-fg-muted">Dead pile is empty.</p>
		{:else}
			<p class="font-mono text-[10px] text-fg-muted">
				{attackerName}: {model.casualties.attacker} · {defenderName}: {model.casualties.defender}
			</p>
			<ul class="max-h-24 space-y-0.5 overflow-y-auto font-mono text-[10px]">
				{#each model.casualties.names as c, i (c.name + i)}
					<li class="flex items-center gap-1.5">
						<span class="size-1.5 rounded-full {c.side === 'attacker' ? 'bg-red-400' : 'bg-friendly'}"></span>
						<span class="truncate text-fg-soft">{c.name}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<!-- Save / load -->
	<section class="space-y-2 p-3">
		<h3 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Sandbox · save / load</h3>
		<div class="grid grid-cols-2 gap-1.5">
			<Button type="button" size="xs" variant="secondary" icon={FluentSave20Regular} onclick={onsave}>Save JSON</Button>
			<Button
				type="button"
				size="xs"
				variant="secondary"
				icon={FluentFolderOpen20Regular}
				onclick={() => fileInput.click()}
			>
				Load JSON
			</Button>
		</div>
		<Button type="button" size="xs" variant="subtle" icon={FluentArrowClockwise20Filled} block onclick={onreset}>
			Reset sandbox
		</Button>
		<input bind:this={fileInput} type="file" accept="application/json,.json" class="hidden" onchange={onFile} />
		{#if status}
			<p class="rounded-sm border border-line/15 bg-surface-0/60 px-2 py-1 text-[10px] text-fg-soft" role="status">
				{status}
			</p>
		{/if}
		<p class="text-[9px] text-fg-faint">
			Local sandbox only: saves postures, March targets, tactical orders and scenario units for this battle without
			changing live rounds.
		</p>
	</section>

	<!-- Turn log -->
	<section class="flex min-h-0 flex-1 flex-col gap-2 p-3">
		<div class="flex items-center justify-between">
			<h3 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Turn log</h3>
			<span class="font-mono text-[9px] text-fg-muted">Turn {turn} / 24</span>
		</div>
		<ol
			class="max-h-56 min-h-24 flex-1 space-y-1 overflow-y-auto rounded-sm border border-line/10 bg-surface-0/45 p-2 font-mono text-[10px] leading-snug"
		>
			{#each logs as entry, i (entry.tag + i)}
				<li
					class="flex gap-1.5 rounded-sm px-1 py-0.5 {currentRound != null && entry.round === currentRound
						? 'bg-primary/10'
						: ''}"
				>
					<span class="w-[68px] shrink-0 {logColor(entry.tag)}">{entry.tag}</span>
					<span class="min-w-0 flex-1 text-fg-soft">{entry.text}</span>
				</li>
			{/each}
		</ol>
		<p class="text-[9px] text-fg-faint">
			WEGO: both sides commit orders, then a turn resolves. Fortification level {battle.fortification} (−{battle.fortificationReduction}%
			damage).
		</p>
	</section>
</aside>
